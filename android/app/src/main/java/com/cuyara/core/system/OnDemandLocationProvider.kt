package com.cuyara.core.system

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.pm.PackageManager
import android.location.Address
import android.location.Geocoder
import android.location.Location
import android.location.LocationManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.location.LocationManagerCompat
import androidx.core.os.CancellationSignal
import org.json.JSONObject
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Penyedia lokasi GPS/Jaringan on-demand satu kali (single-shot) untuk CUYARA Core.
 * - Tidak pernah meminta izin otomatis saat startup.
 * - Tidak pernah mengaktifkan background location atau polling periodik.
 * - Memvalidasi koordinat, akurasi, serta kesegaran timestamp (maks. 60 detik).
 * - Tidak pernah melakukan fallback diam-diam ke IP geolocation.
 */
class OnDemandLocationProvider(private val activity: Activity) {

    companion object {
        private const val MIN_TIMEOUT_MS = 5_000L
        private const val MAX_TIMEOUT_MS = 30_000L
        private const val DEFAULT_TIMEOUT_MS = 15_000L
        private const val MAX_FIX_AGE_MS = 60_000L
        private const val MAX_ACCEPTABLE_ACCURACY_METERS = 2_000.0
        private val RAW_COORDS_REGEX = Regex("-?\\d{1,3}\\.\\d{3,}\\s*,\\s*-?\\d{1,3}\\.\\d{3,}")
    }

    private val mainHandler = Handler(Looper.getMainLooper())
    private val workerExecutor = Executors.newSingleThreadExecutor()
    private val activeLock = Any()
    private var activeCancellationSignal: CancellationSignal? = null
    private var activeTimeoutRunnable: Runnable? = null

    fun cancelActiveRequest() {
        synchronized(activeLock) {
            activeTimeoutRunnable?.let { mainHandler.removeCallbacks(it) }
            activeTimeoutRunnable = null
            try {
                activeCancellationSignal?.cancel()
            } catch (_: Throwable) {
                // Ignore cancellation cleanup failure
            }
            activeCancellationSignal = null
        }
    }

    fun dispose() {
        cancelActiveRequest()
        try {
            workerExecutor.shutdownNow()
        } catch (_: Throwable) {
            // Ignore shutdown failure
        }
    }

    fun captureSingleFix(
        rawTimeoutMs: Long = DEFAULT_TIMEOUT_MS,
        onResult: (JSONObject) -> Unit
    ) {
        val timeoutMs = rawTimeoutMs.coerceIn(MIN_TIMEOUT_MS, MAX_TIMEOUT_MS)
        val appCtx = activity.applicationContext

        val fineGranted = ContextCompat.checkSelfPermission(
            appCtx,
            Manifest.permission.ACCESS_FINE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED
        val coarseGranted = ContextCompat.checkSelfPermission(
            appCtx,
            Manifest.permission.ACCESS_COARSE_LOCATION
        ) == PackageManager.PERMISSION_GRANTED

        if (!fineGranted && !coarseGranted) {
            val prefs = appCtx.getSharedPreferences("cuyara_permissions_center", Context.MODE_PRIVATE)
            val alreadyAsked = prefs.getBoolean("location_asked", false)
            val rationale =
                ActivityCompat.shouldShowRequestPermissionRationale(
                    activity,
                    Manifest.permission.ACCESS_COARSE_LOCATION
                ) || ActivityCompat.shouldShowRequestPermissionRationale(
                    activity,
                    Manifest.permission.ACCESS_FINE_LOCATION
                )
            val code = if (alreadyAsked && !rationale) "PERMANENTLY_DENIED" else "PERMISSION_DENIED"
            val msg = if (code == "PERMANENTLY_DENIED") {
                "Izin lokasi ditolak permanen. Buka Pengaturan Aplikasi Android untuk mengizinkan Lokasi."
            } else {
                "Izin lokasi belum diberikan."
            }
            onResult(buildErrorJson(code, msg, "NONE"))
            return
        }

        val precisionLevel = if (fineGranted) "PRECISE" else "APPROXIMATE"
        val locationManager = appCtx.getSystemService(Context.LOCATION_SERVICE) as? LocationManager
        if (locationManager == null) {
            onResult(
                buildErrorJson(
                    "UNAVAILABLE",
                    "Layanan lokasi Android tidak tersedia pada perangkat ini.",
                    precisionLevel
                )
            )
            return
        }

        if (!LocationManagerCompat.isLocationEnabled(locationManager)) {
            onResult(
                buildErrorJson(
                    "GPS_DISABLED",
                    "GPS / Layanan Lokasi perangkat sedang nonaktif. Aktifkan Lokasi di pengaturan cepat Android lalu coba lagi.",
                    precisionLevel
                )
            )
            return
        }

        val candidates = resolveCandidateProviders(locationManager, fineGranted)
        if (candidates.isEmpty()) {
            onResult(
                buildErrorJson(
                    "UNAVAILABLE",
                    "Tidak ada provider lokasi (GPS/Network) yang aktif pada perangkat.",
                    precisionLevel
                )
            )
            return
        }

        cancelActiveRequest()
        val signal = CancellationSignal()
        val settled = AtomicBoolean(false)
        val pendingCount = java.util.concurrent.atomic.AtomicInteger(candidates.size)

        val timeoutRunnable = Runnable {
            if (settled.compareAndSet(false, true)) {
                cancelActiveRequest()
                onResult(
                    buildErrorJson(
                        "TIMEOUT",
                        "Waktu pencarian sinyal GPS habis (${timeoutMs / 1000} detik). Coba lagi di area terbuka.",
                        precisionLevel
                    )
                )
            }
        }

        synchronized(activeLock) {
            activeCancellationSignal = signal
            activeTimeoutRunnable = timeoutRunnable
        }
        mainHandler.postDelayed(timeoutRunnable, timeoutMs)

        val mainExecutor = ContextCompat.getMainExecutor(appCtx)
        for (provider in candidates) {
            try {
                LocationManagerCompat.getCurrentLocation(
                    locationManager,
                    provider,
                    signal,
                    mainExecutor
                ) { location ->
                    if (settled.get()) return@getCurrentLocation
                    if (location == null) {
                        if (pendingCount.decrementAndGet() <= 0 && settled.compareAndSet(false, true)) {
                            cancelActiveRequest()
                            onResult(
                                buildErrorJson(
                                    "UNAVAILABLE",
                                    "Perangkat belum memperoleh perbaikan posisi GPS/jaringan saat ini.",
                                    precisionLevel
                                )
                            )
                        }
                        return@getCurrentLocation
                    }

                    val validationError = validateFix(location, precisionLevel)
                    if (validationError != null) {
                        if (pendingCount.decrementAndGet() <= 0 && settled.compareAndSet(false, true)) {
                            cancelActiveRequest()
                            onResult(validationError)
                        }
                        return@getCurrentLocation
                    }

                    if (settled.compareAndSet(false, true)) {
                        cancelActiveRequest()
                        reverseGeocodeOptional(appCtx, location, precisionLevel, onResult)
                    }
                }
            } catch (_: SecurityException) {
                if (pendingCount.decrementAndGet() <= 0 && settled.compareAndSet(false, true)) {
                    cancelActiveRequest()
                    onResult(
                        buildErrorJson(
                            "PERMISSION_DENIED",
                            "Akses provider lokasi ditolak oleh sistem Android.",
                            precisionLevel
                        )
                    )
                }
            } catch (_: Throwable) {
                if (pendingCount.decrementAndGet() <= 0 && settled.compareAndSet(false, true)) {
                    cancelActiveRequest()
                    onResult(
                        buildErrorJson(
                            "UNAVAILABLE",
                            "Gagal memulai pembacaan provider lokasi perangkat.",
                            precisionLevel
                        )
                    )
                }
            }
        }
    }

    private fun resolveCandidateProviders(
        lm: LocationManager,
        fineGranted: Boolean
    ): List<String> {
        val list = mutableListOf<String>()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (safeIsProviderEnabled(lm, LocationManager.FUSED_PROVIDER)) {
                list.add(LocationManager.FUSED_PROVIDER)
            }
        }
        if (fineGranted && safeIsProviderEnabled(lm, LocationManager.GPS_PROVIDER)) {
            list.add(LocationManager.GPS_PROVIDER)
        }
        if (safeIsProviderEnabled(lm, LocationManager.NETWORK_PROVIDER)) {
            list.add(LocationManager.NETWORK_PROVIDER)
        }
        return list.distinct()
    }

    private fun safeIsProviderEnabled(lm: LocationManager, provider: String): Boolean {
        return try {
            lm.isProviderEnabled(provider)
        } catch (_: Throwable) {
            false
        }
    }

    private fun validateFix(location: Location, precisionLevel: String): JSONObject? {
        val lat = location.latitude
        val lon = location.longitude
        if (!lat.isFinite() || !lon.isFinite() || lat < -90.0 || lat > 90.0 || lon < -180.0 || lon > 180.0) {
            return buildErrorJson(
                "INVALID_COORDINATES",
                "Koordinat lokasi dari sensor tidak valid.",
                precisionLevel
            )
        }
        if (kotlin.math.abs(lat) < 0.0001 && kotlin.math.abs(lon) < 0.0001) {
            return buildErrorJson(
                "INVALID_COORDINATES",
                "Koordinat sensor bernilai nol (0,0) dan ditolak.",
                precisionLevel
            )
        }
        if (!location.hasAccuracy() || location.accuracy <= 0f || !location.accuracy.isFinite()) {
            return buildErrorJson(
                "INVALID_COORDINATES",
                "Akurasi sinyal lokasi tidak tersedia atau tidak valid.",
                precisionLevel
            )
        }
        if (location.accuracy.toDouble() > MAX_ACCEPTABLE_ACCURACY_METERS) {
            return buildErrorJson(
                "UNAVAILABLE",
                "Akurasi lokasi terlalu rendah (${location.accuracy.toInt()} m > batas 2000 m).",
                precisionLevel
            )
        }
        val ageMs = kotlin.math.max(0L, System.currentTimeMillis() - location.time)
        if (location.time <= 0L || ageMs > MAX_FIX_AGE_MS) {
            return buildErrorJson(
                "STALE_LOCATION",
                "Data posisi dari sensor sudah kedaluwarsa (${ageMs / 1000} detik lalu) dan tidak digunakan sebagai lokasi terkini.",
                precisionLevel
            )
        }
        return null
    }

    private fun reverseGeocodeOptional(
        appCtx: Context,
        location: Location,
        precisionLevel: String,
        onResult: (JSONObject) -> Unit
    ) {
        if (!Geocoder.isPresent()) {
            onResult(buildSuccessJson(location, precisionLevel, null))
            return
        }
        val geocoder = Geocoder(appCtx, Locale("id", "ID"))
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            try {
                geocoder.getFromLocation(
                    location.latitude,
                    location.longitude,
                    1,
                    object : Geocoder.GeocodeListener {
                        override fun onGeocode(addresses: MutableList<Address>) {
                            val label = formatCityRegionLabel(addresses.firstOrNull())
                            mainHandler.post {
                                onResult(buildSuccessJson(location, precisionLevel, label))
                            }
                        }

                        override fun onError(errorMessage: String?) {
                            mainHandler.post {
                                onResult(buildSuccessJson(location, precisionLevel, null))
                            }
                        }
                    }
                )
            } catch (_: Throwable) {
                onResult(buildSuccessJson(location, precisionLevel, null))
            }
            return
        }

        workerExecutor.execute {
            val label = try {
                @Suppress("DEPRECATION")
                val addresses = geocoder.getFromLocation(location.latitude, location.longitude, 1)
                formatCityRegionLabel(addresses?.firstOrNull())
            } catch (_: Throwable) {
                null
            }
            mainHandler.post {
                onResult(buildSuccessJson(location, precisionLevel, label))
            }
        }
    }

    private fun formatCityRegionLabel(address: Address?): String? {
        if (address == null) return null
        val city = address.subAdminArea?.trim().takeUnless { it.isNullOrEmpty() }
            ?: address.locality?.trim().takeUnless { it.isNullOrEmpty() }
        val region = address.adminArea?.trim().takeUnless { it.isNullOrEmpty() }
        val parts = listOfNotNull(city, region).distinct()
        if (parts.isEmpty()) return null
        val clean = parts.joinToString(", ")
            .replace(Regex("[\\u0000-\\u001F\\u007F]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
            .take(100)
        if (clean.isEmpty() || RAW_COORDS_REGEX.containsMatchIn(clean)) return null
        return clean
    }

    private fun buildSuccessJson(
        location: Location,
        precisionLevel: String,
        cityRegionLabel: String?
    ): JSONObject {
        val nowMs = System.currentTimeMillis()
        val fixTs = location.time.takeIf { it > 0L } ?: nowMs
        return JSONObject().apply {
            put("ok", true)
            put("source", "ANDROID_GPS")
            put("provider", location.provider ?: "unknown")
            put("precisionLevel", precisionLevel)
            put("latitude", location.latitude)
            put("longitude", location.longitude)
            put("accuracyMeters", kotlin.math.round(location.accuracy.toDouble() * 10.0) / 10.0)
            put("timestampMs", fixTs)
            put("ageMs", kotlin.math.max(0L, nowMs - fixTs))
            put("cityRegionLabel", cityRegionLabel ?: JSONObject.NULL)
            put("errorCode", JSONObject.NULL)
            put("errorMessage", JSONObject.NULL)
        }
    }

    private fun buildErrorJson(
        errorCode: String,
        errorMessage: String,
        precisionLevel: String
    ): JSONObject {
        return JSONObject().apply {
            put("ok", false)
            put("source", "NONE")
            put("precisionLevel", precisionLevel)
            put("errorCode", errorCode)
            put("errorMessage", errorMessage)
            put("timestampMs", System.currentTimeMillis())
        }
    }
}
