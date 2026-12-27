import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';

export type DocumentPaperTheme = 'light' | 'dark';

export interface PdfExportOptions {
  title?: string;
  orientation?: 'portrait' | 'landscape';
  theme?: DocumentPaperTheme;
  marginMm?: number;
  scale?: number;
}

export interface ImageExportOptions {
  scale?: number;
  background?: 'transparent' | 'dark' | 'light' | string;
  width?: number;
}

const MIME_BY_EXT: Record<string, string> = {
  svg: 'image/svg+xml;charset=utf-8',
  png: 'image/png',
  pdf: 'application/pdf',
  html: 'text/html;charset=utf-8',
  htm: 'text/html;charset=utf-8',
  md: 'text/markdown;charset=utf-8',
  markdown: 'text/markdown;charset=utf-8',
  csv: 'text/csv;charset=utf-8',
  json: 'application/json;charset=utf-8',
  txt: 'text/plain;charset=utf-8',
  xml: 'application/xml;charset=utf-8',
  css: 'text/css;charset=utf-8',
  js: 'text/javascript;charset=utf-8',
  ts: 'text/typescript;charset=utf-8',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function sanitizeExportFilename(baseName: string, extension?: string): string {
  const cleanedBase = (baseName || 'studio-artifact')
    .trim()
    .replace(/^.*\//, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  const safeBase = cleanedBase || `studio-export-${Date.now()}`;
  if (!extension) return safeBase;

  const cleanExt = extension.replace(/^\./, '').toLowerCase();
  const stripped = safeBase.replace(/\.[^.]{1,10}$/, '');
  return `${stripped || safeBase}.${cleanExt}`;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function exportRawFile(content: string, filename: string, mimeType?: string): void {
  const ext = filename.split('.').pop()?.toLowerCase() || 'txt';
  const resolvedMime = mimeType || MIME_BY_EXT[ext] || 'text/plain;charset=utf-8';
  const withBom = ext === 'csv' && !content.startsWith('\uFEFF') ? `\uFEFF${content}` : content;
  const blob = new Blob([withBom], { type: resolvedMime });
  downloadBlob(blob, sanitizeExportFilename(filename));
}

// ---------------------------------------------------------------------------
// SVG Normalization, XML-Safe Escaping & Reliable Rasterization
// ---------------------------------------------------------------------------

/**
 * Escapes bare '&' characters in SVG markup so strict XML image loaders never fail
 * on titles like "Arc Director & Meta-Novel".
 */
function sanitizeSvgXmlEntities(svg: string): string {
  return svg
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*["'][^"']*["']/gi, '')
    .replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/g, '&amp;');
}

export function extractAndNormalizeSvg(rawCode: string): {
  svg: string;
  width: number;
  height: number;
} {
  const trimmed = rawCode.trim();
  const match = trimmed.match(/<svg\b[\s\S]*<\/svg>/i);
  let svg = sanitizeSvgXmlEntities(match ? match[0] : trimmed);

  if (!/^<svg\b/i.test(svg)) {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600">${svg}</svg>`;
  }

  if (!/\bxmlns=/.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (svg.includes('xlink:href') && !/\bxmlns:xlink=/.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  }

  let width = 1000;
  let height = 640;

  const viewBoxMatch = svg.match(
    /\bviewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i
  );
  if (viewBoxMatch) {
    const vbW = parseFloat(viewBoxMatch[3]);
    const vbH = parseFloat(viewBoxMatch[4]);
    if (Number.isFinite(vbW) && vbW > 10 && Number.isFinite(vbH) && vbH > 10) {
      width = Math.round(vbW);
      height = Math.round(vbH);
    }
  } else {
    const wMatch = svg.match(/\bwidth\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
    const hMatch = svg.match(/\bheight\s*=\s*["']\s*([\d.]+)(?:px)?\s*["']/i);
    const parsedW = wMatch ? parseFloat(wMatch[1]) : NaN;
    const parsedH = hMatch ? parseFloat(hMatch[1]) : NaN;
    if (Number.isFinite(parsedW) && parsedW > 10) width = Math.round(parsedW);
    if (Number.isFinite(parsedH) && parsedH > 10) height = Math.round(parsedH);
  }

  const openTagEnd = svg.indexOf('>');
  if (openTagEnd > 0) {
    let openTag = svg.slice(0, openTagEnd);
    const rest = svg.slice(openTagEnd);
    if (!/\bwidth\s*=/.test(openTag) || /\bwidth\s*=\s*["']100%["']/.test(openTag)) {
      openTag = openTag.replace(/\bwidth\s*=\s*["'][^"']*["']/, '').trimEnd() + ` width="${width}"`;
    }
    if (!/\bheight\s*=/.test(openTag) || /\bheight\s*=\s*["']100%["']/.test(openTag)) {
      openTag =
        openTag.replace(/\bheight\s*=\s*["'][^"']*["']/, '').trimEnd() + ` height="${height}"`;
    }
    svg = `${openTag}${rest}`;
  }

  return { svg, width, height };
}

export function exportSvgFile(svgCode: string, filename = 'visual-diagram.svg'): void {
  const { svg } = extractAndNormalizeSvg(svgCode);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  downloadBlob(blob, sanitizeExportFilename(filename, 'svg'));
}

export async function rasterizeSvgToPngCanvas(
  svgCode: string,
  options: ImageExportOptions = {}
): Promise<{ canvas: HTMLCanvasElement; width: number; height: number }> {
  const { svg, width, height } = extractAndNormalizeSvg(svgCode);
  const desiredScale = options.scale ?? 2;
  const maxDim = 2800;
  const clampedScale = Math.min(
    desiredScale,
    maxDim / Math.max(width, 1),
    maxDim / Math.max(height, 1)
  );
  const finalW = Math.max(1, Math.round(width * clampedScale));
  const finalH = Math.max(1, Math.round(height * clampedScale));

  const bgColor =
    options.background === 'transparent'
      ? null
      : options.background === 'light'
      ? '#ffffff'
      : options.background === 'dark' || !options.background
      ? '#0b1120'
      : options.background;

  const styledSvg = svg.replace(
    />/,
    `><style>text,tspan{font-family:'Noto Sans Thai','Sarabun','Segoe UI',system-ui,sans-serif;}</style>`
  );

  const loadImageWithTimeout = (src: string) =>
    withTimeout(
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('SVG image decode failed'));
        img.src = src;
      }),
      4500,
      'SVG decode timeout'
    );

  // Attempt 1: Native Blob URL / Data URI SVG → Canvas (fastest & sharpest)
  const svgBlob = new Blob([styledSvg], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);
  try {
    let img: HTMLImageElement | null = null;
    try {
      img = await loadImageWithTimeout(blobUrl);
    } catch {
      try {
        const dataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(styledSvg)}`;
        img = await loadImageWithTimeout(dataUri);
      } catch {
        img = null;
      }
    }

    if (img) {
      const canvas = document.createElement('canvas');
      canvas.width = finalW;
      canvas.height = finalH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (bgColor) {
          ctx.fillStyle = bgColor;
          ctx.fillRect(0, 0, finalW, finalH);
        }
        ctx.drawImage(img, 0, 0, finalW, finalH);
        return { canvas, width: finalW, height: finalH };
      }
    }
  } finally {
    URL.revokeObjectURL(blobUrl);
  }

  // Attempt 2: Forgiving HTML5 DOM parser + html2canvas-pro fallback (handles slightly imperfect SVG)
  const fallbackCanvas = await captureSameDocHtmlToCanvas(
    `<div style="padding:12px;display:flex;justify-content:center;align-items:center;background:${
      bgColor || 'transparent'
    };">${svg}</div>`,
    {
      widthPx: Math.min(Math.max(width + 24, 600), 1400),
      scale: Math.min(desiredScale, 2),
      backgroundColor: bgColor,
      skipSvgPreRasterize: true,
    }
  );
  return { canvas: fallbackCanvas, width: fallbackCanvas.width, height: fallbackCanvas.height };
}

export async function exportSvgToPng(
  svgCode: string,
  filename = 'visual-diagram.png',
  options: ImageExportOptions = {}
): Promise<void> {
  const { canvas } = await rasterizeSvgToPngCanvas(svgCode, options);
  const pngBlob = await canvasToPngBlob(canvas);
  downloadBlob(pngBlob, sanitizeExportFilename(filename, 'png'));
}

export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
          return;
        }
        try {
          const dataUrl = canvas.toDataURL('image/png');
          const bin = atob(dataUrl.split(',')[1] || '');
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          resolve(new Blob([bytes], { type: 'image/png' }));
        } catch (err) {
          reject(err instanceof Error ? err : new Error('ไม่สามารถสร้างไฟล์ PNG ได้'));
        }
      }, 'image/png');
    } catch (err) {
      reject(err instanceof Error ? err : new Error('ไม่สามารถสร้างไฟล์ PNG ได้'));
    }
  });
}

// ---------------------------------------------------------------------------
// Markdown (+ Embedded SVG!) → HTML Converter
// ---------------------------------------------------------------------------

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlineMarkdownToHtml(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
  );
  return out;
}

function isMarkdownTableSep(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitMarkdownTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

export function markdownToBodyHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code blocks (SVG renders LIVE as vector figure!)
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim().toLowerCase();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      const rawBlock = codeLines.join('\n').trim();

      if (lang === 'svg' || (!lang && /^<svg\b[\s\S]*<\/svg>$/i.test(rawBlock))) {
        const { svg } = extractAndNormalizeSvg(rawBlock);
        htmlParts.push(`<figure class="svg-figure">${svg}</figure>`);
      } else {
        htmlParts.push(
          `<div class="code-box"><div class="code-lang">${escapeHtml(
            lang || 'code'
          )}</div><pre><code>${escapeHtml(rawBlock)}</code></pre></div>`
        );
      }
      continue;
    }

    if (line.trim() === '') {
      i++;
      continue;
    }

    // GFM Table
    if (line.includes('|') && i + 1 < lines.length && isMarkdownTableSep(lines[i + 1])) {
      const headers = splitMarkdownTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        rows.push(splitMarkdownTableRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers
        .map((h) => `<th>${renderInlineMarkdownToHtml(h)}</th>`)
        .join('')}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map(
          (row) =>
            `<tr>${headers
              .map((_, cIdx) => `<td>${renderInlineMarkdownToHtml(row[cIdx] ?? '')}</td>`)
              .join('')}</tr>`
        )
        .join('')}</tbody>`;
      htmlParts.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      htmlParts.push(`<h${level}>${renderInlineMarkdownToHtml(headingMatch[2])}</h${level}>`);
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      htmlParts.push('<hr />');
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      htmlParts.push(
        `<blockquote>${qLines.map((q) => `<p>${renderInlineMarkdownToHtml(q)}</p>`).join('')}</blockquote>`
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const text = lines[i].replace(/^\s*[-*+]\s+/, '');
        const cbMatch = text.match(/^\[( |x|X)\]\s+(.*)$/);
        if (cbMatch) {
          const checked = cbMatch[1].toLowerCase() === 'x';
          items.push(
            `<li class="task-item"><span class="task-box ${checked ? 'checked' : ''}">${
              checked ? '✓' : ''
            }</span><span>${renderInlineMarkdownToHtml(cbMatch[2])}</span></li>`
          );
        } else {
          items.push(`<li>${renderInlineMarkdownToHtml(text)}</li>`);
        }
        i++;
      }
      htmlParts.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const text = lines[i].replace(/^\s*\d+\.\s+/, '');
        items.push(`<li>${renderInlineMarkdownToHtml(text)}</li>`);
        i++;
      }
      htmlParts.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Inline raw <svg>...</svg>
    if (/^\s*<svg\b/i.test(line)) {
      const svgLines: string[] = [line];
      if (!/<\/svg>/i.test(line)) {
        i++;
        while (i < lines.length) {
          svgLines.push(lines[i]);
          if (/<\/svg>/i.test(lines[i])) {
            i++;
            break;
          }
          i++;
        }
      } else {
        i++;
      }
      const { svg } = extractAndNormalizeSvg(svgLines.join('\n'));
      htmlParts.push(`<figure class="svg-figure">${svg}</figure>`);
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !(lines[i].includes('|') && i + 1 < lines.length && isMarkdownTableSep(lines[i + 1])) &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*<svg\b/i.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }
    htmlParts.push(`<p>${paraLines.map((p) => renderInlineMarkdownToHtml(p)).join('<br />')}</p>`);
  }

  return htmlParts.join('\n');
}

export function buildScopedDocumentCss(rootSelector: string, theme: DocumentPaperTheme): string {
  const isDark = theme === 'dark';
  return `
  ${rootSelector}, ${rootSelector} * { box-sizing: border-box; }
  ${rootSelector} {
    background: ${isDark ? '#0b1120' : '#ffffff'};
    color: ${isDark ? '#e2e8f0' : '#0f172a'};
    font-family: 'Noto Sans Thai', 'Sarabun', system-ui, -apple-system, sans-serif;
    font-size: 14px;
    line-height: 1.72;
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  ${rootSelector} .doc-sheet {
    width: 100%;
    padding: 34px 40px 42px;
    background: ${isDark ? '#0b1120' : '#ffffff'};
  }
  ${rootSelector} .doc-header {
    border-bottom: 2px solid ${isDark ? '#1e293b' : '#cbd5e1'};
    padding-bottom: 14px;
    margin-bottom: 22px;
  }
  ${rootSelector} .doc-kicker {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${isDark ? '#38bdf8' : '#0284c7'};
    margin-bottom: 6px;
  }
  ${rootSelector} .doc-title {
    margin: 0;
    font-size: 23px;
    font-weight: 700;
    line-height: 1.32;
    color: ${isDark ? '#f8fafc' : '#0f172a'};
  }
  ${rootSelector} .doc-meta {
    margin-top: 6px;
    font-size: 12px;
    color: ${isDark ? '#94a3b8' : '#64748b'};
  }
  ${rootSelector} h1 {
    font-size: 19px;
    font-weight: 700;
    margin: 24px 0 10px;
    padding-bottom: 6px;
    border-bottom: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'};
    color: ${isDark ? '#f8fafc' : '#0f172a'};
  }
  ${rootSelector} h2 {
    font-size: 16.5px;
    font-weight: 700;
    margin: 20px 0 8px;
    color: ${isDark ? '#7dd3fc' : '#0369a1'};
  }
  ${rootSelector} h3 {
    font-size: 14.5px;
    font-weight: 600;
    margin: 15px 0 6px;
    color: ${isDark ? '#e2e8f0' : '#1e293b'};
  }
  ${rootSelector} h4 {
    font-size: 13px;
    font-weight: 700;
    margin: 12px 0 5px;
    color: ${isDark ? '#94a3b8' : '#475569'};
  }
  ${rootSelector} p { margin: 8px 0 12px; }
  ${rootSelector} ul, ${rootSelector} ol { margin: 8px 0 14px; padding-left: 24px; }
  ${rootSelector} ul { list-style-type: disc; }
  ${rootSelector} ol { list-style-type: decimal; }
  ${rootSelector} li { margin: 4px 0; }
  ${rootSelector} li.task-item { list-style: none; margin-left: -20px; display: flex; align-items: flex-start; gap: 8px; }
  ${rootSelector} .task-box {
    display: inline-flex; align-items: center; justify-content: center;
    width: 15px; height: 15px; margin-top: 4px; border-radius: 3px; flex-shrink: 0;
    font-size: 10px; font-weight: 700;
    border: 1.5px solid ${isDark ? '#475569' : '#94a3b8'};
  }
  ${rootSelector} .task-box.checked {
    border-color: #10b981;
    background: #d1fae5;
    color: #059669;
  }
  ${rootSelector} blockquote {
    margin: 14px 0;
    padding: 10px 16px;
    border-left: 3.5px solid ${isDark ? '#38bdf8' : '#0284c7'};
    background: ${isDark ? '#111b30' : '#f0f9ff'};
    border-radius: 0 8px 8px 0;
    color: ${isDark ? '#cbd5e1' : '#334155'};
  }
  ${rootSelector} blockquote p { margin: 4px 0; }
  ${rootSelector} hr { border: 0; border-top: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'}; margin: 18px 0; }
  ${rootSelector} a { color: ${isDark ? '#38bdf8' : '#0284c7'}; text-decoration: underline; }
  ${rootSelector} .inline-code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
    padding: 1px 6px;
    border-radius: 4px;
    background: ${isDark ? '#1e293b' : '#f1f5f9'};
    color: ${isDark ? '#7dd3fc' : '#0369a1'};
  }
  ${rootSelector} .code-box {
    margin: 14px 0;
    border-radius: 10px;
    overflow: hidden;
    border: 1px solid ${isDark ? '#1e293b' : '#cbd5e1'};
    background: ${isDark ? '#070b14' : '#f8fafc'};
  }
  ${rootSelector} .code-lang {
    padding: 5px 12px;
    font-size: 11px;
    font-family: ui-monospace, monospace;
    color: ${isDark ? '#94a3b8' : '#475569'};
    background: ${isDark ? '#0f172a' : '#e2e8f0'};
    border-bottom: 1px solid ${isDark ? '#1e293b' : '#cbd5e1'};
  }
  ${rootSelector} .code-box pre {
    margin: 0;
    padding: 12px 14px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 11.5px;
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: break-word;
    color: ${isDark ? '#e2e8f0' : '#0f172a'};
  }
  ${rootSelector} .table-wrap {
    margin: 16px 0;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid ${isDark ? '#1e293b' : '#cbd5e1'};
  }
  ${rootSelector} table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  ${rootSelector} th {
    text-align: left;
    padding: 9px 12px;
    font-weight: 700;
    background: ${isDark ? '#132038' : '#f1f5f9'};
    color: ${isDark ? '#f1f5f9' : '#0f172a'};
    border-bottom: 1px solid ${isDark ? '#1e293b' : '#cbd5e1'};
  }
  ${rootSelector} td {
    padding: 8px 12px;
    vertical-align: top;
    border-bottom: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'};
    color: ${isDark ? '#cbd5e1' : '#334155'};
  }
  ${rootSelector} tr:last-child td { border-bottom: 0; }
  ${rootSelector} .svg-figure {
    margin: 18px 0;
    padding: 14px;
    border-radius: 12px;
    border: 1px solid ${isDark ? '#1e293b' : '#cbd5e1'};
    background: ${isDark ? '#080e1c' : '#f8fafc'};
    text-align: center;
  }
  ${rootSelector} .svg-figure svg,
  ${rootSelector} .svg-figure img {
    max-width: 100%;
    height: auto;
    display: block;
    margin: 0 auto;
  }
`;
}

function buildStyledDocumentFragment(params: {
  title: string;
  bodyHtml: string;
  subtitle?: string;
  theme?: DocumentPaperTheme;
}): string {
  const { title, bodyHtml, subtitle } = params;
  const dateLabel = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  return `
    <article class="doc-sheet">
      <header class="doc-header">
        <div class="doc-kicker">Studio Visual Report &amp; Deliverable</div>
        <h1 class="doc-title">${escapeHtml(title)}</h1>
        <div class="doc-meta">${subtitle ? `${escapeHtml(subtitle)} · ` : ''}สร้างเมื่อ ${dateLabel}</div>
      </header>
      <main>${bodyHtml}</main>
    </article>
  `;
}

export function buildStyledDocumentHtml(params: {
  title: string;
  bodyHtml: string;
  subtitle?: string;
  theme?: DocumentPaperTheme;
}): string {
  const theme = params.theme ?? 'light';
  const css = buildScopedDocumentCss('body', theme);
  const fragment = buildStyledDocumentFragment(params);
  return `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(params.title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@300;400;500;600;700&display=swap" />
<style>@page { size: A4; margin: 12mm; } html, body { margin: 0; padding: 0; } ${css}</style>
</head>
<body>${fragment}</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Bulletproof Same-Document Offscreen Stage Capture (Zero Blank White Pages!)
// ---------------------------------------------------------------------------

function extractBodyAndScopedStyles(htmlInput: string, scopeId: string): {
  scopedCss: string;
  bodyHtml: string;
} {
  let cssChunks: string[] = [];
  const styleRegex = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;
  let match: RegExpExecArray | null;
  while ((match = styleRegex.exec(htmlInput)) !== null) {
    cssChunks.push(match[1]);
  }

  let bodyHtml = htmlInput;
  const bodyMatch = htmlInput.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    bodyHtml = bodyMatch[1];
  } else {
    bodyHtml = htmlInput
      .replace(/<!doctype[^>]*>/gi, '')
      .replace(/<\/?(?:html|head|meta|title|link)[^>]*>/gi, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  }

  // Strip scripts so parent document stays 100% safe
  bodyHtml = bodyHtml.replace(/<script\b[\s\S]*?<\/script>/gi, '');

  // Scope extracted CSS cleanly to `#scopeId` so it never leaks to the main app
  const rawCss = cssChunks
    .join('\n')
    .replace(/@page\s*\{[^}]*\}/gi, '')
    .replace(/(^|[},\s])(html|body|:root)(?=[\s,{:.#\[>]|$)/gi, `$1#${scopeId}`);

  return { scopedCss: rawCss, bodyHtml };
}

/**
 * Replaces inline `<svg>` nodes inside the offscreen capture stage with crisp pre-rasterized
 * PNG `<img>` elements so html2canvas renders gradients, glow filters, and Thai text cleanly
 * on Android Chrome & Desktop without ever dropping SVG nodes.
 */
async function preRasterizeStageSvgs(stageEl: HTMLElement): Promise<void> {
  const svgs = Array.from(stageEl.querySelectorAll('svg'));
  for (const svgEl of svgs) {
    try {
      const serializer = new XMLSerializer();
      const rawSvg = serializer.serializeToString(svgEl);
      const { canvas } = await rasterizeSvgToPngCanvas(rawSvg, {
        scale: 2,
        background: 'transparent',
      });
      const dataUrl = canvas.toDataURL('image/png');
      const img = document.createElement('img');
      img.src = dataUrl;
      img.style.maxWidth = '100%';
      img.style.height = 'auto';
      img.style.display = 'block';
      img.style.margin = '0 auto';
      svgEl.replaceWith(img);
    } catch {
      // Keep original inline <svg> if direct rasterization fails
    }
  }
}

export async function captureSameDocHtmlToCanvas(
  htmlOrFragment: string,
  options: {
    widthPx?: number;
    scale?: number;
    backgroundColor?: string | null;
    extraScopedCss?: string;
    skipSvgPreRasterize?: boolean;
  } = {}
): Promise<HTMLCanvasElement> {
  const widthPx = options.widthPx ?? 794;
  const scale = options.scale ?? 2;
  const bgHex =
    options.backgroundColor === null
      ? 'transparent'
      : options.backgroundColor || '#ffffff';

  const stageId = `__studio_export_stage_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const { scopedCss, bodyHtml } = extractBodyAndScopedStyles(htmlOrFragment, stageId);

  const styleEl = document.createElement('style');
  styleEl.textContent = `${options.extraScopedCss || ''}\n${scopedCss}`;

  // Mount in the SAME document offscreen with opacity: 1 (CRITICAL: opacity 0.001 or cross-doc iframes produce blank canvases!)
  const stage = document.createElement('div');
  stage.id = stageId;
  stage.setAttribute('aria-hidden', 'true');
  stage.style.cssText = `
    position: fixed;
    left: -12000px;
    top: 0;
    width: ${widthPx}px;
    min-height: 200px;
    background: ${bgHex};
    opacity: 1;
    visibility: visible;
    pointer-events: none;
    z-index: -1;
    overflow: visible;
  `;
  stage.innerHTML = bodyHtml;

  document.head.appendChild(styleEl);
  document.body.appendChild(stage);

  try {
    try {
      await Promise.race([
        document.fonts?.ready ?? Promise.resolve(),
        new Promise((r) => window.setTimeout(r, 1000)),
      ]);
    } catch {
      // ignore
    }

    if (!options.skipSvgPreRasterize) {
      await preRasterizeStageSvgs(stage);
    }

    // Let layout & pre-rasterized <img> settle across two animation frames
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

    const measuredHeight = Math.min(Math.max(stage.scrollHeight, stage.offsetHeight, 240), 18000);

    const canvas = await withTimeout(
      html2canvas(stage, {
        scale,
        useCORS: true,
        allowTaint: false,
        logging: false,
        imageTimeout: 4000,
        width: widthPx,
        height: measuredHeight,
        windowWidth: widthPx,
        windowHeight: measuredHeight,
        scrollX: 0,
        scrollY: 0,
        backgroundColor: options.backgroundColor === null ? null : bgHex,
      }),
      16000,
      'หมดเวลาระหว่างสร้างภาพเอกสาร'
    );

    return canvas;
  } finally {
    stage.remove();
    styleEl.remove();
  }
}

export async function exportHtmlToPng(
  htmlContent: string,
  filename = 'studio-visual.png',
  options: ImageExportOptions = {}
): Promise<void> {
  const bg =
    options.background === 'light'
      ? '#ffffff'
      : options.background === 'transparent'
      ? null
      : options.background === 'dark' || !options.background
      ? '#0b1120'
      : options.background;

  const canvas = await captureSameDocHtmlToCanvas(htmlContent, {
    widthPx: options.width ?? 980,
    scale: options.scale ?? 2,
    backgroundColor: bg,
  });

  const pngBlob = await canvasToPngBlob(canvas);
  downloadBlob(pngBlob, sanitizeExportFilename(filename, 'png'));
}

async function renderCanvasToPaginatedPdf(
  fullCanvas: HTMLCanvasElement,
  filename: string,
  options: { orientation: 'portrait' | 'landscape'; marginMm: number; theme: DocumentPaperTheme }
): Promise<void> {
  const { orientation, marginMm, theme } = options;
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pdfWidthMm = pdf.internal.pageSize.getWidth();
  const pdfHeightMm = pdf.internal.pageSize.getHeight();
  const printableWidthMm = pdfWidthMm - marginMm * 2;
  const printableHeightMm = pdfHeightMm - marginMm * 2 - 5;

  const pxPerMm = fullCanvas.width / printableWidthMm;
  const sliceHeightPx = Math.max(120, Math.floor(printableHeightMm * pxPerMm));
  const totalPages = Math.max(1, Math.ceil(fullCanvas.height / sliceHeightPx));

  const pageCanvas = document.createElement('canvas');
  const pageCtx = pageCanvas.getContext('2d');
  if (!pageCtx) throw new Error('ไม่สามารถสร้างหน้ากระดาษ PDF ได้');

  const isDark = theme === 'dark';

  for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
    if (pageIdx > 0) pdf.addPage();

    if (isDark) {
      pdf.setFillColor(11, 17, 32);
      pdf.rect(0, 0, pdfWidthMm, pdfHeightMm, 'F');
    }

    const srcY = pageIdx * sliceHeightPx;
    const srcH = Math.min(sliceHeightPx, fullCanvas.height - srcY);

    pageCanvas.width = fullCanvas.width;
    pageCanvas.height = srcH;
    pageCtx.fillStyle = isDark ? '#0b1120' : '#ffffff';
    pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    pageCtx.drawImage(fullCanvas, 0, srcY, fullCanvas.width, srcH, 0, 0, fullCanvas.width, srcH);

    const imgData = pageCanvas.toDataURL('image/jpeg', 0.94);
    const renderedHeightMm = srcH / pxPerMm;
    pdf.addImage(imgData, 'JPEG', marginMm, marginMm, printableWidthMm, renderedHeightMm);

    pdf.setFontSize(8.5);
    pdf.setTextColor(isDark ? 148 : 115, isDark ? 163 : 125, isDark ? 184 : 140);
    pdf.text(`${pageIdx + 1} / ${totalPages}`, pdfWidthMm - marginMm, pdfHeightMm - 4.5, {
      align: 'right',
    });
  }

  const pdfBlob = pdf.output('blob');
  downloadBlob(pdfBlob, sanitizeExportFilename(filename, 'pdf'));
}

export async function exportHtmlToPdf(
  htmlContent: string,
  filename = 'studio-report.pdf',
  options: PdfExportOptions = {}
): Promise<void> {
  const orientation = options.orientation ?? 'portrait';
  const marginMm = options.marginMm ?? 8;
  const theme = options.theme ?? 'light';
  const pageWidthPx = orientation === 'landscape' ? 1122 : 794;

  const isFullHtml = /<html\b|<!doctype\s+html/i.test(htmlContent);
  const contentToRender = isFullHtml
    ? htmlContent
    : buildStyledDocumentFragment({
        title: options.title || filename.replace(/\.[^.]+$/, ''),
        bodyHtml: htmlContent,
        theme,
      });

  const stageCss = isFullHtml ? '' : buildScopedDocumentCss('[id^="__studio_export_stage_"]', theme);

  const fullCanvas = await captureSameDocHtmlToCanvas(contentToRender, {
    widthPx: pageWidthPx,
    scale: options.scale ?? 2,
    backgroundColor: theme === 'dark' ? '#0b1120' : '#ffffff',
    extraScopedCss: stageCss,
  });

  await renderCanvasToPaginatedPdf(fullCanvas, filename, { orientation, marginMm, theme });
}

export async function exportMarkdownToPdf(
  markdown: string,
  filename = 'studio-report.pdf',
  options: PdfExportOptions = {}
): Promise<void> {
  const orientation = options.orientation ?? 'portrait';
  const marginMm = options.marginMm ?? 8;
  const theme = options.theme ?? 'light';
  const pageWidthPx = orientation === 'landscape' ? 1122 : 794;
  const title = options.title || filename.replace(/\.[^.]+$/, '');

  const fragment = buildStyledDocumentFragment({
    title,
    bodyHtml: markdownToBodyHtml(markdown),
    theme,
  });
  const stageCss = buildScopedDocumentCss('[id^="__studio_export_stage_"]', theme);

  const fullCanvas = await captureSameDocHtmlToCanvas(fragment, {
    widthPx: pageWidthPx,
    scale: options.scale ?? 2,
    backgroundColor: theme === 'dark' ? '#0b1120' : '#ffffff',
    extraScopedCss: stageCss,
  });

  await renderCanvasToPaginatedPdf(fullCanvas, filename, { orientation, marginMm, theme });
}

export async function exportSvgToPdf(
  svgCode: string,
  filename = 'visual-diagram.pdf',
  options: PdfExportOptions = {}
): Promise<void> {
  const { svg, width, height } = extractAndNormalizeSvg(svgCode);
  const orientation = options.orientation ?? (width > height * 1.15 ? 'landscape' : 'portrait');
  const marginMm = options.marginMm ?? 8;
  const theme = options.theme ?? 'light';
  const title = options.title || filename.replace(/\.[^.]+$/, '');
  const pageWidthPx = orientation === 'landscape' ? 1122 : 794;

  const fragment = buildStyledDocumentFragment({
    title,
    subtitle: `Vector Visual Blueprint (${width}×${height})`,
    bodyHtml: `<figure class="svg-figure" style="padding:16px;margin:0;">${svg}</figure>`,
    theme,
  });
  const stageCss = buildScopedDocumentCss('[id^="__studio_export_stage_"]', theme);

  const fullCanvas = await captureSameDocHtmlToCanvas(fragment, {
    widthPx: pageWidthPx,
    scale: options.scale ?? 2,
    backgroundColor: theme === 'dark' ? '#0b1120' : '#ffffff',
    extraScopedCss: stageCss,
  });

  await renderCanvasToPaginatedPdf(fullCanvas, filename, { orientation, marginMm, theme });
}

// ---------------------------------------------------------------------------
// REAL Valid .DOCX Generator (Office Open XML ZIP via JSZip)
// Opens cleanly in Google Docs Android, Microsoft Word, WPS Office & Pages!
// ---------------------------------------------------------------------------

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildDocxRuns(text: string): string {
  const runs: string[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let m: RegExpExecArray | null;

  const pushRun = (val: string, opts?: { bold?: boolean; italic?: boolean; code?: boolean }) => {
    if (!val) return;
    const rPrParts: string[] = [];
    if (opts?.bold) rPrParts.push('<w:b/><w:bCs/>');
    if (opts?.italic) rPrParts.push('<w:i/><w:iCs/>');
    if (opts?.code) {
      rPrParts.push(
        '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Sarabun"/><w:color w:val="0369A1"/><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>'
      );
    }
    const rPr = rPrParts.length > 0 ? `<w:rPr>${rPrParts.join('')}</w:rPr>` : '';
    runs.push(`<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(val)}</w:t></w:r>`);
  };

  while ((m = regex.exec(text)) !== null) {
    if (m.index > lastIndex) {
      pushRun(text.slice(lastIndex, m.index));
    }
    const tok = m[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      pushRun(tok.slice(2, -2), { bold: true });
    } else if (tok.startsWith('`') && tok.endsWith('`')) {
      pushRun(tok.slice(1, -1), { code: true });
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      pushRun(tok.slice(1, -1), { italic: true });
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    pushRun(text.slice(lastIndex));
  }
  return runs.join('');
}

function buildDocxParagraph(text: string, opts?: { style?: string; indentLeft?: number; quote?: boolean }): string {
  const pPr: string[] = [];
  if (opts?.style) pPr.push(`<w:pStyle w:val="${opts.style}"/>`);
  if (opts?.quote) {
    pPr.push(
      '<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="0284C7"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="F0F9FF"/><w:ind w:left="360"/>'
    );
  } else if (opts?.indentLeft) {
    pPr.push(`<w:ind w:left="${opts.indentLeft}"/>`);
  }
  pPr.push('<w:spacing w:after="120" w:line="320" w:lineRule="auto"/>');
  return `<w:p><w:pPr>${pPr.join('')}</w:pPr>${buildDocxRuns(text)}</w:p>`;
}

function buildDocxCodeBlock(code: string, lang: string): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const header = lang
    ? `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="E2E8F0"/><w:spacing w:before="120" w:after="40"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="18"/><w:color w:val="475569"/></w:rPr><w:t>${escapeXml(
        lang
      )}</w:t></w:r></w:p>`
    : '';
  const bodyRuns = lines
    .map(
      (ln, idx) =>
        `${idx > 0 ? '<w:br/>' : ''}<w:t xml:space="preserve">${escapeXml(ln)}</w:t>`
    )
    .join('');
  return `${header}<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F8FAFC"/><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:space="4" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:space="6" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:space="6" w:color="CBD5E1"/></w:pBdr><w:spacing w:after="160"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Sarabun"/><w:sz w:val="19"/><w:color w:val="1E293B"/></w:rPr>${bodyRuns}</w:r></w:p>`;
}

function buildDocxTable(headers: string[], rows: string[][]): string {
  const colCount = Math.max(headers.length, 1);
  const colW = Math.floor(9000 / colCount);
  const makeCell = (text: string, isHeader: boolean) => `
    <w:tc>
      <w:tcPr>
        <w:tcW w:w="${colW}" w:type="dxa"/>
        ${isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/>' : ''}
        <w:tcMar><w:top w:w="90" w:type="dxa"/><w:bottom w:w="90" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar>
      </w:tcPr>
      <w:p><w:pPr><w:spacing w:after="40"/></w:pPr>${
        isHeader
          ? `<w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t xml:space="preserve">${escapeXml(
              text.replace(/\*\*/g, '')
            )}</w:t></w:r>`
          : buildDocxRuns(text)
      }</w:p>
    </w:tc>`;

  const headerRow = `<w:tr>${headers.map((h) => makeCell(h, true)).join('')}</w:tr>`;
  const bodyRows = rows
    .map(
      (r) => `<w:tr>${headers.map((_, idx) => makeCell(r[idx] ?? '', false)).join('')}</w:tr>`
    )
    .join('');

  return `<w:tbl>
    <w:tblPr>
      <w:tblW w:w="9000" w:type="dxa"/>
      <w:tblBorders>
        <w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        <w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
        <w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/>
      </w:tblBorders>
    </w:tblPr>
    ${headerRow}
    ${bodyRows}
  </w:tbl><w:p/>`;
}

function buildDocxInlineImageParagraph(rId: string, docPrId: number, pxW: number, pxH: number): string {
  // Fit nicely inside A4 printable width (~160mm = 5,760,000 EMU)
  const maxEmuW = 5500000;
  const ratio = pxH > 0 && pxW > 0 ? pxH / pxW : 0.625;
  const cx = Math.min(Math.round(pxW * 9525), maxEmuW);
  const cy = Math.round(cx * ratio);
  return `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="120" w:after="160"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${docPrId}" name="Diagram ${docPrId}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="image${docPrId}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

export async function exportToDocx(params: {
  title: string;
  content: string;
  format: 'markdown' | 'html' | 'svg' | 'text';
  filename?: string;
}): Promise<void> {
  const { title, content, format, filename } = params;
  const bodyBlocks: string[] = [];
  const embeddedImages: Array<{ rId: string; filename: string; bytes: Uint8Array }> = [];

  const embedSvgBlock = async (svgMarkup: string) => {
    try {
      const { canvas, width, height } = await rasterizeSvgToPngCanvas(svgMarkup, {
        scale: 2,
        background: 'light',
      });
      const pngBlob = await canvasToPngBlob(canvas);
      const bytes = new Uint8Array(await pngBlob.arrayBuffer());
      const imgNum = embeddedImages.length + 1;
      const rId = `rIdImg${imgNum}`;
      embeddedImages.push({ rId, filename: `image${imgNum}.png`, bytes });
      bodyBlocks.push(buildDocxInlineImageParagraph(rId, imgNum, width, height));
    } catch {
      bodyBlocks.push(buildDocxParagraph('[แผนภาพ SVG — เปิดดูภาพเวกเตอร์ได้ในไฟล์ต้นฉบับ]'));
    }
  };

  // Title + Date header
  const dateLabel = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  bodyBlocks.push(buildDocxParagraph(title, { style: 'Heading1' }));
  bodyBlocks.push(buildDocxParagraph(`สร้างจาก Multi-Agent AI Studio · ${dateLabel}`));

  if (format === 'svg') {
    await embedSvgBlock(content);
  } else if (format === 'text') {
    bodyBlocks.push(buildDocxCodeBlock(content, ''));
  } else {
    // Markdown or HTML (strip tags cleanly for HTML fallback)
    const sourceMd =
      format === 'html'
        ? content
            .replace(/<style\b[\s\S]*?<\/style>/gi, '')
            .replace(/<script\b[\s\S]*?<\/script>/gi, '')
            .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '\n# $1\n')
            .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '\n## $1\n')
            .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '\n### $1\n')
            .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/p>/gi, '\n\n')
            .replace(/<[^>]+>/g, '')
        : content;

    const lines = sourceMd.replace(/\r\n/g, '\n').split('\n');
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      if (line.trim().startsWith('```')) {
        const lang = line.trim().slice(3).trim().toLowerCase();
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i++;
        }
        if (i < lines.length) i++;
        const rawBlock = codeLines.join('\n').trim();
        if (lang === 'svg' || (!lang && /^<svg\b[\s\S]*<\/svg>$/i.test(rawBlock))) {
          await embedSvgBlock(rawBlock);
        } else {
          bodyBlocks.push(buildDocxCodeBlock(rawBlock, lang));
        }
        continue;
      }

      if (line.trim() === '') {
        i++;
        continue;
      }

      if (line.includes('|') && i + 1 < lines.length && isMarkdownTableSep(lines[i + 1])) {
        const headers = splitMarkdownTableRow(line);
        i += 2;
        const rows: string[][] = [];
        while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
          rows.push(splitMarkdownTableRow(lines[i]));
          i++;
        }
        bodyBlocks.push(buildDocxTable(headers, rows));
        continue;
      }

      const hMatch = line.match(/^(#{1,4})\s+(.*)$/);
      if (hMatch) {
        const lvl = Math.min(hMatch[1].length, 3);
        bodyBlocks.push(buildDocxParagraph(hMatch[2], { style: `Heading${lvl}` }));
        i++;
        continue;
      }

      if (line.trim().startsWith('>')) {
        const qLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          qLines.push(lines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        bodyBlocks.push(buildDocxParagraph(qLines.join(' '), { quote: true }));
        continue;
      }

      if (/^\s*[-*+]\s+/.test(line)) {
        const txt = line.replace(/^\s*[-*+]\s+/, '');
        bodyBlocks.push(buildDocxParagraph(`•  ${txt}`, { indentLeft: 320 }));
        i++;
        continue;
      }

      if (/^\s*\d+\.\s+/.test(line)) {
        bodyBlocks.push(buildDocxParagraph(line.trim(), { indentLeft: 320 }));
        i++;
        continue;
      }

      if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
        i++;
        continue;
      }

      if (/^\s*<svg\b/i.test(line)) {
        const svgLines: string[] = [line];
        if (!/<\/svg>/i.test(line)) {
          i++;
          while (i < lines.length) {
            svgLines.push(lines[i]);
            if (/<\/svg>/i.test(lines[i])) {
              i++;
              break;
            }
            i++;
          }
        } else {
          i++;
        }
        await embedSvgBlock(svgLines.join('\n'));
        continue;
      }

      bodyBlocks.push(buildDocxParagraph(line));
      i++;
    }
  }

  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  const imageRelsXml = embeddedImages
    .map(
      (img) =>
        `  <Relationship Id="${img.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${img.filename}"/>`
    )
    .join('\n');

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
${imageRelsXml}
</Relationships>`
  );

  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Sarabun" w:hAnsi="Sarabun" w:cs="Sarabun"/>
        <w:sz w:val="24"/>
        <w:szCs w:val="24"/>
        <w:color w:val="0F172A"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr>
    <w:rPr><w:b/><w:bCs/><w:sz w:val="36"/><w:szCs w:val="36"/><w:color w:val="0F172A"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:pPr><w:spacing w:before="200" w:after="100"/></w:pPr>
    <w:rPr><w:b/><w:bCs/><w:sz w:val="30"/><w:szCs w:val="30"/><w:color w:val="0369A1"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3"/>
    <w:pPr><w:spacing w:before="160" w:after="80"/></w:pPr>
    <w:rPr><w:b/><w:bCs/><w:sz w:val="26"/><w:szCs w:val="26"/><w:color w:val="1E293B"/></w:rPr>
  </w:style>
</w:styles>`
  );

  for (const img of embeddedImages) {
    zip.file(`word/media/${img.filename}`, img.bytes);
  }

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyBlocks.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`
  );

  const docxBlob = await zip.generateAsync({
    type: 'blob',
    mimeType: MIME_BY_EXT.docx,
    compression: 'DEFLATE',
  });
  downloadBlob(docxBlob, sanitizeExportFilename(filename || title, 'docx'));
}

/** Backwards-compatible alias that exports a real valid .docx document */
export const exportToWordDoc = exportToDocx;

export function printDocumentViaHiddenIframe(htmlDoc: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  iframe.onload = () => {
    window.setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        // ignore
      } finally {
        window.setTimeout(() => iframe.remove(), 4000);
      }
    }, 350);
  };

  iframe.srcdoc = htmlDoc;
}
