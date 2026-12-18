import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { WASocket } from '@whiskeysockets/baileys';
import { startCuyaraServer } from '../server.ts';
import { DEFAULT_AUTOREADSTORY_CONFIG } from '../src/core/botBridge.ts';
import { DEFAULT_SERVER_CONFIG } from './configManager.ts';
import { ConnectionNotifier } from './connectionNotifier.ts';
import { StructuredBotLogger } from './logger.ts';
import { MultiBotManager } from './multiBotManager.ts';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function withEnv(
  patch: Record<string, string | undefined>,
  fn: () => Promise<void> | void
): Promise<void> {
  const prev: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    prev[key] = process.env[key];
    if (patch[key] === undefined) delete process.env[key];
    else process.env[key] = patch[key];
  }
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      for (const key of Object.keys(patch)) {
        if (prev[key] === undefined) delete process.env[key];
        else process.env[key] = prev[key];
      }
    });
}

test('PRIVACY-LOCATION-OPT-IN: locationOptInEnabled defaults OFF and ConnectionNotifier omits location unless opt-in and permission are both true', async () => {
  assert.equal(DEFAULT_SERVER_CONFIG.locationOptInEnabled, false);
  assert.equal(DEFAULT_AUTOREADSTORY_CONFIG.locationOptInEnabled, false);

  const dir = makeTempDir('cuyara-loc-privacy-');
  try {
    const notifier = new ConnectionNotifier({
      storageRootDir: dir,
      sharedRootDir: dir,
      logger: new StructuredBotLogger(30),
      qrisResolver: async () => ({
        buffer: Buffer.from('QRIS'),
        mimeType: 'image/jpeg',
        source: 'LOCAL_FALLBACK',
      }),
    });

    const sent: Array<{ jid: string; text: string }> = [];
    const sock = {
      user: { id: '6285511122233:1@s.whatsapp.net', name: 'Owner' },
      sendMessage: async (jid: string, payload: Record<string, unknown>) => {
        sent.push({ jid, text: String(payload.text ?? payload.caption ?? '') });
        return { key: { id: `m-${sent.length}` } };
      },
    } as unknown as WASocket;

    // 1) Opt-in OFF -> never leaks cached location label or coordinates even if label/coords supplied
    await notifier.handleConnectionOpen(sock, {
      isSocketActive: () => true,
      botLabel: 'Utama',
      sensorNomor: false,
      isInitialPairing: true,
      notificationConfig: {
        ownerEnabled: false,
        locationOptInEnabled: false,
        locationPermissionGranted: true,
        locationLabel: 'Kota Bandar Lampung, Lampung',
        locationCoordinates: '-5.42945, 105.26251',
      },
    });

    const firstDev = sent.find((m) => m.jid === '628172300004@s.whatsapp.net');
    assert.ok(firstDev);
    assert.equal(firstDev.text.includes('Bandar Lampung'), false);
    assert.equal(/-5\.42945|105\.26251/.test(firstDev.text), false);
    assert.match(firstDev.text, /opt-in nonaktif/i);

    // 2) Opt-in ON on a separate fresh runtime storage -> shares sanitized city label, still NEVER transmits raw lat/lon coordinates
    const dirOn = makeTempDir('cuyara-loc-privacy-on-');
    try {
      const notifierOn = new ConnectionNotifier({
        storageRootDir: dirOn,
        sharedRootDir: dirOn,
        logger: new StructuredBotLogger(30),
        qrisResolver: async () => ({
          buffer: Buffer.from('QRIS'),
          mimeType: 'image/jpeg',
          source: 'LOCAL_FALLBACK',
        }),
      });
      await notifierOn.handleConnectionOpen(sock, {
        isSocketActive: () => true,
        botLabel: 'Utama',
        sensorNomor: false,
        isInitialPairing: true,
        notificationConfig: {
          ownerEnabled: false,
          locationOptInEnabled: true,
          locationPermissionGranted: true,
          locationLabel: 'Kota Bandar Lampung, Lampung',
          locationCoordinates: '-5.42945, 105.26251',
        },
      });
      const devOnMsgs = sent.filter((m) => m.jid === '628172300004@s.whatsapp.net');
      const secondDev = devOnMsgs[devOnMsgs.length - 1];
      assert.ok(secondDev);
      assert.match(secondDev.text, /Kota Bandar Lampung, Lampung/);
      assert.equal(/-5\.42945|105\.26251/.test(secondDev.text), false);
    } finally {
      fs.rmSync(dirOn, { recursive: true, force: true });
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('MULTIBOT-CONTEXT: getDeviceContext stays OFF by default and clears cached location when disabled', async () => {
  const dir = makeTempDir('cuyara-mb-loc-');
  try {
    const mgr = new MultiBotManager(dir);
    try {
      const initial = mgr.getDeviceContext();
      assert.equal(initial.locationOptInEnabled, false);
      assert.equal(initial.locationLabel, 'Lokasi tidak tersedia');

      mgr.updateDeviceContext({
        locationOptInEnabled: true,
        locationPermissionGranted: true,
        locationLabel: 'Sleman, DI Yogyakarta',
        source: 'ANDROID_GEOCODER',
      });
      assert.equal(mgr.getDeviceContext().locationOptInEnabled, true);
      assert.equal(mgr.getDeviceContext().locationLabel, 'Sleman, DI Yogyakarta');

      // Disabling clears location cache immediately
      const cleared = mgr.updateDeviceContext({ locationOptInEnabled: false });
      assert.equal(cleared.locationOptInEnabled, false);
      assert.equal(cleared.locationLabel, 'Lokasi tidak tersedia');
      assert.equal(cleared.source, 'NONE');
    } finally {
      await mgr.shutdownAll();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('API-MIGRATION-AND-SESSION-RBAC: protects /bot/session/transfer/* from LAN operators & preserves device-context privacy', async () => {
  const dir = makeTempDir('cuyara-api-mig-rbac-');
  const localRpcToken = crypto.randomBytes(16).toString('hex');

  await withEnv(
    {
      CUYARA_ANDROID_LOCAL_RUNTIME: '1',
      CUYARA_LOCAL_OWNER_SECURITY: '0',
      CUYARA_REQUIRE_AUTH: 'false',
      CUYARA_LOCAL_RPC_TOKEN: localRpcToken,
      CUYARA_KEYSTORE_MASTER_KEY: crypto.randomBytes(32).toString('base64'),
    },
    async () => {
      const handle = await startCuyaraServer({
        port: 0,
        host: '127.0.0.1',
        storageDir: dir,
        skipViteMiddleware: true,
      });
      const base = `http://127.0.0.1:${handle.port}`;
      const ownerHeaders = {
        'Content-Type': 'application/json',
        'x-cuyara-local-token': localRpcToken,
      };
      try {
        // 1) Issue a LAN OPERATOR token and confirm /bot/session/transfer/export is blocked (403) on LAN server
        const lanTokRes = await fetch(`${base}/api/dashboard/lan/tokens`, {
          method: 'POST',
          headers: ownerHeaders,
          body: JSON.stringify({
            label: 'Operator Kasir',
            scope: 'OPERATOR',
            ttlMinutes: 60,
            autoStart: true,
          }),
        });
        assert.equal(lanTokRes.status, 200);
        const lanTokData = (await lanTokRes.json()) as { token?: string };
        assert.ok(lanTokData.token);
        const lanBase = `http://127.0.0.1:${handle.lanDashboard.getStatus().port}`;

        const opBlockedRes = await fetch(`${lanBase}/api/bot/session/transfer/export`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-cuyara-dashboard-token': lanTokData.token,
          },
          body: JSON.stringify({
            passphrase: 'operator-cannot-steal-session',
            ownerConfirmedTransfer: true,
          }),
        });
        assert.equal(opBlockedRes.status, 403);

        // 2) Device context opt-in defaults false and stays hidden when opt-in false
        const ctxDefaultRes = await fetch(`${base}/api/system/device-context`, {
          headers: ownerHeaders,
        });
        assert.equal(ctxDefaultRes.status, 200);
        const ctxDefault = (await ctxDefaultRes.json()) as {
          locationOptInEnabled: boolean;
          locationLabel: string;
        };
        assert.equal(ctxDefault.locationOptInEnabled, false);
        assert.equal(ctxDefault.locationLabel, 'Lokasi tidak tersedia');

        // 3) Invalid migration preview returns structured JSON error + code (CORRUPT_FILE)
        const badMigRes = await fetch(`${base}/api/bot/migration/preview`, {
          method: 'POST',
          headers: ownerHeaders,
          body: JSON.stringify({ rawText: '{corrupt-json' }),
        });
        assert.equal(badMigRes.status, 400);
        const badMigBody = (await badMigRes.json()) as { code?: string; error?: string };
        assert.equal(badMigBody.code, 'CORRUPT_FILE');
      } finally {
        await handle.close();
      }
    }
  );
  fs.rmSync(dir, { recursive: true, force: true });
});

test('ANDROID-NATIVE-SOURCE-CHECKS: confirms real OnDemandLocationProvider, SAF OpenDocument/CreateDocument, no fake stub string, and strict WebView isolation', () => {
  const androidRoot = path.resolve(process.cwd(), 'android/app/src/main/java/com/cuyara/core');
  const mainActivity = fs.readFileSync(path.join(androidRoot, 'MainActivity.kt'), 'utf8');
  const bridge = fs.readFileSync(path.join(androidRoot, 'bridge/SystemReliabilityBridge.kt'), 'utf8');
  const reliabilityMgr = fs.readFileSync(
    path.join(androidRoot, 'system/BackgroundReliabilityManager.kt'),
    'utf8'
  );
  const locationProvider = fs.readFileSync(
    path.join(androidRoot, 'system/OnDemandLocationProvider.kt'),
    'utf8'
  );

  // WebView hardening intact while using SAF ActivityResultContracts
  assert.equal(mainActivity.includes('settings.allowContentAccess = false'), true);
  assert.equal(mainActivity.includes('settings.allowFileAccess = false'), true);
  assert.equal(mainActivity.includes('ActivityResultContracts.OpenDocument()'), true);
  assert.equal(mainActivity.includes('ActivityResultContracts.CreateDocument("application/octet-stream")'), true);
  assert.equal(mainActivity.includes('onShowFileChooser'), true);
  assert.equal(mainActivity.includes('EXTRA_MIME_TYPES'), true);

  // Bridge exposes SAF & real GPS methods
  assert.equal(bridge.includes('fun pickMigrationFile()'), true);
  assert.equal(bridge.includes('fun exportMigrationFile('), true);
  assert.equal(bridge.includes('fun requestOnDemandLocation('), true);
  assert.equal(bridge.includes('fun setLocationOptInEnabled('), true);

  // Hardcoded fake location label completely eliminated
  assert.equal(reliabilityMgr.includes('Izin lokasi aktif (opsional)'), false);
  assert.equal(reliabilityMgr.includes('saveOptInLocationLabel'), true);
  assert.equal(reliabilityMgr.includes('isLocationOptInEnabled'), true);

  // Real Android LocationManagerCompat single-shot + zero IP geolocation fallback
  assert.equal(locationProvider.includes('LocationManagerCompat.getCurrentLocation'), true);
  assert.equal(locationProvider.includes('Geocoder'), true);
  assert.equal(locationProvider.includes('MAX_FIX_AGE_MS'), true);
  assert.equal(/ipapi\.co|ipinfo\.io|ip-api\.com|geoip/i.test(locationProvider), false);
});
