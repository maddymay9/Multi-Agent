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
  doc: 'application/msword;charset=utf-8',
};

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
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function exportRawFile(content: string, filename: string, mimeType?: string): void {
  const ext = filename.split('.').pop()?.toLowerCase() || 'txt';
  const resolvedMime = mimeType || MIME_BY_EXT[ext] || 'text/plain;charset=utf-8';
  const withBom = ext === 'csv' && !content.startsWith('\uFEFF') ? `\uFEFF${content}` : content;
  const blob = new Blob([withBom], { type: resolvedMime });
  downloadBlob(blob, sanitizeExportFilename(filename));
}

// ---------------------------------------------------------------------------
// SVG Normalization & Direct SVG / PNG Vector Export
// ---------------------------------------------------------------------------

export function extractAndNormalizeSvg(rawCode: string): {
  svg: string;
  width: number;
  height: number;
} {
  const trimmed = rawCode.trim();
  const match = trimmed.match(/<svg\b[\s\S]*<\/svg>/i);
  let svg = match ? match[0] : trimmed;

  if (!/^<svg\b/i.test(svg)) {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600">${svg}</svg>`;
  }

  // Ensure XML namespaces exist so Image() renders standalone SVG reliably
  if (!/\bxmlns=/.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (svg.includes('xlink:href') && !/\bxmlns:xlink=/.test(svg)) {
    svg = svg.replace(/^<svg\b/i, '<svg xmlns:xlink="http://www.w3.org/1999/xlink"');
  }

  let width = 1200;
  let height = 800;

  const viewBoxMatch = svg.match(/\bviewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i);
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

  // Guarantee explicit width & height attributes on root <svg> for clean rasterization
  const openTagEnd = svg.indexOf('>');
  if (openTagEnd > 0) {
    let openTag = svg.slice(0, openTagEnd);
    const rest = svg.slice(openTagEnd);
    if (!/\bwidth\s*=/.test(openTag) || /\bwidth\s*=\s*["']100%["']/.test(openTag)) {
      openTag = openTag.replace(/\bwidth\s*=\s*["'][^"']*["']/, '').trimEnd() + ` width="${width}"`;
    }
    if (!/\bheight\s*=/.test(openTag) || /\bheight\s*=\s*["']100%["']/.test(openTag)) {
      openTag = openTag.replace(/\bheight\s*=\s*["'][^"']*["']/, '').trimEnd() + ` height="${height}"`;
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

export async function exportSvgToPng(
  svgCode: string,
  filename = 'visual-diagram.png',
  options: ImageExportOptions = {}
): Promise<void> {
  const { svg, width, height } = extractAndNormalizeSvg(svgCode);
  const desiredScale = options.scale ?? 2;
  const maxDim = 3600;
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

  // Inject clean font-family fallback inside SVG so Thai text renders nicely when rasterized
  const styledSvg = svg.replace(
    />/,
    `><style>text,tspan{font-family:'Noto Sans Thai','Sarabun','Segoe UI',system-ui,sans-serif;}</style>`
  );

  const loadSvgImage = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = src;
    });

  let img: HTMLImageElement | null = null;
  const svgBlob = new Blob([styledSvg], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    try {
      img = await loadSvgImage(blobUrl);
    } catch {
      const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(styledSvg)}`;
      img = await loadSvgImage(encoded);
    }

    const canvas = document.createElement('canvas');
    canvas.width = finalW;
    canvas.height = finalH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('ไม่สามารถสร้าง Canvas สำหรับส่งออก PNG ได้');

    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, finalW, finalH);
    }
    ctx.drawImage(img, 0, 0, finalW, finalH);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('ไม่สามารถแปลงภาพเป็น PNG ได้'));
      }, 'image/png');
    });

    downloadBlob(pngBlob, sanitizeExportFilename(filename, 'png'));
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

// ---------------------------------------------------------------------------
// Publication-Grade Markdown (+ Embedded SVG!) → Print HTML Document Builder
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
  // Inline code
  out = out.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Strikethrough
  out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  // Italic
  out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  // Links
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
        const safeSvg = svg
          .replace(/<script\b[\s\S]*?<\/script>/gi, '')
          .replace(/\son\w+\s*=\s*["'][^"']*["']/gi, '');
        htmlParts.push(`<figure class="svg-figure">${safeSvg}</figure>`);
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

    // Inline raw <svg>...</svg> directly inside Markdown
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
      const safeSvg = svg
        .replace(/<script\b[\s\S]*?<\/script>/gi, '')
        .replace(/\son\w+\s*=\s*["'][^"']*["']/gi, '');
      htmlParts.push(`<figure class="svg-figure">${safeSvg}</figure>`);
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

function getInheritedFontLinksHtml(): string {
  if (typeof document === 'undefined') return '';
  const links = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map((el) => el.getAttribute('href') || '')
    .filter((href) => href.includes('fonts.googleapis.com'));
  if (links.length === 0) {
    return `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@300;400;500;600;700&display=swap" />`;
  }
  return links.map((href) => `<link rel="stylesheet" href="${href}" />`).join('\n');
}

export function buildStyledDocumentHtml(params: {
  title: string;
  bodyHtml: string;
  subtitle?: string;
  theme?: DocumentPaperTheme;
}): string {
  const { title, bodyHtml, subtitle, theme = 'light' } = params;
  const isDark = theme === 'dark';
  const dateLabel = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(title)}</title>
${getInheritedFontLinksHtml()}
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: ${isDark ? '#0b1120' : '#ffffff'};
    color: ${isDark ? '#e2e8f0' : '#0f172a'};
    font-family: 'Noto Sans Thai', 'Sarabun', system-ui, -apple-system, sans-serif;
    font-size: 14px;
    line-height: 1.72;
    -webkit-font-smoothing: antialiased;
  }
  .doc-sheet {
    max-width: 794px;
    margin: 0 auto;
    padding: 36px 42px 44px;
    background: ${isDark ? '#0b1120' : '#ffffff'};
  }
  .doc-header {
    border-bottom: 2px solid ${isDark ? '#1e293b' : '#e2e8f0'};
    padding-bottom: 16px;
    margin-bottom: 24px;
  }
  .doc-kicker {
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${isDark ? '#38bdf8' : '#0284c7'};
    margin-bottom: 6px;
  }
  .doc-title {
    margin: 0;
    font-size: 24px;
    font-weight: 700;
    line-height: 1.3;
    color: ${isDark ? '#f8fafc' : '#0f172a'};
  }
  .doc-meta {
    margin-top: 8px;
    font-size: 12px;
    color: ${isDark ? '#94a3b8' : '#64748b'};
  }
  h1 {
    font-size: 20px;
    font-weight: 700;
    margin: 26px 0 10px;
    padding-bottom: 6px;
    border-bottom: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'};
    color: ${isDark ? '#f8fafc' : '#0f172a'};
  }
  h2 {
    font-size: 17px;
    font-weight: 700;
    margin: 22px 0 8px;
    color: ${isDark ? '#7dd3fc' : '#0369a1'};
  }
  h3 {
    font-size: 15px;
    font-weight: 600;
    margin: 16px 0 6px;
    color: ${isDark ? '#e2e8f0' : '#1e293b'};
  }
  h4 {
    font-size: 13px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    margin: 14px 0 6px;
    color: ${isDark ? '#94a3b8' : '#475569'};
  }
  p { margin: 8px 0 12px; }
  ul, ol { margin: 8px 0 14px; padding-left: 24px; }
  li { margin: 4px 0; }
  li.task-item { list-style: none; margin-left: -20px; display: flex; align-items: flex-start; gap: 8px; }
  .task-box {
    display: inline-flex; align-items: center; justify-content: center;
    width: 15px; height: 15px; margin-top: 4px; border-radius: 3px; flex-shrink: 0;
    font-size: 10px; font-weight: 700;
    border: 1.5px solid ${isDark ? '#475569' : '#94a3b8'};
  }
  .task-box.checked {
    border-color: #10b981;
    background: rgba(16, 185, 129, 0.16);
    color: #059669;
  }
  blockquote {
    margin: 14px 0;
    padding: 10px 16px;
    border-left: 3.5px solid ${isDark ? '#38bdf8' : '#0284c7'};
    background: ${isDark ? '#111b30' : '#f0f9ff'};
    border-radius: 0 8px 8px 0;
    color: ${isDark ? '#cbd5e1' : '#334155'};
  }
  blockquote p { margin: 4px 0; }
  hr { border: 0; border-top: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'}; margin: 20px 0; }
  a { color: ${isDark ? '#38bdf8' : '#0284c7'}; text-decoration: underline; }
  .inline-code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.88em;
    padding: 1px 6px;
    border-radius: 4px;
    background: ${isDark ? '#1e293b' : '#f1f5f9'};
    color: ${isDark ? '#7dd3fc' : '#0369a1'};
  }
  .code-box {
    margin: 14px 0;
    border-radius: 10px;
    overflow: hidden;
    border: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'};
    background: ${isDark ? '#070b14' : '#f8fafc'};
  }
  .code-lang {
    padding: 5px 12px;
    font-size: 11px;
    font-family: ui-monospace, monospace;
    color: ${isDark ? '#94a3b8' : '#64748b'};
    background: ${isDark ? '#0f172a' : '#f1f5f9'};
    border-bottom: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'};
  }
  .code-box pre {
    margin: 0;
    padding: 12px 14px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
    line-height: 1.55;
    white-space: pre-wrap;
    word-break: break-word;
    color: ${isDark ? '#e2e8f0' : '#1e293b'};
  }
  .table-wrap {
    margin: 16px 0;
    border-radius: 10px;
    overflow: hidden;
    border: 1px solid ${isDark ? '#1e293b' : '#cbd5e1'};
  }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th {
    text-align: left;
    padding: 9px 12px;
    font-weight: 700;
    background: ${isDark ? '#132038' : '#f1f5f9'};
    color: ${isDark ? '#f1f5f9' : '#0f172a'};
    border-bottom: 1px solid ${isDark ? '#1e293b' : '#cbd5e1'};
  }
  td {
    padding: 8px 12px;
    vertical-align: top;
    border-bottom: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'};
    color: ${isDark ? '#cbd5e1' : '#334155'};
  }
  tr:last-child td { border-bottom: 0; }
  .svg-figure {
    margin: 18px 0;
    padding: 14px;
    border-radius: 12px;
    border: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'};
    background: ${isDark ? '#080e1c' : '#f8fafc'};
    text-align: center;
    break-inside: avoid;
  }
  .svg-figure svg {
    max-width: 100%;
    height: auto !important;
    display: block;
    margin: 0 auto;
  }
</style>
</head>
<body>
  <article class="doc-sheet">
    <header class="doc-header">
      <div class="doc-kicker">Studio Visual Report &amp; Deliverable</div>
      <h1 class="doc-title">${escapeHtml(title)}</h1>
      <div class="doc-meta">${subtitle ? `${escapeHtml(subtitle)} · ` : ''}สร้างเมื่อ ${dateLabel}</div>
    </header>
    <main>${bodyHtml}</main>
  </article>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Offscreen Same-Origin Iframe Capture (Tailwind v4 + SVG + Canvas + Thai Safe)
// ---------------------------------------------------------------------------

async function captureHtmlDocumentToCanvas(
  htmlDoc: string,
  options: { widthPx?: number; scale?: number; backgroundColor?: string | null } = {}
): Promise<HTMLCanvasElement> {
  const widthPx = options.widthPx ?? 820;
  const scale = options.scale ?? 2;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = `${widthPx}px`;
  iframe.style.height = '1200px';
  iframe.style.border = '0';
  iframe.style.opacity = '0.001';
  iframe.style.pointerEvents = 'none';
  iframe.setAttribute('aria-hidden', 'true');
  // Same-origin is required so html2canvas-pro can read iframe.contentDocument
  iframe.sandbox.add('allow-same-origin', 'allow-scripts');

  document.body.appendChild(iframe);

  try {
    await new Promise<void>((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      iframe.onload = () => done();
      window.setTimeout(done, 2500);
      iframe.srcdoc = htmlDoc;
    });

    const doc = iframe.contentDocument;
    if (!doc || !doc.body) {
      throw new Error('ไม่สามารถเข้าถึงเอกสารสำหรับส่งออกได้');
    }

    // Wait for web fonts (Noto Sans Thai, etc.) + any inline scripts / Tailwind CDN
    try {
      await Promise.race([
        doc.fonts?.ready ?? Promise.resolve(),
        new Promise((r) => window.setTimeout(r, 1800)),
      ]);
    } catch {
      // ignore font wait errors
    }
    await new Promise((r) => window.setTimeout(r, 260));

    // Measure full document height so nothing is clipped
    const scrollH = Math.max(
      doc.documentElement?.scrollHeight || 0,
      doc.body.scrollHeight || 0,
      600
    );
    const captureHeight = Math.min(scrollH + 16, 16000);
    iframe.style.height = `${captureHeight}px`;
    await new Promise((r) => window.setTimeout(r, 80));

    const computedBg =
      options.backgroundColor !== undefined
        ? options.backgroundColor
        : doc.defaultView?.getComputedStyle(doc.body).backgroundColor || '#ffffff';

    const canvas = await html2canvas(doc.body, {
      scale,
      useCORS: true,
      allowTaint: true,
      logging: false,
      width: widthPx,
      height: captureHeight,
      windowWidth: widthPx,
      windowHeight: captureHeight,
      backgroundColor: computedBg === 'rgba(0, 0, 0, 0)' ? '#ffffff' : computedBg,
    });

    return canvas;
  } finally {
    iframe.remove();
  }
}

export async function exportHtmlToPng(
  htmlContent: string,
  filename = 'studio-visual.png',
  options: ImageExportOptions = {}
): Promise<void> {
  const fullHtml = /<html\b|<!doctype\s+html/i.test(htmlContent)
    ? htmlContent
    : `<!DOCTYPE html><html lang="th"><head><meta charset="UTF-8" />${getInheritedFontLinksHtml()}<style>html,body{margin:0;padding:16px;background:${
        options.background === 'light' ? '#ffffff' : '#0b1120'
      };color:${
        options.background === 'light' ? '#0f172a' : '#f1f5f9'
      };font-family:'Noto Sans Thai',system-ui,sans-serif;}</style></head><body>${htmlContent}</body></html>`;

  const canvas = await captureHtmlDocumentToCanvas(fullHtml, {
    widthPx: options.width ?? 1080,
    scale: options.scale ?? 2,
    backgroundColor:
      options.background === 'light'
        ? '#ffffff'
        : options.background === 'dark'
        ? '#0b1120'
        : undefined,
  });

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('ไม่สามารถสร้างไฟล์ PNG ได้'));
    }, 'image/png');
  });

  downloadBlob(pngBlob, sanitizeExportFilename(filename, 'png'));
}

export async function exportHtmlToPdf(
  htmlContent: string,
  filename = 'studio-report.pdf',
  options: PdfExportOptions = {}
): Promise<void> {
  const orientation = options.orientation ?? 'portrait';
  const marginMm = options.marginMm ?? 8;
  const pageWidthPx = orientation === 'landscape' ? 1122 : 794;

  const fullHtml = /<html\b|<!doctype\s+html/i.test(htmlContent)
    ? htmlContent
    : buildStyledDocumentHtml({
        title: options.title || filename.replace(/\.[^.]+$/, ''),
        bodyHtml: htmlContent,
        theme: options.theme ?? 'light',
      });

  const fullCanvas = await captureHtmlDocumentToCanvas(fullHtml, {
    widthPx: pageWidthPx,
    scale: options.scale ?? 2,
    backgroundColor: options.theme === 'dark' ? '#0b1120' : '#ffffff',
  });

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pdfWidthMm = pdf.internal.pageSize.getWidth();
  const pdfHeightMm = pdf.internal.pageSize.getHeight();
  const printableWidthMm = pdfWidthMm - marginMm * 2;
  const printableHeightMm = pdfHeightMm - marginMm * 2 - 4; // reserve 4mm for subtle footer

  const pxPerMm = fullCanvas.width / printableWidthMm;
  const sliceHeightPx = Math.max(100, Math.floor(printableHeightMm * pxPerMm));
  const totalPages = Math.max(1, Math.ceil(fullCanvas.height / sliceHeightPx));

  const pageCanvas = document.createElement('canvas');
  const pageCtx = pageCanvas.getContext('2d');
  if (!pageCtx) throw new Error('ไม่สามารถสร้างหน้ากระดาษ PDF ได้');

  const isDark = options.theme === 'dark';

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
    pageCtx.clearRect(0, 0, pageCanvas.width, pageCanvas.height);
    pageCtx.fillStyle = isDark ? '#0b1120' : '#ffffff';
    pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    pageCtx.drawImage(fullCanvas, 0, srcY, fullCanvas.width, srcH, 0, 0, fullCanvas.width, srcH);

    const imgData = pageCanvas.toDataURL('image/jpeg', 0.94);
    const renderedHeightMm = srcH / pxPerMm;
    pdf.addImage(imgData, 'JPEG', marginMm, marginMm, printableWidthMm, renderedHeightMm);

    // Subtle page footer
    pdf.setFontSize(8);
    pdf.setTextColor(isDark ? 148 : 120, isDark ? 163 : 130, isDark ? 184 : 145);
    pdf.text(`${pageIdx + 1} / ${totalPages}`, pdfWidthMm - marginMm, pdfHeightMm - 4.5, {
      align: 'right',
    });
  }

  const pdfBlob = pdf.output('blob');
  downloadBlob(pdfBlob, sanitizeExportFilename(filename, 'pdf'));
}

export async function exportMarkdownToPdf(
  markdown: string,
  filename = 'studio-report.pdf',
  options: PdfExportOptions = {}
): Promise<void> {
  const title = options.title || filename.replace(/\.[^.]+$/, '');
  const bodyHtml = markdownToBodyHtml(markdown);
  const fullHtml = buildStyledDocumentHtml({
    title,
    bodyHtml,
    theme: options.theme ?? 'light',
  });
  await exportHtmlToPdf(fullHtml, filename, {
    ...options,
    title,
    theme: options.theme ?? 'light',
  });
}

export async function exportSvgToPdf(
  svgCode: string,
  filename = 'visual-diagram.pdf',
  options: PdfExportOptions = {}
): Promise<void> {
  const { svg, width, height } = extractAndNormalizeSvg(svgCode);
  const autoOrientation = options.orientation ?? (width > height * 1.15 ? 'landscape' : 'portrait');
  const title = options.title || filename.replace(/\.[^.]+$/, '');
  const theme = options.theme ?? 'light';

  const bodyHtml = `<figure class="svg-figure" style="padding:20px;margin:0;">${svg}</figure>`;
  const fullHtml = buildStyledDocumentHtml({
    title,
    subtitle: `Vector Visual Blueprint (${width}×${height})`,
    bodyHtml,
    theme,
  });

  await exportHtmlToPdf(fullHtml, filename, {
    ...options,
    title,
    orientation: autoOrientation,
    theme,
  });
}

// ---------------------------------------------------------------------------
// Word (.doc) Export & Hidden-Iframe Native Vector Print
// ---------------------------------------------------------------------------

export function exportToWordDoc(params: {
  title: string;
  content: string;
  format: 'markdown' | 'html' | 'svg' | 'text';
  filename?: string;
}): void {
  const { title, content, format, filename } = params;
  let bodyHtml = '';
  if (format === 'markdown') {
    bodyHtml = markdownToBodyHtml(content);
  } else if (format === 'svg') {
    const { svg } = extractAndNormalizeSvg(content);
    bodyHtml = `<div class="svg-figure">${svg}</div>`;
  } else if (format === 'html') {
    const bodyMatch = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    bodyHtml = bodyMatch ? bodyMatch[1] : content;
  } else {
    bodyHtml = `<pre style="white-space:pre-wrap;font-family:Consolas,monospace;font-size:11pt;">${escapeHtml(
      content
    )}</pre>`;
  }

  const wordHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office"
xmlns:w="urn:schemas-microsoft-com:office:word"
xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: 'Sarabun', 'Noto Sans Thai', 'Segoe UI', sans-serif; font-size: 11.5pt; line-height: 1.6; color: #111827; }
  h1 { font-size: 18pt; color: #0f172a; border-bottom: 1px solid #cbd5e1; padding-bottom: 4pt; }
  h2 { font-size: 14pt; color: #0369a1; margin-top: 14pt; }
  h3 { font-size: 12pt; color: #1e293b; }
  table { border-collapse: collapse; width: 100%; margin: 10pt 0; }
  th, td { border: 1px solid #cbd5e1; padding: 6pt 8pt; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: bold; }
  blockquote { border-left: 3pt solid #0284c7; padding: 6pt 10pt; background: #f0f9ff; margin: 10pt 0; }
  pre { background: #f8fafc; border: 1px solid #e2e8f0; padding: 8pt; font-size: 9.5pt; }
</style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  ${bodyHtml}
</body>
</html>`;

  const blob = new Blob(['\uFEFF', wordHtml], { type: 'application/msword;charset=utf-8' });
  downloadBlob(blob, sanitizeExportFilename(filename || title, 'doc'));
}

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
        // ignore if host environment blocks print
      } finally {
        window.setTimeout(() => iframe.remove(), 4000);
      }
    }, 350);
  };

  iframe.srcdoc = htmlDoc;
}
