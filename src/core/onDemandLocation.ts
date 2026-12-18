import { controlApiClient } from './controlApiClient';
import {
  requestNativeOnDemandLocationResult,
  setNativeLocationOptIn,
} from './reliabilityBridge';

export type OnDemandLocationPrecision = 'PRECISE' | 'APPROXIMATE' | 'NONE';

export type OnDemandLocationErrorCode =
  | 'PERMISSION_DENIED'
  | 'PERMANENTLY_DENIED'
  | 'GPS_DISABLED'
  | 'TIMEOUT'
  | 'UNAVAILABLE'
  | 'STALE_LOCATION'
  | 'INVALID_COORDINATES'
  | 'UNSUPPORTED';

export interface OnDemandLocationFix {
  ok: true;
  source: 'ANDROID_GPS' | 'BROWSER_GEOLOCATION';
  provider: string;
  precisionLevel: OnDemandLocationPrecision;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  timestampMs: number;
  ageMs: number;
  cityRegionLabel: string | null;
}

export interface OnDemandLocationFailure {
  ok: false;
  source: 'NONE';
  precisionLevel: OnDemandLocationPrecision;
  errorCode: OnDemandLocationErrorCode;
  errorMessage: string;
  timestampMs: number;
}

export type OnDemandLocationResult = OnDemandLocationFix | OnDemandLocationFailure;

export const MAX_FRESH_LOCATION_AGE_MS = 60_000;
export const MAX_ACCEPTABLE_ACCURACY_METERS = 2_000;

const RAW_COORD_PAIR_REGEX = /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/;

export function sanitizeCityRegionLabel(rawLabel: unknown): string | null {
  const clean = String(rawLabel ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  if (!clean || clean === 'null' || RAW_COORD_PAIR_REGEX.test(clean)) {
    return null;
  }
  return clean;
}

export function validateLocationFix(input: {
  latitude?: unknown;
  longitude?: unknown;
  accuracyMeters?: unknown;
  timestampMs?: unknown;
  precisionLevel?: OnDemandLocationPrecision;
  source?: 'ANDROID_GPS' | 'BROWSER_GEOLOCATION';
  provider?: string;
  cityRegionLabel?: unknown;
  nowMs?: number;
}): OnDemandLocationResult {
  const nowMs = typeof input.nowMs === 'number' && Number.isFinite(input.nowMs) ? input.nowMs : Date.now();
  const precisionLevel: OnDemandLocationPrecision =
    input.precisionLevel === 'PRECISE' || input.precisionLevel === 'APPROXIMATE'
      ? input.precisionLevel
      : 'NONE';

  const lat = Number(input.latitude);
  const lon = Number(input.longitude);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180 ||
    (Math.abs(lat) < 0.0001 && Math.abs(lon) < 0.0001)
  ) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel,
      errorCode: 'INVALID_COORDINATES',
      errorMessage: 'Koordinat lokasi dari perangkat tidak valid atau bernilai nol (0,0).',
      timestampMs: nowMs,
    };
  }

  const accuracyMeters = Number(input.accuracyMeters);
  if (!Number.isFinite(accuracyMeters) || accuracyMeters <= 0) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel,
      errorCode: 'INVALID_COORDINATES',
      errorMessage: 'Nilai akurasi lokasi tidak tersedia atau tidak valid.',
      timestampMs: nowMs,
    };
  }

  if (accuracyMeters > MAX_ACCEPTABLE_ACCURACY_METERS) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel,
      errorCode: 'UNAVAILABLE',
      errorMessage: `Akurasi sinyal terlalu rendah (${Math.round(accuracyMeters)} m > batas 2000 m).`,
      timestampMs: nowMs,
    };
  }

  const ts = Number(input.timestampMs);
  const ageMs = Number.isFinite(ts) && ts > 0 ? Math.max(0, nowMs - ts) : Number.POSITIVE_INFINITY;
  if (!Number.isFinite(ageMs) || ageMs > MAX_FRESH_LOCATION_AGE_MS) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel,
      errorCode: 'STALE_LOCATION',
      errorMessage: 'Lokasi yang dikembalikan merupakan cache lama (> 60 detik) dan ditolak.',
      timestampMs: nowMs,
    };
  }

  return {
    ok: true,
    source: input.source === 'ANDROID_GPS' ? 'ANDROID_GPS' : 'BROWSER_GEOLOCATION',
    provider: String(input.provider || 'gps'),
    precisionLevel,
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lon.toFixed(6)),
    accuracyMeters: Math.round(accuracyMeters * 10) / 10,
    timestampMs: ts,
    ageMs,
    cityRegionLabel: sanitizeCityRegionLabel(input.cityRegionLabel),
  };
}

function normalizeNativeErrorCode(rawCode: unknown): OnDemandLocationErrorCode {
  switch (String(rawCode ?? '').toUpperCase()) {
    case 'PERMISSION_DENIED':
      return 'PERMISSION_DENIED';
    case 'PERMANENTLY_DENIED':
      return 'PERMANENTLY_DENIED';
    case 'GPS_DISABLED':
      return 'GPS_DISABLED';
    case 'TIMEOUT':
      return 'TIMEOUT';
    case 'STALE_LOCATION':
      return 'STALE_LOCATION';
    case 'INVALID_COORDINATES':
      return 'INVALID_COORDINATES';
    case 'UNSUPPORTED':
      return 'UNSUPPORTED';
    default:
      return 'UNAVAILABLE';
  }
}

export async function captureOnDemandDeviceLocation(
  timeoutMs = 15_000
): Promise<OnDemandLocationResult> {
  const hasNativeBridge =
    typeof window !== 'undefined' &&
    typeof window.__CuyaraCoreSystemBridge?.requestOnDemandLocation === 'function';

  if (hasNativeBridge) {
    const raw = await requestNativeOnDemandLocationResult(timeoutMs);
    if (raw.ok !== true) {
      return {
        ok: false,
        source: 'NONE',
        precisionLevel:
          raw.precisionLevel === 'PRECISE' || raw.precisionLevel === 'APPROXIMATE'
            ? raw.precisionLevel
            : 'NONE',
        errorCode: normalizeNativeErrorCode(raw.errorCode),
        errorMessage:
          typeof raw.errorMessage === 'string' && raw.errorMessage.trim()
            ? raw.errorMessage
            : 'Gagal mengambil lokasi perangkat Android.',
        timestampMs: typeof raw.timestampMs === 'number' ? raw.timestampMs : Date.now(),
      };
    }
    return validateLocationFix({
      latitude: raw.latitude,
      longitude: raw.longitude,
      accuracyMeters: raw.accuracyMeters,
      timestampMs: raw.timestampMs,
      precisionLevel:
        raw.precisionLevel === 'PRECISE' || raw.precisionLevel === 'APPROXIMATE'
          ? raw.precisionLevel
          : 'APPROXIMATE',
      source: 'ANDROID_GPS',
      provider: typeof raw.provider === 'string' ? raw.provider : 'android_gps',
      cityRegionLabel: raw.cityRegionLabel,
    });
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return {
      ok: false,
      source: 'NONE',
      precisionLevel: 'NONE',
      errorCode: 'UNSUPPORTED',
      errorMessage: 'Geolocation perangkat tidak didukung oleh browser/lingkungan ini.',
      timestampMs: Date.now(),
    };
  }

  const bounded = Math.max(5_000, Math.min(30_000, timeoutMs));
  return new Promise<OnDemandLocationResult>((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve(
          validateLocationFix({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
            timestampMs: pos.timestamp || Date.now(),
            precisionLevel: pos.coords.accuracy <= 100 ? 'PRECISE' : 'APPROXIMATE',
            source: 'BROWSER_GEOLOCATION',
            provider: 'browser_geolocation',
            cityRegionLabel: null,
          })
        );
      },
      (err) => {
        const errorCode: OnDemandLocationErrorCode =
          err.code === 1
            ? 'PERMISSION_DENIED'
            : err.code === 3
              ? 'TIMEOUT'
              : 'UNAVAILABLE';
        const errorMessage =
          err.code === 1
            ? 'Izin lokasi ditolak di browser/perangkat.'
            : err.code === 3
              ? 'Waktu pencarian sinyal lokasi perangkat habis (timeout).'
              : 'Posisi perangkat tidak tersedia saat ini (GPS mati atau tidak ada sinyal).';
        resolve({
          ok: false,
          source: 'NONE',
          precisionLevel: 'NONE',
          errorCode,
          errorMessage,
          timestampMs: Date.now(),
        });
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: bounded,
      }
    );
  });
}

export async function syncOptInDeviceLocationToBackend(
  fix: OnDemandLocationFix,
  optInEnabled: boolean
): Promise<void> {
  if (!optInEnabled) {
    setNativeLocationOptIn(false);
    await controlApiClient.updateDeviceContext({
      locationOptInEnabled: false,
      locationPermissionGranted: false,
      locationLabel: 'Lokasi tidak tersedia',
      source: 'NONE',
    });
    return;
  }

  setNativeLocationOptIn(true);
  await controlApiClient.updateDeviceContext({
    locationOptInEnabled: true,
    locationPermissionGranted: true,
    // Never transmit raw lat/lon coordinates; only sanitized city/region label when available.
    locationLabel: fix.cityRegionLabel || 'Lokasi perangkat aktif (nama kota offline)',
    source: fix.source === 'ANDROID_GPS' ? 'ANDROID_GEOCODER' : 'WEB_PREVIEW',
  });
}

export async function disableLocationOptInAndClear(): Promise<void> {
  setNativeLocationOptIn(false);
  await controlApiClient.updateDeviceContext({
    locationOptInEnabled: false,
    locationPermissionGranted: false,
    locationLabel: 'Lokasi tidak tersedia',
    source: 'NONE',
  });
}
