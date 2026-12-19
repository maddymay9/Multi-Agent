/**
 * Background completion notifications, Web Audio chime, tab unread badge,
 * and Screen Wake Lock utilities for desktop browsers and installed Android/iOS PWAs.
 */

const BASE_DOCUMENT_TITLE = 'Multi-Agent AI Studio & Artifact Workbench';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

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
 * Plays a gentle two-tone synthesized chime using Web Audio API (no external audio files needed).
 */
export function playNotificationChime(): void {
  if (typeof window === 'undefined') return;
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
    const playTone = (freq: number, startOffset: number, duration: number, peakGain: number) => {
      if (!sharedAudioCtx) return;
      const osc = sharedAudioCtx.createOscillator();
      const gain = sharedAudioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);

      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);

      osc.connect(gain);
      gain.connect(sharedAudioCtx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    // Soft C5 -> E5 studio completion chime
    playTone(523.25, 0, 0.22, 0.09);
    playTone(659.25, 0.11, 0.28, 0.11);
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

/**
 * Requests Screen Wake Lock while AI generation is active so mobile browsers
 * are less likely to throttle or suspend active SSE streams.
 */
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
