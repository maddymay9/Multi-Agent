import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ProjectFile } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const IMAGE_EXT_MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
};

export interface ProcessedUploadedFile {
  content: string;
  mimeType?: string;
  binaryDataUrl?: string;
  binarySize?: number;
  imageWidth?: number;
  imageHeight?: number;
  pageCount?: number;
  previewThumbnailUrl?: string;
  summaryText: string;
}

export function getFileExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : '';
}

export function isBinaryImageFilename(filename: string, mimeType?: string): boolean {
  if (mimeType && mimeType.startsWith('image/') && mimeType !== 'image/svg+xml') return true;
  const ext = getFileExtension(filename);
  return Boolean(IMAGE_EXT_MIME[ext]);
}

export function isPdfFilename(filename: string, mimeType?: string): boolean {
  if (mimeType === 'application/pdf') return true;
  return getFileExtension(filename) === 'pdf';
}

export function isBinaryImageProjectFile(file: ProjectFile | null | undefined): boolean {
  if (!file) return false;
  if (file.mimeType && file.mimeType.startsWith('image/') && file.mimeType !== 'image/svg+xml') {
    return true;
  }
  return Boolean(file.binaryDataUrl?.startsWith('data:image/'));
}

export function isPdfProjectFile(file: ProjectFile | null | undefined): boolean {
  if (!file) return false;
  if (file.mimeType === 'application/pdf') return true;
  return Boolean(file.binaryDataUrl?.startsWith('data:application/pdf'));
}

export function isLegacyCorruptedBinaryFile(file: ProjectFile | null | undefined): boolean {
  if (!file || file.binaryDataUrl) return false;
  const isMediaExt =
    isBinaryImageFilename(file.filename) || isPdfFilename(file.filename);
  if (!isMediaExt) return false;
  const head = file.content.slice(0, 64);
  return head.includes('\uFFFD') || head.startsWith('%PDF-') || head.includes('IHDR');
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ได้'));
    reader.readAsDataURL(file);
  });
}

async function loadImageDimensions(
  dataUrl: string
): Promise<{ img: HTMLImageElement; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      try {
        if (typeof img.decode === 'function') {
          await img.decode();
        }
      } catch {
        // Proceed with already-loaded image element
      }
      resolve({
        img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
      });
    };
    img.onerror = () => reject(new Error('ไม่สามารถถอดรหัสภาพได้'));
    img.src = dataUrl;
  });
}

function isCanvasSuspiciouslyBlack(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const cols = 6;
    const rows = 6;
    let sampled = 0;
    let nonBlack = 0;
    for (let r = 1; r <= rows; r += 1) {
      const y = Math.min(height - 1, Math.max(0, Math.floor((height * r) / (rows + 1))));
      for (let c = 1; c <= cols; c += 1) {
        const x = Math.min(width - 1, Math.max(0, Math.floor((width * c) / (cols + 1))));
        const data = ctx.getImageData(x, y, 1, 1).data;
        sampled += 1;
        // Count pixel as valid content if any RGB channel is non-black or pixel is transparent
        if (data[0] > 3 || data[1] > 3 || data[2] > 3 || data[3] < 250) {
          nonBlack += 1;
        }
      }
    }
    return sampled > 0 && nonBlack === 0;
  } catch {
    return false;
  }
}

async function normalizeImageForStudio(
  file: File
): Promise<{
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  size: number;
}> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const ext = getFileExtension(file.name);
  const detectedMime =
    (file.type && file.type.startsWith('image/') ? file.type : IMAGE_EXT_MIME[ext]) || 'image/png';

  try {
    const { img, width, height } = await loadImageDimensions(rawDataUrl);
    // Keep standard mobile/Android tall screenshots (e.g. 1080x2400) untouched so Canvas never corrupts them
    const maxDim = 2560;
    const maxRawBytes = 3.5 * 1024 * 1024;
    const needsResize =
      width > maxDim || height > maxDim || file.size > maxRawBytes;

    if (!needsResize || width === 0 || height === 0) {
      return {
        dataUrl: rawDataUrl,
        mimeType: detectedMime,
        width,
        height,
        size: file.size,
      };
    }

    const scale = Math.min(1, maxDim / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      return { dataUrl: rawDataUrl, mimeType: detectedMime, width, height, size: file.size };
    }

    const outMime =
      detectedMime === 'image/png' && file.size < 2.2 * 1024 * 1024
        ? 'image/png'
        : 'image/jpeg';

    if (outMime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
    }

    // Prefer createImageBitmap on mobile Chrome to avoid GPU blank/black canvas texture bugs
    let drewWithBitmap = false;
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        ctx.drawImage(bitmap, 0, 0, targetW, targetH);
        bitmap.close?.();
        drewWithBitmap = true;
      } catch {
        drewWithBitmap = false;
      }
    }
    if (!drewWithBitmap) {
      ctx.drawImage(img, 0, 0, targetW, targetH);
    }

    // Anti-black-image safeguard: if Android Chrome failed to rasterize onto Canvas, keep original image intact
    if (file.size > 25 * 1024 && isCanvasSuspiciouslyBlack(ctx, targetW, targetH)) {
      return {
        dataUrl: rawDataUrl,
        mimeType: detectedMime,
        width,
        height,
        size: file.size,
      };
    }

    const outDataUrl = canvas.toDataURL(outMime, 0.9);
    const estBytes = Math.round((outDataUrl.length * 3) / 4);
    if (estBytes < 12 * 1024 && file.size > 60 * 1024) {
      return {
        dataUrl: rawDataUrl,
        mimeType: detectedMime,
        width,
        height,
        size: file.size,
      };
    }

    return {
      dataUrl: outDataUrl,
      mimeType: outMime,
      width: targetW,
      height: targetH,
      size: estBytes,
    };
  } catch {
    return {
      dataUrl: rawDataUrl,
      mimeType: detectedMime,
      width: 0,
      height: 0,
      size: file.size,
    };
  }
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function extractPdfDetails(
  bytes: Uint8Array,
  filename: string,
  fileSize: number
): Promise<{
  extractedMarkdown: string;
  pageCount: number;
  previewThumbnailUrl?: string;
  totalExtractedChars: number;
}> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;
  const maxPagesToExtract = Math.min(pageCount, 120);

  let previewThumbnailUrl: string | undefined;
  const pageBlocks: string[] = [];
  let totalExtractedChars = 0;

  for (let pageNum = 1; pageNum <= maxPagesToExtract; pageNum += 1) {
    const page = await pdf.getPage(pageNum);

    // Render crisp Page 1 thumbnail for Gallery & quick preview
    if (pageNum === 1 && typeof document !== 'undefined') {
      try {
        const baseViewport = page.getViewport({ scale: 1 });
        const thumbScale = Math.min(1.5, 560 / Math.max(baseViewport.width, 1));
        const viewport = page.getViewport({ scale: thumbScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          previewThumbnailUrl = canvas.toDataURL('image/jpeg', 0.84);
        }
      } catch {
        // Non-fatal thumbnail error
      }
    }

    try {
      const textContent = await page.getTextContent();
      let pageText = '';
      let lastY: number | null = null;
      for (const rawItem of textContent.items) {
        const item = rawItem as {
          str?: string;
          hasEOL?: boolean;
          transform?: number[];
        };
        if (typeof item.str !== 'string') continue;
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : null;
        if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
          pageText += '\n';
        }
        pageText += item.str;
        if (item.hasEOL) {
          pageText += '\n';
        }
        if (y !== null) lastY = y;
      }
      const cleaned = pageText.replace(/\n{3,}/g, '\n\n').trim();
      if (cleaned) {
        totalExtractedChars += cleaned.length;
        pageBlocks.push(`## หน้า ${pageNum} / ${pageCount}\n\n${cleaned}`);
      }
    } catch {
      // Skip unreadable page text cleanly
    }
  }

  const headerLines = [
    `# เอกสาร PDF: ${filename}`,
    `- จำนวนหน้า: ${pageCount} หน้า${pageCount > maxPagesToExtract ? ` (สกัดข้อความ ${maxPagesToExtract} หน้าแรก)` : ''}`,
    `- ขนาดไฟล์: ${formatFileSize(fileSize)}`,
    totalExtractedChars > 0
      ? `- ข้อความที่สกัดได้: ${totalExtractedChars.toLocaleString()} ตัวอักษร (ส่งทั้งข้อความและไฟล์ PDF จริงให้โมเดล Gemini)`
      : `- หมายเหตุ: PDF นี้เป็นภาพสแกน (ไม่พบข้อความแบบเลือกได้) — โมเดล Gemini จะมองเห็นหน้าเอกสารจริงผ่านโหมด Multimodal โดยตรง`,
  ];

  const extractedMarkdown =
    pageBlocks.length > 0
      ? `${headerLines.join('\n')}\n\n---\n\n${pageBlocks.join('\n\n---\n\n')}`
      : `${headerLines.join('\n')}\n`;

  try {
    await loadingTask.destroy();
  } catch {
    // ignore cleanup error
  }

  return {
    extractedMarkdown,
    pageCount,
    previewThumbnailUrl,
    totalExtractedChars,
  };
}

export async function processUploadedFile(file: File): Promise<ProcessedUploadedFile> {
  // 1. Raster Images (PNG / JPG / WEBP / GIF / etc.) — SVG stays text code!
  if (isBinaryImageFilename(file.name, file.type)) {
    const normalized = await normalizeImageForStudio(file);
    const dimLabel =
      normalized.width && normalized.height
        ? `${normalized.width} × ${normalized.height} px`
        : 'ไม่ทราบความละเอียด';
    const content = [
      `# ไฟล์ภาพแนบ: ${file.name}`,
      `- ประเภทไฟล์: ${normalized.mimeType}`,
      `- ขนาดภาพ: ${dimLabel}`,
      `- ขนาดไฟล์: ${formatFileSize(normalized.size)}`,
      `- การส่งให้ทีม AI: แนบภาพจริง (Multimodal Vision) ให้โมเดลมองเห็นโดยตรงเมื่อเปิดไฟล์นี้ใน Context`,
    ].join('\n');

    return {
      content,
      mimeType: normalized.mimeType,
      binaryDataUrl: normalized.dataUrl,
      binarySize: normalized.size,
      imageWidth: normalized.width || undefined,
      imageHeight: normalized.height || undefined,
      previewThumbnailUrl: normalized.dataUrl,
      summaryText: `ภาพจริง (${dimLabel}, ${formatFileSize(normalized.size)}) — ทีม AI มองเห็นภาพนี้ได้โดยตรง`,
    };
  }

  // 2. PDF Documents (.pdf)
  if (isPdfFilename(file.name, file.type)) {
    const dataUrl = await readFileAsDataUrl(file);
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    try {
      const pdfInfo = await extractPdfDetails(bytes, file.name, file.size);
      return {
        content: pdfInfo.extractedMarkdown,
        mimeType: 'application/pdf',
        binaryDataUrl: dataUrl,
        binarySize: file.size,
        pageCount: pdfInfo.pageCount,
        previewThumbnailUrl: pdfInfo.previewThumbnailUrl,
        summaryText: `เอกสาร PDF ${pdfInfo.pageCount} หน้า (${formatFileSize(file.size)}, สกัดข้อความได้ ${pdfInfo.totalExtractedChars.toLocaleString()} ตัวอักษร) — พรีวิวหน้าจริงได้และทีม AI อ่านได้ครบ`,
      };
    } catch {
      const fallbackContent = [
        `# เอกสาร PDF: ${file.name}`,
        `- ขนาดไฟล์: ${formatFileSize(file.size)}`,
        `- หมายเหตุ: ไม่สามารถสกัดข้อความอัตโนมัติได้ แต่ระบบยังแนบไฟล์ PDF จริงให้โมเดล Gemini อ่านได้โดยตรง`,
      ].join('\n');
      return {
        content: fallbackContent,
        mimeType: 'application/pdf',
        binaryDataUrl: dataUrl,
        binarySize: file.size,
        summaryText: `เอกสาร PDF (${formatFileSize(file.size)}) — แนบไฟล์จริงให้ทีม AI แล้ว`,
      };
    }
  }

  // 3. Regular text / code / JSON / Markdown / SVG files
  const text = await file.text();
  return {
    content: text,
    summaryText: `${text.length.toLocaleString()} ตัวอักษร`,
  };
}

export async function renderPdfPageToCanvas(
  binaryDataUrl: string,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale = 1.4
): Promise<{ totalPages: number; width: number; height: number }> {
  const bytes = dataUrlToUint8Array(binaryDataUrl);
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const pdf = await loadingTask.promise;
  try {
    const safePage = Math.min(Math.max(1, pageNumber), pdf.numPages);
    const page = await pdf.getPage(safePage);
    const viewport = page.getViewport({ scale });
    const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    canvas.width = Math.max(1, Math.round(viewport.width * dpr));
    canvas.height = Math.max(1, Math.round(viewport.height * dpr));
    canvas.style.width = `${Math.round(viewport.width)}px`;
    canvas.style.height = `${Math.round(viewport.height)}px`;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, viewport.width, viewport.height);
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    }
    return {
      totalPages: pdf.numPages,
      width: Math.round(viewport.width),
      height: Math.round(viewport.height),
    };
  } finally {
    try {
      await loadingTask.destroy();
    } catch {
      // ignore
    }
  }
}
