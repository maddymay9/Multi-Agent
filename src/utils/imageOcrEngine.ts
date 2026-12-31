import { ProjectFile } from '../types';
import { formatFileSize } from './binaryFileProcessor';

export interface OcrProgressEvent {
  currentIndex: number;
  total: number;
  filename: string;
  stage: string;
  percent: number; // 0..100 overall
}

export interface LocalOcrItemResult {
  fileId: string;
  filename: string;
  text: string;
  confidence: number;
  warning?: string;
}

/**
 * Detects whether an AI response or CLI error message indicates that images/media
 * could not be read, were rejected (HTTP 400 INVALID_ARGUMENT), or the model lacks vision.
 */
export function isMediaVisionFailureText(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const text = raw.toLowerCase();
  const patterns: RegExp[] = [
    /invalid_argument.*(file or media|corrupted|malformed|empty)/i,
    /unable to process input:\s*the file or media data/i,
    /media data is empty,\s*corrupted,\s*or malformed/i,
    /does not support (image|vision|multimodal)/i,
    /unsupported (image|media|mime)/i,
    /image_url.*(not supported|invalid)/i,
    /cannot (read|view|see|process) (the )?(image|screenshot|media)/i,
    /เห็นแค่ชื่อไฟล์/,
    /แค่ชื่อไฟล์กับขนาดภาพ/,
    /ยังไม่เห็นเนื้อภาพจริง/,
    /ไม่เห็นเนื้อภาพ/,
    /มองไม่เห็นภาพ/,
    /ไม่สามารถ(เปิด)?ดู(ไฟล์)?ภาพ/,
    /โมเดล.*ไม่รองรับ.*ภาพ/,
  ];
  return patterns.some((re) => re.test(text));
}

/**
 * Checks whether an uploaded image file has suspicious metadata (e.g., an old Android black canvas upload).
 */
export function detectImageQualityWarning(file: ProjectFile): string | null {
  if (!file.binaryDataUrl || !file.binaryDataUrl.startsWith('data:image/')) {
    return 'ไม่พบข้อมูลภาพต้นฉบับ (อาจเป็นไฟล์เก่าที่ต้องอัปโหลดใหม่)';
  }
  const size = file.binarySize || Math.round((file.binaryDataUrl.length * 3) / 4);
  const w = file.imageWidth || 0;
  const h = file.imageHeight || 0;
  if (size < 16 * 1024 && w * h > 500_000) {
    return `ขนาดเล็กผิดปกติ (${formatFileSize(size)} สำหรับ ${w}×${h}px) — อาจเป็นภาพดำจากการอัปโหลดเวอร์ชันเก่า`;
  }
  return null;
}

/**
 * Preprocess an image dataUrl onto an offscreen canvas for cleaner Thai+English OCR
 * without hitting mobile Chrome memory ceilings.
 */
async function prepareImageForOcr(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }
        // Keep screenshots readable while capping extreme dimensions on mobile
        const maxSide = 2200;
        const scale = Math.min(1, maxSide / Math.max(w, h));
        const tw = Math.max(1, Math.round(w * scale));
        const th = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = tw;
        canvas.height = th;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, tw, th);
        ctx.drawImage(img, 0, 0, tw, th);

        // Quick darkness check: if screenshot is dark-mode UI (mean luminance < 115),
        // invert luminance into dark-text-on-light-background so Tesseract Thai+Eng accuracy jumps sharply.
        const sample = ctx.getImageData(0, 0, tw, th);
        const px = sample.data;
        let lumSum = 0;
        let lumCount = 0;
        const step = Math.max(4, Math.floor(px.length / 4000) * 4);
        for (let i = 0; i < px.length; i += step) {
          lumSum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          lumCount += 1;
        }
        const avgLum = lumCount > 0 ? lumSum / lumCount : 200;
        const invertDarkUi = avgLum < 115;

        // Apply gentle grayscale + contrast boost (and invert if dark-mode screenshot)
        for (let i = 0; i < px.length; i += 4) {
          let gray = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          if (invertDarkUi) gray = 255 - gray;
          // Mild contrast stretch around midpoint
          gray = Math.max(0, Math.min(255, (gray - 128) * 1.28 + 128));
          px[i] = gray;
          px[i + 1] = gray;
          px[i + 2] = gray;
          px[i + 3] = 255;
        }
        ctx.putImageData(sample, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

function cleanOcrText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    // Remove spurious spaces Tesseract often inserts between Thai characters while keeping normal word gaps
    .replace(/([\u0E00-\u0E7F])\s+([\u0E31\u0E34-\u0E3A\u0E47-\u0E4E])/g, '$1$2')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Runs 100% client-side Thai + English OCR using tesseract.js directly in the browser.
 * Works even when the active AI model/CLI has zero vision support or fails with HTTP 400.
 */
export async function runLocalOcrOnFiles(params: {
  files: ProjectFile[];
  languages?: 'tha+eng' | 'eng';
  signal?: AbortSignal;
  onProgress?: (ev: OcrProgressEvent) => void;
}): Promise<LocalOcrItemResult[]> {
  const { files, languages = 'tha+eng', signal, onProgress } = params;
  if (files.length === 0) return [];

  const total = files.length;
  onProgress?.({
    currentIndex: 0,
    total,
    filename: files[0].filename,
    stage: 'กำลังโหลดเอนจิน OCR (ไทย + อังกฤษ)...',
    percent: 4,
  });

  const tesseract = await import('tesseract.js');
  if (signal?.aborted) {
    throw new DOMException('ยกเลิกการสแกน OCR', 'AbortError');
  }

  let activeFileIdx = 0;
  let activeFilename = files[0].filename;

  const logger = (m: { status?: string; progress?: number }) => {
    const status = m?.status || '';
    const p = typeof m?.progress === 'number' ? m.progress : 0;
    if (status === 'recognizing text') {
      const overall = Math.min(
        99,
        Math.round(((activeFileIdx + p) / total) * 92 + 6)
      );
      onProgress?.({
        currentIndex: activeFileIdx + 1,
        total,
        filename: activeFilename,
        stage: `กำลังสแกนภาพที่ ${activeFileIdx + 1}/${total} (${Math.round(p * 100)}%)`,
        percent: overall,
      });
    } else if (status.includes('loading') || status.includes('initializing')) {
      onProgress?.({
        currentIndex: activeFileIdx + 1,
        total,
        filename: activeFilename,
        stage: 'กำลังเตรียมพจนานุกรมภาษาไทย + อังกฤษ...',
        percent: Math.max(5, Math.round(p * 8)),
      });
    }
  };

  let worker: Awaited<ReturnType<typeof tesseract.createWorker>> | null = null;
  try {
    const langArg = languages === 'tha+eng' ? ['tha', 'eng'] : ['eng'];
    try {
      worker = await tesseract.createWorker(langArg, 1, { logger });
    } catch {
      // Fallback to English if Thai traineddata fails to fetch
      worker = await tesseract.createWorker('eng', 1, { logger });
    }

    const results: LocalOcrItemResult[] = [];
    for (let i = 0; i < files.length; i += 1) {
      if (signal?.aborted) {
        throw new DOMException('ยกเลิกการสแกน OCR', 'AbortError');
      }
      const file = files[i];
      activeFileIdx = i;
      activeFilename = file.filename;

      if (!file.binaryDataUrl) {
        results.push({
          fileId: file.id,
          filename: file.filename,
          text: '',
          confidence: 0,
          warning: 'ไม่พบข้อมูลภาพต้นฉบับในไฟล์นี้',
        });
        continue;
      }

      onProgress?.({
        currentIndex: i + 1,
        total,
        filename: file.filename,
        stage: `กำลังปรับความคมชัดภาพที่ ${i + 1}/${total}...`,
        percent: Math.min(98, Math.round((i / total) * 92 + 6)),
      });

      const preparedUrl = await prepareImageForOcr(file.binaryDataUrl);
      if (signal?.aborted) {
        throw new DOMException('ยกเลิกการสแกน OCR', 'AbortError');
      }

      const { data } = await worker.recognize(preparedUrl);
      const cleaned = cleanOcrText(data?.text || '');
      const confidence = Math.round(data?.confidence || 0);
      const warning =
        !cleaned
          ? 'ไม่พบตัวอักษรที่อ่านได้ในภาพนี้ (อาจเป็นภาพมืด ภาพวาดล้วน หรือตัวอักษรเล็กมาก)'
          : detectImageQualityWarning(file) || undefined;

      results.push({
        fileId: file.id,
        filename: file.filename,
        text: cleaned,
        confidence,
        warning,
      });
    }

    onProgress?.({
      currentIndex: total,
      total,
      filename: files[total - 1].filename,
      stage: 'สแกน OCR ครบทุกภาพแล้ว',
      percent: 100,
    });

    return results;
  } finally {
    if (worker) {
      try {
        await worker.terminate();
      } catch {
        // ignore termination error
      }
    }
  }
}

export function buildDefaultImageNotesFilename(mode: 'local-ocr' | 'vision-ai'): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  return mode === 'local-ocr'
    ? `notes/ocr-screenshots-${stamp}.md`
    : `notes/vision-notes-${stamp}.md`;
}

export function compileLocalOcrMarkdown(
  results: LocalOcrItemResult[],
  sourceFiles: ProjectFile[]
): string {
  const fileMap = new Map(sourceFiles.map((f) => [f.id, f]));
  const timestamp = new Date().toLocaleString('th-TH');
  const lines: string[] = [
    `# โน้ตข้อความจากภาพ (Local OCR · ไทย+อังกฤษ)`,
    '',
    `> สร้างเมื่อ: ${timestamp} · จำนวนภาพทั้งหมด: ${results.length} ภาพ · วิธีสแกน: Local Browser OCR (\`tesseract.js\`)`,
    `> โน้ตนี้ถูกสร้างขึ้นเพื่อให้ทีม AI ทุกโมเดลอ่านอ้างอิงระยะยาวได้ทันทีโดยไม่ต้องส่งไฟล์ภาพต้นฉบับซ้ำทุกเทิร์น`,
    '',
    `## สารบัญภาพที่สแกน`,
    ...results.map((r, idx) => {
      const f = fileMap.get(r.fileId);
      const dims = f?.imageWidth && f?.imageHeight ? `${f.imageWidth}×${f.imageHeight}px` : '-';
      const status = r.text
        ? `อ่านได้ (${r.text.length.toLocaleString()} ตัวอักษร · ความมั่นใจ ~${r.confidence}%)`
        : 'ไม่พบข้อความ';
      return `${idx + 1}. \`${r.filename}\` (${dims}) — ${status}`;
    }),
    '',
    '---',
    '',
  ];

  results.forEach((r, idx) => {
    lines.push(`## ภาพที่ ${idx + 1}: ${r.filename}`);
    if (r.warning) {
      lines.push(`> หมายเหตุ: ${r.warning}`);
    }
    lines.push('');
    lines.push(r.text || '_[ไม่พบข้อความที่อ่านได้ในภาพนี้]_');
    lines.push('');
    lines.push('---');
    lines.push('');
  });

  return lines.join('\n').trim() + '\n';
}

export function compileVisionNotesMarkdown(
  batchChunks: string[],
  sourceFiles: ProjectFile[],
  modelName: string
): string {
  const timestamp = new Date().toLocaleString('th-TH');
  const header = [
    `# สรุปและถอดข้อความจากภาพ (AI Vision Notes)`,
    '',
    `> สร้างเมื่อ: ${timestamp} · จำนวนภาพ: ${sourceFiles.length} ภาพ · โมเดล: \`${modelName}\``,
    `> เก็บไฟล์นี้ไว้ใน Workbench เพื่ออ้างอิงระยะยาวโดยไม่ต้องแนบไฟล์ภาพซ้ำในทุกเทิร์น`,
    '',
    `## รายชื่อภาพต้นฉบับ`,
    ...sourceFiles.map((f, idx) => `${idx + 1}. \`${f.filename}\``),
    '',
    '---',
    '',
  ].join('\n');

  return `${header}${batchChunks.filter(Boolean).join('\n\n---\n\n').trim()}\n`;
}
