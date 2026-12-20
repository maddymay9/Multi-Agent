import React, { useState } from 'react';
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
} from 'lucide-react';
import { NotificationEventPrefs, NotificationToneId, UiPreferences } from '../types';
import { STUDIO_THEMES } from '../data/themes';
import {
  getNotificationPermission,
  NOTIFICATION_TONES,
  NotificationPermissionState,
  playNotificationChime,
  requestNotificationPermission,
  sendStudioNotification,
  unlockNotificationAudio,
} from '../utils/notifications';

type SettingsTab = 'display' | 'notifications' | 'system';

interface StudioSettingsModalProps {
  isOpen: boolean;
  initialTab?: SettingsTab;
  teamName: string;
  uiPrefs: UiPreferences;
  onUpdateUiPrefs: (patch: Partial<UiPreferences>) => void;
  onOpenUsageStats: () => void;
  onOpenApiSettings: () => void;
  onOpenBackupModal: () => void;
  onOpenSkillsModal: () => void;
  onOpenHandbook: (topic?: string) => void;
  onClose: () => void;
}

const DEFAULT_EVENTS: NotificationEventPrefs = {
  teamReply: true,
  fileUpdate: true,
  autoDebateDone: true,
  meetingMinutes: true,
};

export const StudioSettingsModal: React.FC<StudioSettingsModalProps> = ({
  isOpen,
  initialTab = 'display',
  teamName,
  uiPrefs,
  onUpdateUiPrefs,
  onOpenUsageStats,
  onOpenApiSettings,
  onOpenBackupModal,
  onOpenSkillsModal,
  onOpenHandbook,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [notifPermission, setNotifPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermission()
  );
  const [notifStatusMsg, setNotifStatusMsg] = useState<string | null>(null);
  const [pwaCheckMsg, setPwaCheckMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeTone: NotificationToneId = uiPrefs.notifyTone || 'soft-chime';
  const activeVolume = uiPrefs.notifyVolume ?? 70;
  const activeEvents: NotificationEventPrefs = {
    ...DEFAULT_EVENTS,
    ...(uiPrefs.notifyEvents || {}),
  };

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
        'เบราว์เซอร์บล็อกสิทธิ์ OS Push (เปิดแบนเนอร์ในแอป + เสียงให้แล้ว — หากอยากให้เด้งนอกแอป ให้กดไอคอนกุญแจข้าง URL > การแจ้งเตือน > อนุญาต)'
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
          : 'เล่นเสียงทดสอบแล้ว แต่เบราว์เซอร์ไม่อนุญาตแสดง OS Banner ในโหมดนี้ (เปิดแบนเนอร์ในแอปไว้ช่วยแทนแล้ว)'
      );
    } else if (perm === 'denied') {
      setNotifStatusMsg(
        'เล่นเสียงทดสอบแล้ว แต่สิทธิ์แจ้งเตือนของ Chrome ถูกบล็อกอยู่ — ไปที่ Site Settings > Notifications > Allow'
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
        setPwaCheckMsg('ยังไม่ได้ลงทะเบียน Service Worker (ใช้งานเวอร์ชันล่าสุดอยู่แล้ว)');
        return;
      }
      await reg.update();
      setPwaCheckMsg('ตรวจเช็กแล้ว — หากมีเวอร์ชันใหม่บน Vercel ระบบจะขึ้นแถบอัปเดตอัตโนมัติ');
    } catch {
      setPwaCheckMsg('ไม่สามารถเชื่อมต่อตรวจเช็กอัปเดตได้ในขณะนี้');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ตั้งค่าสตูดิโอ"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400 shrink-0">
              <Sliders className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                ตั้งค่าสตูดิโอ (Studio Settings)
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                ปรับธีม, การแสดงผล Ledger, เสียงแจ้งเตือนหลายโทน และแยกเหตุการณ์แจ้งเตือน
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าตั้งค่า"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 border-b border-slate-800 bg-[#0B1120]/70 px-3 sm:px-5 py-2 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('display')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === 'display'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
            }`}
          >
            <Palette className="h-3.5 w-3.5" />
            <span>ธีม & การแสดงผล</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notifications')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === 'notifications'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
            }`}
          >
            {uiPrefs.notifyOnComplete ? (
              <BellRing className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
            <span>แจ้งเตือน & เสียง</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('system')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === 'system'
                ? 'bg-violet-500/20 text-violet-200 border border-violet-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            <span>ข้อมูล & PWA</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {activeTab === 'display' && (
            <>
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-200">เลือกธีมสีของสตูดิโอ</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {STUDIO_THEMES.map((t) => {
                    const active = uiPrefs.theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdateUiPrefs({ theme: t.id })}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors ${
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
                            <div className="text-[10px] text-slate-400 truncate">{t.description}</div>
                          </div>
                        </div>
                        {active && <Check className="h-3.5 w-3.5 text-sky-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1120] px-3.5 py-2.5">
                  <div>
                    <div className="text-xs font-medium text-slate-200">ขนาดตัวอักษรแชท</div>
                    <div className="text-[10.5px] text-slate-500">ปรับตามขนาดหน้าจอ</div>
                  </div>
                  <div className="inline-flex rounded-lg border border-slate-800 bg-[#0F172A] p-0.5">
                    {(['sm', 'md', 'lg'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateUiPrefs({ fontSize: sz })}
                        className={`rounded-md px-2.5 py-1 text-[11px] uppercase transition-colors ${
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

                <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0B1120] px-3.5 py-2.5">
                  <div>
                    <div className="text-xs font-medium text-slate-200">ความหนาแน่นแชท</div>
                    <div className="text-[10.5px] text-slate-500">ระยะห่างระหว่างบับเบิล</div>
                  </div>
                  <div className="inline-flex rounded-lg border border-slate-800 bg-[#0F172A] p-0.5">
                    <button
                      type="button"
                      onClick={() => onUpdateUiPrefs({ density: 'compact' })}
                      className={`rounded-md px-2.5 py-1 text-[11px] transition-colors ${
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
                      className={`rounded-md px-2.5 py-1 text-[11px] transition-colors ${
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

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-slate-200 flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-sky-400" />
                      <span>แสดงแถบ Ledger เวลาตอบ & โทเคนใต้ข้อความ AI</span>
                    </div>
                    <div className="text-[10.5px] text-slate-500 mt-0.5">
                      แสดงเวลาตอบจริง (s), TTFT และจำนวน Input / Output Tokens ใต้แต่ละรอบคำตอบ
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={uiPrefs.showMessageLedger !== false}
                    onChange={(e) => onUpdateUiPrefs({ showMessageLedger: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-sky-500 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 cursor-pointer">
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
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-sky-500 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1120] px-3.5 py-2.5 cursor-pointer">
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
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-sky-500 shrink-0"
                  />
                </label>
              </div>
            </>
          )}

          {activeTab === 'notifications' && (
            <>
              {/* Master Background Notification Switch */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-3">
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
                        ? 'ไม่รองรับ OS Push (ใช้เสียง + แท็บ)'
                        : 'ยังไม่ได้ขออนุญาต'}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleTestNotification}
                    className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 transition-colors"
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
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                    {uiPrefs.notifySound !== false && activeVolume > 0 ? (
                      <Volume2 className="h-4 w-4 text-sky-400" />
                    ) : (
                      <VolumeX className="h-4 w-4 text-slate-500" />
                    )}
                    <span>เสียงแจ้งเตือน & ระดับเสียง</span>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <span>เปิดเสียง</span>
                    <input
                      type="checkbox"
                      checked={uiPrefs.notifySound !== false}
                      onChange={(e) => onUpdateUiPrefs({ notifySound: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-sky-500"
                    />
                  </label>
                </div>

                {/* Volume Slider */}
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

                {/* 5 Tone Picker */}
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
                          <div className="text-[10px] text-slate-400 truncate">
                            {tone.description}
                          </div>
                        </div>
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-700 bg-slate-900/80 text-sky-400 shrink-0">
                          <Play className="h-3 w-3" />
                        </span>
                      </button>
                    );
                  })}
                </div>

                <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs text-slate-300 cursor-pointer">
                  <span>เล่นเสียงติ๊งแม้เปิดหน้าแอปค้างไว้อยู่ (ถ้าปิดจะดังเฉพาะตอนพับจอ/สลับแอป)</span>
                  <input
                    type="checkbox"
                    checked={uiPrefs.notifySoundWhenFocused !== false}
                    onChange={(e) =>
                      onUpdateUiPrefs({ notifySoundWhenFocused: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-sky-500 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs text-slate-300 cursor-pointer">
                  <span>แสดงแบนเนอร์ป๊อปอัปในหน้าแอปทันทีที่ AI เจนเสร็จ (กันพลาดบนมือถือ)</span>
                  <input
                    type="checkbox"
                    checked={uiPrefs.notifyBannerWhenFocused !== false}
                    onChange={(e) =>
                      onUpdateUiPrefs({ notifyBannerWhenFocused: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-500 shrink-0"
                  />
                </label>
              </div>

              {/* Per-Event Notification Triggers */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="text-xs font-semibold text-slate-100">
                  เลือกเหตุการณ์ที่ต้องการให้แจ้งเตือน / เล่นเสียง
                </div>
                <p className="text-[11px] text-slate-400 mb-1">
                  ปิดบางเหตุการณ์ได้ เช่น ให้เตือนเฉพาะตอน Auto-Debate จบครบทุกรอบ หรือตอนแก้ไฟล์เสร็จเท่านั้น
                </p>

                <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#0F172A]/70 px-3 py-2 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-slate-200">
                      1. เมื่อทีม AI ตอบแชทปกติเสร็จ
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      เตือนทุกครั้งที่ทีมตอบจบรอบสนทนาปกติ
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={activeEvents.teamReply}
                    onChange={() => handleToggleEvent('teamReply')}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-500 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#0F172A]/70 px-3 py-2 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-slate-200">
                      2. เมื่อ AI อัปเดตไฟล์ / เสนอ Proposal ไฟล์เสร็จ
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      เตือนทันทีเมื่อมีการสร้างหรือแก้ไขไฟล์ใน Workbench (ทำงานแยกแม้ปิดข้อ 1)
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={activeEvents.fileUpdate}
                    onChange={() => handleToggleEvent('fileUpdate')}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-500 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#0F172A]/70 px-3 py-2 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-slate-200">
                      3. เมื่อ Auto-Debate ถกครบทุกรอบ
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      ไม่เตือนกวนกลางคันระหว่างรอบ เตือนครั้งเดียวเมื่อสรุปครบทุกรอบ
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={activeEvents.autoDebateDone}
                    onChange={() => handleToggleEvent('autoDebateDone')}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-500 shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-[#0F172A]/70 px-3 py-2 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-slate-200">
                      4. เมื่อสรุป Meeting Minutes เสร็จ
                    </div>
                    <div className="text-[10.5px] text-slate-500">
                      เตือนเมื่อรายงานการประชุมพร้อมอ่านและ Pin เข้า Bible
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={activeEvents.meetingMinutes}
                    onChange={() => handleToggleEvent('meetingMinutes')}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-500 shrink-0"
                  />
                </label>
              </div>
            </>
          )}

          {activeTab === 'system' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenUsageStats();
                  }}
                  className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-sky-500/40 transition-colors"
                >
                  <Activity className="h-4 w-4 text-sky-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Usage & Token Ledger
                    </div>
                    <div className="text-[11px] text-slate-400">
                      ดูยอดโทเคนรวม เวลาตอบ และคำนวณโควต้า
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenApiSettings();
                  }}
                  className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-sky-500/40 transition-colors"
                >
                  <KeyRound className="h-4 w-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      API Presets & Fallback
                    </div>
                    <div className="text-[11px] text-slate-400">
                      สลับตลับ Gemini / Proxy และตั้งตลับสำรอง
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenBackupModal();
                  }}
                  className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-sky-500/40 transition-colors"
                >
                  <HardDrive className="h-4 w-4 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Backup / ย้ายเครื่อง
                    </div>
                    <div className="text-[11px] text-slate-400">
                      ส่งออกและนำเข้าไฟล์ .json เข้ารหัสได้
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSkillsModal();
                  }}
                  className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-sky-500/40 transition-colors"
                >
                  <Sparkles className="h-4 w-4 text-violet-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      Skills Library (/skills)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      จัดการสกิลสำเร็จรูปและสร้างสกิลเอง
                    </div>
                  </div>
                </button>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-slate-100">
                      อัปเดตแอป PWA อัตโนมัติ (Vercel)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      การอัปเดตเวอร์ชันใหม่จะไม่ลบข้อมูลแชท, Bible หรือไฟล์ในเครื่อง
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCheckPwaUpdate}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25 shrink-0"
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
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 py-2.5 text-xs font-medium text-sky-300 hover:border-sky-500/40 hover:bg-slate-800/60 transition-colors"
              >
                <BookOpen className="h-4 w-4" />
                <span>เปิดสมุดคู่มือ Studio Handbook</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-800 bg-[#0B1120]/70 px-4 sm:px-5 py-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
};
