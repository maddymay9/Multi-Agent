import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Code2,
  Download,
  Eye,
  FileCode2,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  Search,
} from 'lucide-react';
import { ProjectFile } from '../types';
import {
  buildStyledDocumentHtml,
  exportHtmlToPdf,
  exportHtmlToPng,
  exportMarkdownToPdf,
  exportRawFile,
  exportSvgFile,
  exportSvgToPdf,
  exportSvgToPng,
  exportToDocx,
  extractAndNormalizeSvg,
  markdownToBodyHtml,
} from '../utils/artifactExporter';
import {
  BookChapterKind,
  extractBookChapterMeta,
} from '../utils/bookExporter';
import { buildSandboxedSrcDoc } from '../utils/uiPreviewBuilder';
import {
  formatFileSize,
  isBinaryImageProjectFile,
  isPdfProjectFile,
} from '../utils/binaryFileProcessor';

interface VisualGalleryShelfProps {
  files: ProjectFile[];
  allProjectFiles: ProjectFile[];
  onOpenFile: (fileId: string, mode: 'preview' | 'code') => void;
  onOpenBookExport: (selectedIds: string[]) => void;
  onCreateNewFile: () => void;
}

type GalleryFilter = 'visual_docs' | 'svg' | 'html' | 'markdown' | 'all';

function extractFirstInlineSvgFromMarkdown(md: string): string | null {
  const fenced = md.match(/```svg\s*\n([\s\S]*?)```/i);
  if (fenced?.[1] && /<svg\b/i.test(fenced[1])) {
    return extractAndNormalizeSvg(fenced[1]).svg;
  }
  const inline = md.match(/<svg\b[\s\S]*?<\/svg>/i);
  if (inline?.[0]) {
    return extractAndNormalizeSvg(inline[0]).svg;
  }
  return null;
}

function sanitizeSvgForThumbnail(rawSvg: string): string {
  const { svg } = extractAndNormalizeSvg(rawSvg);
  // Make SVG scale fluidly inside the card thumbnail viewport
  return svg.replace(
    /^<svg\b([^>]*)>/i,
    (_m, attrs: string) => {
      const cleaned = attrs
        .replace(/\bstyle\s*=\s*["'][^"']*["']/gi, '')
        .replace(/\bclass\s*=\s*["'][^"']*["']/gi, '');
      return `<svg${cleaned} style="width:100%;height:100%;max-width:100%;max-height:100%;display:block;" preserveAspectRatio="xMidYMid meet">`;
    }
  );
}

export const VisualGalleryShelf: React.FC<VisualGalleryShelfProps> = ({
  files,
  allProjectFiles,
  onOpenFile,
  onOpenBookExport,
  onCreateNewFile,
}) => {
  const [filter, setFilter] = useState<GalleryFilter>('visual_docs');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ fileId: string; text: string } | null>(null);

  const items = useMemo(() => {
    return files.map((file) => {
      const meta = extractBookChapterMeta(file);
      const isBinaryImage = isBinaryImageProjectFile(file);
      const isPdfDoc = isPdfProjectFile(file);
      const binaryImageUrl = isBinaryImage
        ? file.binaryDataUrl || file.previewThumbnailUrl || null
        : null;
      const pdfThumbUrl = isPdfDoc ? file.previewThumbnailUrl || null : null;
      const isVisualMedia = isBinaryImage || isPdfDoc;

      const inlineSvg =
        meta.kind === 'svg'
          ? sanitizeSvgForThumbnail(file.content)
          : meta.kind === 'markdown'
          ? (() => {
              const raw = extractFirstInlineSvgFromMarkdown(file.content);
              return raw ? sanitizeSvgForThumbnail(raw) : null;
            })()
          : null;
      const htmlSrcDoc =
        meta.kind === 'html'
          ? buildSandboxedSrcDoc('html', file.content, 'dark', {
              entryFilename: file.filename,
              projectFiles: allProjectFiles,
              enableBundling: true,
            })
          : null;

      return {
        file,
        meta,
        inlineSvg,
        htmlSrcDoc,
        isBinaryImage,
        isPdfDoc,
        binaryImageUrl,
        pdfThumbUrl,
        isVisualMedia,
      };
    });
  }, [files, allProjectFiles]);

  const counts = useMemo(() => {
    let svg = 0;
    let html = 0;
    let markdown = 0;
    let visualDocs = 0;
    for (const item of items) {
      if (item.meta.kind === 'svg' || item.isBinaryImage) svg++;
      else if (item.meta.kind === 'html') html++;
      else if (item.meta.kind === 'markdown' || item.isPdfDoc) markdown++;
      if (item.meta.kind !== 'code' || item.isVisualMedia) visualDocs++;
    }
    return { svg, html, markdown, visualDocs, all: items.length };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter(({ file, meta, isBinaryImage, isPdfDoc, isVisualMedia }) => {
      if (filter === 'visual_docs' && meta.kind === 'code' && !isVisualMedia) return false;
      if (filter === 'svg' && meta.kind !== 'svg' && !isBinaryImage) return false;
      if (filter === 'html' && meta.kind !== 'html') return false;
      if (filter === 'markdown' && meta.kind !== 'markdown' && !isPdfDoc) return false;
      if (!q) return true;
      return (
        file.filename.toLowerCase().includes(q) ||
        meta.displayTitle.toLowerCase().includes(q) ||
        meta.subHeadings.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [items, filter, searchQuery]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllVisible = () => {
    setSelectedIds(filteredItems.map((it) => it.file.id));
  };

  const flashToast = (fileId: string, text: string) => {
    setToastMsg({ fileId, text });
    window.setTimeout(() => {
      setToastMsg((prev) => (prev?.fileId === fileId ? null : prev));
    }, 1800);
  };

  const handleQuickPdf = async (file: ProjectFile, kind: BookChapterKind) => {
    if (busyKey) return;
    setBusyKey(`${file.id}-pdf`);
    try {
      const title = file.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '') || 'document';
      if (kind === 'svg') {
        await exportSvgToPdf(file.content, `${title}.pdf`, { title, theme: 'light' });
      } else if (kind === 'html') {
        const htmlDoc = buildSandboxedSrcDoc('html', file.content, 'light', {
          entryFilename: file.filename,
          projectFiles: allProjectFiles,
          enableBundling: true,
        });
        await exportHtmlToPdf(htmlDoc, `${title}.pdf`, { title, theme: 'light' });
      } else {
        await exportMarkdownToPdf(file.content, `${title}.pdf`, { title, theme: 'light' });
      }
      flashToast(file.id, 'โหลด PDF แล้ว');
    } catch {
      flashToast(file.id, 'ส่งออก PDF ไม่สำเร็จ');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickPng = async (file: ProjectFile, kind: BookChapterKind) => {
    if (busyKey) return;
    setBusyKey(`${file.id}-png`);
    try {
      const title = file.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '') || 'visual';
      if (kind === 'svg') {
        await exportSvgToPng(file.content, `${title}.png`, { scale: 2, background: 'dark' });
      } else if (kind === 'html') {
        const htmlDoc = buildSandboxedSrcDoc('html', file.content, 'dark', {
          entryFilename: file.filename,
          projectFiles: allProjectFiles,
          enableBundling: true,
        });
        await exportHtmlToPng(htmlDoc, `${title}.png`, { scale: 2, background: 'dark' });
      } else {
        const htmlDoc = buildStyledDocumentHtml({
          title,
          bodyHtml: markdownToBodyHtml(file.content),
          theme: 'light',
        });
        await exportHtmlToPng(htmlDoc, `${title}.png`, { scale: 2, background: 'light', width: 820 });
      }
      flashToast(file.id, 'โหลด PNG แล้ว');
    } catch {
      flashToast(file.id, 'ส่งออก PNG ไม่สำเร็จ');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickDocx = async (file: ProjectFile, kind: BookChapterKind) => {
    if (busyKey) return;
    setBusyKey(`${file.id}-docx`);
    try {
      const title = file.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '') || 'document';
      await exportToDocx({
        title,
        content: file.content,
        format: kind === 'markdown' ? 'markdown' : kind === 'html' ? 'html' : kind === 'svg' ? 'svg' : 'text',
        filename: `${title}.docx`,
      });
      flashToast(file.id, 'โหลด .docx แล้ว');
    } catch {
      flashToast(file.id, 'ส่งออก Word ไม่สำเร็จ');
    } finally {
      setBusyKey(null);
    }
  };

  const handleQuickRaw = (file: ProjectFile, kind: BookChapterKind, ext: string) => {
    if (file.binaryDataUrl) {
      const link = document.createElement('a');
      link.href = file.binaryDataUrl;
      link.download = file.filename.split('/').pop() || file.filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      flashToast(file.id, `โหลด .${ext || 'file'} แล้ว`);
      return;
    }
    const base = file.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '') || 'document';
    if (kind === 'svg') {
      exportSvgFile(file.content, file.filename);
      flashToast(file.id, 'โหลด .svg แล้ว');
    } else if (kind === 'markdown') {
      const target = file.filename.toLowerCase().endsWith('.md') ? file.filename : `${base}.md`;
      exportRawFile(file.content, target);
      flashToast(file.id, 'โหลด .md แล้ว');
    } else {
      exportRawFile(file.content, file.filename);
      flashToast(file.id, `โหลด .${ext || 'txt'} แล้ว`);
    }
  };

  const filterTabs: Array<{ id: GalleryFilter; label: string; count: number }> = [
    { id: 'visual_docs', label: 'ภาพ & รายงาน', count: counts.visualDocs },
    { id: 'svg', label: 'ภาพ / SVG', count: counts.svg },
    { id: 'html', label: 'HTML / UI', count: counts.html },
    { id: 'markdown', label: 'PDF / รายงาน', count: counts.markdown },
    { id: 'all', label: 'ทุกไฟล์', count: counts.all },
  ];

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#080D1A]">
      {/* Shelf Header Controls */}
      <div className="border-b border-slate-800/90 bg-[#0B1120] px-3.5 sm:px-5 py-3 space-y-2.5 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-100">
              Visual Gallery &amp; Media Shelf
            </h3>
            <p className="text-[11.5px] text-slate-400">
              ย้อนดูภาพร่าง SVG, หน้าเว็บ HTML และรายงาน Markdown พร้อมติ๊กเลือกหลายไฟล์เพื่อรวมเล่ม
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap"
              >
                ล้างที่เลือก ({selectedIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onOpenBookExport(
                  selectedIds.length > 0
                    ? selectedIds
                    : filteredItems.map((it) => it.file.id)
                )
              }
              disabled={files.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-40 transition-colors whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>
                {selectedIds.length > 0
                  ? `รวมเล่ม PDF / DOCX (${selectedIds.length})`
                  : 'รวมเล่ม PDF / DOCX'}
              </span>
            </button>
          </div>
        </div>

        {/* Filter Segmented Bar + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-lg border border-slate-800 bg-[#070B16] p-0.5 max-w-full">
            {filterTabs.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    active
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono text-[10.5px] text-slate-500">{tab.count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end min-w-[180px]">
            {filteredItems.length > 1 && (
              <button
                type="button"
                onClick={selectAllVisible}
                className="text-[11px] text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
              >
                เลือกทั้งหมด
              </button>
            )}
            <div className="relative flex-1 sm:w-52 max-w-xs">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาภาพหรือรายงาน..."
                className="w-full rounded-lg border border-slate-800 bg-[#070B16] pl-8 pr-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Gallery Grid Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5">
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center py-16 px-4 max-w-md mx-auto space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-800 bg-[#0D1424] text-slate-400">
              <Layers className="h-5 w-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-slate-200">
                {files.length === 0
                  ? 'ยังไม่มีไฟล์ภาพหรือรายงานใน Workbench'
                  : 'ไม่พบไฟล์ในตัวกรองนี้'}
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                {files.length === 0
                  ? 'สั่งทีม AI วาดภาพ SVG, ออกแบบหน้าเว็บ HTML หรือสรุปรายงาน .md แล้วไฟล์จะมาเรียงโชว์รูปย่อให้ดูที่นี่ทันที'
                  : 'ลองเปลี่ยนแท็บตัวกรองเป็น "ทุกไฟล์" หรือล้างคำค้นหาเพื่อดูรายการทั้งหมด'}
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              {filter !== 'all' && files.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setSearchQuery('');
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white transition-colors"
                >
                  ดูไฟล์ทั้งหมด ({files.length})
                </button>
              )}
              <button
                type="button"
                onClick={onCreateNewFile}
                className="rounded-lg bg-sky-500/20 border border-sky-500/40 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/30 transition-colors"
              >
                + สร้างไฟล์ใหม่
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredItems.map(
              ({
                file,
                meta,
                inlineSvg,
                htmlSrcDoc,
                isBinaryImage,
                isPdfDoc,
                binaryImageUrl,
                pdfThumbUrl,
                isVisualMedia,
              }) => {
              const isSelected = selectedSet.has(file.id);
              const rawExtLabel =
                meta.kind === 'svg'
                  ? '.svg'
                  : meta.kind === 'markdown'
                  ? '.md'
                  : `.${meta.ext || 'txt'}`;
              const latestVer =
                file.versions.length > 0
                  ? file.versions[file.versions.length - 1].version
                  : 1;
              const defaultOpenMode =
                isVisualMedia || meta.kind !== 'code' ? 'preview' : 'code';

              return (
                <article
                  key={file.id}
                  className={`group flex flex-col rounded-xl border bg-[#0C1324] overflow-hidden transition-colors min-w-0 ${
                    isSelected
                      ? 'border-sky-500/70 ring-1 ring-sky-500/40'
                      : 'border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  {/* Visual Thumbnail Stage */}
                  <div className="relative h-44 w-full border-b border-slate-800/90 bg-[#070B16] overflow-hidden">
                    {/* Selection Checkbox */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelect(file.id);
                      }}
                      title={isSelected ? 'ยกเลิกเลือกไฟล์นี้' : 'เลือกไฟล์นี้เพื่อรวมเล่ม'}
                      aria-label={`เลือก ${file.filename} เพื่อรวมเล่ม`}
                      className={`absolute left-2.5 top-2.5 z-20 flex h-6 w-6 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-sky-400 bg-sky-500 text-slate-950'
                          : 'border-slate-600/80 bg-[#0B1120]/85 text-transparent hover:border-sky-400'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>

                    {/* Clickable Preview Surface */}
                    <button
                      type="button"
                      onClick={() => onOpenFile(file.id, defaultOpenMode)}
                      className="block h-full w-full text-left cursor-pointer focus:outline-none"
                    >
                      {isBinaryImage && binaryImageUrl ? (
                        <div
                          className="h-full w-full p-2.5 flex items-center justify-center"
                          style={{
                            backgroundImage:
                              'radial-gradient(rgba(148,163,184,0.12) 1px, transparent 1px)',
                            backgroundSize: '14px 14px',
                          }}
                        >
                          <img
                            src={binaryImageUrl}
                            alt={file.filename}
                            className="h-full w-full object-contain rounded"
                          />
                        </div>
                      ) : isPdfDoc && pdfThumbUrl ? (
                        <div className="relative h-full w-full p-2.5 flex items-center justify-center bg-[#0B1222]">
                          <img
                            src={pdfThumbUrl}
                            alt={`หน้าแรก ${file.filename}`}
                            className="h-full w-auto max-w-full object-contain rounded border border-slate-700/80 bg-white shadow"
                          />
                          {file.pageCount && (
                            <span className="absolute right-2.5 bottom-2 rounded bg-[#070B16]/90 border border-slate-700/80 px-1.5 py-0.5 font-mono text-[10px] text-rose-200">
                              PDF · {file.pageCount} หน้า
                            </span>
                          )}
                        </div>
                      ) : meta.kind === 'svg' && inlineSvg ? (
                        <div
                          className="h-full w-full p-3 flex items-center justify-center"
                          style={{
                            backgroundImage:
                              'radial-gradient(rgba(148,163,184,0.12) 1px, transparent 1px)',
                            backgroundSize: '14px 14px',
                          }}
                          dangerouslySetInnerHTML={{ __html: inlineSvg }}
                        />
                      ) : meta.kind === 'html' && htmlSrcDoc ? (
                        <div className="relative h-full w-full overflow-hidden bg-[#0B1120]">
                          <iframe
                            title={`Thumbnail ${file.filename}`}
                            srcDoc={htmlSrcDoc}
                            sandbox="allow-scripts"
                            loading="lazy"
                            tabIndex={-1}
                            className="pointer-events-none border-0 origin-top-left"
                            style={{
                              width: '960px',
                              height: '560px',
                              transform: 'scale(0.32)',
                            }}
                          />
                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#070B16]/80 to-transparent" />
                        </div>
                      ) : meta.kind === 'markdown' ? (
                        <div className="h-full w-full p-3.5 pl-10 flex flex-col justify-between bg-[#0B1222]">
                          <div className="space-y-1.5 min-w-0">
                            <div className="text-xs font-semibold text-slate-100 line-clamp-2 leading-snug">
                              {meta.displayTitle}
                            </div>
                            {inlineSvg ? (
                              <div
                                className="h-20 w-full rounded-lg border border-slate-800/90 bg-[#070B16] p-1.5 overflow-hidden"
                                dangerouslySetInnerHTML={{ __html: inlineSvg }}
                              />
                            ) : meta.subHeadings.length > 0 ? (
                              <ul className="space-y-1 text-[11px] text-slate-400">
                                {meta.subHeadings.slice(0, 4).map((h, i) => (
                                  <li key={i} className="truncate">
                                    · {h}
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="text-[11px] text-slate-400 line-clamp-4 leading-relaxed">
                                {file.content.replace(/[#*_`>-]/g, '').slice(0, 220)}
                              </p>
                            )}
                          </div>
                          <div className="text-[10.5px] font-mono text-slate-500 tabular-nums">
                            {meta.wordCount.toLocaleString()} คำ
                            {meta.diagramCount > 0 ? ` · ${meta.diagramCount} แผนภาพ SVG` : ''}
                          </div>
                        </div>
                      ) : (
                        <pre className="h-full w-full p-3.5 pl-10 text-[10.5px] font-mono leading-relaxed text-slate-400 overflow-hidden whitespace-pre-wrap break-all">
                          {file.content.slice(0, 340)}
                        </pre>
                      )}
                    </button>
                  </div>

                  {/* Card Info & Actions */}
                  <div className="p-3 space-y-2 flex-1 flex flex-col justify-between min-w-0">
                    <div className="space-y-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenFile(file.id, defaultOpenMode)}
                        className="block w-full text-left text-xs font-semibold text-slate-100 hover:text-sky-300 transition-colors truncate cursor-pointer"
                      >
                        {isBinaryImage || isPdfDoc ? file.filename : meta.displayTitle}
                      </button>

                      {/* Quiet Unboxed Metadata Line */}
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          {isBinaryImage || meta.kind === 'svg' ? (
                            <ImageIcon className="h-3 w-3 text-amber-400" />
                          ) : isPdfDoc ? (
                            <FileText className="h-3 w-3 text-rose-400" />
                          ) : meta.kind === 'html' ? (
                            <Globe className="h-3 w-3 text-emerald-400" />
                          ) : meta.kind === 'markdown' ? (
                            <FileText className="h-3 w-3 text-sky-400" />
                          ) : (
                            <FileCode2 className="h-3 w-3 text-slate-400" />
                          )}
                          <span>
                            {isBinaryImage
                              ? (meta.ext || 'IMG').toUpperCase()
                              : isPdfDoc
                              ? 'PDF'
                              : meta.kind === 'svg'
                              ? 'SVG'
                              : meta.kind === 'html'
                              ? 'HTML'
                              : meta.kind === 'markdown'
                              ? 'Markdown'
                              : meta.ext.toUpperCase() || 'FILE'}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isBinaryImage && file.imageWidth && file.imageHeight
                            ? `${file.imageWidth}×${file.imageHeight}`
                            : isPdfDoc && file.pageCount
                            ? `${file.pageCount} หน้า`
                            : typeof file.binarySize === 'number'
                            ? formatFileSize(file.binarySize)
                            : meta.svgDimensions
                            ? `${meta.svgDimensions.width}×${meta.svgDimensions.height}`
                            : meta.subHeadings.length > 0
                            ? `${meta.subHeadings.length} หัวข้อ`
                            : `v${latestVer}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate text-slate-500 max-w-[140px]">
                          {file.filename}
                        </span>
                      </div>

                      {toastMsg?.fileId === file.id && (
                        <div className="text-[11px] font-medium text-emerald-300">
                          {toastMsg.text}
                        </div>
                      )}
                    </div>

                    {/* Compact Action Bar */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/75">
                      <button
                        type="button"
                        onClick={() => onOpenFile(file.id, defaultOpenMode)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-200 transition-colors whitespace-nowrap"
                      >
                        <Eye className="h-3 w-3" />
                        <span>เปิดดู</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenFile(file.id, 'code')}
                        title="แก้ไขโค้ดต้นฉบับ"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#080D1A] px-2 py-1 text-[11px] text-slate-400 hover:text-slate-200 transition-colors whitespace-nowrap"
                      >
                        <Code2 className="h-3 w-3" />
                        <span>โค้ด</span>
                      </button>

                      {meta.kind !== 'code' && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => handleQuickPdf(file, meta.kind)}
                          className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          {busyKey === `${file.id}-pdf` ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <FileText className="h-3 w-3" />
                          )}
                          <span>PDF</span>
                        </button>
                      )}

                      {(meta.kind === 'svg' || meta.kind === 'html') && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => handleQuickPng(file, meta.kind)}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          {busyKey === `${file.id}-png` ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <ImageIcon className="h-3 w-3" />
                          )}
                          <span>PNG</span>
                        </button>
                      )}

                      {meta.kind === 'markdown' && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => handleQuickDocx(file, meta.kind)}
                          className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          {busyKey === `${file.id}-docx` ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Download className="h-3 w-3" />
                          )}
                          <span>DOCX</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleQuickRaw(file, meta.kind, meta.ext)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-800/60 px-2 py-1 text-[11px] text-slate-300 hover:border-emerald-500/45 hover:text-emerald-200 transition-colors whitespace-nowrap"
                      >
                        <Download className="h-3 w-3" />
                        <span>{rawExtLabel}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
