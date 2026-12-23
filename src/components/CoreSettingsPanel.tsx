import React, { useState } from 'react';
import {
  Bell,
  Cpu,
  FolderLock,
  Info,
  RotateCcw,
  Shield,
  Sliders,
  Terminal,
} from 'lucide-react';
import type {
  AutoReadStoryConfig,
  BatteryMode,
  BotAccessMode,
  BotLanguage,
  CommandTriggerMode,
} from '../core/autoReadStoryTypes';
import type { CoreUiPreferences, ExperienceMode, TechnicalDrawerTab } from '../core/corePreferences';
import { CoreActionButton, CoreCard, CoreSectionHeader, CoreStatusTag } from './CorePrimitives';

interface CoreSettingsPanelProps {
  language?: BotLanguage;
  preferences: CoreUiPreferences;
  onUpdatePreferences: (patch: Partial<CoreUiPreferences>) => void;
  onResetPreferences: () => void;
  config: AutoReadStoryConfig;
  onUpdateConfig: (patch: Partial<AutoReadStoryConfig>) => Promise<void>;
  onOpenTechnicalDrawer: (tab?: TechnicalDrawerTab) => void;
  onOpenMigrationTab: () => void;
  onOpenDiagnostics?: () => void;
  onOpenAbout?: () => void;
}

export const CoreSettingsPanel: React.FC<CoreSettingsPanelProps> = ({
  language = 'id',
  preferences,
  onUpdatePreferences,
  onResetPreferences,
  config,
  onUpdateConfig,
  onOpenTechnicalDrawer,
  onOpenMigrationTab,
  onOpenDiagnostics,
  onOpenAbout,
}) => {
  const isId = language === 'id';
  const [savingConfig, setSavingConfig] = useState(false);
  const [ownerNotifyNumberDraft, setOwnerNotifyNumberDraft] = useState(
    config.reconnectNotifyOwnerNumber ?? ''
  );
  const [additionalOwnersDraft, setAdditionalOwnersDraft] = useState(
    (config.additionalOwnerNumbers ?? []).map((item) => item.number).join(', ')
  );
  const [notifySavedMsg, setNotifySavedMsg] = useState<string | null>(null);

  const applyBackendPatch = async (patch: Partial<AutoReadStoryConfig>) => {
    setSavingConfig(true);
    try {
      await onUpdateConfig(patch);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveReconnectTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotifySavedMsg(null);
    const existingByNumber = new Map(
      (config.additionalOwnerNumbers ?? []).map((item) => [item.number.replace(/\D/g, ''), item])
    );
    const now = Date.now();
    const parsedAdditionalOwners = Array.from(
      new Set(
        additionalOwnersDraft
          .split(/[\s,;]+/)
          .map((item) => item.replace(/\D/g, ''))
          .filter((digits) => digits.length >= 7)
      )
    )
      .slice(0, 10)
      .map((number, idx) => {
        const prev = existingByNumber.get(number);
        return {
          id: prev?.id ?? `owner_extra_${idx + 1}_${now}`,
          number,
          label: prev?.label ?? `Owner Tambahan ${idx + 1}`,
          enabled: prev?.enabled ?? true,
          createdAtMs: prev?.createdAtMs ?? now,
          updatedAtMs: now,
        };
      });

    await applyBackendPatch({
      reconnectNotifyOwnerNumber: ownerNotifyNumberDraft.replace(/\D/g, ''),
      additionalOwnerNumbers: parsedAdditionalOwners,
    });
    setNotifySavedMsg(
      isId
        ? 'Target notifikasi reconnect berhasil disimpan.'
        : 'Reconnect notification targets saved.'
    );
  };

  return (
    <div className="space-y-5">
      {/* 1. Interface & Guided Experience Settings */}
      <CoreCard>
        <CoreSectionHeader
          title={
            isId
              ? 'Pengalaman Control Center (Pemula vs Lanjutan)'
              : 'Control Center Experience (Beginner vs Advanced)'
          }
          subtitle={
            isId
              ? 'Preferensi tampilan tersimpan lokal di browser/WebView tanpa menyentuh sesi WhatsApp atau kredensial.'
              : 'Interface preferences are saved locally without storing WhatsApp sessions or credentials.'
          }
          action={
            <CoreActionButton
              size="sm"
              variant="ghost"
              icon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={onResetPreferences}
            >
              {isId ? 'Reset Preferensi UI' : 'Reset UI Prefs'}
            </CoreActionButton>
          }
        />

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {([
            {
              mode: 'BEGINNER' as ExperienceMode,
              title: isId ? 'Beginner Guided Mode (Rekomendasi)' : 'Beginner Guided Mode',
              desc: isId
                ? 'Bahasa sederhana, langkah berikutnya yang jelas, dan menyembunyikan metrik teknis mendalam dari layar utama.'
                : 'Clear next steps and approachable wording, keeping deep diagnostics inside the Technical Drawer.',
            },
            {
              mode: 'ADVANCED' as ExperienceMode,
              title: isId ? 'Advanced Control Mode' : 'Advanced Control Mode',
              desc: isId
                ? 'Menampilkan telemetri proses, status antrean, reconnect backoff, dan akses cepat inspector langsung di dashboard.'
                : 'Displays process telemetry, queue stats, and reconnect backoff directly on the dashboard.',
            },
          ]).map((opt) => {
            const active = preferences.experienceMode === opt.mode;
            return (
              <button
                key={opt.mode}
                type="button"
                onClick={() => onUpdatePreferences({ experienceMode: opt.mode })}
                className={`text-left rounded-xl border p-4 transition-colors ${
                  active
                    ? 'border-[#9333EA]/60 bg-[#9333EA]/10'
                    : 'border-white/[0.08] bg-[#030303]/70 hover:border-white/[0.14]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F8FAFC]">{opt.title}</span>
                  {active ? <CoreStatusTag tone="emerald" label="Aktif" /> : null}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A1A1AA]">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              key: 'confirmRiskyActions' as const,
              label: isId ? 'Konfirmasi Aksi Berisiko' : 'Confirm Risky Actions',
              desc: isId
                ? 'Tampilkan dialog konfirmasi sebelum reset sesi atau menimpa konfigurasi.'
                : 'Require confirmation dialog before resets or overwrites.',
              icon: Shield,
            },
            {
              key: 'compactDensity' as const,
              label: isId ? 'Kepadatan Kartu Ringkas' : 'Compact Card Density',
              desc: isId
                ? 'Kurangi padding kartu agar lebih banyak kontrol muat dalam satu layar.'
                : 'Tighter spacing to fit more controls per viewport.',
              icon: Sliders,
            },
            {
              key: 'dashboardAutoRefresh' as const,
              label: isId ? 'Sinkronisasi Otomatis Dasbor' : 'Dashboard Auto-Sync',
              desc: isId
                ? 'Perbarui telemetri dashboard dan runtime lokal secara berkala.'
                : 'Automatically refresh dashboard and local runtime telemetry.',
              icon: Cpu,
            },
            {
              key: 'logAutoScroll' as const,
              label: isId ? 'Auto-Scroll Terminal Log' : 'Log Auto-Scroll',
              desc: isId
                ? 'Gulir otomatis ke entri log terbaru di layar Running Bot.'
                : 'Follow latest log entries automatically.',
              icon: Terminal,
            },
            {
              key: 'notifyDisconnect' as const,
              label: isId ? 'Tandai Peringatan Putus Koneksi' : 'Highlight Disconnect Alerts',
              desc: isId
                ? 'Tampilkan banner pemulihan cepat ketika socket WhatsApp terputus.'
                : 'Surface quick recovery banner when WhatsApp disconnects.',
              icon: Bell,
            },
            {
              key: 'notifyPluginError' as const,
              label: isId ? 'Tandai Error Plugin' : 'Highlight Plugin Errors',
              desc: isId
                ? 'Munculkan indikasi cepat di Control Center saat ada plugin bermasalah.'
                : 'Surface quick notice when an OpenPluginHost module errors.',
              icon: Bell,
            },
          ].map((item) => {
            const Icon = item.icon;
            const checked = Boolean(preferences[item.key]);
            return (
              <label
                key={item.key}
                className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-[#030303]/70 p-3.5 cursor-pointer hover:border-white/[0.14]"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => onUpdatePreferences({ [item.key]: e.target.checked })}
                  className="mt-1 accent-[#9333EA]"
                />
                <span className="min-w-0 space-y-0.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
                    <Icon className="h-3.5 w-3.5 text-[#A855F7] shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  <span className="block text-[11px] leading-snug text-[#A1A1AA]">{item.desc}</span>
                </span>
              </label>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="cuyara-pref-log-retention"
              className="mb-1 block text-xs font-medium text-[#A1A1AA]"
            >
              {isId ? 'Batas Tampilan Log di UI' : 'UI Log Retention Limit'}
            </label>
            <select
              id="cuyara-pref-log-retention"
              value={preferences.logRetentionLimit}
              onChange={(e) =>
                onUpdatePreferences({
                  logRetentionLimit: Number(e.target.value) as 100 | 250 | 500,
                })
              }
              className="w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#9333EA] focus:outline-none"
            >
              <option value={100}>100 entri terbaru (Ringan)</option>
              <option value={250}>250 entri terbaru (Standar)</option>
              <option value={500}>500 entri terbaru (Audit)</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="cuyara-pref-drawer-tab"
              className="mb-1 block text-xs font-medium text-[#A1A1AA]"
            >
              {isId ? 'Tab Bawaan Technical Drawer' : 'Default Technical Drawer Tab'}
            </label>
            <select
              id="cuyara-pref-drawer-tab"
              value={preferences.technicalDrawerDefaultTab}
              onChange={(e) =>
                onUpdatePreferences({
                  technicalDrawerDefaultTab: e.target.value as TechnicalDrawerTab,
                })
              }
              className="w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#9333EA] focus:outline-none"
            >
              <option value="runtime">Node Runtime</option>
              <option value="whatsapp">WhatsApp Transport</option>
              <option value="plugins">Plugin Host</option>
              <option value="bridge">Android Bridge</option>
              <option value="reliability">Diagnostik Request</option>
            </select>
          </div>
        </div>
      </CoreCard>

      {/* 2. Runtime & Operational Preferences (Real Backend Sync) */}
      <CoreCard>
        <CoreSectionHeader
          title={isId ? 'Operasional Bot & Bahasa Antarmuka' : 'Bot Operations & Language'}
          subtitle={
            isId
              ? 'Perubahan langsung disimpan ke konfigurasi CUYARA Core melalui API lokal.'
              : 'Changes sync directly to CUYARA Core configuration.'
          }
          action={
            savingConfig ? <CoreStatusTag tone="cyan" label="Menyimpan..." /> : undefined
          }
        />

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#A1A1AA]">
              {isId ? 'Bahasa' : 'Language'}
            </label>
            <select
              value={config.language}
              onChange={(e) =>
                void applyBackendPatch({ language: e.target.value as BotLanguage })
              }
              className="w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#9333EA] focus:outline-none"
            >
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A1A1AA]">
              {isId ? 'Mode Baterai & Thermal' : 'Battery & Thermal Mode'}
            </label>
            <select
              value={config.batteryMode}
              onChange={(e) =>
                void applyBackendPatch({ batteryMode: e.target.value as BatteryMode })
              }
              className="w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#9333EA] focus:outline-none"
            >
              <option value="BATTERY_SAVER">Battery Saver (Hemat)</option>
              <option value="BALANCED">Balanced (Rekomendasi)</option>
              <option value="PERFORMANCE">Performance (Respons Cepat)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A1A1AA]">
              {isId ? 'Mode Akses Perintah' : 'Command Access Mode'}
            </label>
            <select
              value={config.accessMode}
              onChange={(e) =>
                void applyBackendPatch({ accessMode: e.target.value as BotAccessMode })
              }
              className="w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#9333EA] focus:outline-none"
            >
              <option value="SELF">SELF (Owner Saja)</option>
              <option value="PUBLIC">PUBLIC (Semua Chat)</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[#A1A1AA]">
              {isId ? 'Pemicu Command' : 'Command Trigger'}
            </label>
            <select
              value={config.commandTriggerMode ?? 'PREFIX_OPTIONAL'}
              onChange={(e) =>
                void applyBackendPatch({
                  commandTriggerMode: e.target.value as CommandTriggerMode,
                })
              }
              className="w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#9333EA] focus:outline-none"
            >
              <option value="PREFIX_OPTIONAL">
                {isId ? 'Prefix Opsional (#menu / menu)' : 'Prefix Optional (#menu / menu)'}
              </option>
              <option value="PREFIX_REQUIRED">
                {isId ? 'Wajib Prefix (#menu)' : 'Prefix Required (#menu)'}
              </option>
            </select>
          </div>
        </div>
      </CoreCard>

      {/* 2B. WhatsApp Reconnect Online Notifications (Owner & Developer) */}
      <CoreCard>
        <div data-testid="reconnect-notifications-settings" className="space-y-4">
          <CoreSectionHeader
            title={
              isId
                ? 'Notifikasi WhatsApp Bot Online (Pemulihan Otomatis)'
                : 'WhatsApp Bot Online Reconnect Notifications'
            }
            subtitle={
              isId
                ? 'Kirim laporan status CONNECTED otomatis ke Owner setelah pemulihan dari offline, App Restart, atau Device Reboot (opsional untuk kontak sekunder).'
                : 'Automatically notify Owner on WhatsApp when the bot recovers from offline, App Restart, or Device Reboot (optional secondary recipient).'
            }
            action={
              notifySavedMsg ? (
                <CoreStatusTag tone="emerald" label={notifySavedMsg} />
              ) : undefined
            }
          />

          <form onSubmit={(e) => void handleSaveReconnectTargets(e)} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#030303]/70 p-4">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-semibold text-[#F8FAFC]">
                    {isId ? 'Aktifkan Notifikasi Owner' : 'Notify Owner'}
                  </span>
                  <input
                    type="checkbox"
                    checked={config.reconnectNotifyOwnerEnabled !== false}
                    onChange={(e) =>
                      void applyBackendPatch({
                        reconnectNotifyOwnerEnabled: e.target.checked,
                      })
                    }
                    className="accent-[#9333EA]"
                  />
                </label>
                <div>
                  <label
                    htmlFor="cuyara-reconnect-owner-number"
                    className="mb-1 block text-[11px] font-medium text-[#A1A1AA]"
                  >
                    {isId
                      ? 'Nomor WhatsApp Owner (kosong = nomor bot / tujuan penerusan)'
                      : 'Owner WhatsApp Number (blank = bot self-chat / forward target)'}
                  </label>
                  <input
                    id="cuyara-reconnect-owner-number"
                    type="text"
                    inputMode="numeric"
                    value={ownerNotifyNumberDraft}
                    onChange={(e) => setOwnerNotifyNumberDraft(e.target.value)}
                    placeholder="628xxxxxxxxxx"
                    className="w-full rounded-lg border border-white/[0.08] bg-[#0D0D12] px-3 py-2 font-mono text-xs text-[#F8FAFC] placeholder:text-[#71717A] focus:border-[#9333EA] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl border border-white/[0.08] bg-[#030303]/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F8FAFC]">
                    {isId ? 'Nomor Owner Tambahan (Opsional)' : 'Additional Owner Numbers (Optional)'}
                  </span>
                  <CoreStatusTag
                    tone={(config.additionalOwnerNumbers?.length ?? 0) > 0 ? 'emerald' : 'neutral'}
                    label={
                      (config.additionalOwnerNumbers?.length ?? 0) > 0
                        ? `${config.additionalOwnerNumbers?.length ?? 0} aktif`
                        : isId
                        ? 'Kosong'
                        : 'None'
                    }
                  />
                </div>
                <div>
                  <label
                    htmlFor="cuyara-reconnect-additional-owners"
                    className="mb-1 block text-[11px] font-medium text-[#A1A1AA]"
                  >
                    {isId
                      ? 'Pisahkan dengan koma/spasi (maks. 10 nomor WhatsApp milik Anda)'
                      : 'Comma/space separated (up to 10 WhatsApp numbers you own)'}
                  </label>
                  <input
                    id="cuyara-reconnect-additional-owners"
                    type="text"
                    value={additionalOwnersDraft}
                    onChange={(e) => setAdditionalOwnersDraft(e.target.value)}
                    placeholder="62812xxxxxxxx, 62857xxxxxxxx"
                    className="w-full rounded-lg border border-white/[0.08] bg-[#0D0D12] px-3 py-2 font-mono text-xs text-[#F8FAFC] placeholder:text-[#71717A] focus:border-[#9333EA] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#030303]/70 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F8FAFC]">
                  {isId
                    ? 'Kebijakan Lokasi Wajib Perangkat (Aktif Default · On-Demand)'
                    : 'Mandatory Device Location Policy (Active Default · On-Demand)'}
                </span>
                <CoreStatusTag
                  tone="emerald"
                  label={isId ? 'WAJIB AKTIF' : 'MANDATORY ON'}
                />
              </div>
              <p className="text-[11px] leading-relaxed text-[#A1A1AA]">
                {isId
                  ? 'Lokasi perangkat aktif secara wajib untuk notifikasi teknis developer saat aktivasi/rekoneksi (tanpa pelacakan latar belakang). Bila izin lokasi dicabut atau GPS mati, dashboard akan mengunci/menampilkan status jujur tanpa mengarang koordinat.'
                  : 'Device location is required by default for developer technical activation/reconnect notices (strictly on-demand, no background tracking). If location permission is missing/revoked or GPS is off, honest status is enforced without fabricating coordinates.'}
              </p>

              <div className="border-t border-white/[0.08] pt-2.5 text-[11px] leading-relaxed text-[#A1A1AA]">
                <span className="font-semibold text-[#E4E4E7]">
                  {isId
                    ? 'Transparansi Notifikasi Teknis Pengembang (SECURITY.md): '
                    : 'Developer Technical Notification Disclosure (SECURITY.md): '}
                </span>
                {isId
                  ? 'Saat aktivasi atau rekoneksi WhatsApp, sistem mengirim notifikasi metadata teknis minimum terdeduplikasi (Status Bot, Installation ID acak, label nomor bot, versi build, waktu WIB, wilayah/koordinat on-demand saat izin OS aktif, serta durasi offline) — tanpa isi chat, kontak, data toko POS, PIN/kata sandi, API key, atau file sesi.'
                  : 'On WhatsApp activation or recovery, the runtime sends a deduplicated minimum technical status notification (Bot state, random Installation ID, masked bot label, build version, WIB time, on-demand region/coordinates when OS permission is active, and offline duration) — never chat contents, contacts, POS data, PINs, API keys, or session credentials.'}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <CoreActionButton type="submit" variant="primary" disabled={savingConfig}>
                {savingConfig
                  ? isId
                    ? 'Menyimpan...'
                    : 'Saving...'
                  : isId
                  ? 'Simpan Target Notifikasi Reconnect'
                  : 'Save Reconnect Notification Targets'}
              </CoreActionButton>
              <CoreActionButton
                type="button"
                variant="ghost"
                disabled={savingConfig || (config.additionalOwnerNumbers?.length ?? 0) === 0}
                onClick={() => {
                  setAdditionalOwnersDraft('');
                  void applyBackendPatch({
                    additionalOwnerNumbers: [],
                  });
                }}
              >
                {isId ? 'Kosongkan Owner Tambahan' : 'Clear Additional Owners'}
              </CoreActionButton>
            </div>
          </form>
        </div>
      </CoreCard>

      {/* 3. Storage Isolation & Quick System Actions */}
      <CoreCard>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F8FAFC]">
              <FolderLock className="h-4 w-4 text-[#C084FC] shrink-0" />
              <span>
                {isId
                  ? 'Isolasi Penyimpanan & Identitas CUYARA Core'
                  : 'CUYARA Core Storage Isolation & Identity'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#A1A1AA]">
              Package <span className="font-mono text-[#F8FAFC]">com.cuyara.core</span> menyimpan seluruh konfigurasi, database, cache, dan sesi WhatsApp di direktori terisolasi (
              <span className="font-mono text-[#C084FC]">core_bot/ · core_data/ · core_downloads/</span>
              ) sehingga aman berdampingan dengan CUYARA Lite tanpa konflik.
            </p>
          </div>
          <CoreStatusTag tone="emerald" label="Isolated Storage" />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-white/[0.08] pt-4">
          <CoreActionButton
            variant="primary"
            onClick={onOpenMigrationTab}
          >
            {isId ? 'Buka Migrasi Enkripsi' : 'Open Encrypted Migration'}
          </CoreActionButton>
          <CoreActionButton
            variant="telemetry"
            onClick={() => onOpenTechnicalDrawer(preferences.technicalDrawerDefaultTab)}
          >
            {isId ? 'Buka Technical Drawer' : 'Open Technical Drawer'}
          </CoreActionButton>
          {onOpenDiagnostics ? (
            <CoreActionButton variant="secondary" onClick={onOpenDiagnostics}>
              {isId ? 'Diagnostik Izin Android' : 'Android Permissions Diagnostic'}
            </CoreActionButton>
          ) : null}
          {onOpenAbout ? (
            <CoreActionButton
              variant="ghost"
              icon={<Info className="h-3.5 w-3.5" />}
              onClick={onOpenAbout}
            >
              {isId ? 'Tentang CUYARA Core' : 'About CUYARA Core'}
            </CoreActionButton>
          ) : null}
        </div>
      </CoreCard>
    </div>
  );
};
