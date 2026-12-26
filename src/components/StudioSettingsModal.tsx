import React, { useEffect, useState } from 'react';
import {
  X,
  Palette,
  Bell,
  BellRing,
  BellOff,
  Volume2,
  VolumeX,
  Play,
  Sliders,
  Activity,
  KeyRound,
  HardDrive,
  Sparkles,
  BookOpen,
  RefreshCw,
  Check,
  Clock,
  Cpu,
  FolderKanban,
  Plug,
  History,
  Mic,
  Headphones,
  Zap,
  Users2,
  MessageCircle,
  FilePenLine,
  Brain,
  Gamepad2,
  Wand2,
  BookMarked,
  ArrowUpRight,
  CheckCircle2,
  AlertCircle,
  Package,
} from 'lucide-react';
import {
  ApiSettings,
  EngineMode,
  FileIntentMode,
  NotificationEventPrefs,
  NotificationToneId,
  ReasoningEffort,
  SplashMode,
  UiPreferences,
} from '../types';
import { STUDIO_ORNATE_THEMES, STUDIO_THEMES } from '../data/themes';
import { OrnateCornerFlourish, OrnateThemeEmblem } from './OrnateSvgArt';
import { APP_UPDATED_AT, APP_VERSION, RELEASE_CHANGELOG } from '../data/changelog';
import {
  getNotificationPermission,
  NOTIFICATION_TONES,
  NotificationPermissionState,
  playNotificationChime,
  requestNotificationPermission,
  sendStudioNotification,
  unlockNotificationAudio,
} from '../utils/notifications';

export type StudioSettingsSection =
  | 'appearance'
  | 'ai'
  | 'voice'
  | 'workspace'
  | 'connections'
  | 'about';

export type StudioSettingsTabInput =
  | StudioSettingsSection
  | 'display'
  | 'notifications'
  | 'system';

export interface StudioStorageStats {
  teamsCount: number;
  sessionsCount: number;
  messagesCount: number;
  chatFilesCount: number;
  sharedFilesCount: number;
  bibleCount: number;
  totalBytes: number;
}

interface StudioSettingsModalProps {
  isOpen: boolean;
  initialTab?: StudioSettingsTabInput;
  teamName: string;
  uiPrefs: UiPreferences;
  apiSettings: ApiSettings;
  serverKeyConfigured: boolean;
  engineMode: EngineMode;
  fileIntentMode: FileIntentMode;
  storageStats: StudioStorageStats;
  hasUnreadUpdate: boolean;
  onUpdateUiPrefs: (patch: Partial<UiPreferences>) => void;
  onSelectApiPreset: (presetId: string) => void;
  onChangeReasoningEffort: (effort: ReasoningEffort) => void;
  onChangeEngineMode: (mode: EngineMode) => void;
  onChangeFileIntentMode: (mode: FileIntentMode) => void;
  onOpenUsageStats: () => void;
  onOpenApiSettings: () => void;
  onOpenBackupModal: () => void;
  onOpenBundleShare: () => void;
  onOpenSkillsModal: () => void;
  onOpenBible: () => void;
  onOpenPlaytest: () => void;
  onOpenExternalBridge: () => void;
  onEditTeam: () => void;
  onOpenUpdateLog: () => void;
  onOpenHandbook: (topic?: string) => void;
  onPreviewSplash?: () => void;
  onClose: () => void;
}

const DEFAULT_EVENTS: NotificationEventPrefs = {
  teamReply: true,
  fileUpdate: true,
  autoDebateDone: true,
  meetingMinutes: true,
};

function normalizeSection(tab?: StudioSettingsTabInput): StudioSettingsSection {
  if (!tab || tab === 'display') return 'appearance';
  if (tab === 'notifications') return 'voice';
  if (tab === 'system') return 'workspace';
  return tab;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const NAV_ITEMS: Array<{
  id: StudioSettingsSection;
  label: string;
  shortLabel: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'appearance',
    label: 'หน้าตา & การแสดงผล',
    shortLabel: 'หน้าตา',
    desc: 'ธีม, ฟอนต์, Ledger, Focus',
    icon: Palette,
  },
  {
    id: 'ai',
    label: 'AI & ห้องแชท',
    shortLabel: 'AI & แชท',
    desc: 'Engine, Thinking, ตลับ API',
    icon: Cpu,
  },
  {
    id: 'voice',
    label: 'เสียงพูด & แจ้งเตือน',
    shortLabel: 'เสียง & เตือน',
    desc: 'ไมค์, Podcast TTS, โทนแจ้งเตือน',
    icon: Bell,
  },
  {
    id: 'workspace',
    label: 'ไฟล์ & พื้นที่จัดเก็บ',
    shortLabel: 'ไฟล์ & ข้อมูล',
    desc: 'ขอบเขตไฟล์เริ่มต้น, พื้นที่, Backup',
    icon: FolderKanban,
  },
  {
    id: 'connections',
    label: 'การเชื่อมต่อ & เครื่องมือ',
    shortLabel: 'เครื่องมือ',
    desc: 'CLI Bridge, External Bridge, Playtest',
    icon: Plug,
  },
  {
    id: 'about',
    label: 'เวอร์ชัน & Update Log',
    shortLabel: 'อัปเดต',
    desc: `${APP_VERSION} · เช็กอัปเดต & คู่มือ`,
    icon: History,
  },
];

export const StudioSettingsModal: React.FC<StudioSettingsModalProps> = ({
  isOpen,
  initialTab = 'appearance',
  teamName,
  uiPrefs,
  apiSettings,
  serverKeyConfigured,
  engineMode,
  fileIntentMode,
  storageStats,
  hasUnreadUpdate,
  onUpdateUiPrefs,
  onSelectApiPreset,
  onChangeReasoningEffort,
  onChangeEngineMode,
  onChangeFileIntentMode,
  onOpenUsageStats,
  onOpenApiSettings,
  onOpenBackupModal,
  onOpenBundleShare,
  onOpenSkillsModal,
  onOpenBible,
  onOpenPlaytest,
  onOpenExternalBridge,
  onEditTeam,
  onOpenUpdateLog,
  onOpenHandbook,
  onPreviewSplash,
  onClose,
}) => {
  const [activeSection, setActiveSection] = useState<StudioSettingsSection>(() =>
    normalizeSection(initialTab)
  );
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermission()
  );
  const [notifStatusMsg, setNotifStatusMsg] = useState<string | null>(null);
  const [pwaCheckMsg, setPwaCheckMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveSection(normalizeSection(initialTab));
      setNotifPermission(getNotificationPermission());
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const activeTone: NotificationToneId = uiPrefs.notifyTone || 'soft-chime';
  const activeVolume = uiPrefs.notifyVolume ?? 70;
  const activeEvents: NotificationEventPrefs = {
    ...DEFAULT_EVENTS,
    ...(uiPrefs.notifyEvents || {}),
  };
  const presets = apiSettings.presets || [];
  const activePreset =
    presets.find((p) => p.id === apiSettings.activePresetId) || presets[0] || null;
  const isBackendReady =
    apiSettings.provider === 'openai-compatible'
      ? apiSettings.baseUrl.trim().length > 0
      : apiSettings.apiKey.trim().length > 0 ||
        apiSettings.baseUrl.trim().length > 0 ||
        serverKeyConfigured;

  const defaultVoiceLang = uiPrefs.defaultVoiceLang || 'th-TH';
  const defaultPodcastSpeed = uiPrefs.defaultPodcastSpeed ?? 1.05;
  const defaultFileScope = uiPrefs.defaultFileScope || 'chat';

  const handleToggleMasterNotify = async () => {
    setNotifStatusMsg(null);
    unlockNotificationAudio();
    if (uiPrefs.notifyOnComplete) {
      onUpdateUiPrefs({ notifyOnComplete: false });
      return;
    }
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
    if (perm === 'granted') {
      onUpdateUiPrefs({ notifyOnComplete: true });
      if (uiPrefs.notifySound !== false && activeVolume > 0) {
        playNotificationChime(activeTone, activeVolume);
      }
      setNotifStatusMsg('เปิดระบบแจ้งเตือนเบื้องหลังเรียบร้อยแล้ว');
    } else if (perm === 'denied') {
      onUpdateUiPrefs({ notifyOnComplete: true });
      setNotifStatusMsg(
        'เบราว์เซอร์บล็อกสิทธิ์ OS Push (เปิดแบนเนอร์ในแอป + เสียงให้แล้ว — หากอยากให้เด้งนอกแอป ให้เปิดสิทธิ์ Notifications ใน Site Settings)'
      );
    } else if (perm === 'unsupported') {
      onUpdateUiPrefs({ notifyOnComplete: true });
      setNotifStatusMsg('เบราว์เซอร์นี้ไม่รองรับ OS Push (เปิดใช้แบนเนอร์ในแอป + เสียงติ๊ง + สั่นให้แทน)');
    }
  };

  const handleSelectTone = (toneId: NotificationToneId) => {
    unlockNotificationAudio();
    onUpdateUiPrefs({ notifyTone: toneId });
    playNotificationChime(toneId, Math.max(activeVolume, 35));
  };

  const handleToggleEvent = (key: keyof NotificationEventPrefs) => {
    onUpdateUiPrefs({
      notifyEvents: {
        ...activeEvents,
        [key]: !activeEvents[key],
      },
    });
  };

  const handleChangeEventTone = (
    key: keyof NotificationEventPrefs,
    toneValue: NotificationToneId | ''
  ) => {
    unlockNotificationAudio();
    const nextMap = { ...(uiPrefs.notifyEventTones || {}) };
    if (!toneValue) {
      delete nextMap[key];
    } else {
      nextMap[key] = toneValue;
      playNotificationChime(toneValue, Math.max(activeVolume, 35));
    }
    onUpdateUiPrefs({ notifyEventTones: nextMap });
  };

  const handleTestNotification = async () => {
    setNotifStatusMsg(null);
    unlockNotificationAudio();
    const perm = await requestNotificationPermission();
    setNotifPermission(perm);
    if (uiPrefs.notifySound !== false && activeVolume > 0) {
      playNotificationChime(activeTone, activeVolume);
    }
    if (perm === 'granted') {
      const ok = await sendStudioNotification({
        title: `${teamName} · ทดสอบการแจ้งเตือน`,
        body: 'เสียงและป้ายแจ้งเตือนพร้อมทำงาน! สลับไปใช้แอปอื่นระหว่างรอ AI ตอบได้เลย',
        tag: `studio-settings-test-${Date.now()}`,
      });
      setNotifStatusMsg(
        ok
          ? 'ส่งแจ้งเตือน OS/PWA + เล่นเสียงทดสอบสำเร็จ!'
          : 'เล่นเสียงทดสอบแล้ว แต่เบราว์เซอร์ไม่อนุญาตแสดง OS Banner ในโหมดนี้ (เปิดแบนเนอร์ในแอปช่วยไว้แล้ว)'
      );
    } else if (perm === 'denied') {
      setNotifStatusMsg(
        'เล่นเสียงทดสอบแล้ว แต่สิทธิ์แจ้งเตือนของเบราว์เซอร์ถูกบล็อกอยู่ — ไปที่ Site Settings > Notifications > Allow'
      );
    } else {
      setNotifStatusMsg('เล่นเสียงทดสอบแล้ว — กดอนุญาต (Allow) เพื่อรับป้ายแจ้งเตือนนอกแอปด้วย');
    }
  };

  const handleCheckPwaUpdate = async () => {
    setPwaCheckMsg('กำลังตรวจเช็กเวอร์ชันล่าสุด...');
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      setPwaCheckMsg('เปิดใช้งานผ่านเบราว์เซอร์ปกติ (รีเฟรชหน้าเพื่อรับอัปเดตได้ทันที)');
      return;
    }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        setPwaCheckMsg('ใช้งานเวอร์ชันล่าสุดอยู่แล้ว');
        return;
      }
      await reg.update();
      setPwaCheckMsg('ตรวจเช็กแล้ว — หากมีเวอร์ชันใหม่ ระบบจะขึ้นแถบอัปเดตให้อัตโนมัติ');
    } catch {
      setPwaCheckMsg('ไม่สามารถเชื่อมต่อตรวจเช็กอัปเดตได้ในขณะนี้');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ศูนย์ตั้งค่าสตูดิโอ"
    >
      <div className="flex h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/15 text-sky-300 shrink-0">
              <Sliders className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                ศูนย์ตั้งค่าสตูดิโอ (Settings Control Center)
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 truncate">
                <span className="truncate">ทีมปัจจุบัน: {teamName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-sky-300 tabular-nums">{APP_VERSION}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUpdateLog();
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-200 transition-colors whitespace-nowrap"
            >
              <History className="h-3.5 w-3.5 text-sky-400" />
              <span>Update Log</span>
              {hasUnreadUpdate && (
                <span className="font-mono text-[10px] font-semibold text-emerald-300">NEW</span>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดศูนย์ตั้งค่า"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile Horizontal Category Bar */}
        <div className="flex md:hidden items-center gap-1 border-b border-slate-800 bg-[#0B1120]/80 px-3 py-2 overflow-x-auto shrink-0">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'border-sky-500/45 bg-sky-500/20 text-sky-200'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Main 2-Column Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Desktop Left Settings Navigation */}
          <nav
            aria-label="หมวดหมู่ตั้งค่า"
            className="hidden md:flex w-60 flex-col border-r border-slate-800 bg-[#0B1120]/90 p-3 space-y-1 overflow-y-auto shrink-0"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`flex items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-sky-500/40 bg-sky-500/15 text-sky-100'
                      : 'border-transparent text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
                  }`}
                >
                  <Icon
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      active ? 'text-sky-400' : 'text-slate-500'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold truncate">
                      <span className="truncate">{item.label}</span>
                      {item.id === 'about' && hasUnreadUpdate && (
                        <span className="font-mono text-[10px] text-emerald-300">NEW</span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                      {item.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* Right Settings Content Panel */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
            {/* ===== SECTION 1: APPEARANCE ===== */}
            {activeSection === 'appearance' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">หน้าตา & การแสดงผล</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    ปรับธีมสี ขนาดฟอนต์ ความหนาแน่น และการแสดงแถบสถิติในห้องแชท
                  </p>
                </div>

                {/* Layout Style Selector: Clean vs Ornate SVG */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-200">
                      รูปแบบเลย์เอาต์ (Layout Style)
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {(uiPrefs.layoutStyle || 'clean') === 'ornate'
                        ? 'แบบตกแต่ง SVG + กระจกฝ้า'
                        : 'แบบเรียบ เบา รวดเร็ว'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onUpdateUiPrefs({ layoutStyle: 'clean' })}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        (uiPrefs.layoutStyle || 'clean') === 'clean'
                          ? 'border-sky-500 bg-sky-500/15 text-sky-100'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">แบบเรียบ (Clean IDE)</span>
                        {(uiPrefs.layoutStyle || 'clean') === 'clean' && (
                          <Check className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                        พื้นผิวเรียบคลีน โหลดไว ประหยัดแบตและ GPU เหมาะกับใช้งานหนักๆ ต่อเนื่อง (6 ธีม)
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onUpdateUiPrefs({ layoutStyle: 'ornate' })}
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        uiPrefs.layoutStyle === 'ornate'
                          ? 'border-amber-400/70 bg-amber-500/15 text-amber-100'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">แบบตกแต่ง (Ornate · SVG)</span>
                        {uiPrefs.layoutStyle === 'ornate' && (
                          <Check className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                        ตกแต่งลายเส้น SVG ฉากหลังและพื้นผิวโปร่งแสงหรูหรา 4 ธีมเฉพาะตัว (อาจใช้ GPU เพิ่มเล็กน้อย)
                      </p>
                    </button>
                  </div>
                </div>

                {/* Theme Swatches for the active Layout Style */}
                {(uiPrefs.layoutStyle || 'clean') === 'clean' ? (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-slate-200">
                      เลือกธีมสี (โหมดเรียบ · 6 ธีม)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {STUDIO_THEMES.map((t) => {
                        const active = uiPrefs.theme === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => onUpdateUiPrefs({ theme: t.id })}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                              active
                                ? 'border-sky-500 bg-sky-500/15 text-sky-100'
                                : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                style={{
                                  background: `linear-gradient(135deg, ${t.swatches[0]} 50%, ${t.swatches[2]} 50%)`,
                                }}
                                className="h-4 w-4 rounded-full border border-slate-600 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold truncate">{t.name}</div>
                                <div className="text-[10.5px] text-slate-400 truncate">
                                  {t.description}
                                </div>
                              </div>
                            </div>
                            {active && <Check className="h-3.5 w-3.5 text-sky-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-slate-200">
                      เลือกธีมศิลป์ (โหมดตกแต่ง SVG · 4 ธีม)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {STUDIO_ORNATE_THEMES.map((t) => {
                        const active = (uiPrefs.ornateTheme || 'celestial-atelier') === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() =>
                              onUpdateUiPrefs({ layoutStyle: 'ornate', ornateTheme: t.id })
                            }
                            className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                              active
                                ? 'border-amber-400/80 ring-1 ring-amber-400/35 bg-amber-500/10 text-slate-100'
                                : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-600'
                            }`}
                          >
                            {/* Miniature Live Illustrated Ornate Motif Banner */}
                            <div
                              className="relative h-20 w-full overflow-hidden border-b border-white/10"
                              style={{
                                background: `linear-gradient(135deg, ${t.swatches[0]} 0%, ${t.swatches[1]} 58%, ${t.swatches[2]}38 100%)`,
                              }}
                            >
                              <OrnateCornerFlourish theme={t.id} corner="tl" size="sm" uid={`set-${t.id}`} />
                              <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 opacity-95">
                                <OrnateThemeEmblem theme={t.id} size={62} uid={`set-em-${t.id}`} />
                              </div>
                              <div className="relative z-10 flex h-full items-end justify-between px-3 pb-2">
                                <div className="flex items-center gap-1.5">
                                  {t.swatches.map((hex, i) => (
                                    <span
                                      key={i}
                                      style={{ backgroundColor: hex }}
                                      className="h-3 w-3 rounded-full border border-white/30 shadow-xs"
                                    />
                                  ))}
                                </div>
                                {active && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-semibold text-amber-300 backdrop-blur-xs">
                                    <Check className="h-3 w-3" />
                                    กำลังใช้
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="p-3 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-xs font-semibold truncate">{t.name}</div>
                                <span className="text-[10.5px] font-medium text-slate-400 shrink-0">
                                  {t.thaiLabel}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 leading-relaxed">
                                {t.description}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Launch Experience: Splash Screen & Home Hub */}
                <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-200">
                        หน้าเปิดแอป (Boot Splash & Home Hub)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        ปรับความเร็วหน้าโหลดตอนเปิดแอปและหน้าแดชบอร์ดแรก
                      </div>
                    </div>
                    {onPreviewSplash && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPreviewSplash();
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-sky-300 hover:border-sky-500/45 whitespace-nowrap"
                      >
                        ลองเล่น Splash
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'full', label: 'เต็มรูปแบบ (~1 วิ)' },
                        { id: 'fast', label: 'โหมดเร็ว (~0.4 วิ)' },
                        { id: 'off', label: 'ปิดหน้าโหลด' },
                      ] as Array<{ id: SplashMode; label: string }>
                    ).map((opt) => {
                      const active = (uiPrefs.splashMode || 'full') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onUpdateUiPrefs({ splashMode: opt.id })}
                          className={`rounded-lg border px-2 py-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'border-sky-500 bg-sky-500/15 text-sky-200'
                              : 'border-slate-800 bg-[#0F172A] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80 cursor-pointer">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-200">
                        แสดงหน้าหลัก (Home Hub) เมื่อเปิดแอป
                      </div>
                      <div className="text-[11px] text-slate-400">
                        แสดงแชทล่าสุด ไฟล์ที่เพิ่งแก้ และแม่แบบเริ่มงานด่วนก่อนเข้าห้องแชท
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={uiPrefs.showHomeOnLaunch !== false}
                      onChange={(e) => onUpdateUiPrefs({ showHomeOnLaunch: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-600 shrink-0"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-slate-800 pt-4">
                  <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5">
                    <div>
                      <div className="text-xs font-medium text-slate-200">ขนาดตัวอักษรแชท</div>
                      <div className="text-[10.5px] text-slate-500">ปรับตามขนาดหน้าจอ</div>
                    </div>
                    <div className="inline-flex rounded-md border border-slate-800 bg-[#0F172A] p-0.5">
                      {(['sm', 'md', 'lg'] as const).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => onUpdateUiPrefs({ fontSize: sz })}
                          className={`rounded px-2.5 py-1 text-[11px] uppercase transition-colors ${
                            uiPrefs.fontSize === sz
                              ? 'bg-sky-500/20 text-sky-300 font-semibold'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5">
                    <div>
                      <div className="text-xs font-medium text-slate-200">ความหนาแน่นแชท</div>
                      <div className="text-[10.5px] text-slate-500">ระยะห่างระหว่างบับเบิล</div>
                    </div>
                    <div className="inline-flex rounded-md border border-slate-800 bg-[#0F172A] p-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateUiPrefs({ density: 'compact' })}
                        className={`rounded px-2.5 py-1 text-[11px] transition-colors ${
                          uiPrefs.density === 'compact'
                            ? 'bg-sky-500/20 text-sky-300 font-semibold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        กระชับ
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateUiPrefs({ density: 'cozy' })}
                        className={`rounded px-2.5 py-1 text-[11px] transition-colors ${
                          uiPrefs.density === 'cozy'
                            ? 'bg-sky-500/20 text-sky-300 font-semibold'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        สบายตา
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 border-t border-slate-800 pt-4">
                  <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-sky-400" />
                        <span>แสดงแถบ Ledger เวลาตอบ & โทเคนใต้ข้อความ AI</span>
                      </div>
                      <div className="text-[10.5px] text-slate-500 mt-0.5">
                        แสดงเวลาตอบจริง (s), TTFT และจำนวน Input / Output Tokens ใต้แต่ละรอบ
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={uiPrefs.showMessageLedger !== false}
                      onChange={(e) => onUpdateUiPrefs({ showMessageLedger: e.target.checked })}
                      className="h-4 w-4 accent-sky-500 shrink-0"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-slate-200">
                        พับข้อความยาวอัตโนมัติ (Smart Fold)
                      </div>
                      <div className="text-[10.5px] text-slate-500 mt-0.5">
                        ย่อบับเบิลที่ยาวเกิน 1,100 ตัวอักษรเพื่อให้ไถอ่านประวัติแชทได้ไว
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={uiPrefs.foldLongMessages}
                      onChange={(e) => onUpdateUiPrefs({ foldLongMessages: e.target.checked })}
                      className="h-4 w-4 accent-sky-500 shrink-0"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-slate-200">
                        เปิดโหมด Focus / Zen (ซ่อนแถบเสริม)
                      </div>
                      <div className="text-[10.5px] text-slate-500 mt-0.5">
                        ซ่อนแถบชื่อสมาชิกและแถบเครื่องมือรองเพื่อพื้นที่อ่านแชทสูงสุด
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={uiPrefs.zenMode}
                      onChange={(e) => onUpdateUiPrefs({ zenMode: e.target.checked })}
                      className="h-4 w-4 accent-sky-500 shrink-0"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* ===== SECTION 2: AI & CHAT DEFAULTS ===== */}
            {activeSection === 'ai' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">AI & ห้องแชท</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    ควบคุม Engine หลัก, โหมดการแก้ไฟล์, ระดับการคิด และตลับ API ที่ใช้งานประจำ
                  </p>
                </div>

                {/* Active API Cartridge */}
                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-slate-100">
                        ตลับ API / Backend ที่ใช้งานอยู่
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        {isBackendReady ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            <span>พร้อมเชื่อมต่อ</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                            <span className="text-amber-300">ยังไม่ได้ตั้งค่าคีย์หรือ URL</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-sky-300">
                          {apiSettings.selectedModel}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenApiSettings();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>ตั้งค่า API / CLI Bridge</span>
                    </button>
                  </div>

                  {presets.length > 0 && (
                    <div className="space-y-1 border-t border-slate-800/80 pt-3">
                      <label className="text-[11px] text-slate-400 block">
                        สลับตลับ API อย่างรวดเร็ว ({presets.length} ตลับ)
                      </label>
                      <select
                        value={activePreset?.id || ''}
                        onChange={(e) => onSelectApiPreset(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                      >
                        {presets.map((p) => (
                          <option key={p.id} value={p.id} className="bg-[#0F172A] text-slate-100">
                            {p.name} — {p.selectedModel} ({p.provider})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {/* Engine Mode */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-200">
                    โหมดการคุยของทีม (Engine Mode · บันทึกเป็นค่าเริ่มต้น)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeEngineMode('xml-stream');
                        onUpdateUiPrefs({ defaultEngineMode: 'xml-stream' });
                      }}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        engineMode === 'xml-stream'
                          ? 'border-sky-500/50 bg-sky-500/15 text-sky-100'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <Zap className="h-3.5 w-3.5 text-sky-400" />
                        <span>XML Stream (แนะนำ)</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        ไหลสดเร็ว ประหยัด Token โต้เถียงหลายจังหวะใน 1 คอล
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onChangeEngineMode('roundtable');
                        onUpdateUiPrefs({ defaultEngineMode: 'roundtable' });
                      }}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        engineMode === 'roundtable'
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-100'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        <Users2 className="h-3.5 w-3.5 text-amber-400" />
                        <span>Deep Roundtable</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                        เรียก AI แยกทีละตัวละคร ใช้โมเดลหรือ Temperature แยกรายคนได้
                      </p>
                    </button>
                  </div>
                </div>

                {/* File Intent Mode */}
                <div className="space-y-2 border-t border-slate-800 pt-4">
                  <div className="text-xs font-semibold text-slate-200">
                    โหมดการสร้าง/แก้ไขไฟล์ของ AI (File Intent · บันทึกเป็นค่าเริ่มต้น)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        {
                          id: 'auto' as FileIntentMode,
                          label: 'Auto (รออนุมัติ)',
                          desc: 'สร้างการ์ด Proposal ให้ตรวจ Diff / พรีวิวก่อนรับ',
                          icon: Sparkles,
                        },
                        {
                          id: 'chat-only' as FileIntentMode,
                          label: 'คุยอย่างเดียว',
                          desc: 'ระดมสมองไม่สร้างหรือแก้ไฟล์ใน Workbench',
                          icon: MessageCircle,
                        },
                        {
                          id: 'auto-apply' as FileIntentMode,
                          label: 'Auto-Apply ทันที',
                          desc: 'เขียน/อัปเดตไฟล์ทันทีพร้อมเก็บ Version ย้อนกลับ',
                          icon: FilePenLine,
                        },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = fileIntentMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onChangeFileIntentMode(opt.id);
                            onUpdateUiPrefs({ defaultFileIntentMode: opt.id });
                          }}
                          className={`rounded-lg border p-3 text-left transition-colors ${
                            active
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-100'
                              : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            <Icon className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                            <span>{opt.label}</span>
                          </div>
                          <p className="text-[10.5px] text-slate-400 mt-1 leading-snug">
                            {opt.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Thinking Effort */}
                <div className="space-y-2 border-t border-slate-800 pt-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Brain className="h-3.5 w-3.5 text-violet-400" />
                    <span>ระดับการคิดวิเคราะห์ (Thinking / Reasoning Effort)</span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {(
                      [
                        { id: 'default', label: 'ปกติ' },
                        { id: 'off', label: 'ปิด (ไวสุด)' },
                        { id: 'low', label: 'ต่ำ' },
                        { id: 'medium', label: 'กลาง' },
                        { id: 'high', label: 'สูง (ลึกสุด)' },
                      ] as Array<{ id: ReasoningEffort; label: string }>
                    ).map((lvl) => {
                      const active = (apiSettings.reasoningEffort || 'default') === lvl.id;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => onChangeReasoningEffort(lvl.id)}
                          className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'border-violet-500/55 bg-violet-500/20 text-violet-200'
                              : 'border-slate-800 bg-[#0B1120] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {lvl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Auto-Memory Compaction & Auto-Bible Sync */}
                <div className="space-y-3 border-t border-slate-800 pt-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    <span>บีบอัดความจำอัตโนมัติ (Auto-Memory Compaction)</span>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-3.5 space-y-3">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-200">
                          ย่อความจำแชทอัตโนมัติเมื่อคุยยาวเกินเกณฑ์
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          สรุปช่วงต้นเป็น Rolling Memory + เก็บ 8 เทิร์นล่าสุดไว้ ช่วยลด Token และเร่งความเร็วตอบ
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(uiPrefs.autoCompactMemory)}
                        onChange={(e) =>
                          onUpdateUiPrefs({ autoCompactMemory: e.target.checked })
                        }
                        className="h-4 w-4 accent-emerald-500 shrink-0"
                      />
                    </label>

                    {uiPrefs.autoCompactMemory && (
                      <div className="space-y-2.5 pt-2.5 border-t border-slate-800/80">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-400">
                            เริ่มย่ออัตโนมัติทุกๆ กี่ข้อความใหม่:
                          </span>
                          <div className="flex items-center gap-1">
                            {[16, 24, 36, 50].map((num) => {
                              const current = uiPrefs.autoCompactThreshold ?? 24;
                              return (
                                <button
                                  key={num}
                                  type="button"
                                  onClick={() =>
                                    onUpdateUiPrefs({ autoCompactThreshold: num })
                                  }
                                  className={`rounded-md border px-2 py-1 font-mono text-[11px] tabular-nums transition-colors ${
                                    current === num
                                      ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                                      : 'border-slate-800 bg-[#0F172A] text-slate-400 hover:text-slate-200'
                                  }`}
                                >
                                  {num}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    <label className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-800/80 cursor-pointer">
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-200">
                          สกัดกฎสำคัญเข้า Project Bible ควบคู่ตอนย่อความจำ
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          ทั้งตอนกดย่อเองและย่ออัตโนมัติ (ถ้ากฎชนกับของเดิมจะเด้งหน้าต่างตรวจกฎชนกันให้เลือกก่อน)
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={uiPrefs.autoCompactSyncBible !== false}
                        onChange={(e) =>
                          onUpdateUiPrefs({ autoCompactSyncBible: e.target.checked })
                        }
                        className="h-4 w-4 accent-amber-500 shrink-0"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* ===== SECTION 3: VOICE DIRECTOR & NOTIFICATIONS ===== */}
            {activeSection === 'voice' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    เสียงพูด (Voice Director) & การแจ้งเตือน
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    ตั้งค่าไมค์พูดสั่งงาน โหมด Podcast อ่านออกเสียง และเสียงแจ้งเตือนเมื่อ AI เสร็จ
                  </p>
                </div>

                {/* Voice Director Preferences */}
                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-4 space-y-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                    <Headphones className="h-4 w-4 text-violet-400" />
                    <span>Voice Director (ไมค์พูดสั่งงาน & Podcast TTS)</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-2">
                      <span className="flex items-center gap-1.5 text-xs text-slate-300">
                        <Mic className="h-3.5 w-3.5 text-emerald-400" />
                        <span>ภาษาไมค์เริ่มต้น</span>
                      </span>
                      <div className="inline-flex rounded-md border border-slate-800 bg-[#080D1A] p-0.5">
                        {(['th-TH', 'en-US'] as const).map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => onUpdateUiPrefs({ defaultVoiceLang: lang })}
                            className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                              defaultVoiceLang === lang
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {lang === 'th-TH' ? 'ภาษาไทย' : 'English'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-2">
                      <span className="text-xs text-slate-300">ความเร็ว Podcast เริ่มต้น</span>
                      <select
                        value={defaultPodcastSpeed}
                        onChange={(e) =>
                          onUpdateUiPrefs({ defaultPodcastSpeed: parseFloat(e.target.value) })
                        }
                        className="rounded border border-slate-700 bg-[#080D1A] px-2 py-0.5 font-mono text-xs text-violet-200 focus:outline-none"
                      >
                        {[0.85, 1.0, 1.05, 1.15, 1.3, 1.5].map((sp) => (
                          <option key={sp} value={sp} className="bg-[#0F172A] text-slate-100">
                            {sp.toFixed(2).replace(/0$/, '')}x
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <label className="flex items-center justify-between gap-3 border-t border-slate-800/80 pt-3 text-xs text-slate-300 cursor-pointer">
                    <span>เปิดโหมดอ่าน Podcast อัตโนมัติเป็นค่าเริ่มต้นเมื่อเข้าห้องแชท</span>
                    <input
                      type="checkbox"
                      checked={Boolean(uiPrefs.defaultPodcastAutoRead)}
                      onChange={(e) =>
                        onUpdateUiPrefs({ defaultPodcastAutoRead: e.target.checked })
                      }
                      className="h-4 w-4 accent-violet-500 shrink-0"
                    />
                  </label>
                </div>

                {/* Master Background Notification Switch */}
                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {uiPrefs.notifyOnComplete ? (
                        <BellRing className="h-4 w-4 text-emerald-400 shrink-0" />
                      ) : (
                        <BellOff className="h-4 w-4 text-slate-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100">
                          เปิดการแจ้งเตือนเมื่อ AI ทำงานเสร็จ
                        </div>
                        <div className="text-[11px] text-slate-400">
                          สลับไปใช้แอปอื่นระหว่างรอ AI คิดได้ จะแจ้งเตือนเด้งขึ้นทันทีที่เสร็จ
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleMasterNotify}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        uiPrefs.notifyOnComplete
                          ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                          : 'border-slate-700 bg-slate-800 text-slate-300 hover:border-sky-500/50 hover:text-sky-200'
                      }`}
                    >
                      {uiPrefs.notifyOnComplete ? 'เปิดอยู่' : 'เปิดใช้งาน'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-[11px]">
                    <span className="text-slate-400">
                      สถานะสิทธิ์เบราว์เซอร์:{' '}
                      <strong
                        className={
                          notifPermission === 'granted'
                            ? 'text-emerald-300'
                            : notifPermission === 'denied'
                            ? 'text-rose-300'
                            : 'text-amber-300'
                        }
                      >
                        {notifPermission === 'granted'
                          ? 'อนุญาตแล้ว (พร้อมแจ้งเตือน OS/PWA)'
                          : notifPermission === 'denied'
                          ? 'ถูกบล็อกสิทธิ์ในเบราว์เซอร์'
                          : notifPermission === 'unsupported'
                          ? 'ไม่รองรับ OS Push (ใช้เสียง + แบนเนอร์ในแอป)'
                          : 'ยังไม่ได้ขออนุญาต'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleTestNotification}
                      className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap"
                    >
                      <Play className="h-3 w-3" />
                      <span>ทดสอบแจ้งเตือน + เสียง</span>
                    </button>
                  </div>
                  {notifStatusMsg && (
                    <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 text-[11px] text-sky-200">
                      {notifStatusMsg}
                    </div>
                  )}
                </div>

                {/* Sound Tone & Volume */}
                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                      {uiPrefs.notifySound !== false && activeVolume > 0 ? (
                        <Volume2 className="h-4 w-4 text-sky-400" />
                      ) : (
                        <VolumeX className="h-4 w-4 text-slate-500" />
                      )}
                      <span>โทนเสียงแจ้งเตือน & ความดัง</span>
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <span>เปิดเสียง</span>
                      <input
                        type="checkbox"
                        checked={uiPrefs.notifySound !== false}
                        onChange={(e) => onUpdateUiPrefs({ notifySound: e.target.checked })}
                        className="h-4 w-4 accent-sky-500"
                      />
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-400">ความดังเสียงแจ้งเตือน</span>
                      <span className="font-mono font-semibold text-sky-300 tabular-nums">
                        {activeVolume}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={activeVolume}
                      disabled={uiPrefs.notifySound === false}
                      onChange={(e) => onUpdateUiPrefs({ notifyVolume: Number(e.target.value) })}
                      onMouseUp={() => {
                        if (uiPrefs.notifySound !== false && activeVolume > 0) {
                          playNotificationChime(activeTone, activeVolume);
                        }
                      }}
                      onTouchEnd={() => {
                        if (uiPrefs.notifySound !== false && activeVolume > 0) {
                          playNotificationChime(activeTone, activeVolume);
                        }
                      }}
                      className="w-full accent-sky-500 cursor-pointer disabled:opacity-40"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                    {NOTIFICATION_TONES.map((tone) => {
                      const selected = activeTone === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() => handleSelectTone(tone.id)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                            selected
                              ? 'border-sky-500 bg-sky-500/15 text-sky-100'
                              : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{tone.name}</div>
                            <div className="text-[10.5px] text-slate-400 truncate">
                              {tone.description}
                            </div>
                          </div>
                          <Play className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>

                  <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs text-slate-300 cursor-pointer">
                    <span>เล่นเสียงติ๊งแม้เปิดหน้าแอปค้างไว้อยู่</span>
                    <input
                      type="checkbox"
                      checked={uiPrefs.notifySoundWhenFocused !== false}
                      onChange={(e) =>
                        onUpdateUiPrefs({ notifySoundWhenFocused: e.target.checked })
                      }
                      className="h-4 w-4 accent-sky-500 shrink-0"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs text-slate-300 cursor-pointer">
                    <span>แสดงแบนเนอร์ในแอปทันทีที่ AI เจนเสร็จ (กันพลาดบนมือถือ)</span>
                    <input
                      type="checkbox"
                      checked={uiPrefs.notifyBannerWhenFocused !== false}
                      onChange={(e) =>
                        onUpdateUiPrefs({ notifyBannerWhenFocused: e.target.checked })
                      }
                      className="h-4 w-4 accent-emerald-500 shrink-0"
                    />
                  </label>
                </div>

                {/* Per-Event Triggers & Per-Event Custom Tone */}
                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-4 space-y-2.5">
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      เลือกเหตุการณ์ & แยกโทนเสียงแจ้งเตือนรายเหตุการณ์
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      ฟังปุ๊บรู้ปั๊บว่างานไหนเสร็จ — กำหนดโทนเฉพาะให้แต่ละเหตุการณ์หรือเลือก &ldquo;ใช้โทนหลัก&rdquo;
                    </p>
                  </div>
                  {(
                    [
                      { key: 'teamReply', label: '1. เมื่อทีม AI ตอบแชทปกติเสร็จ' },
                      { key: 'fileUpdate', label: '2. เมื่อ AI อัปเดตไฟล์ / เสนอ Proposal เสร็จ' },
                      { key: 'autoDebateDone', label: '3. เมื่อ Auto-Debate / ภารกิจ Auto จบครบทุกรอบ' },
                      { key: 'meetingMinutes', label: '4. เมื่อสรุป Meeting Minutes เสร็จ' },
                    ] as Array<{ key: keyof NotificationEventPrefs; label: string }>
                  ).map((ev) => {
                    const customTone = uiPrefs.notifyEventTones?.[ev.key] || '';
                    const previewTone: NotificationToneId = customTone || activeTone;
                    return (
                      <div
                        key={ev.key}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-lg border border-slate-800/80 bg-[#0F172A]/70 px-3 py-2 text-xs text-slate-200"
                      >
                        <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={activeEvents[ev.key]}
                            onChange={() => handleToggleEvent(ev.key)}
                            className="h-4 w-4 accent-emerald-500 shrink-0"
                          />
                          <span className="truncate">{ev.label}</span>
                        </label>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <select
                            value={customTone}
                            disabled={!activeEvents[ev.key]}
                            onChange={(e) =>
                              handleChangeEventTone(
                                ev.key,
                                e.target.value as NotificationToneId | ''
                              )
                            }
                            aria-label={`โทนเสียงสำหรับ ${ev.label}`}
                            className="rounded-md border border-slate-700 bg-[#0B1120] px-2 py-1 text-[11px] text-slate-200 focus:border-sky-500 focus:outline-none disabled:opacity-40"
                          >
                            <option value="">ใช้โทนหลัก</option>
                            {NOTIFICATION_TONES.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!activeEvents[ev.key]}
                            onClick={() => {
                              unlockNotificationAudio();
                              playNotificationChime(
                                previewTone,
                                Math.max(activeVolume, 35)
                              );
                            }}
                            title="ทดลองฟังโทนเสียงเหตุการณ์นี้"
                            className="rounded-md border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 hover:border-sky-500/40 hover:text-sky-200 disabled:opacity-40 transition-colors"
                          >
                            <Play className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===== SECTION 4: WORKSPACE & STORAGE ===== */}
            {activeSection === 'workspace' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    ไฟล์ & พื้นที่จัดเก็บในเครื่อง
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    ตั้งค่าขอบเขตไฟล์เริ่มต้น ตรวจสอบปริมาณข้อมูลจริง และสำรองข้อมูลย้ายเครื่อง
                  </p>
                </div>

                {/* Default File Scope */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-200">
                    ขอบเขตเริ่มต้นเมื่อสร้างหรืออัปโหลดไฟล์ใหม่
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => onUpdateUiPrefs({ defaultFileScope: 'chat' })}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        defaultFileScope === 'chat'
                          ? 'border-sky-500/50 bg-sky-500/15 text-sky-100'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-semibold">เฉพาะแชทนี้ (แนะนำ)</div>
                      <p className="text-[11px] text-slate-400 mt-1">
                        ไฟล์ที่สร้างหรือส่งจะผูกกับประวัติแชทนั้นๆ ไม่ไปปนกับแชทอื่นในทีมเดียวกัน
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateUiPrefs({ defaultFileScope: 'shared' })}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        defaultFileScope === 'shared'
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-100'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-semibold">ไฟล์กลางทีม (Shared)</div>
                      <p className="text-[11px] text-slate-400 mt-1">
                        ทุกแชทในทีมจะมองเห็นและใช้ไฟล์ร่วมกันทันที เหมาะกับเอกสารหลักของโปรเจกต์
                      </p>
                    </button>
                  </div>
                </div>

                {/* Live Local Storage & IndexedDB Telemetry */}
                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-100">
                      สรุปข้อมูลจริงที่เก็บอยู่ในเครื่อง (localStorage + IndexedDB)
                    </div>
                    <span className="font-mono text-xs font-semibold text-sky-300 tabular-nums">
                      {formatBytes(storageStats.totalBytes)}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-md border border-slate-800 bg-[#0F172A] px-3 py-2">
                      <div className="text-[11px] text-slate-400">ทีม / ห้องแชท</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                        {storageStats.teamsCount} / {storageStats.sessionsCount}
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-800 bg-[#0F172A] px-3 py-2">
                      <div className="text-[11px] text-slate-400">ข้อความทั้งหมด</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-slate-100 tabular-nums">
                        {storageStats.messagesCount.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-800 bg-[#0F172A] px-3 py-2">
                      <div className="text-[11px] text-slate-400">Project Bible</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                        {storageStats.bibleCount} ข้อ
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-800 bg-[#0F172A] px-3 py-2">
                      <div className="text-[11px] text-slate-400">ไฟล์เฉพาะแชท</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-sky-300 tabular-nums">
                        {storageStats.chatFilesCount} ไฟล์
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-800 bg-[#0F172A] px-3 py-2">
                      <div className="text-[11px] text-slate-400">ไฟล์กลางทีม</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-emerald-300 tabular-nums">
                        {storageStats.sharedFilesCount} ไฟล์
                      </div>
                    </div>
                    <div className="rounded-md border border-slate-800 bg-[#0F172A] px-3 py-2">
                      <div className="text-[11px] text-slate-400">ขนาดไฟล์รวม</div>
                      <div className="mt-0.5 font-mono text-sm font-semibold text-slate-200 tabular-nums">
                        {formatBytes(storageStats.totalBytes)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Data Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenBundleShare();
                    }}
                    className="sm:col-span-2 flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-amber-500/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Package className="h-4 w-4 text-amber-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100">
                          แชร์ชุดทีม + Pipeline + สกิล (.json)
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          ส่งออกหรือนำเข้าชุดเวิร์กโฟลว์ในไฟล์เดียว (ไม่ติด API Key หรือแชทส่วนตัว)
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenBackupModal();
                    }}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-emerald-500/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <HardDrive className="h-4 w-4 text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100">
                          Backup / ย้ายเครื่อง (AES-256)
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          ส่งออกหรือนำเข้าข้อมูลทั้งหมดเป็น .json
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenUsageStats();
                    }}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-sky-500/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Activity className="h-4 w-4 text-sky-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100">
                          Usage & Token Ledger
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          ดูยอดโทเคนรวมและ Latency รายตลับ
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* ===== SECTION 5: CONNECTIONS & STUDIO TOOLS ===== */}
            {activeSection === 'connections' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    การเชื่อมต่อ & เครื่องมือสตูดิโอ
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    ทางลัดจัดการ Backend, Bridge, Playtest, คลังสกิล, ทีม และ Project Bible จากที่เดียว
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      title: 'API Presets & Local CLI Bridge (:8901)',
                      desc: 'ตั้งค่า Gemini API, Proxy, Termux agy/claude/codex และ Auto-Fallback',
                      icon: KeyRound,
                      iconCls: 'text-amber-400',
                      onClick: onOpenApiSettings,
                    },
                    {
                      title: '1-Click Bridge (Gemini Pro / Claude Pro)',
                      desc: 'คัดลอกแพ็กทีมไปใช้บนแอปเว็บ Gemini/Claude แล้ววางกลับเข้าแชท',
                      icon: Wand2,
                      iconCls: 'text-sky-400',
                      onClick: onOpenExternalBridge,
                    },
                    {
                      title: 'Playtest Simulator Sandbox',
                      desc: 'ทดสอบการ์ดตัวละคร SillyTavern / กฎเกม / นิยายสดแล้วส่งให้ทีมแก้',
                      icon: Gamepad2,
                      iconCls: 'text-emerald-400',
                      onClick: onOpenPlaytest,
                    },
                    {
                      title: 'Skills Library (/skills)',
                      desc: 'จัดการ 14 สกิลหลัก เซ็ตสกิลโปรด และสร้างสกิลส่วนตัว',
                      icon: Sparkles,
                      iconCls: 'text-violet-400',
                      onClick: onOpenSkillsModal,
                    },
                    {
                      title: 'Project Bible (ความจำหลักข้ามแชท)',
                      desc: `จัดการกฎเหล็กและข้อสรุปของทีม ${teamName}`,
                      icon: BookMarked,
                      iconCls: 'text-amber-300',
                      onClick: onOpenBible,
                    },
                    {
                      title: 'แก้ไขสมาชิกทีม & System Prompt',
                      desc: 'ปรับบทบาท สี โมเดลแยก และบุคลิกของสมาชิกในทีมปัจจุบัน',
                      icon: Users2,
                      iconCls: 'text-cyan-400',
                      onClick: onEditTeam,
                    },
                  ].map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <button
                        key={tool.title}
                        type="button"
                        onClick={() => {
                          onClose();
                          tool.onClick();
                        }}
                        className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-sky-500/40 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tool.iconCls}`} />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-100">
                              {tool.title}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                              {tool.desc}
                            </div>
                          </div>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===== SECTION 6: VERSION, UPDATE LOG & PWA ===== */}
            {activeSection === 'about' && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    เวอร์ชัน, ประวัติอัปเดต & คู่มือ
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    เช็กเวอร์ชันปัจจุบัน ดูรายการสิ่งที่อัปเดตพร้อมวิธีเทสแต่ละจุด และตรวจอัปเดต PWA
                  </p>
                </div>

                <div className="rounded-lg border border-sky-500/35 bg-[#0D1628] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="font-mono text-sm font-semibold text-sky-300 tabular-nums">
                          {APP_VERSION}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Phase {RELEASE_CHANGELOG[0]?.phaseNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">อัปเดต {APP_UPDATED_AT}</span>
                      </div>
                      <div className="text-xs font-medium text-slate-200 mt-1">
                        {RELEASE_CHANGELOG[0]?.title}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenUpdateLog();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
                    >
                      <History className="h-3.5 w-3.5" />
                      <span>เปิด Update Log & จุดเทส</span>
                    </button>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-100">
                        อัปเดตแอป PWA อัตโนมัติ (Vercel)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        การอัปเดตเวอร์ชันใหม่จะไม่ลบข้อมูลแชท, Project Bible หรือไฟล์ในเครื่อง
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCheckPwaUpdate}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25 shrink-0 whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>เช็กอัปเดต</span>
                    </button>
                  </div>
                  {pwaCheckMsg && (
                    <div className="text-[11px] text-sky-300 bg-sky-500/10 border border-sky-500/25 rounded-lg px-3 py-1.5">
                      {pwaCheckMsg}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenHandbook('overview');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-800 bg-[#0B1120] py-2.5 text-xs font-medium text-sky-300 hover:border-sky-500/40 hover:bg-slate-800/60 transition-colors"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>เปิดสมุดคู่มือ Studio Handbook</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3 shrink-0">
          <span className="text-[11px] text-slate-500 truncate">
            การเปลี่ยนแปลงทั้งหมดถูกบันทึกอัตโนมัติลงเครื่องทันที
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap"
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
};
