package com.cuyara.core.bridge

import android.Manifest
import android.content.pm.PackageManager
import android.location.Location
import android.location.LocationManager
import android.location.LocationListener
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import com.cuyara.core.service.StudentAlarmScheduler
import com.cuyara.core.system.AppUpdateManager
import com.cuyara.core.system.BackgroundReliabilityManager
import org.json.JSONObject

/**
 * Bridge reliabilitas latar belakang & runtime lokal on-device (`window.__CuyaraCoreSystemBridge`).
 */
class SystemReliabilityBridge(
    private val webView: WebView,
    private val manager: BackgroundReliabilityManager,
    private val appUpdateManager: AppUpdateManager,
    private val onRequestNotifications: () -> Unit,
    private val onRequestBatteryExemption: () -> Unit,
    private val onOpenAutostart: () -> Unit,
    private val onOpenOemBattery: () -> Unit,
    private val onOpenAppPermissions: () -> Unit,
    private val onGetLocalRuntimeUrl: () -> String,
    private val onGetLocalAuthToken: () -> String,
    private val onGetLocalRuntimeStatusJson: () -> JSONObject,
    private val onRestartLocalRuntime: () -> Unit,
    private val onGetPermissionsStatusJson: () -> JSONObject = { JSONObject() },
    private val onRequestLocationPermission: () -> Unit = {},
    private val onRequestBluetoothPermission: () -> Unit = {}
) {
    companion object {
        const val JS_INTERFACE_NAME = "__CuyaraCoreSystemBridge"
        private const val MANUAL_RESTART_DEBOUNCE_MS = 2500L
    }

    @JavascriptInterface
    fun getReliabilityStatusJson(): String {
        return manager.buildStatusJson().toString()
    }

    @JavascriptInterface
    fun getLocalRuntimeUrl(): String {
        return onGetLocalRuntimeUrl()
    }

    @JavascriptInterface
    fun getLocalAuthToken(): String {
        return onGetLocalAuthToken()
    }

    @JavascriptInterface
    fun getLocalRuntimeStatusJson(): String {
        return onGetLocalRuntimeStatusJson().toString()
    }

    @Volatile
    private var lastRestartTriggerAtMs: Long = 0L

    @JavascriptInterface
    fun restartLocalRuntime() {
        val now = System.currentTimeMillis()
        if (now - lastRestartTriggerAtMs < MANUAL_RESTART_DEBOUNCE_MS) return
        lastRestartTriggerAtMs = now
        webView.post { onRestartLocalRuntime() }
    }

    @JavascriptInterface
    fun requestNotifications() {
        webView.post { onRequestNotifications() }
    }

    @JavascriptInterface
    fun requestDisableBatteryOptimization() {
        webView.post { onRequestBatteryExemption() }
    }

    @JavascriptInterface
    fun openAutostartSettings() {
        webView.post { onOpenAutostart() }
    }

    @JavascriptInterface
    fun openOemBatterySettings() {
        webView.post { onOpenOemBattery() }
    }

    @JavascriptInterface
    fun openAppPermissionsSettings() {
        webView.post { onOpenAppPermissions() }
    }

    @JavascriptInterface
    fun getPermissionsStatusJson(): String {
        return onGetPermissionsStatusJson().toString()
    }

    /** Explicit one-shot location request. Never starts tracking or prompts at startup. */
    @JavascriptInterface
    fun requestCurrentLocation(requestId: String) {
        if (requestId.length !in 1..80) return
        webView.post {
            val ctx = webView.context
            val handler = Handler(Looper.getMainLooper())
            val manager = ctx.getSystemService(android.content.Context.LOCATION_SERVICE) as? LocationManager
            var finished = false
            var listener: LocationListener? = null
            fun finish(location: Location?, error: String?) {
                if (finished) return
                finished = true
                try { listener?.let { manager?.removeUpdates(it) } } catch (_: Exception) {}
                val result = JSONObject().apply {
                    put("requestId", requestId)
                    put("ok", location != null)
                    if (location != null) {
                        put("latitude", location.latitude)
                        put("longitude", location.longitude)
                        put("accuracyMeters", location.accuracy.toDouble())
                        put("timestamp", location.time)
                    } else put("error", error ?: "unavailable")
                }
                val json = escapeInlineJsonForEvaluateJavascript(result.toString())
                webView.evaluateJavascript("window.__cuyaraOnLocationResult && window.__cuyaraOnLocationResult($json);", null)
            }
            val fine = ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            val coarse = ctx.checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
            if (!fine && !coarse) {
                finish(null, "permission_required")
                return@post
            }
            try {
                val provider = when {
                    fine && manager?.isProviderEnabled(LocationManager.GPS_PROVIDER) == true -> LocationManager.GPS_PROVIDER
                    manager?.isProviderEnabled(LocationManager.NETWORK_PROVIDER) == true -> LocationManager.NETWORK_PROVIDER
                    else -> null
                }
                if (manager == null || provider == null) {
                    finish(null, "provider_disabled")
                    return@post
                }
                listener = object : LocationListener {
                    override fun onLocationChanged(location: Location) { finish(location, null) }
                    override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) {}
                    override fun onProviderEnabled(provider: String) {}
                    override fun onProviderDisabled(provider: String) { finish(null, "provider_disabled") }
                }
                manager.requestLocationUpdates(provider, 0L, 0f, listener!!, Looper.getMainLooper())
                handler.postDelayed({ finish(null, "timeout") }, 20000L)
            } catch (_: SecurityException) {
                finish(null, "permission_required")
            } catch (_: Exception) {
                finish(null, "unavailable")
            }
        }
    }

    @JavascriptInterface
    fun requestLocationPermission() {
        webView.post { onRequestLocationPermission() }
    }

    @JavascriptInterface
    fun requestBluetoothPermission() {
        webView.post { onRequestBluetoothPermission() }
    }

    @JavascriptInterface
    fun confirmAutostartEnabled(confirmed: Boolean): String {
        manager.setAutostartConfirmedByUser(confirmed)
        val json = manager.buildStatusJson().toString()
        dispatchStatusToWeb(json)
        return json
    }

    @JavascriptInterface
    fun completeSetup(): String {
        val current = manager.buildStatusJson()
        val allReady = current.optBoolean("allRequiredReady", false)
        if (allReady) {
            manager.setSetupCompleted(true)
        }
        val updated = manager.buildStatusJson().toString()
        dispatchStatusToWeb(updated)
        return updated
    }

    @JavascriptInterface
    fun getBackendUrl(): String {
        val localUrl = onGetLocalRuntimeUrl()
        if (localUrl.isNotEmpty()) return localUrl
        return manager.getBackendUrl()
    }

    @JavascriptInterface
    fun setBackendUrl(url: String): String {
        return manager.setBackendUrl(url)
    }

    @JavascriptInterface
    fun scheduleStudentAlarm(
        alarmId: String,
        title: String,
        body: String,
        triggerAtMs: Double,
        category: String,
        accountId: String
    ): String {
        val appCtx = webView.context.applicationContext
        return StudentAlarmScheduler.scheduleAlarm(
            context = appCtx,
            alarmId = alarmId,
            title = title,
            body = body,
            triggerAtMs = triggerAtMs.toLong(),
            category = category,
            accountId = accountId
        ).toString()
    }

    @JavascriptInterface
    fun cancelStudentAlarm(alarmId: String): String {
        val appCtx = webView.context.applicationContext
        return StudentAlarmScheduler.cancelAlarm(appCtx, alarmId).toString()
    }

    @JavascriptInterface
    fun syncStudentAlarmsJson(alarmsJson: String, accountId: String): String {
        val appCtx = webView.context.applicationContext
        return StudentAlarmScheduler.syncAlarmsFromJson(appCtx, alarmsJson, accountId).toString()
    }

    @JavascriptInterface
    fun getStudentAlarmCapabilitiesJson(): String {
        val appCtx = webView.context.applicationContext
        return StudentAlarmScheduler.getCapabilitiesJson(appCtx).toString()
    }

    @JavascriptInterface
    fun openExactAlarmSettings() {
        webView.post {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val ctx = webView.context
                try {
                    val intent = Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).apply {
                        data = Uri.parse("package:${ctx.packageName}")
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    ctx.startActivity(intent)
                } catch (_: Throwable) {
                    onOpenAppPermissions()
                }
            } else {
                onOpenAppPermissions()
            }
        }
    }

    @JavascriptInterface
    fun getAppVersionInfoJson(): String {
        return appUpdateManager.getInstalledVersionInfoJson().toString()
    }

    @JavascriptInterface
    fun startAppUpdateDownload(
        downloadUrl: String,
        expectedVersionCode: Double,
        expectedSha256: String,
        fileName: String
    ): String {
        return appUpdateManager.startDownloadAndVerify(
            rawUrl = downloadUrl,
            expectedVersionCode = expectedVersionCode.toLong(),
            expectedSha256 = expectedSha256,
            rawFileName = fileName
        ).toString()
    }

    @JavascriptInterface
    fun cancelAppUpdateDownload(): String {
        return appUpdateManager.cancelDownload().toString()
    }

    @JavascriptInterface
    fun installDownloadedApk(): String {
        return appUpdateManager.installDownloadedApk().toString()
    }

    @JavascriptInterface
    fun openUnknownSourcesSettings(): Boolean {
        return appUpdateManager.openUnknownSourcesSettings()
    }

    private fun escapeInlineJsonForEvaluateJavascript(rawJson: String): String {
        val safe = rawJson.trim().ifEmpty { "{}" }
        return safe
            .replace("\u2028", "\\u2028")
            .replace("\u2029", "\\u2029")
    }

    fun dispatchStatusToWeb(statusJson: String = manager.buildStatusJson().toString()) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(statusJson)
        val js = "window.__cuyaraOnReliabilityChanged && window.__cuyaraOnReliabilityChanged($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun dispatchLocalRuntimeToWeb(statusJson: String = onGetLocalRuntimeStatusJson().toString()) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(statusJson)
        val js = "window.__cuyaraOnLocalRuntimeChanged && window.__cuyaraOnLocalRuntimeChanged($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun dispatchAppUpdateProgressToWeb(progressJson: String) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(progressJson)
        val js = "window.__cuyaraOnAppUpdateProgress && window.__cuyaraOnAppUpdateProgress($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun dispatchPermissionsStatusToWeb(permissionsJson: String = onGetPermissionsStatusJson().toString()) {
        val safeJson = escapeInlineJsonForEvaluateJavascript(permissionsJson)
        val js = "window.__cuyaraOnPermissionsChanged && window.__cuyaraOnPermissionsChanged($safeJson);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }
}
