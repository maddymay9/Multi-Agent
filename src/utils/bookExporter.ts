import JSZip from 'jszip';
import { jsPDF } from 'jspdf';
import { ProjectFile } from '../types';
import {
  DocumentPaperTheme,
  buildScopedDocumentCss,
  canvasToPngBlob,
  captureSameDocHtmlToCanvas,
  downloadBlob,
  exportRawFile,
  extractAndNormalizeSvg,
  markdownToBodyHtml,
  rasterizeSvgToPngCanvas,
  sanitizeExportFilename,
} from './artifactExporter';
import { buildSandboxedSrcDoc } from './uiPreviewBuilder';

export type BookExportFormat = 'pdf' | 'docx' | 'html' | 'md';

export type BookChapterKind = 'markdown' | 'svg' | 'html' | 'code';

export interface BookChapterMeta {
  id: string;
  filename: string;
  displayTitle: string;
  kind: BookChapterKind;
  subHeadings: string[];
  diagramCount: number;
  wordCount: number;
  ext: string;
  svgDimensions?: { width: number; height: number };
}

export interface BookExportProgress {
  current: number;
  total: number;
  label: string;
}

export interface BookExportOptions {
  title: string;
  subtitle?: string;
  author?: string;
  theme?: DocumentPaperTheme;
  orientation?: 'portrait' | 'landscape';
  includeCover?: boolean;
  includeToc?: boolean;
  projectFiles?: ProjectFile[];
  onProgress?: (progress: BookExportProgress) => void;
}

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function cleanFilenameTitle(filename: string): string {
  return filename
    .replace(/^.*\//, '')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim() || filename;
}

export function classifyBookFile(file: Pick<ProjectFile, 'filename' | 'content'>): BookChapterKind {
  const lower = file.filename.toLowerCase();
  const ext = lower.includes('.') ? lower.split('.').pop() || '' : '';
  if (ext === 'svg' || /^<svg\b/i.test(file.content.trim())) return 'svg';
  if (ext === 'html' || ext === 'htm') return 'html';
  if (ext === 'md' || ext === 'markdown' || ext === 'txt') return 'markdown';
  return 'code';
}

export function extractBookChapterMeta(file: ProjectFile): BookChapterMeta {
  const kind = classifyBookFile(file);
  const lower = file.filename.toLowerCase();
  const ext = lower.includes('.') ? lower.split('.').pop() || '' : '';
  const content = file.content || '';
  const lines = content.replace(/\r\n/g, '\n').split('\n');

  let displayTitle = cleanFilenameTitle(file.filename);
  const subHeadings: string[] = [];
  let diagramCount = 0;
  let svgDimensions: { width: number; height: number } | undefined;

  if (kind === 'markdown') {
    let inFence = false;
    let foundH1 = false;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('```')) {
        if (!inFence && /^```svg\b/i.test(trimmed)) diagramCount++;
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;

      if (/^<svg\b/i.test(trimmed)) {
        diagramCount++;
        continue;
      }
      const h1 = trimmed.match(/^#\s+(.+)$/);
      if (h1 && !foundH1) {
        displayTitle = h1[1].replace(/[*_`]/g, '').trim();
        foundH1 = true;
        continue;
      }
      const h2 = trimmed.match(/^##\s+(.+)$/);
      if (h2 && subHeadings.length < 6) {
        subHeadings.push(h2[1].replace(/[*_`]/g, '').trim());
      }
    }
  } else if (kind === 'svg') {
    diagramCount = 1;
    const titleMatch = content.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch?.[1]?.trim()) {
      displayTitle = titleMatch[1].trim();
    }
    const norm = extractAndNormalizeSvg(content);
    svgDimensions = { width: norm.width, height: norm.height };
  } else if (kind === 'html') {
    const titleMatch =
      content.match(/<title[^>]*>([^<]+)<\/title>/i) ||
      content.match(/<h1[^>]*>([^<]+)<\/h1>/i);
    if (titleMatch?.[1]?.trim()) {
      displayTitle = titleMatch[1].replace(/<[^>]+>/g, '').trim();
    }
    const svgMatches = content.match(/<svg\b/gi);
    diagramCount = svgMatches ? svgMatches.length : 0;
  }

  const wordCount = content
    .replace(/<[^>]+>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    id: file.id,
    filename: file.filename,
    displayTitle,
    kind,
    subHeadings,
    diagramCount,
    wordCount,
    ext,
    svgDimensions,
  };
}

function getKindBadgeLabel(kind: BookChapterKind, ext: string): string {
  if (kind === 'svg') return 'แผนภาพ SVG';
  if (kind === 'html') return 'หน้าเว็บ / Visual HTML';
  if (kind === 'markdown') return 'เอกสาร Markdown';
  return ext ? `โค้ด (.${ext})` : 'ไฟล์ข้อความ';
}

function buildBookExtraCss(rootSelector: string, theme: DocumentPaperTheme): string {
  const isDark = theme === 'dark';
  const border = isDark ? '#1e293b' : '#e2e8f0';
  const accent = isDark ? '#38bdf8' : '#0284c7';
  const muted = isDark ? '#94a3b8' : '#64748b';
  const cardBg = isDark ? '#0f172a' : '#f8fafc';
  const fg = isDark ? '#f1f5f9' : '#0f172a';

  return `
    ${buildScopedDocumentCss(rootSelector, theme)}
    ${rootSelector} .book-cover {
      min-height: 980px;
      padding: 64px 56px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      background: ${isDark ? '#0b1120' : '#ffffff'};
      border: 1px solid ${border};
    }
    ${rootSelector} .book-cover-rule {
      height: 4px;
      width: 88px;
      background: ${accent};
      margin-bottom: 24px;
    }
    ${rootSelector} .book-cover-kicker {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: ${accent};
      margin-bottom: 14px;
    }
    ${rootSelector} .book-cover-title {
      font-size: 36px;
      line-height: 1.24;
      font-weight: 700;
      color: ${fg};
      margin: 0 0 14px;
    }
    ${rootSelector} .book-cover-subtitle {
      font-size: 16px;
      line-height: 1.6;
      color: ${muted};
      margin: 0 0 28px;
      max-width: 620px;
    }
    ${rootSelector} .book-cover-meta {
      border-top: 1px solid ${border};
      padding-top: 20px;
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 16px;
      font-size: 12.5px;
      color: ${muted};
    }
    ${rootSelector} .book-cover-meta strong {
      display: block;
      color: ${fg};
      font-size: 13.5px;
      margin-top: 3px;
    }
    ${rootSelector} .book-toc-sheet {
      padding: 42px 48px 50px;
      background: ${isDark ? '#0b1120' : '#ffffff'};
    }
    ${rootSelector} .book-toc-heading {
      font-size: 24px;
      font-weight: 700;
      color: ${fg};
      margin: 0 0 6px;
      padding-bottom: 12px;
      border-bottom: 2px solid ${border};
    }
    ${rootSelector} .book-toc-list {
      margin-top: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    ${rootSelector} .book-toc-row {
      padding: 10px 14px;
      border: 1px solid ${border};
      border-radius: 10px;
      background: ${cardBg};
    }
    ${rootSelector} .book-toc-main {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }
    ${rootSelector} .book-toc-num {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      font-weight: 700;
      color: ${accent};
      margin-right: 8px;
    }
    ${rootSelector} .book-toc-title {
      font-size: 14.5px;
      font-weight: 600;
      color: ${fg};
    }
    ${rootSelector} .book-toc-file {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      color: ${muted};
      margin-top: 3px;
    }
    ${rootSelector} .book-toc-page {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px;
      font-weight: 700;
      color: ${accent};
      white-space: nowrap;
    }
    ${rootSelector} .book-toc-subs {
      margin: 7px 0 0 26px;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 12px;
      color: ${muted};
    }
    ${rootSelector} .chapter-banner {
      border-bottom: 2px solid ${border};
      padding-bottom: 14px;
      margin-bottom: 22px;
    }
    ${rootSelector} .chapter-kicker {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: ${accent};
      margin-bottom: 5px;
    }
    ${rootSelector} .chapter-title {
      font-size: 24px;
      line-height: 1.28;
      font-weight: 700;
      color: ${fg};
      margin: 0;
    }
    ${rootSelector} .chapter-file {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11.5px;
      color: ${muted};
      margin-top: 6px;
    }
  `;
}

function buildChapterHtmlFragment(
  file: ProjectFile,
  meta: BookChapterMeta,
  chapterIndex: number,
  allProjectFiles: ProjectFile[] | undefined,
  theme: DocumentPaperTheme
): string {
  const chapterNo = String(chapterIndex + 1).padStart(2, '0');
  const kindLabel = getKindBadgeLabel(meta.kind, meta.ext);
  let bodyContent = '';

  if (meta.kind === 'markdown') {
    bodyContent = markdownToBodyHtml(file.content);
  } else if (meta.kind === 'svg') {
    const { svg, width, height } = extractAndNormalizeSvg(file.content);
    bodyContent = `
      <figure class="svg-figure" style="padding:18px;margin:0;">
        ${svg}
      </figure>
      <p style="margin-top:10px;font-size:12px;opacity:0.75;">ขนาดเวกเตอร์ต้นฉบับ: ${width} × ${height} px</p>
    `;
  } else if (meta.kind === 'html') {
    const bundled = buildSandboxedSrcDoc('html', file.content, theme, {
      entryFilename: file.filename,
      projectFiles: allProjectFiles || [file],
      enableBundling: true,
    });
    const bodyMatch = bundled.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    const styleMatches = Array.from(bundled.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))
      .map((m) => m[1])
      .join('\n');
    const cleanBody = (bodyMatch ? bodyMatch[1] : file.content).replace(
      /<script\b[\s\S]*?<\/script>/gi,
      ''
    );
    bodyContent = `
      ${styleMatches ? `<style>${styleMatches}</style>` : ''}
      <div style="border:1px solid ${
        theme === 'dark' ? '#1e293b' : '#cbd5e1'
      };border-radius:10px;padding:16px;overflow:hidden;">
        ${cleanBody}
      </div>
    `;
  } else {
    bodyContent = `<pre><code>${escapeHtml(file.content)}</code></pre>`;
  }

  return `
    <div class="doc-sheet">
      <header class="chapter-banner">
        <div class="chapter-kicker">บทที่ ${chapterNo} · ${escapeHtml(kindLabel)}</div>
        <h1 class="chapter-title">${escapeHtml(meta.displayTitle)}</h1>
        <div class="chapter-file">${escapeHtml(file.filename)}</div>
      </header>
      <main>${bodyContent}</main>
    </div>
  `;
}

function buildCoverFragment(params: {
  title: string;
  subtitle?: string;
  author?: string;
  chapters: BookChapterMeta[];
  dateLabel: string;
}): string {
  const { title, subtitle, author, chapters, dateLabel } = params;
  const totalDiagrams = chapters.reduce((acc, c) => acc + c.diagramCount, 0);

  return `
    <div class="book-cover">
      <div>
        <div class="book-cover-rule"></div>
        <div class="book-cover-kicker">Studio Compiled Dossier · Multi-File Edition</div>
        <h1 class="book-cover-title">${escapeHtml(title)}</h1>
        ${
          subtitle?.trim()
            ? `<p class="book-cover-subtitle">${escapeHtml(subtitle.trim())}</p>`
            : ''
        }
      </div>

      <div style="margin: 24px 0;">
        <div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.65;margin-bottom:10px;">
          ไฟล์ที่รวมอยู่ในเอกสารเล่มนี้ (${chapters.length} บท)
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;font-size:13px;">
          ${chapters
            .slice(0, 12)
            .map(
              (c, idx) =>
                `<div><span style="font-family:monospace;opacity:0.65;margin-right:8px;">${String(
                  idx + 1
                ).padStart(2, '0')}.</span><strong>${escapeHtml(c.displayTitle)}</strong> <span style="opacity:0.6;font-size:11.5px;">(${escapeHtml(
                  c.filename
                )})</span></div>`
            )
            .join('')}
          ${
            chapters.length > 12
              ? `<div style="opacity:0.6;font-size:12px;">...และอีก ${chapters.length - 12} บทในสารบัญ</div>`
              : ''
          }
        </div>
      </div>

      <div class="book-cover-meta">
        <div>
          <span>ผู้จัดทำ / ทีม</span>
          <strong>${escapeHtml(author?.trim() || 'Multi-Agent AI Studio')}</strong>
        </div>
        <div>
          <span>วันที่จัดทำ</span>
          <strong>${escapeHtml(dateLabel)}</strong>
        </div>
        <div>
          <span>ขอบเขตเนื้อหา</span>
          <strong>${chapters.length} ไฟล์${totalDiagrams > 0 ? ` · ${totalDiagrams} แผนภาพ` : ''}</strong>
        </div>
      </div>
    </div>
  `;
}

function buildTocFragment(
  bookTitle: string,
  entries: Array<{ meta: BookChapterMeta; pageNumber: number }>
): string {
  return `
    <div class="book-toc-sheet">
      <div class="chapter-kicker">${escapeHtml(bookTitle)}</div>
      <h1 class="book-toc-heading">สารบัญ (Table of Contents)</h1>
      <div class="book-toc-list">
        ${entries
          .map(
            (item, idx) => `
          <div class="book-toc-row">
            <div class="book-toc-main">
              <div>
                <span class="book-toc-num">${String(idx + 1).padStart(2, '0')}</span>
                <span class="book-toc-title">${escapeHtml(item.meta.displayTitle)}</span>
              </div>
              <span class="book-toc-page">หน้า ${item.pageNumber}</span>
            </div>
            <div class="book-toc-file">${escapeHtml(item.meta.filename)} · ${escapeHtml(
              getKindBadgeLabel(item.meta.kind, item.meta.ext)
            )}</div>
            ${
              item.meta.subHeadings.length > 0
                ? `<ul class="book-toc-subs">${item.meta.subHeadings
                    .map((sub) => `<li>· ${escapeHtml(sub)}</li>`)
                    .join('')}</ul>`
                : ''
            }
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `;
}

function sliceCanvasIntoPdf(params: {
  pdf: jsPDF;
  canvas: HTMLCanvasElement;
  isFirstPageInDoc: boolean;
  marginMm: number;
  theme: DocumentPaperTheme;
  headerLeft?: string;
  headerRight?: string;
  startingPageNumber: number;
  totalPages: number;
}): { pagesAdded: number } {
  const {
    pdf,
    canvas,
    isFirstPageInDoc,
    marginMm,
    theme,
    headerLeft,
    headerRight,
    startingPageNumber,
    totalPages,
  } = params;

  const pdfWidthMm = pdf.internal.pageSize.getWidth();
  const pdfHeightMm = pdf.internal.pageSize.getHeight();
  const topOffsetMm = headerLeft || headerRight ? marginMm + 5 : marginMm;
  const printableWidthMm = pdfWidthMm - marginMm * 2;
  const printableHeightMm = pdfHeightMm - topOffsetMm - marginMm - 5;

  const pxPerMm = canvas.width / printableWidthMm;
  const sliceHeightPx = Math.max(120, Math.floor(printableHeightMm * pxPerMm));
  const pageCount = Math.max(1, Math.ceil(canvas.height / sliceHeightPx));

  const pageCanvas = document.createElement('canvas');
  const pageCtx = pageCanvas.getContext('2d');
  if (!pageCtx) throw new Error('ไม่สามารถเตรียมพื้นที่วาดหน้า PDF ได้');

  const isDark = theme === 'dark';

  for (let i = 0; i < pageCount; i++) {
    if (!isFirstPageInDoc || i > 0) {
      pdf.addPage();
    }

    if (isDark) {
      pdf.setFillColor(11, 17, 32);
      pdf.rect(0, 0, pdfWidthMm, pdfHeightMm, 'F');
    }

    const srcY = i * sliceHeightPx;
    const srcH = Math.min(sliceHeightPx, canvas.height - srcY);

    pageCanvas.width = canvas.width;
    pageCanvas.height = srcH;
    pageCtx.fillStyle = isDark ? '#0b1120' : '#ffffff';
    pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
    pageCtx.drawImage(canvas, 0, srcY, canvas.width, srcH, 0, 0, canvas.width, srcH);

    const imgData = pageCanvas.toDataURL('image/jpeg', 0.93);
    const renderedHeightMm = srcH / pxPerMm;
    pdf.addImage(imgData, 'JPEG', marginMm, topOffsetMm, printableWidthMm, renderedHeightMm);

    // Running header for chapter pages
    if (headerLeft || headerRight) {
      pdf.setFontSize(8);
      pdf.setTextColor(isDark ? 148 : 115, isDark ? 163 : 125, isDark ? 184 : 140);
      if (headerLeft) {
        pdf.text(headerLeft.slice(0, 48), marginMm, marginMm + 2.5);
      }
      if (headerRight) {
        pdf.text(headerRight.slice(0, 44), pdfWidthMm - marginMm, marginMm + 2.5, {
          align: 'right',
        });
      }
    }

    // Page footer
    const currentPageNo = startingPageNumber + i;
    pdf.setFontSize(8.5);
    pdf.setTextColor(isDark ? 148 : 115, isDark ? 163 : 125, isDark ? 184 : 140);
    pdf.text(`${currentPageNo} / ${totalPages}`, pdfWidthMm - marginMm, pdfHeightMm - 4.5, {
      align: 'right',
    });
  }

  return { pagesAdded: pageCount };
}

function countCanvasPdfPages(
  canvas: HTMLCanvasElement,
  orientation: 'portrait' | 'landscape',
  marginMm: number,
  hasRunningHeader: boolean
): number {
  const pdfWidthMm = orientation === 'landscape' ? 297 : 210;
  const pdfHeightMm = orientation === 'landscape' ? 210 : 297;
  const topOffsetMm = hasRunningHeader ? marginMm + 5 : marginMm;
  const printableWidthMm = pdfWidthMm - marginMm * 2;
  const printableHeightMm = pdfHeightMm - topOffsetMm - marginMm - 5;
  const pxPerMm = canvas.width / printableWidthMm;
  const sliceHeightPx = Math.max(120, Math.floor(printableHeightMm * pxPerMm));
  return Math.max(1, Math.ceil(canvas.height / sliceHeightPx));
}

// ---------------------------------------------------------------------------
// 1. Multi-File Combined PDF Book Export (Cover + Exact-Page TOC + Chapters)
// ---------------------------------------------------------------------------

export async function exportCombinedPdfBook(
  selectedFiles: ProjectFile[],
  options: BookExportOptions
): Promise<void> {
  if (selectedFiles.length === 0) {
    throw new Error('กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์เพื่อรวมเล่ม');
  }

  const title = options.title.trim() || 'Studio Combined Report';
  const theme: DocumentPaperTheme = options.theme ?? 'light';
  const orientation = options.orientation ?? 'portrait';
  const includeCover = options.includeCover ?? true;
  const includeToc = options.includeToc ?? true;
  const marginMm = 9;
  const pageWidthPx = orientation === 'landscape' ? 1122 : 794;
  const bgHex = theme === 'dark' ? '#0b1120' : '#ffffff';
  const stageCss = buildBookExtraCss('[id^="__studio_export_stage_"]', theme);

  const dateLabel = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const metas = selectedFiles.map((f) => extractBookChapterMeta(f));
  const totalSteps = selectedFiles.length + (includeCover ? 1 : 0) + (includeToc ? 1 : 0) + 1;
  let stepDone = 0;

  // Step 1: Capture every chapter independently to avoid Android max canvas height truncation
  const chapterCanvases: Array<{
    file: ProjectFile;
    meta: BookChapterMeta;
    canvas: HTMLCanvasElement;
    pageCount: number;
  }> = [];

  for (let i = 0; i < selectedFiles.length; i++) {
    const file = selectedFiles[i];
    const meta = metas[i];
    options.onProgress?.({
      current: ++stepDone,
      total: totalSteps,
      label: `กำลังจัดหน้าบทที่ ${i + 1}/${selectedFiles.length}: ${file.filename}`,
    });

    const frag = buildChapterHtmlFragment(file, meta, i, options.projectFiles, theme);
    const canvas = await captureSameDocHtmlToCanvas(frag, {
      widthPx: pageWidthPx,
      scale: 2,
      backgroundColor: bgHex,
      extraScopedCss: stageCss,
    });
    const pageCount = countCanvasPdfPages(canvas, orientation, marginMm, true);
    chapterCanvases.push({ file, meta, canvas, pageCount });
  }

  // Step 2: Capture Cover page (if enabled)
  let coverCanvas: HTMLCanvasElement | null = null;
  let coverPages = 0;
  if (includeCover) {
    options.onProgress?.({
      current: ++stepDone,
      total: totalSteps,
      label: 'กำลังสร้างหน้าปกเอกสาร...',
    });
    const coverFrag = buildCoverFragment({
      title,
      subtitle: options.subtitle,
      author: options.author,
      chapters: metas,
      dateLabel,
    });
    coverCanvas = await captureSameDocHtmlToCanvas(coverFrag, {
      widthPx: pageWidthPx,
      scale: 2,
      backgroundColor: bgHex,
      extraScopedCss: stageCss,
    });
    coverPages = countCanvasPdfPages(coverCanvas, orientation, marginMm, false);
  }

  // Step 3: Capture TOC with exact computed page numbers
  let tocCanvas: HTMLCanvasElement | null = null;
  let tocPages = 0;
  if (includeToc) {
    options.onProgress?.({
      current: ++stepDone,
      total: totalSteps,
      label: 'กำลังคำนวณเลขหน้าและสร้างสารบัญอัตโนมัติ...',
    });

    const buildTocForOffset = async (assumedTocPages: number) => {
      let runningPage = coverPages + assumedTocPages + 1;
      const entries = chapterCanvases.map((ch) => {
        const startPage = runningPage;
        runningPage += ch.pageCount;
        return { meta: ch.meta, pageNumber: startPage };
      });
      const tocFrag = buildTocFragment(title, entries);
      const canvas = await captureSameDocHtmlToCanvas(tocFrag, {
        widthPx: pageWidthPx,
        scale: 2,
        backgroundColor: bgHex,
        extraScopedCss: stageCss,
      });
      const measuredPages = countCanvasPdfPages(canvas, orientation, marginMm, false);
      return { canvas, measuredPages };
    };

    const firstPass = await buildTocForOffset(1);
    if (firstPass.measuredPages !== 1) {
      const secondPass = await buildTocForOffset(firstPass.measuredPages);
      tocCanvas = secondPass.canvas;
      tocPages = secondPass.measuredPages;
    } else {
      tocCanvas = firstPass.canvas;
      tocPages = 1;
    }
  }

  // Step 4: Assemble final multi-page A4 PDF
  options.onProgress?.({
    current: ++stepDone,
    total: totalSteps,
    label: 'กำลังประกอบไฟล์ PDF ทั้งเล่ม...',
  });

  const totalPages =
    coverPages +
    tocPages +
    chapterCanvases.reduce((sum, ch) => sum + ch.pageCount, 0);

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  let cursorPage = 1;
  let hasWrittenAnyPage = false;

  if (coverCanvas) {
    const res = sliceCanvasIntoPdf({
      pdf,
      canvas: coverCanvas,
      isFirstPageInDoc: !hasWrittenAnyPage,
      marginMm,
      theme,
      startingPageNumber: cursorPage,
      totalPages,
    });
    cursorPage += res.pagesAdded;
    hasWrittenAnyPage = true;
  }

  if (tocCanvas) {
    const res = sliceCanvasIntoPdf({
      pdf,
      canvas: tocCanvas,
      isFirstPageInDoc: !hasWrittenAnyPage,
      marginMm,
      theme,
      startingPageNumber: cursorPage,
      totalPages,
    });
    cursorPage += res.pagesAdded;
    hasWrittenAnyPage = true;
  }

  for (let i = 0; i < chapterCanvases.length; i++) {
    const ch = chapterCanvases[i];
    const res = sliceCanvasIntoPdf({
      pdf,
      canvas: ch.canvas,
      isFirstPageInDoc: !hasWrittenAnyPage,
      marginMm,
      theme,
      headerLeft: title,
      headerRight: `${String(i + 1).padStart(2, '0')}. ${ch.meta.displayTitle}`,
      startingPageNumber: cursorPage,
      totalPages,
    });
    cursorPage += res.pagesAdded;
    hasWrittenAnyPage = true;
  }

  downloadBlob(pdf.output('blob'), sanitizeExportFilename(title, 'pdf'));
}

// ---------------------------------------------------------------------------
// 2. Multi-File Combined Word Book Export (Real OOXML .docx via JSZip)
// ---------------------------------------------------------------------------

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
    if (m.index > lastIndex) pushRun(text.slice(lastIndex, m.index));
    const tok = m[0];
    if (tok.startsWith('**') && tok.endsWith('**')) pushRun(tok.slice(2, -2), { bold: true });
    else if (tok.startsWith('`') && tok.endsWith('`')) pushRun(tok.slice(1, -1), { code: true });
    else if (tok.startsWith('*') && tok.endsWith('*')) pushRun(tok.slice(1, -1), { italic: true });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) pushRun(text.slice(lastIndex));
  return runs.join('');
}

function docxPara(
  text: string,
  opts?: { style?: string; indentLeft?: number; quote?: boolean; muted?: boolean }
): string {
  const pPr: string[] = [];
  if (opts?.style) pPr.push(`<w:pStyle w:val="${opts.style}"/>`);
  if (opts?.quote) {
    pPr.push(
      '<w:ind w:left="360"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="0284C7"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="F0F9FF"/>'
    );
  } else if (opts?.indentLeft) {
    pPr.push(`<w:ind w:left="${opts.indentLeft}"/>`);
  }
  pPr.push('<w:spacing w:after="110" w:line="320" w:lineRule="auto"/>');
  const contentXml = opts?.muted
    ? `<w:r><w:rPr><w:color w:val="64748B"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr><w:t xml:space="preserve">${escapeXml(
        text
      )}</w:t></w:r>`
    : buildDocxRuns(text);
  return `<w:p><w:pPr>${pPr.join('')}</w:pPr>${contentXml}</w:p>`;
}

function docxPageBreak(): string {
  return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
}

function docxCodeBlock(code: string): string {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const runs = lines
    .map(
      (line, idx) =>
        `<w:r><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas" w:cs="Sarabun"/><w:sz w:val="19"/><w:szCs w:val="19"/><w:color w:val="1E293B"/></w:rPr><w:t xml:space="preserve">${escapeXml(
          line
        )}</w:t>${idx < lines.length - 1 ? '<w:br/>' : ''}</w:r>`
    )
    .join('');
  return `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F1F5F9"/><w:ind w:left="200" w:right="200"/><w:spacing w:before="80" w:after="140" w:line="260" w:lineRule="auto"/></w:pPr>${runs}</w:p>`;
}

function docxImagePara(rId: string, docPrId: number, pxW: number, pxH: number): string {
  const maxEmuW = 5500000;
  const ratio = pxH > 0 && pxW > 0 ? pxH / pxW : 0.625;
  const cx = Math.min(Math.round(pxW * 9525), maxEmuW);
  const cy = Math.round(cx * ratio);
  return `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="120" w:after="160"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${docPrId}" name="Diagram ${docPrId}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="image${docPrId}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

function docxTable(headers: string[], rows: string[][]): string {
  const cell = (txt: string, isHeader: boolean) =>
    `<w:tc><w:tcPr>${
      isHeader ? '<w:shd w:val="clear" w:color="auto" w:fill="E2E8F0"/>' : ''
    }<w:tcMar><w:top w:w="80" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tcMar></w:tcPr><w:p><w:pPr><w:spacing w:after="40"/></w:pPr>${
      isHeader
        ? `<w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t xml:space="preserve">${escapeXml(txt)}</w:t></w:r>`
        : buildDocxRuns(txt)
    }</w:p></w:tc>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:left w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:right w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/></w:tblBorders></w:tblPr><w:tr>${headers
    .map((h) => cell(h, true))
    .join('')}</w:tr>${rows
    .map((r) => `<w:tr>${headers.map((_, idx) => cell(r[idx] ?? '', false)).join('')}</w:tr>`)
    .join('')}</w:tbl><w:p/>`;
}

function splitMdRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function isMdTableSep(line: string): boolean {
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(line.trim());
}

export async function exportCombinedDocxBook(
  selectedFiles: ProjectFile[],
  options: BookExportOptions
): Promise<void> {
  if (selectedFiles.length === 0) {
    throw new Error('กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์เพื่อรวมเล่ม');
  }

  const title = options.title.trim() || 'Studio Combined Report';
  const includeCover = options.includeCover ?? true;
  const includeToc = options.includeToc ?? true;
  const metas = selectedFiles.map((f) => extractBookChapterMeta(f));
  const dateLabel = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const bodyBlocks: string[] = [];
  const embeddedImages: Array<{ rId: string; filename: string; bytes: Uint8Array }> = [];

  const embedSvg = async (svgMarkup: string) => {
    try {
      const { canvas, width, height } = await rasterizeSvgToPngCanvas(svgMarkup, {
        scale: 2,
        background: 'light',
      });
      const blob = await canvasToPngBlob(canvas);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const imgNum = embeddedImages.length + 1;
      const rId = `rIdImg${imgNum}`;
      embeddedImages.push({ rId, filename: `image${imgNum}.png`, bytes });
      bodyBlocks.push(docxImagePara(rId, imgNum, width, height));
    } catch {
      bodyBlocks.push(docxPara('[แผนภาพ SVG — เปิดดูต้นฉบับในโปรเจกต์]', { muted: true }));
    }
  };

  if (includeCover) {
    bodyBlocks.push(docxPara(title, { style: 'Heading1' }));
    if (options.subtitle?.trim()) {
      bodyBlocks.push(docxPara(options.subtitle.trim()));
    }
    bodyBlocks.push(
      docxPara(
        `ผู้จัดทำ: ${options.author?.trim() || 'Multi-Agent AI Studio'} · วันที่: ${dateLabel} · จำนวน ${selectedFiles.length} ไฟล์`,
        { muted: true }
      )
    );
    bodyBlocks.push(docxPageBreak());
  }

  if (includeToc) {
    bodyBlocks.push(docxPara('สารบัญ (Table of Contents)', { style: 'Heading1' }));
    metas.forEach((m, idx) => {
      bodyBlocks.push(
        docxPara(
          `**บทที่ ${String(idx + 1).padStart(2, '0')}:** ${m.displayTitle} (${m.filename})`
        )
      );
      m.subHeadings.forEach((sub) => {
        bodyBlocks.push(docxPara(`· ${sub}`, { indentLeft: 360 }));
      });
    });
    bodyBlocks.push(docxPageBreak());
  }

  for (let fIdx = 0; fIdx < selectedFiles.length; fIdx++) {
    const file = selectedFiles[fIdx];
    const meta = metas[fIdx];
    options.onProgress?.({
      current: fIdx + 1,
      total: selectedFiles.length,
      label: `กำลังประกอบบทที่ ${fIdx + 1}/${selectedFiles.length}: ${file.filename}`,
    });

    if (fIdx > 0) bodyBlocks.push(docxPageBreak());
    bodyBlocks.push(
      docxPara(`บทที่ ${String(fIdx + 1).padStart(2, '0')}: ${meta.displayTitle}`, {
        style: 'Heading1',
      })
    );
    bodyBlocks.push(
      docxPara(`${file.filename} · ${getKindBadgeLabel(meta.kind, meta.ext)}`, { muted: true })
    );

    if (meta.kind === 'svg') {
      await embedSvg(file.content);
    } else if (meta.kind === 'code') {
      bodyBlocks.push(docxCodeBlock(file.content));
    } else {
      const sourceMd =
        meta.kind === 'html'
          ? file.content
              .replace(/<style\b[\s\S]*?<\/style>/gi, '')
              .replace(/<script\b[\s\S]*?<\/script>/gi, '')
              .replace(/<h1[^>]*>(.*?)<\/h1>/gi, '\n# $1\n')
              .replace(/<h2[^>]*>(.*?)<\/h2>/gi, '\n## $1\n')
              .replace(/<h3[^>]*>(.*?)<\/h3>/gi, '\n### $1\n')
              .replace(/<li[^>]*>(.*?)<\/li>/gi, '- $1\n')
              .replace(/<br\s*\/?>/gi, '\n')
              .replace(/<\/p>/gi, '\n\n')
              .replace(/<[^>]+>/g, '')
          : file.content;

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
          const block = codeLines.join('\n').trim();
          if (lang === 'svg' || (!lang && /^<svg\b[\s\S]*<\/svg>$/i.test(block))) {
            await embedSvg(block);
          } else {
            bodyBlocks.push(docxCodeBlock(block));
          }
          continue;
        }
        if (line.trim() === '') {
          i++;
          continue;
        }
        if (line.includes('|') && i + 1 < lines.length && isMdTableSep(lines[i + 1])) {
          const headers = splitMdRow(line);
          i += 2;
          const rows: string[][] = [];
          while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
            rows.push(splitMdRow(lines[i]));
            i++;
          }
          bodyBlocks.push(docxTable(headers, rows));
          continue;
        }
        const hMatch = line.match(/^(#{1,4})\s+(.*)$/);
        if (hMatch) {
          const lvl = Math.min(Math.max(hMatch[1].length + 1, 2), 3);
          bodyBlocks.push(docxPara(hMatch[2], { style: `Heading${lvl}` }));
          i++;
          continue;
        }
        if (line.trim().startsWith('>')) {
          const qLines: string[] = [];
          while (i < lines.length && lines[i].trim().startsWith('>')) {
            qLines.push(lines[i].replace(/^\s*>\s?/, ''));
            i++;
          }
          bodyBlocks.push(docxPara(qLines.join(' '), { quote: true }));
          continue;
        }
        if (/^\s*[-*+]\s+/.test(line)) {
          bodyBlocks.push(docxPara(`•  ${line.replace(/^\s*[-*+]\s+/, '')}`, { indentLeft: 320 }));
          i++;
          continue;
        }
        if (/^\s*\d+\.\s+/.test(line)) {
          bodyBlocks.push(docxPara(line.trim(), { indentLeft: 320 }));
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
          await embedSvg(svgLines.join('\n'));
          continue;
        }
        bodyBlocks.push(docxPara(line));
        i++;
      }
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
  const imageRels = embeddedImages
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
${imageRels}
</Relationships>`
  );
  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Sarabun" w:hAnsi="Sarabun" w:cs="Sarabun"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:color w:val="0F172A"/></w:rPr></w:rPrDefault></w:docDefaults>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="36"/><w:szCs w:val="36"/><w:color w:val="0F172A"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:spacing w:before="200" w:after="100"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="30"/><w:szCs w:val="30"/><w:color w:val="0369A1"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:pPr><w:spacing w:before="160" w:after="80"/></w:pPr><w:rPr><w:b/><w:bCs/><w:sz w:val="26"/><w:szCs w:val="26"/><w:color w:val="1E293B"/></w:rPr></w:style>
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
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>
  </w:body>
</w:document>`
  );

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType: DOCX_MIME,
    compression: 'DEFLATE',
  });
  downloadBlob(blob, sanitizeExportFilename(title, 'docx'));
}

// ---------------------------------------------------------------------------
// 3. Multi-File Combined Standalone Interactive HTML Book (Vector SVG + TOC!)
// ---------------------------------------------------------------------------

export function exportCombinedHtmlBook(
  selectedFiles: ProjectFile[],
  options: BookExportOptions
): void {
  if (selectedFiles.length === 0) return;

  const title = options.title.trim() || 'Studio Combined Report';
  const theme: DocumentPaperTheme = options.theme ?? 'light';
  const isDark = theme === 'dark';
  const metas = selectedFiles.map((f) => extractBookChapterMeta(f));
  const dateLabel = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const tocNavHtml = metas
    .map(
      (m, idx) => `
      <a class="nav-item" href="#chapter-${idx + 1}">
        <span class="nav-num">${String(idx + 1).padStart(2, '0')}</span>
        <span class="nav-text">
          <strong>${escapeHtml(m.displayTitle)}</strong>
          <small>${escapeHtml(m.filename)}</small>
        </span>
      </a>`
    )
    .join('\n');

  const chaptersHtml = selectedFiles
    .map((file, idx) => {
      const meta = metas[idx];
      const frag = buildChapterHtmlFragment(file, meta, idx, options.projectFiles, theme);
      return `<section id="chapter-${idx + 1}" class="chapter-section">${frag}</section>`;
    })
    .join('\n');

  const docCss = buildBookExtraCss('.book-main', theme);

  const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@300;400;500;600;700&display=swap" />
  <style>
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: 'Noto Sans Thai', 'Sarabun', system-ui, -apple-system, sans-serif;
      background: ${isDark ? '#060a14' : '#f1f5f9'};
      color: ${isDark ? '#e2e8f0' : '#0f172a'};
    }
    .book-shell {
      display: grid;
      grid-template-columns: 280px minmax(0, 1fr);
      min-height: 100vh;
    }
    .book-sidebar {
      position: sticky;
      top: 0;
      height: 100vh;
      overflow-y: auto;
      padding: 24px 16px;
      border-right: 1px solid ${isDark ? '#1e293b' : '#cbd5e1'};
      background: ${isDark ? '#0b1120' : '#ffffff'};
    }
    .sidebar-brand {
      font-size: 15px;
      font-weight: 700;
      margin: 0 0 4px;
    }
    .sidebar-meta {
      font-size: 12px;
      color: ${isDark ? '#94a3b8' : '#64748b'};
      margin: 0 0 18px;
    }
    .nav-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .nav-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 8px;
      text-decoration: none;
      color: inherit;
      transition: background 0.15s ease;
    }
    .nav-item:hover {
      background: ${isDark ? '#1e293b' : '#f1f5f9'};
    }
    .nav-num {
      font-family: ui-monospace, monospace;
      font-size: 11px;
      font-weight: 700;
      color: ${isDark ? '#38bdf8' : '#0284c7'};
      margin-top: 2px;
    }
    .nav-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .nav-text strong {
      font-size: 13px;
      line-height: 1.35;
    }
    .nav-text small {
      font-family: ui-monospace, monospace;
      font-size: 10.5px;
      color: ${isDark ? '#64748b' : '#64748b'};
      word-break: break-all;
    }
    .print-btn {
      margin-top: 18px;
      width: 100%;
      padding: 9px 12px;
      border-radius: 8px;
      border: 1px solid ${isDark ? '#334155' : '#cbd5e1'};
      background: ${isDark ? '#1e293b' : '#0f172a'};
      color: #ffffff;
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .book-main {
      padding: 32px;
      max-width: 980px;
      width: 100%;
      margin: 0 auto;
    }
    .chapter-section {
      margin-bottom: 32px;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid ${isDark ? '#1e293b' : '#e2e8f0'};
      box-shadow: 0 4px 20px rgba(0, 0, 0, ${isDark ? '0.35' : '0.05'});
    }
    ${docCss}
    @media (max-width: 900px) {
      .book-shell { grid-template-columns: 1fr; }
      .book-sidebar { position: static; height: auto; border-right: none; border-bottom: 1px solid ${
        isDark ? '#1e293b' : '#cbd5e1'
      }; }
      .book-main { padding: 16px; }
    }
    @media print {
      .book-sidebar { display: none; }
      .book-shell { display: block; }
      .book-main { padding: 0; max-width: none; }
      .chapter-section { page-break-before: always; border: none; box-shadow: none; margin: 0; }
      .chapter-section:first-child { page-break-before: auto; }
    }
  </style>
</head>
<body>
  <div class="book-shell">
    <aside class="book-sidebar">
      <h2 class="sidebar-brand">${escapeHtml(title)}</h2>
      <p class="sidebar-meta">${escapeHtml(
        options.author?.trim() || 'Multi-Agent AI Studio'
      )} · ${escapeHtml(dateLabel)} · ${selectedFiles.length} บท</p>
      <nav class="nav-list">${tocNavHtml}</nav>
      <button type="button" class="print-btn" onclick="window.print()">พิมพ์ / บันทึก Vector PDF</button>
    </aside>
    <main class="book-main">
      ${
        options.includeCover !== false
          ? `<section class="chapter-section">${buildCoverFragment({
              title,
              subtitle: options.subtitle,
              author: options.author,
              chapters: metas,
              dateLabel,
            })}</section>`
          : ''
      }
      ${chaptersHtml}
    </main>
  </div>
</body>
</html>`;

  exportRawFile(html, sanitizeExportFilename(title, 'html'), 'text/html;charset=utf-8');
}

// ---------------------------------------------------------------------------
// 4. Multi-File Combined Markdown Compendium (.md)
// ---------------------------------------------------------------------------

export function exportCombinedMarkdownBook(
  selectedFiles: ProjectFile[],
  options: BookExportOptions
): void {
  if (selectedFiles.length === 0) return;
  const title = options.title.trim() || 'Studio Combined Report';
  const metas = selectedFiles.map((f) => extractBookChapterMeta(f));
  const dateLabel = new Date().toLocaleDateString('th-TH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const parts: string[] = [];
  parts.push(`# ${title}`);
  if (options.subtitle?.trim()) {
    parts.push(`\n> ${options.subtitle.trim()}`);
  }
  parts.push(
    `\n*ผู้จัดทำ: ${options.author?.trim() || 'Multi-Agent AI Studio'} · วันที่: ${dateLabel} · รวม ${selectedFiles.length} ไฟล์*\n`
  );

  if (options.includeToc !== false) {
    parts.push('## สารบัญ (Table of Contents)\n');
    metas.forEach((m, idx) => {
      parts.push(`${idx + 1}. **${m.displayTitle}** (\`${m.filename}\`)`);
      m.subHeadings.forEach((sub) => {
        parts.push(`   - ${sub}`);
      });
    });
    parts.push('\n---\n');
  }

  selectedFiles.forEach((file, idx) => {
    const meta = metas[idx];
    parts.push(`\n## บทที่ ${String(idx + 1).padStart(2, '0')}: ${meta.displayTitle}`);
    parts.push(`\n*ไฟล์ต้นฉบับ: \`${file.filename}\`*\n`);
    if (meta.kind === 'markdown') {
      parts.push(file.content.trim());
    } else if (meta.kind === 'svg') {
      parts.push('```svg\n' + file.content.trim() + '\n```');
    } else if (meta.kind === 'html') {
      parts.push('```html\n' + file.content.trim() + '\n```');
    } else {
      parts.push('```' + (meta.ext || 'text') + '\n' + file.content.trim() + '\n```');
    }
    if (idx < selectedFiles.length - 1) {
      parts.push('\n\n---\n');
    }
  });

  exportRawFile(parts.join('\n'), sanitizeExportFilename(title, 'md'), 'text/markdown;charset=utf-8');
}
