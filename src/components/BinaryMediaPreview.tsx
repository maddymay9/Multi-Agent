import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minimize2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ProjectFile, SelectionSnippet } from '../types';
import {
  formatFileSize,
  isBinaryImageProjectFile,
  isLegacyCorruptedBinaryFile,
  isPdfProjectFile,
  renderPdfPageToCanvas,
} from '../utils/binaryFileProcessor';
import { MarkdownRenderer } from './MarkdownRenderer';

interface BinaryMediaPreviewProps {
  file: ProjectFile;
  onRequestReupload?: () => void;
  onSendSelectionToChat?: (snippet: SelectionSnippet, instruction?: string) => void;
}

function triggerDataUrlDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename.split('/').pop() || filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const BinaryMediaPreview: React.FC<BinaryMediaPreviewProps> = ({
  file,
  onRequestReupload,
  onSendSelectionToChat,
}) => {
  const isLegacy = isLegacyCorruptedBinaryFile(file);
  const isImage = isBinaryImageProjectFile(file);
  const isPdf = isPdfProjectFile(file);

  // Image zoom toggle
  const [imageActualSize, setImageActualSize] = useState(false);

  // PDF viewer state
  const [pdfTab, setPdfTab] = useState<'pdf' | 'text'>('pdf');
  const [pageNum, setPageNum] = useState(1);
  const [totalPages, setTotalPages] = useState(file.pageCount || 1);
  const [pdfScale, setPdfScale] = useState(1.25);
  const [pdfRendering, setPdfRendering] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Reset per-file viewer state when switching files
  useEffect(() => {
    setImageActualSize(false);
    setPageNum(1);
    setTotalPages(file.pageCount || 1);
    setPdfScale(1.25);
    setPdfError(null);
    setPdfTab(file.binaryDataUrl ? 'pdf' : 'text');
  }, [file.id, file.pageCount, file.binaryDataUrl]);

  // Render active PDF page onto <canvas> via pdfjs-dist (Android Chrome/PWA safe)
  useEffect(() => {
    if (!isPdf || pdfTab !== 'pdf' || !file.binaryDataUrl) return;
    let cancelled = false;
    setPdfRendering(true);
    setPdfError(null);

    const run = async () => {
      try {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const result = await renderPdfPageToCanvas(file.binaryDataUrl!, pageNum, canvas, pdfScale);
        if (cancelled) return;
        setTotalPages(result.totalPages);
      } catch (err) {
        if (cancelled) return;
        setPdfError(
          err instanceof Error ? err.message : 'ไม่สามารถเรนเดอร์หน้า PDF ได้ในขณะนี้'
        );
      } finally {
        if (!cancelled) setPdfRendering(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [isPdf, pdfTab, file.binaryDataUrl, pageNum, pdfScale]);

  // 1. Legacy Corrupted Binary Upload (uploaded before native Image/PDF support)
  if (isLegacy) {
    return (
      <div className="flex flex-1 min-h-0 items-center justify-center p-4 sm:p-6 bg-[#080D1A]">
        <div className="w-full max-w-md rounded-2xl border border-amber-500/35 bg-[#0D1424] p-5 space-y-4 shadow-xl">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/15 text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <h4 className="text-sm font-semibold text-slate-100 break-all [overflow-wrap:anywhere]">
                {file.filename}
              </h4>
              <p className="text-xs text-amber-200/90 leading-relaxed">
                ไฟล์นี้ถูกอัปโหลดไว้ก่อนระบบรองรับภาพและ PDF แบบเนทีฟ จึงถูกบันทึกเป็นรหัสข้อความดิบที่แสดงเป็นภาพไม่ได้
              </p>
            </div>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            กดอัปโหลดไฟล์นี้อีกครั้งด้วยชื่อเดิม ระบบจะแปลงเป็นภาพ/เอกสาร PDF จริง พรีวิวได้ทันที และส่งให้ทีม AI มองเห็นและอ่านเนื้อหาได้ครบถ้วน
          </p>

          {onRequestReupload && (
            <button
              type="button"
              onClick={onRequestReupload}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              <span>อัปโหลดไฟล์นี้ใหม่ (Re-upload)</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // 2. Native Raster Image Preview (PNG / JPG / WEBP / GIF / etc.)
  if (isImage) {
    const imgSrc = file.binaryDataUrl || file.previewThumbnailUrl;
    const dimText =
      file.imageWidth && file.imageHeight
        ? `${file.imageWidth} × ${file.imageHeight} px`
        : null;
    const sizeText =
      typeof file.binarySize === 'number' ? formatFileSize(file.binarySize) : null;

    return (
      <div className="flex flex-1 flex-col min-h-0 bg-[#080D1A]">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0D1424] px-3.5 py-2.5 shrink-0 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <ImageIcon className="h-4 w-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                {file.filename}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                {dimText && <span>{dimText}</span>}
                {dimText && sizeText && <span aria-hidden="true">·</span>}
                {sizeText && <span>{sizeText}</span>}
                <span aria-hidden="true">·</span>
                <span className="font-sans text-emerald-300">ทีม AI มองเห็นภาพนี้ได้</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setImageActualSize((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-200 transition-colors whitespace-nowrap cursor-pointer"
            >
              {imageActualSize ? (
                <>
                  <Minimize2 className="h-3.5 w-3.5" />
                  <span>พอดีจอ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>ขนาดจริง</span>
                </>
              )}
            </button>
            {imgSrc && (
              <button
                type="button"
                onClick={() => triggerDataUrlDownload(imgSrc, file.filename)}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>ดาวน์โหลดภาพ</span>
              </button>
            )}
          </div>
        </div>

        {/* Image Stage */}
        <div
          className="flex-1 min-h-0 overflow-auto p-4 sm:p-6 flex items-center justify-center"
          style={{
            backgroundImage:
              'linear-gradient(45deg, rgba(30,41,59,0.35) 25%, transparent 25%), linear-gradient(-45deg, rgba(30,41,59,0.35) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(30,41,59,0.35) 75%), linear-gradient(-45deg, transparent 75%, rgba(30,41,59,0.35) 75%)',
            backgroundSize: '20px 20px',
            backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0',
          }}
        >
          {imgSrc ? (
            <img
              src={imgSrc}
              alt={file.filename}
              className={
                imageActualSize
                  ? 'max-w-none rounded-lg border border-slate-700/80 shadow-2xl'
                  : 'max-w-full max-h-[72vh] object-contain rounded-lg border border-slate-700/80 shadow-2xl'
              }
            />
          ) : (
            <div className="rounded-xl border border-slate-800 bg-[#0D1424] p-5 text-center space-y-2 max-w-sm">
              <p className="text-xs text-slate-300">
                ไม่พบข้อมูลภาพต้นฉบับในหน่วยความจำเครื่องนี้
              </p>
              {onRequestReupload && (
                <button
                  type="button"
                  onClick={onRequestReupload}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>อัปโหลดภาพใหม่</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3. Native PDF Viewer (pdfjs-dist Canvas + Extracted Text Switcher)
  if (isPdf) {
    const sizeText =
      typeof file.binarySize === 'number' ? formatFileSize(file.binarySize) : null;

    return (
      <div className="flex flex-1 flex-col min-h-0 bg-[#080D1A]">
        {/* PDF Header & Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0D1424] px-3.5 py-2.5 shrink-0 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-4 w-4 text-rose-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                {file.filename}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                <span>{totalPages} หน้า</span>
                {sizeText && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{sizeText}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-sans text-emerald-300">ทีม AI อ่าน PDF นี้ได้</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* Mode Switcher: Real PDF Canvas vs Extracted Text */}
            <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#070B16] p-0.5">
              <button
                type="button"
                onClick={() => setPdfTab('pdf')}
                disabled={!file.binaryDataUrl}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                  pdfTab === 'pdf'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Eye className="h-3 w-3" />
                <span>หน้า PDF จริง</span>
              </button>
              <button
                type="button"
                onClick={() => setPdfTab('text')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  pdfTab === 'text'
                    ? 'bg-slate-800 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <FileText className="h-3 w-3" />
                <span>ข้อความที่สกัดได้</span>
              </button>
            </div>

            {file.binaryDataUrl && (
              <button
                type="button"
                onClick={() => triggerDataUrlDownload(file.binaryDataUrl!, file.filename)}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/25 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>โหลด PDF</span>
              </button>
            )}
          </div>
        </div>

        {/* Page & Zoom Bar when viewing real PDF pages */}
        {pdfTab === 'pdf' && file.binaryDataUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/70 bg-[#0A101F] px-3.5 py-1.5 text-xs shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPageNum((p) => Math.max(1, p - 1))}
                disabled={pageNum <= 1 || pdfRendering}
                aria-label="หน้าก่อนหน้า"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-[#0D1424] text-slate-300 hover:border-slate-700 hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-mono text-[11.5px] text-slate-200 tabular-nums">
                หน้า {pageNum} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPageNum((p) => Math.min(totalPages, p + 1))}
                disabled={pageNum >= totalPages || pdfRendering}
                aria-label="หน้าถัดไป"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-[#0D1424] text-slate-300 hover:border-slate-700 hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPdfScale((s) => Math.max(0.75, Number((s - 0.25).toFixed(2))))}
                disabled={pdfScale <= 0.75 || pdfRendering}
                aria-label="ซูมออก"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-[#0D1424] text-slate-300 hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="w-12 text-center font-mono text-[11px] text-slate-300 tabular-nums">
                {Math.round(pdfScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setPdfScale((s) => Math.min(2.5, Number((s + 0.25).toFixed(2))))}
                disabled={pdfScale >= 2.5 || pdfRendering}
                aria-label="ซูมเข้า"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-[#0D1424] text-slate-300 hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Body: Canvas Stage or Extracted Text */}
        {pdfTab === 'pdf' && file.binaryDataUrl ? (
          <div className="relative flex-1 min-h-0 overflow-auto p-3 sm:p-5">
            {pdfError ? (
              <div className="mx-auto max-w-md rounded-xl border border-rose-500/35 bg-rose-950/20 p-4 text-center space-y-2.5">
                <p className="text-xs text-rose-200">{pdfError}</p>
                <button
                  type="button"
                  onClick={() => setPdfTab('text')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>สลับไปอ่านข้อความที่สกัดได้</span>
                </button>
              </div>
            ) : (
              <div className="relative flex flex-col items-center justify-start min-h-full">
                {pdfRendering && (
                  <div className="sticky top-2 z-10 mb-2 inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-[#0D1424]/95 px-3 py-1 text-[11px] text-sky-200 shadow-lg">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>กำลังเรนเดอร์หน้า {pageNum}...</span>
                  </div>
                )}
                <canvas
                  ref={canvasRef}
                  className="max-w-full h-auto rounded-lg border border-slate-700/80 bg-white shadow-2xl"
                />
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-auto p-4 sm:p-6">
            <div className="mx-auto max-w-3xl">
              <MarkdownRenderer
                content={file.content}
                onPickElementToChat={onSendSelectionToChat}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
};
