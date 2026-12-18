import assert from 'node:assert/strict';
import test from 'node:test';
import {
  captureOnDemandDeviceLocation,
  disableLocationOptInAndClear,
  sanitizeCityRegionLabel,
  syncOptInDeviceLocationToBackend,
  validateLocationFix,
  type OnDemandLocationFix,
} from './onDemandLocation.ts';
import { controlApiClient } from './controlApiClient.ts';

test('GPS-FIX-VALIDATION: accepts fresh accurate coordinates and rejects zero, invalid accuracy, or stale cache (>60s)', () => {
  const now = 1_750_000_000_000;

  const valid = validateLocationFix({
    latitude: -5.42945,
    longitude: 105.26251,
    accuracyMeters: 18.4,
    timestampMs: now - 5_000,
    precisionLevel: 'PRECISE',
    source: 'ANDROID_GPS',
    provider: 'fused',
    cityRegionLabel: 'Bandar Lampung, Lampung',
    nowMs: now,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.precisionLevel, 'PRECISE');
    assert.equal(valid.cityRegionLabel, 'Bandar Lampung, Lampung');
    assert.equal(valid.ageMs, 5_000);
  }

  const zeroCoords = validateLocationFix({
    latitude: 0,
    longitude: 0,
    accuracyMeters: 10,
    timestampMs: now,
    nowMs: now,
  });
  assert.equal(zeroCoords.ok, false);
  if (!zeroCoords.ok) assert.equal(zeroCoords.errorCode, 'INVALID_COORDINATES');

  const stale = validateLocationFix({
    latitude: -6.2,
    longitude: 106.8,
    accuracyMeters: 15,
    timestampMs: now - 90_000,
    nowMs: now,
  });
  assert.equal(stale.ok, false);
  if (!stale.ok) assert.equal(stale.errorCode, 'STALE_LOCATION');

  const lowAcc = validateLocationFix({
    latitude: -6.2,
    longitude: 106.8,
    accuracyMeters: 5_000,
    timestampMs: now - 1_000,
    nowMs: now,
  });
  assert.equal(lowAcc.ok, false);
  if (!lowAcc.ok) assert.equal(lowAcc.errorCode, 'UNAVAILABLE');
});

test('GPS-PRIVACY: sanitizeCityRegionLabel rejects raw coordinate strings in city labels', () => {
  assert.equal(sanitizeCityRegionLabel('-5.42945, 105.26251'), null);
  assert.equal(sanitizeCityRegionLabel('Bandar Lampung, Lampung'), 'Bandar Lampung, Lampung');
  assert.equal(sanitizeCityRegionLabel('   '), null);
});

test('GPS-BRIDGE-ON-DEMAND: routes native GPS results and honest failures without silent IP fallback', async () => {
  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  try {
    // 1) Successful Android GPS capture
    const winMock: Record<string, unknown> = {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
      __CuyaraCoreSystemBridge: {
        requestOnDemandLocation: () => {
          setTimeout(() => {
            const cb = winMock.__cuyaraOnLocationResult as ((p: Record<string, unknown>) => void) | undefined;
            cb?.({
              ok: true,
              source: 'ANDROID_GPS',
              provider: 'gps',
              precisionLevel: 'PRECISE',
              latitude: -6.175392,
              longitude: 106.827153,
              accuracyMeters: 12,
              timestampMs: Date.now() - 1000,
              cityRegionLabel: 'Jakarta Pusat, DKI Jakarta',
            });
          }, 5);
        },
      },
    };
    (globalThis as Record<string, unknown>).window = winMock;

    const okResult = await captureOnDemandDeviceLocation(5000);
    assert.equal(okResult.ok, true);
    if (okResult.ok) {
      assert.equal(okResult.source, 'ANDROID_GPS');
      assert.equal(okResult.cityRegionLabel, 'Jakarta Pusat, DKI Jakarta');
    }

    // 2) GPS Disabled error propagation
    (winMock.__CuyaraCoreSystemBridge as Record<string, unknown>).requestOnDemandLocation = () => {
      setTimeout(() => {
        const cb = winMock.__cuyaraOnLocationResult as ((p: Record<string, unknown>) => void) | undefined;
        cb?.({
          ok: false,
          source: 'NONE',
          precisionLevel: 'NONE',
          errorCode: 'GPS_DISABLED',
          errorMessage: 'GPS atau layanan lokasi perangkat dalam keadaan nonaktif.',
          timestampMs: Date.now(),
        });
      }, 5);
    };
    const gpsOff = await captureOnDemandDeviceLocation(5000);
    assert.equal(gpsOff.ok, false);
    if (!gpsOff.ok) assert.equal(gpsOff.errorCode, 'GPS_DISABLED');

    // 3) Permanently denied propagation
    (winMock.__CuyaraCoreSystemBridge as Record<string, unknown>).requestOnDemandLocation = () => {
      setTimeout(() => {
        const cb = winMock.__cuyaraOnLocationResult as ((p: Record<string, unknown>) => void) | undefined;
        cb?.({
          ok: false,
          source: 'NONE',
          precisionLevel: 'NONE',
          errorCode: 'PERMANENTLY_DENIED',
          errorMessage: 'Izin lokasi ditolak permanen.',
          timestampMs: Date.now(),
        });
      }, 5);
    };
    const permDenied = await captureOnDemandDeviceLocation(5000);
    assert.equal(permDenied.ok, false);
    if (!permDenied.ok) assert.equal(permDenied.errorCode, 'PERMANENTLY_DENIED');

    // 4) No native bridge and no browser geolocation -> honest UNSUPPORTED (never IP geolocation)
    delete winMock.__CuyaraCoreSystemBridge;
    Object.defineProperty(globalThis, 'navigator', {
      value: {},
      configurable: true,
      writable: true,
    });
    const unsupported = await captureOnDemandDeviceLocation(5000);
    assert.equal(unsupported.ok, false);
    if (!unsupported.ok) assert.equal(unsupported.errorCode, 'UNSUPPORTED');
  } finally {
    if (prevWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = prevWindow;
    if (prevNavDesc) {
      Object.defineProperty(globalThis, 'navigator', prevNavDesc);
    }
  }
});

test('GPS-BACKEND-SYNC: never sends latitude/longitude and clears location when opt-in is OFF', async () => {
  const sentPayloads: Array<Record<string, unknown>> = [];
  const origUpdate = controlApiClient.updateDeviceContext;
  controlApiClient.updateDeviceContext = (async (input: Record<string, unknown>) => {
    sentPayloads.push(input);
    return {
      locationLabel: String(input.locationLabel ?? 'Lokasi tidak tersedia'),
      locationPermissionGranted: Boolean(input.locationPermissionGranted),
      locationOptInEnabled: Boolean(input.locationOptInEnabled),
      source: (input.source as 'ANDROID_GEOCODER' | 'WEB_PREVIEW' | 'NONE') ?? 'NONE',
      updatedAtMs: Date.now(),
    };
  }) as typeof controlApiClient.updateDeviceContext;

  try {
    const fix: OnDemandLocationFix = {
      ok: true,
      source: 'ANDROID_GPS',
      provider: 'gps',
      precisionLevel: 'PRECISE',
      latitude: -6.2,
      longitude: 106.8,
      accuracyMeters: 10,
      timestampMs: Date.now(),
      ageMs: 500,
      cityRegionLabel: 'Jakarta Selatan, DKI Jakarta',
    };

    // Opt-in OFF -> does NOT leak city label or lat/lon
    await syncOptInDeviceLocationToBackend(fix, false);
    assert.equal(sentPayloads[0].locationOptInEnabled, false);
    assert.equal(sentPayloads[0].locationLabel, 'Lokasi tidak tersedia');
    assert.equal('latitude' in sentPayloads[0], false);
    assert.equal('longitude' in sentPayloads[0], false);

    // Opt-in ON -> sends sanitized city label only, NEVER lat/lon
    await syncOptInDeviceLocationToBackend(fix, true);
    assert.equal(sentPayloads[1].locationOptInEnabled, true);
    assert.equal(sentPayloads[1].locationLabel, 'Jakarta Selatan, DKI Jakarta');
    assert.equal('latitude' in sentPayloads[1], false);
    assert.equal('longitude' in sentPayloads[1], false);

    await disableLocationOptInAndClear();
    assert.equal(sentPayloads[2].locationOptInEnabled, false);
    assert.equal(sentPayloads[2].locationLabel, 'Lokasi tidak tersedia');
  } finally {
    controlApiClient.updateDeviceContext = origUpdate;
  }
});
