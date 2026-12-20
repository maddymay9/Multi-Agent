/**
 * Background completion notifications, multi-tone Web Audio synthesizer (with volume control),
 * tab unread badge, and Screen Wake Lock utilities for desktop browsers and installed PWAs.
 */

import { NotificationToneId } from '../types';

const BASE_DOCUMENT_TITLE = 'Multi-Agent AI Studio & Artifact Workbench';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface NotificationTonePreset {
  id: NotificationToneId;
  name: string;
  description: string;
}

export const NOTIFICATION_TONES: NotificationTonePreset[] = [
  {
    id: 'soft-chime',
    name: 'Soft Chime',
    description: 'เสียงติ๊ง 2 จังหวะนุ่มนวล สบายหู',
  },
  {
    id: 'studio-bell',
    name: 'Studio Bell',
    description: 'กริ่งสตูดิโอใสกังวาน ชัดเจน',
  },
  {
    id: 'crystal-chord',
    name: 'Crystal Chord',
    description: 'คอร์ดอาร์เพจจิโออบอุ่น ฟีลงานเสร็จ',
  },
  {
    id: 'arcade-ping',
    name: 'Arcade Ping',
    description: 'ปิ๊งดิจิทัลสั้นกระชับ ปลุกความสนใจไว',
  },
  {
    id: 'zen-gong',
    name: 'Zen Woodblock',
    description: 'เสียงเคาะไม้สงบ ไม่รบกวนสมาธิ',
  },
];

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermissionState {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (!isNotificationSupported()) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

let sharedAudioCtx: AudioContext | null = null;

/**
 * Plays a synthesized notification tone using Web Audio API with customizable tone & volume (0-100).
 */
export function playNotificationChime(
  tone: NotificationToneId = 'soft-chime',
  volumePercent = 70
): void {
  if (typeof window === 'undefined') return;
  const clampedVol = Math.min(Math.max(volumePercent, 0), 100) / 100;
  if (clampedVol <= 0.005) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume();
    }

    const now = sharedAudioCtx.currentTime;
    const playNote = (
      freq: number,
      startOffset: number,
      duration: number,
      baseGain: number,
      type: OscillatorType = 'sine',
      endFreq?: number
    ) => {
      if (!sharedAudioCtx) return;
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + duration);
      }

      const peak = Math.max(baseGain * clampedVol, 0.0005);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.03);
    };

    switch (tone) {
      case 'studio-bell':
        playNote(880, 0, 0.34, 0.12, 'triangle');
        playNote(1318.51, 0.13, 0.42, 0.14, 'sine');
        break;
      case 'crystal-chord':
        playNote(523.25, 0, 0.35, 0.09, 'sine');
        playNote(659.25, 0.07, 0.35, 0.09, 'sine');
        playNote(783.99, 0.14, 0.38, 0.1, 'sine');
        playNote(987.77, 0.21, 0.44, 0.1, 'triangle');
        break;
      case 'arcade-ping':
        playNote(740, 0, 0.09, 0.11, 'square');
        playNote(1174.66, 0.09, 0.18, 0.1, 'triangle');
        break;
      case 'zen-gong':
        playNote(392, 0, 0.18, 0.14, 'triangle', 340);
        playNote(587.33, 0.16, 0.32, 0.1, 'sine', 560);
        break;
      case 'soft-chime':
      default:
        playNote(523.25, 0, 0.22, 0.11, 'sine');
        playNote(659.25, 0.11, 0.28, 0.13, 'sine');
        break;
    }
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

export interface StudioNotificationOptions {
  title: string;
  body: string;
  tag?: string;
  onFocus?: () => void;
}

/**
 * Sends a native browser or PWA Service Worker notification.
 * Uses ServiceWorkerRegistration.showNotification first because Android Chrome PWAs
 * require SW notifications instead of `new Notification()`.
 */
export async function sendStudioNotification(
  options: StudioNotificationOptions
): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  const notifOptions: NotificationOptions = {
    body: options.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: options.tag || `agent-studio-${Date.now()}`,
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(options.title, notifOptions);
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification constructor below
  }

  try {
    const n = new Notification(options.title, notifOptions);
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        // ignore
      }
      options.onFocus?.();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export function setUnreadTitleBadge(count: number, shortLabel?: string): void {
  if (typeof document === 'undefined') return;
  if (count <= 0) {
    document.title = BASE_DOCUMENT_TITLE;
    return;
  }
  const prefix = shortLabel ? `(${count}) ${shortLabel}` : `(${count}) ตอบแล้ว`;
  document.title = `${prefix} · AgentStudio`;
}

export function clearUnreadTitleBadge(): void {
  if (typeof document === 'undefined') return;
  document.title = BASE_DOCUMENT_TITLE;
}

interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
}

let activeWakeLock: WakeLockSentinelLike | null = null;

export async function acquireGenerationWakeLock(): Promise<void> {
  if (typeof navigator === 'undefined') return;
  const nav = navigator as unknown as {
    wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
  };
  if (!nav.wakeLock || (activeWakeLock && !activeWakeLock.released)) return;
  try {
    activeWakeLock = await nav.wakeLock.request('screen');
  } catch {
    activeWakeLock = null;
  }
}

export async function releaseGenerationWakeLock(): Promise<void> {
  if (!activeWakeLock) return;
  try {
    if (!activeWakeLock.released) {
      await activeWakeLock.release();
    }
  } catch {
    // ignore
  } finally {
    activeWakeLock = null;
  }
}
