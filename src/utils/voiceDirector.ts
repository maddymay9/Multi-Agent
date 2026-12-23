/**
 * Voice Director Engine (100% client-side, zero API cost):
 * 1) Speech-to-Text (Web Speech Recognition) for Thai / English voice directing.
 * 2) Multi-Agent Podcast TTS (speechSynthesis) with distinct pitch/rate profiles per speaker
 *    and Android-safe sentence chunking.
 */

export type VoiceLang = 'th-TH' | 'en-US';

export interface SpeechQueueItem {
  id: string;
  speaker: string;
  role?: string;
  text: string;
}

export interface PodcastPlayerSnapshot {
  status: 'idle' | 'playing' | 'paused';
  currentId: string | null;
  currentSpeaker: string | null;
  queueLength: number;
  speed: number;
}

// Minimal browser SpeechRecognition types so TypeScript stays strict without DOM lib gaps
interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}
interface SpeechRecognitionErrorEventLike {
  error: string;
}
interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export interface VoiceRecognitionController {
  start: () => boolean;
  stop: () => void;
}

export function createVoiceRecognizer(options: {
  lang: VoiceLang;
  onStart?: () => void;
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onEnd?: () => void;
  onError?: (thaiMessage: string) => void;
}): VoiceRecognitionController | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  let recognition: SpeechRecognitionInstanceLike | null = null;
  let active = false;

  const mapError = (code: string): string => {
    switch (code) {
      case 'not-allowed':
      case 'service-not-allowed':
        return 'เบราว์เซอร์ยังไม่ได้รับสิทธิ์ใช้ไมโครโฟน กรุณาอนุญาตสิทธิ์ไมค์ก่อนครับ';
      case 'no-speech':
        return 'ไม่ได้ยินเสียงพูด ลองกดไมค์แล้วพูดใหม่อีกครั้งครับ';
      case 'audio-capture':
        return 'ไม่พบไมโครโฟนที่พร้อมใช้งานบนอุปกรณ์นี้';
      case 'network':
        return 'ระบบแปลงเสียงพูดต้องการการเชื่อมต่ออินเทอร์เน็ต';
      default:
        return `ไม่สามารถรับเสียงได้ (${code})`;
    }
  };

  return {
    start: () => {
      if (active) return true;
      try {
        recognition = new Ctor();
        recognition.lang = options.lang;
        recognition.continuous = false;
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
          active = true;
          options.onStart?.();
        };

        recognition.onresult = (event) => {
          let interim = '';
          let finalChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const res = event.results[i];
            const transcript = res[0]?.transcript || '';
            if (res.isFinal) {
              finalChunk += transcript;
            } else {
              interim += transcript;
            }
          }
          if (interim.trim()) options.onInterim?.(interim.trim());
          if (finalChunk.trim()) options.onFinal(finalChunk.trim());
        };

        recognition.onerror = (event) => {
          active = false;
          if (event.error !== 'aborted') {
            options.onError?.(mapError(event.error));
          }
        };

        recognition.onend = () => {
          active = false;
          options.onEnd?.();
        };

        recognition.start();
        return true;
      } catch {
        active = false;
        options.onError?.('ไม่สามารถเปิดไมโครโฟนได้ในเบราว์เซอร์นี้');
        return false;
      }
    },
    stop: () => {
      active = false;
      try {
        recognition?.stop();
      } catch {
        // ignore
      }
    },
  };
}

/**
 * Strips Markdown formatting, fenced code blocks, and XML studio tags into clean spoken prose.
 */
export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' (มีโค้ดตัวอย่างในข้อความ) ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|]+/g, ' ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitSpeechChunks(text: string, maxChars = 220): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChars) return [cleaned];

  const chunks: string[] = [];
  let remaining = cleaned;
  while (remaining.length > maxChars) {
    const slice = remaining.slice(0, maxChars);
    // Prefer breaking at sentence boundaries or spaces
    const breakIdx = Math.max(
      slice.lastIndexOf('。'),
      slice.lastIndexOf('. '),
      slice.lastIndexOf('! '),
      slice.lastIndexOf('? '),
      slice.lastIndexOf('ครับ '),
      slice.lastIndexOf('ค่ะ '),
      slice.lastIndexOf('\n'),
      slice.lastIndexOf(' ')
    );
    const cut = breakIdx > Math.floor(maxChars * 0.45) ? breakIdx + 1 : maxChars;
    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

// Subtle, distinct tone profiles so multi-agent speakers sound noticeably different
const SPEAKER_TONE_PRESETS = [
  { pitch: 1.0, rateMul: 1.0 },
  { pitch: 1.14, rateMul: 1.04 },
  { pitch: 0.88, rateMul: 0.97 },
  { pitch: 1.08, rateMul: 0.96 },
  { pitch: 0.93, rateMul: 1.05 },
  { pitch: 1.18, rateMul: 1.0 },
];

function pickVoiceForText(
  voices: SpeechSynthesisVoice[],
  speakerHash: number,
  hasThai: boolean
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  if (hasThai) {
    const thVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('th'));
    if (thVoices.length > 0) {
      return thVoices[speakerHash % thVoices.length];
    }
  }
  const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (enVoices.length > 0) {
    return enVoices[speakerHash % enVoices.length];
  }
  return voices[speakerHash % voices.length] || null;
}

class PodcastVoiceController {
  private queue: SpeechQueueItem[] = [];
  private activeItem: SpeechQueueItem | null = null;
  private activeChunks: string[] = [];
  private chunkIdx = 0;
  private status: 'idle' | 'playing' | 'paused' = 'idle';
  private speed = 1.05;
  private runNonce = 0;
  private listeners = new Set<(snap: PodcastPlayerSnapshot) => void>();

  public getSnapshot(): PodcastPlayerSnapshot {
    return {
      status: this.status,
      currentId: this.activeItem?.id ?? null,
      currentSpeaker: this.activeItem?.speaker ?? null,
      queueLength: this.queue.length + (this.activeItem ? 1 : 0),
      speed: this.speed,
    };
  }

  public subscribe(listener: (snap: PodcastPlayerSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public setSpeed(nextSpeed: number) {
    this.speed = Math.max(0.75, Math.min(1.6, nextSpeed));
    this.emit();
  }

  public speakSingle(item: SpeechQueueItem) {
    if (!isSpeechSynthesisSupported()) return;
    this.stop();
    this.enqueue([item]);
  }

  public enqueue(items: SpeechQueueItem[]) {
    if (!isSpeechSynthesisSupported()) return;
    const valid = items
      .map((item) => ({
        ...item,
        text: cleanTextForSpeech(item.text),
      }))
      .filter((item) => item.text.length > 0);
    if (valid.length === 0) return;

    this.queue.push(...valid);
    if (this.status === 'idle') {
      this.playNextItem();
    } else {
      this.emit();
    }
  }

  public pause() {
    if (!isSpeechSynthesisSupported() || this.status !== 'playing') return;
    try {
      window.speechSynthesis.pause();
      this.status = 'paused';
      this.emit();
    } catch {
      // ignore
    }
  }

  public resume() {
    if (!isSpeechSynthesisSupported() || this.status !== 'paused') return;
    try {
      window.speechSynthesis.resume();
      this.status = 'playing';
      this.emit();
    } catch {
      // ignore
    }
  }

  public skipNext() {
    if (!isSpeechSynthesisSupported()) return;
    this.runNonce += 1;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
    this.activeItem = null;
    this.activeChunks = [];
    this.chunkIdx = 0;
    this.playNextItem();
  }

  public stop() {
    this.runNonce += 1;
    this.queue = [];
    this.activeItem = null;
    this.activeChunks = [];
    this.chunkIdx = 0;
    this.status = 'idle';
    if (isSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    this.emit();
  }

  private playNextItem() {
    const next = this.queue.shift() || null;
    if (!next) {
      this.activeItem = null;
      this.activeChunks = [];
      this.chunkIdx = 0;
      this.status = 'idle';
      this.emit();
      return;
    }

    this.activeItem = next;
    // Introduce speaker cleanly when multiple voices are queued or for clarity
    const intro = `${next.speaker} พูดว่า. `;
    const fullText = `${intro}${next.text}`;
    this.activeChunks = splitSpeechChunks(fullText, 220);
    this.chunkIdx = 0;
    this.status = 'playing';
    this.emit();
    this.speakCurrentChunk(this.runNonce);
  }

  private speakCurrentChunk(nonce: number) {
    if (nonce !== this.runNonce || !this.activeItem) return;
    const chunk = this.activeChunks[this.chunkIdx];
    if (!chunk) {
      this.playNextItem();
      return;
    }

    const synth = window.speechSynthesis;
    const utter = new SpeechSynthesisUtterance(chunk);
    const hasThai = /[\u0E00-\u0E7F]/.test(chunk);
    utter.lang = hasThai ? 'th-TH' : 'en-US';

    const hash = hashString(this.activeItem.speaker);
    const profile = SPEAKER_TONE_PRESETS[hash % SPEAKER_TONE_PRESETS.length];
    const voices = synth.getVoices ? synth.getVoices() : [];
    const chosenVoice = pickVoiceForText(voices, hash, hasThai);
    if (chosenVoice) {
      utter.voice = chosenVoice;
      utter.lang = chosenVoice.lang;
    }
    utter.pitch = profile.pitch;
    utter.rate = Math.max(0.7, Math.min(1.8, this.speed * profile.rateMul));

    utter.onend = () => {
      if (nonce !== this.runNonce) return;
      this.chunkIdx += 1;
      this.speakCurrentChunk(nonce);
    };

    utter.onerror = () => {
      if (nonce !== this.runNonce) return;
      // Advance gracefully so queue never stalls on a bad chunk
      this.chunkIdx += 1;
      this.speakCurrentChunk(nonce);
    };

    try {
      synth.speak(utter);
    } catch {
      this.stop();
    }
  }
}

export const podcastVoicePlayer = new PodcastVoiceController();
