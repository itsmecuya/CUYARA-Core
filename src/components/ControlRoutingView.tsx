import React, { useCallback, useEffect, useState } from 'react';
import type {
  BotLanguage,
  BotRuntimeInfo,
  ContactMonitorEntry,
  ForwardingRule,
  ForwardingSnapshot,
  ForwardTargetEndpoint,
  ForwardTargetMode,
  KeywordAlertRule,
  PriorityContactEntry,
  SyncedContact,
} from '../core/autoReadStoryTypes';
import { controlApiClient } from '../core/controlApiClient';
import { formatPhoneWithSensor } from '../core/botBridge';
import type { GroupDirectoryEntry } from '../core/groupIdentity';
import { formatIndonesianTimeOnly } from '../core/timeFormat';
import { ConfirmActionModal } from './ConfirmActionModal';
import { PrivateChatForwarderPanel } from './PrivateChatForwarderPanel';
import {
  BellRing,
  CheckCircle2,
  Eye,
  Forward,
  GitBranch,
  Loader2,
  Pencil,
  RotateCw,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';

interface ControlRoutingViewProps {
  language: BotLanguage;
  isMock: boolean;
  sensorNomor: boolean;
  contacts: SyncedContact[];
  botInfo?: BotRuntimeInfo;
  onSyncConfigState: () => Promise<void>;
}

type RoutingTab = 'priority' | 'forwarding' | 'private-chat' | 'alerts';

type PendingConfirmAction =
  | { kind: 'priority'; phoneNumber: string; label: string }
  | { kind: 'rule'; id: string; label: string }
  | { kind: 'alert'; id: string; label: string }
  | { kind: 'monitor'; phoneNumber: string; label: string };

export const ControlRoutingView: React.FC<ControlRoutingViewProps> = ({
  language,
  isMock,
  sensorNomor,
  contacts,
  botInfo,
  onSyncConfigState,
}) => {
  const [tab, setTab] = useState<RoutingTab>('priority');
  const [priorities, setPriorities] = useState<PriorityContactEntry[]>([]);
  const [forwarding, setForwarding] = useState<ForwardingSnapshot | null>(null);
  const [alerts, setAlerts] = useState<KeywordAlertRule[]>([]);
  const [monitors, setMonitors] = useState<ContactMonitorEntry[]>([]);
  const [joinedGroups, setJoinedGroups] = useState<GroupDirectoryEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(() => !isMock);
  const [mutating, setMutating] = useState<boolean>(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  // Priority form
  const [prioPhone, setPrioPhone] = useState('');
  const [prioAlias, setPrioAlias] = useState('');
  const [prioChat, setPrioChat] = useState(true);
  const [prioStory, setPrioStory] = useState(true);
  const [prioAntiDelete, setPrioAntiDelete] = useState(true);
  const [prioAntiEdit, setPrioAntiEdit] = useState(true);
  const [prioMediaOnly, setPrioMediaOnly] = useState(false);

  // Forwarding form
  const [defaultMode, setDefaultMode] = useState<ForwardTargetMode>('OWNER');
  const [defaultTargetJid, setDefaultTargetJid] = useState('');
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleScope, setRuleScope] = useState<'PLUGIN' | 'CONTACT' | 'CATEGORY'>('PLUGIN');
  const [ruleKey, setRuleKey] = useState('anti-delete');
  const [ruleMode, setRuleMode] = useState<ForwardTargetMode>('NUMBER');
  const [ruleTargetJid, setRuleTargetJid] = useState('');
  const [ruleExtraTargets, setRuleExtraTargets] = useState<ForwardTargetEndpoint[]>([]);
  const [extraTargetMode, setExtraTargetMode] = useState<ForwardTargetMode>('NUMBER');
  const [extraTargetJid, setExtraTargetJid] = useState('');
  const [extraTargetLabel, setExtraTargetLabel] = useState('');

  // Alerts & Monitor forms
  const [alertKeyword, setAlertKeyword] = useState('');
  const [alertScope, setAlertScope] = useState<'ALL' | 'PERSONAL' | 'GROUP'>('ALL');
  const [alertCaseSensitive, setAlertCaseSensitive] = useState(false);

  const [monPhone, setMonPhone] = useState('');
  const [monLabel, setMonLabel] = useState('');

  const loadAll = useCallback(async () => {
    if (isMock) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const [p, f, a, m, g] = await Promise.all([
        controlApiClient.listPriorityContacts(),
        controlApiClient.getForwardingSnapshot(),
        controlApiClient.listAlerts(),
        controlApiClient.listMonitors(),
        controlApiClient.listJoinedGroups().catch(() => []),
      ]);
      setPriorities(p);
      setForwarding(f);
      setDefaultMode(f.defaultMode);
      setDefaultTargetJid(f.defaultTargetJid);
      setAlerts(a);
      setMonitors(m);
      setJoinedGroups(Array.isArray(g) ? g : []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat data routing.');
    } finally {
      setLoading(false);
    }
  }, [isMock]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSavePriority = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.upsertPriorityContact({
        phoneNumber: prioPhone,
        alias: prioAlias,
        enabled: true,
        forwardPersonalChat: prioChat,
        forwardStory: prioStory,
        forwardAntiDelete: prioAntiDelete,
        forwardAntiEdit: prioAntiEdit,
        mediaOnly: prioMediaOnly,
      });
      setPriorities(next);
      await onSyncConfigState();
      setPrioPhone('');
      setPrioAlias('');
      setNoticeMsg('Kontak prioritas tersimpan dan disinkronkan ke perintah #prioritas.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan kontak prioritas.');
    } finally {
      setMutating(false);
    }
  };

  const handleTogglePriorityFlag = async (
    entry: PriorityContactEntry,
    key: keyof Pick<
      PriorityContactEntry,
      'enabled' | 'forwardPersonalChat' | 'forwardStory' | 'forwardAntiDelete' | 'forwardAntiEdit' | 'mediaOnly'
    >
  ) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.upsertPriorityContact({
        ...entry,
        [key]: !entry[key],
      });
      setPriorities(next);
      await onSyncConfigState();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui opsi kontak prioritas.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeletePriority = async (phoneNumber: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.removePriorityContact(phoneNumber);
      setPriorities(next);
      await onSyncConfigState();
      setNoticeMsg('Kontak prioritas dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus kontak prioritas.');
    } finally {
      setMutating(false);
    }
  };

  const handleSaveDefaultForward = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (defaultMode !== 'OWNER' && !defaultTargetJid.trim()) {
      setErrorMsg(
        defaultMode === 'GROUP'
          ? 'Masukkan JID grup (@g.us) untuk tujuan default.'
          : 'Masukkan nomor WhatsApp tujuan (contoh: 6281234567890).'
      );
      return;
    }
    setMutating(true);
    try {
      const targetPayload = defaultMode === 'OWNER' ? '' : defaultTargetJid.trim();
      const snap = await controlApiClient.setDefaultForwardTarget(defaultMode, targetPayload);
      setForwarding(snap);
      setDefaultMode(snap.defaultMode);
      setDefaultTargetJid(snap.defaultTargetJid);
      await onSyncConfigState();
      setNoticeMsg('Tujuan default (#tujuan) berhasil diperbarui.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan tujuan default.');
    } finally {
      setMutating(false);
    }
  };

  const resetRuleForm = () => {
    setEditingRuleId(null);
    setRuleScope('PLUGIN');
    setRuleKey('anti-delete');
    setRuleMode('NUMBER');
    setRuleTargetJid('');
    setRuleExtraTargets([]);
    setExtraTargetMode('NUMBER');
    setExtraTargetJid('');
    setExtraTargetLabel('');
  };

  const handleEditForwardRule = (rule: ForwardingRule) => {
    setEditingRuleId(rule.id);
    setRuleScope(rule.scope);
    setRuleKey(rule.key);
    setRuleMode(rule.mode);
    setRuleTargetJid(rule.targetJid);
    setRuleExtraTargets(rule.extraTargets ? rule.extraTargets.map((t) => ({ ...t })) : []);
    setErrorMsg(null);
    setNoticeMsg(null);
  };

  const handleAddExtraTarget = () => {
    if (ruleExtraTargets.length >= 6) return;
    if (extraTargetMode !== 'OWNER' && !extraTargetJid.trim()) return;
    setRuleExtraTargets((prev) => [
      ...prev,
      {
        mode: extraTargetMode,
        targetJid: extraTargetMode === 'OWNER' ? '' : extraTargetJid.trim(),
        ...(extraTargetLabel.trim() ? { label: extraTargetLabel.trim() } : {}),
      },
    ]);
    setExtraTargetJid('');
    setExtraTargetLabel('');
  };

  const handleToggleForwardRule = async (rule: ForwardingRule) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const snap = await controlApiClient.upsertForwardingRule({
        id: rule.id,
        scope: rule.scope,
        key: rule.key,
        mode: rule.mode,
        targetJid: rule.targetJid,
        extraTargets: rule.extraTargets,
        enabled: !rule.enabled,
      });
      setForwarding(snap);
      await onSyncConfigState();
      setNoticeMsg(`Aturan [${rule.scope}:${rule.key}] ${!rule.enabled ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status aturan routing.');
    } finally {
      setMutating(false);
    }
  };

  const handleAddForwardRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    if (!ruleKey.trim()) {
      setErrorMsg('Key aturan routing wajib diisi.');
      return;
    }
    if (ruleMode !== 'OWNER' && !ruleTargetJid.trim()) {
      setErrorMsg('Target nomor atau JID grup wajib diisi jika mode bukan OWNER.');
      return;
    }
    setMutating(true);
    try {
      const existing = editingRuleId
        ? forwarding?.rules.find((r) => r.id === editingRuleId)
        : undefined;
      const snap = await controlApiClient.upsertForwardingRule({
        id: editingRuleId ?? undefined,
        scope: ruleScope,
        key: ruleKey.trim(),
        mode: ruleMode,
        targetJid: ruleMode === 'OWNER' ? '' : ruleTargetJid.trim(),
        extraTargets: ruleExtraTargets.length > 0 ? ruleExtraTargets : undefined,
        enabled: existing ? existing.enabled : true,
      });
      setForwarding(snap);
      const wasEditing = Boolean(editingRuleId);
      resetRuleForm();
      await onSyncConfigState();
      setNoticeMsg(
        wasEditing ? 'Aturan routing override berhasil diperbarui.' : 'Aturan routing spesifik ditambahkan.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan aturan routing.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteForwardRule = async (ruleId: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const snap = await controlApiClient.deleteForwardingRule(ruleId);
      setForwarding(snap);
      if (editingRuleId === ruleId) {
        resetRuleForm();
      }
      await onSyncConfigState();
      setNoticeMsg('Aturan override routing dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus aturan routing.');
    } finally {
      setMutating(false);
    }
  };

  const handleAddAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.upsertAlert({
        keyword: alertKeyword,
        targetScope: alertScope,
        caseSensitive: alertCaseSensitive,
        enabled: true,
      });
      setAlerts(next);
      setAlertKeyword('');
      setNoticeMsg('Keyword alert ditambahkan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah keyword alert.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteAlert = async (alertId: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.deleteAlert(alertId);
      setAlerts(next);
      setNoticeMsg('Keyword alert dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus keyword alert.');
    } finally {
      setMutating(false);
    }
  };

  const handleAddMonitor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.upsertMonitor({
        phoneNumber: monPhone,
        label: monLabel,
        trackPresence: true,
        trackProfile: true,
        enabled: true,
      });
      setMonitors(next);
      setMonPhone('');
      setMonLabel('');
      setNoticeMsg('Contact monitor ditambahkan.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah contact monitor.');
    } finally {
      setMutating(false);
    }
  };

  const handleDeleteMonitor = async (phoneNumber: string) => {
    setErrorMsg(null);
    setNoticeMsg(null);
    setMutating(true);
    try {
      const next = await controlApiClient.deleteMonitor(phoneNumber);
      setMonitors(next);
      setNoticeMsg('Contact monitor dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus contact monitor.');
    } finally {
      setMutating(false);
    }
  };

  const executeConfirmedDelete = async () => {
    if (!pendingConfirm) return;
    const action = pendingConfirm;
    setPendingConfirm(null);
    if (action.kind === 'priority') {
      await handleDeletePriority(action.phoneNumber);
    } else if (action.kind === 'rule') {
      await handleDeleteForwardRule(action.id);
    } else if (action.kind === 'alert') {
      await handleDeleteAlert(action.id);
    } else if (action.kind === 'monitor') {
      await handleDeleteMonitor(action.phoneNumber);
    }
  };

  if (isMock) {
    return (
      <section className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-6 space-y-2">
        <h2 className="font-display text-lg font-bold text-[#F8FAFC]">
          Priority, Forwarding Router &amp; Alerts
        </h2>
        <p className="text-sm text-[#A1A1AA]">
          {language === 'id'
            ? 'Mode Preview UI aktif (tanpa backend Node.js). Jalankan runtime Node.js lokal agar manajemen #prioritas, #tujuan (Destination Manager), #alert, dan #monitor terhubung ke data sebenarnya.'
            : 'UI Preview mode active (no Node.js backend). Start the local Node.js runtime to connect #prioritas, #tujuan Destination Manager, #alert, and #monitor.'}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Sub-nav */}
      <section className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-5 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-extrabold text-[#F8FAFC]">
                {language === 'id'
                  ? 'Prioritas, Destination Manager & Alert'
                  : 'Priority Contacts, Destination Manager & Alerts'}
              </h2>
              <button
                type="button"
                disabled={loading || mutating}
                onClick={() => void loadAll()}
                className="inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-[#030303] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] hover:border-[#9333EA]/60 hover:text-[#F8FAFC] disabled:opacity-50"
              >
                <RotateCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                <span>{language === 'id' ? 'Muat Ulang' : 'Reload'}</span>
              </button>
            </div>
            <p className="mt-1 text-xs text-[#A1A1AA]">
              {language === 'id'
                ? 'Sinkron dua arah antara UI dan perintah WhatsApp (#prioritas, #tujuan, #alert, #monitor).'
                : 'Two-way sync between Dashboard UI and WhatsApp owner commands (#prioritas, #tujuan, #alert, #monitor).'}
            </p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-lg border border-white/[0.08] bg-[#030303] p-1 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setTab('priority')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'priority' ? 'bg-[#9333EA] text-[#F8FAFC]' : 'text-[#A1A1AA] hover:text-[#F8FAFC]'
              }`}
            >
              <Star className="h-3.5 w-3.5 shrink-0" />
              <span>Prioritas ({priorities.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('forwarding')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'forwarding' ? 'bg-[#9333EA] text-[#F8FAFC]' : 'text-[#A1A1AA] hover:text-[#F8FAFC]'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5 shrink-0" />
              <span>Destination (#tujuan)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('private-chat')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'private-chat' ? 'bg-[#9333EA] text-[#F8FAFC]' : 'text-[#A1A1AA] hover:text-[#F8FAFC]'
              }`}
            >
              <Forward className="h-3.5 w-3.5 shrink-0" />
              <span>Private Forwarder</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('alerts')}
              className={`inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                tab === 'alerts' ? 'bg-[#9333EA] text-[#F8FAFC]' : 'text-[#A1A1AA] hover:text-[#F8FAFC]'
              }`}
            >
              <BellRing className="h-3.5 w-3.5 shrink-0" />
              <span>Alerts &amp; Monitor</span>
            </button>
          </div>
        </div>

        {(errorMsg || noticeMsg) && (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2 text-xs ${
              errorMsg
                ? 'border-[#FB7185]/45 bg-[#FB7185]/10 text-[#FB7185]'
                : 'border-[#A855F7]/45 bg-[#A855F7]/10 text-[#C084FC]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {errorMsg ? <XCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
              <span className="break-words">{errorMsg || noticeMsg}</span>
            </div>
            {errorMsg && (
              <button
                type="button"
                onClick={() => void loadAll()}
                className="rounded border border-[#FB7185]/50 px-2 py-0.5 font-mono text-[11px] hover:bg-[#FB7185]/15"
              >
                {language === 'id' ? 'Coba Lagi' : 'Retry'}
              </button>
            )}
          </div>
        )}

        {loading && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-white/[0.08] bg-[#030303] px-3.5 py-2.5 text-xs text-[#A1A1AA]">
            <Loader2 className="h-4 w-4 animate-spin text-[#C084FC]" />
            <span>
              {language === 'id'
                ? 'Memuat konfigurasi Destination Manager, prioritas, dan alert...'
                : 'Loading Destination Manager, priorities, and alert rules...'}
            </span>
          </div>
        )}
      </section>

      {tab === 'priority' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-5 lg:col-span-4">
            <h3 className="font-display text-base font-bold text-[#F8FAFC]">
              Tambah Kontak Prioritas
            </h3>
            <form onSubmit={(e) => void handleSavePriority(e)} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs text-[#A1A1AA]">Nomor WhatsApp (628xxx)</label>
                <input
                  type="text"
                  required
                  value={prioPhone}
                  onChange={(e) => setPrioPhone(e.target.value)}
                  placeholder="6281234567890"
                  className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                />
                {contacts.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      const picked = contacts.find((c) => c.phoneNumber === e.target.value);
                      if (picked) {
                        setPrioPhone(picked.phoneNumber);
                        if (!prioAlias) setPrioAlias(picked.name);
                      }
                    }}
                    className="mt-1.5 w-full rounded border border-white/[0.08] bg-[#030303] px-2 py-1 text-[11px] text-[#A1A1AA]"
                  >
                    <option value="">-- Pilih dari kontak tersinkron --</option>
                    {contacts.slice(0, 60).map((c) => (
                      <option key={c.phoneNumber} value={c.phoneNumber}>
                        {c.name} ({formatPhoneWithSensor(c.phoneNumber, sensorNomor)})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#A1A1AA]">Alias / Label</label>
                <input
                  type="text"
                  value={prioAlias}
                  onChange={(e) => setPrioAlias(e.target.value)}
                  placeholder="Contoh: Klien VIP / Atasan"
                  className="mt-1 w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>

              <div className="space-y-2 rounded-lg border border-white/[0.08] bg-[#030303] p-3 text-xs">
                {[
                  { label: 'Teruskan Chat Personal', val: prioChat, set: setPrioChat },
                  { label: 'Teruskan Story / Status', val: prioStory, set: setPrioStory },
                  { label: 'Teruskan Anti-Delete', val: prioAntiDelete, set: setPrioAntiDelete },
                  { label: 'Teruskan Anti-Edit', val: prioAntiEdit, set: setPrioAntiEdit },
                  { label: 'Hanya Media (Skip Teks)', val: prioMediaOnly, set: setPrioMediaOnly },
                ].map((item) => (
                  <label key={item.label} className="flex items-center justify-between text-[#F8FAFC]">
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.val}
                      onChange={(e) => item.set(e.target.checked)}
                      className="accent-[#9333EA]"
                    />
                  </label>
                ))}
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-[#9333EA] px-4 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#A855F7]"
              >
                Simpan Kontak Prioritas
              </button>
            </form>
          </section>

          <section className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-5 lg:col-span-8">
            <h3 className="font-display text-base font-bold text-[#F8FAFC]">
              Daftar Prioritas Aktif ({priorities.length})
            </h3>
            <div className="mt-4 divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#030303]">
              {priorities.length === 0 ? (
                <p className="p-5 text-xs text-[#A1A1AA]">
                  Belum ada kontak prioritas. Gunakan form atau kirim perintah `#prioritas add 628xxx`.
                </p>
              ) : (
                priorities.map((entry) => (
                  <div key={entry.phoneNumber} className="p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-display text-sm font-bold text-[#F8FAFC]">
                          {entry.alias || 'Kontak Prioritas'}
                        </span>
                        <span className="ml-2 font-mono text-xs text-[#C084FC]">
                          {formatPhoneWithSensor(entry.phoneNumber, sensorNomor)}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={mutating}
                        onClick={() =>
                          setPendingConfirm({
                            kind: 'priority',
                            phoneNumber: entry.phoneNumber,
                            label: entry.alias || entry.phoneNumber,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded border border-[#FB7185]/40 bg-[#FB7185]/10 px-2 py-1 text-[11px] text-[#FB7185] disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {(
                        [
                          ['enabled', 'Aktif'],
                          ['forwardPersonalChat', 'Chat'],
                          ['forwardStory', 'Story'],
                          ['forwardAntiDelete', 'Anti-Delete'],
                          ['forwardAntiEdit', 'Anti-Edit'],
                          ['mediaOnly', 'Media-Only'],
                        ] as const
                      ).map(([field, label]) => (
                        <button
                          key={field}
                          type="button"
                          onClick={() => void handleTogglePriorityFlag(entry, field)}
                          className={`rounded border px-2 py-0.5 font-mono ${
                            entry[field]
                              ? 'border-[#A855F7]/45 bg-[#A855F7]/10 text-[#C084FC]'
                              : 'border-white/[0.08] bg-[#0D0D12] text-[#A1A1AA]'
                          }`}
                        >
                          {label}: {entry[field] ? 'ON' : 'OFF'}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'forwarding' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#030303] px-4 py-3 text-xs flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-semibold text-[#F8FAFC]">
                {language === 'id'
                  ? 'Prioritas Resolusi Tujuan: CONTACT > PLUGIN > CATEGORY > DEFAULT (#tujuan)'
                  : 'Destination Resolution Order: CONTACT > PLUGIN > CATEGORY > DEFAULT (#tujuan)'}
              </p>
              <p className="text-[11px] text-[#A1A1AA]">
                {botInfo?.connectionState === 'CONNECTED'
                  ? `Bot aktif (${botInfo.botLabel || 'Bot Utama'}) terhubung — mode OWNER otomatis mengarah ke chat pribadi pemilik.`
                  : `Bot aktif (${botInfo?.botLabel || 'Bot Utama'}) saat ini ${botInfo?.connectionState ?? 'DISCONNECTED'} — mode OWNER akan resolved otomatis setelah WhatsApp terhubung.`}
              </p>
            </div>
            <span
              className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                botInfo?.connectionState === 'CONNECTED'
                  ? 'border-[#A855F7]/45 bg-[#A855F7]/10 text-[#C084FC]'
                  : 'border-[#FBBF24]/45 bg-[#FBBF24]/10 text-[#FBBF24]'
              }`}
            >
              WA: {botInfo?.connectionState ?? 'STANDBY'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">Delivered</p>
              <p className="font-mono text-sm font-bold text-[#C084FC] tabular-nums">
                {forwarding?.deliveredCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">Failed</p>
              <p className="font-mono text-sm font-bold text-[#FB7185] tabular-nums">
                {forwarding?.failedCount ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2">
              <p className="text-[10px] uppercase tracking-wider text-[#A1A1AA]">Dedup Skipped</p>
              <p className="font-mono text-sm font-bold text-[#C084FC] tabular-nums">
                {forwarding?.dedupSuppressedCount ?? 0}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-5 lg:col-span-5 space-y-5">
              <form onSubmit={(e) => void handleSaveDefaultForward(e)} className="space-y-3">
                <h3 className="font-display text-base font-bold text-[#F8FAFC]">
                  Tujuan Default (#tujuan)
                </h3>
                    <select
                      value={defaultMode}
                      onChange={(e) => {
                        const nextMode = e.target.value as ForwardTargetMode;
                        setDefaultMode(nextMode);
                        if (nextMode === 'OWNER') setDefaultTargetJid('');
                      }}
                      className="w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC]"
                    >
                      <option value="OWNER">OWNER (Chat Pribadi Pemilik Bot)</option>
                      <option value="NUMBER">NUMBER (Nomor WhatsApp Tertentu)</option>
                      <option value="GROUP">GROUP (Grup WhatsApp)</option>
                    </select>
                    {defaultMode !== 'OWNER' && (
                      <div className="space-y-2">
                        <input
                          type="text"
                          required
                          value={defaultTargetJid}
                          onChange={(e) => setDefaultTargetJid(e.target.value)}
                          placeholder={defaultMode === 'GROUP' ? 'group:120363xxxx atau 120363xxxx@g.us' : '6281234567890'}
                          className="w-full rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                        />
                        {defaultMode === 'NUMBER' && contacts.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) setDefaultTargetJid(e.target.value);
                            }}
                            className="w-full rounded border border-white/[0.08] bg-[#030303] px-2 py-1.5 text-[11px] text-[#A1A1AA]"
                          >
                            <option value="">-- Pilih cepat dari kontak tersinkron --</option>
                            {contacts.slice(0, 60).map((c) => (
                              <option key={c.phoneNumber} value={c.phoneNumber}>
                                {c.name} ({formatPhoneWithSensor(c.phoneNumber, sensorNomor)})
                              </option>
                            ))}
                          </select>
                        )}
                        {defaultMode === 'GROUP' && joinedGroups.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              if (e.target.value) setDefaultTargetJid(e.target.value);
                            }}
                            className="w-full rounded border border-white/[0.08] bg-[#030303] px-2 py-1.5 text-[11px] text-[#A1A1AA]"
                          >
                            <option value="">-- Pilih cepat dari grup WhatsApp terhubung --</option>
                            {joinedGroups.map((g) => (
                              <option key={g.groupId} value={g.groupId}>
                                {g.subject} ({g.size} anggota · {g.groupId})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    )}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
                  <span className="font-mono break-all">
                    Aktif:{' '}
                    <strong className="text-[#C084FC]">
                      {forwarding?.defaultMode ?? defaultMode}
                      {forwarding?.defaultMode &&
                      forwarding.defaultMode !== 'OWNER' &&
                      forwarding.defaultTargetJid
                        ? ` (${forwarding.defaultTargetJid})`
                        : ''}
                    </strong>
                  </span>
                </div>
                <button
                  type="submit"
                  disabled={mutating}
                  className="w-full rounded-lg bg-[#9333EA] px-4 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#A855F7] disabled:opacity-50"
                >
                  Terapkan Tujuan Default
                </button>
              </form>

              <form
                onSubmit={(e) => void handleAddForwardRule(e)}
                className="space-y-3 border-t border-white/[0.08] pt-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                    {editingRuleId ? 'Edit Aturan Override' : 'Tambah Aturan Override Spesifik'}
                  </h3>
                  {editingRuleId && (
                    <button
                      type="button"
                      onClick={resetRuleForm}
                      className="text-[11px] font-medium text-[#A1A1AA] hover:text-[#F8FAFC]"
                    >
                      Batal Edit
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={ruleScope}
                    onChange={(e) => {
                      const nextScope = e.target.value as 'PLUGIN' | 'CONTACT' | 'CATEGORY';
                      setRuleScope(nextScope);
                      if (nextScope === 'CATEGORY') {
                        setRuleKey('PRIORITY');
                      } else if (nextScope === 'PLUGIN') {
                        setRuleKey('anti-delete');
                      } else {
                        setRuleKey('');
                      }
                    }}
                    className="rounded border border-white/[0.08] bg-[#030303] px-2.5 py-2 text-xs text-[#F8FAFC]"
                  >
                    <option value="PLUGIN">Scope: PLUGIN</option>
                    <option value="CONTACT">Scope: CONTACT</option>
                    <option value="CATEGORY">Scope: CATEGORY</option>
                  </select>
                  {ruleScope === 'CATEGORY' ? (
                    <select
                      value={ruleKey}
                      onChange={(e) => setRuleKey(e.target.value)}
                      className="rounded border border-white/[0.08] bg-[#030303] px-2.5 py-2 font-mono text-xs text-[#F8FAFC]"
                    >
                      <option value="PRIORITY">PRIORITY (Chat/Status Prioritas)</option>
                      <option value="STORY">STORY (Story Prioritas)</option>
                      <option value="NOTIFICATIONS">NOTIFICATIONS (Keyword Alert)</option>
                      <option value="STORE_TRANSACTIONS">STORE_TRANSACTIONS (Transaksi Toko)</option>
                      <option value="ADMIN">ADMIN (Laporan Admin)</option>
                      <option value="SECURITY">SECURITY (Anti-Delete/Edit)</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      value={ruleKey}
                      onChange={(e) => setRuleKey(e.target.value)}
                      placeholder={ruleScope === 'CONTACT' ? '6281234567890' : 'anti-delete / anti-edit'}
                      className="rounded border border-white/[0.08] bg-[#030303] px-2.5 py-2 font-mono text-xs text-[#F8FAFC]"
                    />
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={ruleMode}
                    onChange={(e) => setRuleMode(e.target.value as ForwardTargetMode)}
                    className="rounded border border-white/[0.08] bg-[#030303] px-2.5 py-2 text-xs text-[#F8FAFC]"
                  >
                    <option value="OWNER">OWNER</option>
                    <option value="NUMBER">NUMBER</option>
                    <option value="GROUP">GROUP</option>
                  </select>
                  <input
                    type="text"
                    value={ruleTargetJid}
                    disabled={ruleMode === 'OWNER'}
                    onChange={(e) => setRuleTargetJid(e.target.value)}
                    placeholder={ruleMode === 'OWNER' ? '(otomatis owner)' : ruleMode === 'GROUP' ? 'group:120363xxx atau xxx@g.us' : '628xxx'}
                    className="rounded border border-white/[0.08] bg-[#030303] px-2.5 py-2 font-mono text-xs text-[#F8FAFC] disabled:opacity-50"
                  />
                </div>
                {ruleMode === 'GROUP' && joinedGroups.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setRuleTargetJid(e.target.value);
                    }}
                    className="w-full rounded border border-white/[0.08] bg-[#030303] px-2 py-1.5 text-[11px] text-[#A1A1AA]"
                  >
                    <option value="">-- Pilih grup target dari daftar grup aktif --</option>
                    {joinedGroups.map((g) => (
                      <option key={g.groupId} value={g.groupId}>
                        {g.subject} ({g.size} anggota · {g.groupId})
                      </option>
                    ))}
                  </select>
                )}

                <div className="rounded-lg border border-white/[0.08] bg-[#030303] p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#A1A1AA]">
                      Tujuan Ekstra / Multi-Destination ({ruleExtraTargets.length}/6)
                    </span>
                  </div>
                  {ruleExtraTargets.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {ruleExtraTargets.map((et, idx) => (
                        <span
                          key={`${et.mode}-${et.targetJid}-${idx}`}
                          className="inline-flex items-center gap-1 rounded border border-[#A855F7]/40 bg-[#A855F7]/10 px-2 py-0.5 font-mono text-[10px] text-[#C084FC]"
                        >
                          <span>
                            {et.label ? `${et.label} · ` : ''}
                            {et.mode} {et.targetJid || 'OWNER'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRuleExtraTargets((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[#FB7185] hover:text-[#F8FAFC]"
                            aria-label="Hapus tujuan ekstra"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-12 gap-1.5">
                    <select
                      value={extraTargetMode}
                      onChange={(e) => setExtraTargetMode(e.target.value as ForwardTargetMode)}
                      className="col-span-4 rounded border border-white/[0.08] bg-[#0D0D12] px-2 py-1 text-[11px] text-[#F8FAFC]"
                    >
                      <option value="NUMBER">NUMBER</option>
                      <option value="GROUP">GROUP</option>
                      <option value="OWNER">OWNER</option>
                    </select>
                    <input
                      type="text"
                      value={extraTargetJid}
                      disabled={extraTargetMode === 'OWNER'}
                      onChange={(e) => setExtraTargetJid(e.target.value)}
                      placeholder={extraTargetMode === 'OWNER' ? 'Owner' : '628xx / xxx@g.us'}
                      className="col-span-5 rounded border border-white/[0.08] bg-[#0D0D12] px-2 py-1 font-mono text-[11px] text-[#F8FAFC] disabled:opacity-50"
                    />
                    <button
                      type="button"
                      onClick={handleAddExtraTarget}
                      disabled={ruleExtraTargets.length >= 6}
                      className="col-span-3 rounded border border-[#9333EA]/45 bg-[#9333EA]/10 px-2 py-1 text-[11px] font-semibold text-[#C084FC] disabled:opacity-45"
                    >
                      + Target
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={mutating}
                  className="w-full rounded-lg border border-[#9333EA]/50 bg-[#9333EA]/15 px-4 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#9333EA]/25 disabled:opacity-50"
                >
                  {editingRuleId ? 'Simpan Perubahan Aturan' : 'Tambah Aturan Routing'}
                </button>
              </form>
            </section>

            <section className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-5 lg:col-span-7 space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#F8FAFC]">
                  Aturan Override ({forwarding?.rules.length ?? 0})
                </h3>
                <div className="mt-2 divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#030303]">
                  {(forwarding?.rules ?? []).length === 0 ? (
                    <p className="p-4 text-xs text-[#A1A1AA]">Belum ada aturan override; semua menggunakan tujuan default.</p>
                  ) : (
                    forwarding?.rules.map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                        <div className="min-w-0 flex-1 break-words space-y-1">
                          <div>
                            <span className="font-mono text-[#C084FC]">
                              [{r.scope}:{r.key}]
                            </span>{' '}
                            <span className="text-[#A1A1AA]">-&gt;</span>{' '}
                            <span className="font-mono text-[#F8FAFC] break-all">
                              {r.mode} {r.targetJid}
                            </span>
                          </div>
                          {r.extraTargets && r.extraTargets.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {r.extraTargets.map((et, idx) => (
                                <span
                                  key={`${r.id}-et-${idx}`}
                                  className="rounded border border-[#A855F7]/35 bg-[#A855F7]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#C084FC]"
                                >
                                  +{et.mode} {et.targetJid || 'OWNER'}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => void handleToggleForwardRule(r)}
                            className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                              r.enabled
                                ? 'border-[#A855F7]/45 bg-[#A855F7]/10 text-[#C084FC]'
                                : 'border-white/[0.08] text-[#A1A1AA]'
                            }`}
                          >
                            {r.enabled ? 'ON' : 'OFF'}
                          </button>
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() => handleEditForwardRule(r)}
                            aria-label={`Edit aturan ${r.scope}:${r.key}`}
                            className="p-1 text-[#A1A1AA] hover:text-[#C084FC] disabled:opacity-50"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={mutating}
                            onClick={() =>
                              setPendingConfirm({
                                kind: 'rule',
                                id: r.id,
                                label: `${r.scope}:${r.key} (${r.mode})`,
                              })
                            }
                            aria-label={`Hapus aturan ${r.scope}:${r.key}`}
                            className="p-1 text-[#FB7185] hover:text-[#FB7185]/80 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div>
                <h3 className="font-display text-sm font-bold text-[#F8FAFC]">
                  Riwayat Routing Terbaru
                </h3>
                <div className="mt-2 max-h-60 overflow-y-auto divide-y divide-white/[0.056] rounded-lg border border-white/[0.056] bg-[#030303] px-3 text-xs">
                  {(forwarding?.history ?? []).length === 0 ? (
                    <p className="py-4 text-xs text-[#A1A1AA]">
                      {language === 'id'
                        ? 'Belum ada riwayat routing forwarding pada runtime ini.'
                        : 'No forwarding routing history recorded yet.'}
                    </p>
                ) : (
                  (forwarding?.history ?? []).slice(0, 20).map((h) => (
                    <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] text-[#C084FC]">{h.status}</span>{' '}
                        <span className="font-mono text-[#F8FAFC]">{h.sourcePlugin}</span>{' '}
                        <span className="text-[#A1A1AA]">-&gt; {h.targetMode}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#A1A1AA] tabular-nums">
                        {formatIndonesianTimeOnly(h.timestampMs)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
            </section>
          </div>
        </div>
      )}

      {tab === 'private-chat' && (
        <PrivateChatForwarderPanel
          language={language}
          isMock={isMock}
          sensorNomor={sensorNomor}
          contacts={contacts}
          botInfo={botInfo}
        />
      )}

      {tab === 'alerts' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Keyword Alerts */}
          <section className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
              <BellRing className="h-4 w-4 text-[#C084FC]" />
              <h3 className="font-display text-base font-bold text-[#F8FAFC]">
                Keyword Alerts (#alert)
              </h3>
            </div>
            <form onSubmit={(e) => void handleAddAlert(e)} className="space-y-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  required
                  value={alertKeyword}
                  onChange={(e) => setAlertKeyword(e.target.value)}
                  placeholder="Kata kunci (contoh: transfer, urgent)"
                  className="sm:col-span-7 rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC]"
                />
                <select
                  value={alertScope}
                  onChange={(e) => setAlertScope(e.target.value as 'ALL' | 'PERSONAL' | 'GROUP')}
                  className="sm:col-span-5 rounded-lg border border-white/[0.08] bg-[#030303] px-2 py-2 text-xs text-[#F8FAFC]"
                >
                  <option value="ALL">ALL Chats</option>
                  <option value="PERSONAL">PERSONAL Only</option>
                  <option value="GROUP">GROUP Only</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                  <input
                    type="checkbox"
                    checked={alertCaseSensitive}
                    onChange={(e) => setAlertCaseSensitive(e.target.checked)}
                    className="accent-[#9333EA]"
                  />
                  <span>Case Sensitive</span>
                </label>
                <button
                  type="submit"
                  disabled={mutating}
                  className="rounded-lg bg-[#9333EA] px-4 py-1.5 text-xs font-semibold text-[#F8FAFC] hover:bg-[#A855F7] disabled:opacity-50"
                >
                  Tambah Alert
                </button>
              </div>
            </form>

            <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#030303]">
              {alerts.length === 0 ? (
                <p className="p-4 text-xs text-[#A1A1AA]">Belum ada aturan keyword alert.</p>
              ) : (
                alerts.map((al) => (
                  <div key={al.id} className="flex items-center justify-between gap-2 p-3 text-xs">
                    <div className="min-w-0 break-words">
                      <span className="font-mono font-bold text-[#F8FAFC]">"{al.keyword}"</span>
                      <span className="ml-2 font-mono text-[10px] text-[#A1A1AA]">
                        {al.targetScope} · {al.hitCount} hits
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'alert',
                          id: al.id,
                          label: `"${al.keyword}"`,
                        })
                      }
                      aria-label={`Hapus alert ${al.keyword}`}
                      className="shrink-0 p-1 text-[#FB7185] hover:text-[#FB7185]/80 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Contact Monitor */}
          <section className="rounded-xl border border-white/[0.08] bg-[#0D0D12] p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-white/[0.08] pb-3">
              <Eye className="h-4 w-4 text-[#C084FC]" />
              <h3 className="font-display text-base font-bold text-[#F8FAFC]">
                Contact Monitor (#monitor)
              </h3>
            </div>
            <form onSubmit={(e) => void handleAddMonitor(e)} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                required
                value={monPhone}
                onChange={(e) => setMonPhone(e.target.value)}
                placeholder="6281234567890"
                className="sm:col-span-5 rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
              />
              <input
                type="text"
                value={monLabel}
                onChange={(e) => setMonLabel(e.target.value)}
                placeholder="Label kontak"
                className="sm:col-span-4 rounded-lg border border-white/[0.08] bg-[#030303] px-3 py-2 text-xs text-[#F8FAFC]"
              />
              <button
                type="submit"
                disabled={mutating}
                className="sm:col-span-3 rounded-lg bg-[#9333EA] px-3 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#A855F7] disabled:opacity-50"
              >
                Monitor
              </button>
            </form>

            <div className="divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#030303]">
              {monitors.length === 0 ? (
                <p className="p-4 text-xs text-[#A1A1AA]">Belum ada kontak yang dimonitor presence-nya.</p>
              ) : (
                monitors.map((m) => (
                  <div key={m.phoneNumber} className="flex items-center justify-between gap-2 p-3 text-xs">
                    <div className="min-w-0 break-words">
                      <span className="font-semibold text-[#F8FAFC]">{m.label}</span>{' '}
                      <span className="font-mono text-[#C084FC]">
                        {formatPhoneWithSensor(m.phoneNumber, sensorNomor)}
                      </span>
                      <p className="font-mono text-[11px] text-[#A1A1AA]">
                        {m.lastStatusNote ?? 'Menunggu event presence.update'}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={mutating}
                      onClick={() =>
                        setPendingConfirm({
                          kind: 'monitor',
                          phoneNumber: m.phoneNumber,
                          label: `${m.label} (${m.phoneNumber})`,
                        })
                      }
                      aria-label={`Hapus monitor ${m.phoneNumber}`}
                      className="shrink-0 p-1 text-[#FB7185] hover:text-[#FB7185]/80 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={
          pendingConfirm?.kind === 'priority'
            ? 'Hapus Kontak Prioritas?'
            : pendingConfirm?.kind === 'rule'
            ? 'Hapus Aturan Override?'
            : pendingConfirm?.kind === 'alert'
            ? 'Hapus Keyword Alert?'
            : 'Hapus Contact Monitor?'
        }
        description={`Tindakan ini akan menghapus ${pendingConfirm?.label ?? 'item ini'} dari konfigurasi aktif runtime.`}
        confirmLabel="Ya, Hapus"
        cancelLabel="Batal"
        busy={mutating}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={executeConfirmedDelete}
      />
    </div>
  );
};
