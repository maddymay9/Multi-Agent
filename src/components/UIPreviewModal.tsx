import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Eye,
  Code2,
  Columns2,
  Copy,
  Check,
  Download,
  FilePlus2,
  Sparkles,
  Image as ImageIcon,
  FileText,
  Printer,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import { SelectionSnippet } from '../types';
import {
  buildSandboxedSrcDoc,
  PreviewBundleFile,
  UIPreviewKind,
} from '../utils/uiPreviewBuilder';
import { UIPreviewFrame } from './UIPreviewFrame';
import {
  exportHtmlToPdf,
  exportHtmlToPng,
  exportRawFile,
  exportSvgFile,
  exportSvgToPdf,
  exportSvgToPng,
  printDocumentViaHiddenIframe,
} from '../utils/artifactExporter';

interface UIPreviewModalProps {
  isOpen: boolean;
  initialCode: string;
  kind: UIPreviewKind;
  lang: string;
  title?: string;
  sourceFilename?: string;
  projectFiles?: PreviewBundleFile[];
  onSaveToWorkbench?: (code: string, lang: string) => void;
  onPickElementToChat?: (snippet: SelectionSnippet, instruction?: string) => void;
  onClose: () => void;
}

type ModalLayoutMode = 'preview' | 'split' | 'code';

export const UIPreviewModal: React.FC<UIPreviewModalProps> = ({
  isOpen,
  initialCode,
  kind,
  lang,
  title = 'UI Preview Studio',
  sourceFilename,
  projectFiles,
  onSaveToWorkbench,
  onPickElementToChat,
  onClose,
}) => {
  const [draftCode, setDraftCode] = useState(initialCode);
  const [liveCode, setLiveCode] = useState(initialCode);
  const [layoutMode, setLayoutMode] = useState<ModalLayoutMode>('split');
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [exportBusy, setExportBusy] = useState<string | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      setDraftCode(initialCode);
      setLiveCode(initialCode);
      setShowExportMenu(false);
      setLayoutMode(typeof window !== 'undefined' && window.innerWidth < 900 ? 'preview' : 'split');
    }
  }, [isOpen, initialCode]);

  useEffect(() => {
    const t = window.setTimeout(() => setLiveCode(draftCode), 320);
    return () => window.clearTimeout(t);
  }, [draftCode]);

  useEffect(() => {
    if (!showExportMenu) return;
    const onDown = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showExportMenu]);

  if (!isOpen) return null;

  const baseName = (sourceFilename || title || `studio-visual-${Date.now()}`)
    .replace(/^.*\//, '')
    .replace(/\.[^.]+$/, '');

  const flashToast = (label: string) => {
    setExportToast(label);
    window.setTimeout(() => setExportToast(null), 2000);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(draftCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadHtml = () => {
    const htmlContent = buildSandboxedSrcDoc(kind, draftCode, 'dark', {
      entryFilename: sourceFilename || title,
      projectFiles,
      enableBundling: true,
    });
    exportRawFile(htmlContent, `${baseName}.html`, 'text/html;charset=utf-8');
    setShowExportMenu(false);
    flashToast('โหลด .html แล้ว');
  };

  const handleDownloadSvg = () => {
    exportSvgFile(draftCode, `${baseName}.svg`);
    setShowExportMenu(false);
    flashToast('โหลด .svg แล้ว');
  };

  const handleExportPng = async (bg: 'dark' | 'light') => {
    if (exportBusy) return;
    setShowExportMenu(false);
    setExportBusy('png');
    try {
      if (kind === 'svg') {
        await exportSvgToPng(draftCode, `${baseName}.png`, { scale: 2, background: bg });
      } else {
        const htmlContent = buildSandboxedSrcDoc(kind, draftCode, bg, {
          entryFilename: sourceFilename || title,
          projectFiles,
          enableBundling: true,
        });
        await exportHtmlToPng(htmlContent, `${baseName}.png`, { scale: 2, background: bg });
      }
      flashToast('โหลด PNG แล้ว');
    } catch {
      flashToast('ส่งออก PNG ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportPdf = async (theme: 'light' | 'dark') => {
    if (exportBusy) return;
    setShowExportMenu(false);
    setExportBusy('pdf');
    try {
      if (kind === 'svg') {
        await exportSvgToPdf(draftCode, `${baseName}.pdf`, { title: baseName, theme });
      } else {
        const htmlContent = buildSandboxedSrcDoc(kind, draftCode, theme, {
          entryFilename: sourceFilename || title,
          projectFiles,
          enableBundling: true,
        });
        await exportHtmlToPdf(htmlContent, `${baseName}.pdf`, { title: baseName, theme });
      }
      flashToast('โหลด PDF แล้ว');
    } catch {
      flashToast('ส่งออก PDF ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const handleVectorPrint = () => {
    const htmlContent = buildSandboxedSrcDoc(kind, draftCode, 'light', {
      entryFilename: sourceFilename || title,
      projectFiles,
      enableBundling: true,
    });
    setShowExportMenu(false);
    printDocumentViaHiddenIframe(htmlContent);
  };

  const handleSave = () => {
    if (!onSaveToWorkbench) return;
    onSaveToWorkbench(draftCode, lang || kind);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/85 p-2 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="flex h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#0F172A] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0B1120] px-4 py-2.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/15 text-sky-300 shrink-0">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-100 truncate">{title}</h2>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                ปรับแก้โค้ดสดแล้วดูพรีวิวได้ทันที · ส่งออกเป็น PNG / PDF / SVG / HTML ได้ในคลิกเดียว
              </p>
            </div>
          </div>

          {/* View Mode Switcher */}
          <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#0F172A] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setLayoutMode('preview')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                layoutMode === 'preview'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>พรีวิว</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('split')}
              className={`hidden md:inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                layoutMode === 'split'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span>Split โค้ด+พรีวิว</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('code')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition-colors ${
                layoutMode === 'code'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>แก้โค้ดสด</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {exportToast && (
              <span className="text-[11px] font-medium text-emerald-300 whitespace-nowrap hidden sm:inline">
                {exportToast}
              </span>
            )}
            {onSaveToWorkbench && (
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 px-2.5 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25 transition-colors"
              >
                {saved ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                    <span className="hidden sm:inline text-emerald-300">บันทึกแล้ว</span>
                  </>
                ) : (
                  <>
                    <FilePlus2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">ส่งลง Workbench</span>
                  </>
                )}
              </button>
            )}

            {/* Export Studio Dropdown */}
            <div className="relative" ref={exportMenuRef}>
              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={() => setShowExportMenu((prev) => !prev)}
                title="ส่งออกเป็น PNG, PDF, SVG หรือ HTML"
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {exportBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>{exportBusy ? 'กำลังส่งออก...' : 'ส่งออกไฟล์'}</span>
                <ChevronDown className="h-3 w-3 opacity-80" />
              </button>

              {showExportMenu && (
                <div className="absolute right-0 top-full mt-1.5 z-50 w-60 rounded-xl border border-slate-700/90 bg-[#0F172A] py-1.5 shadow-2xl text-xs">
                  <div className="px-3 py-1 text-[10.5px] font-semibold text-slate-400">
                    บันทึกเป็นรูปภาพ (HD)
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExportPng('dark')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/80 transition-colors"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span>ดาวน์โหลด PNG (พื้นหลังมืด)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportPng('light')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/80 transition-colors"
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    <span>ดาวน์โหลด PNG (พื้นหลังขาว)</span>
                  </button>

                  <div className="my-1 border-t border-slate-800" />
                  <div className="px-3 py-1 text-[10.5px] font-semibold text-slate-400">
                    ส่งออกเอกสาร &amp; ต้นฉบับ
                  </div>
                  <button
                    type="button"
                    onClick={() => handleExportPdf('light')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/80 transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                    <span>ดาวน์โหลด PDF (กระดาษขาว)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportPdf('dark')}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/80 transition-colors"
                  >
                    <FileText className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                    <span>ดาวน์โหลด PDF (ธีมมืด)</span>
                  </button>
                  {kind === 'svg' && (
                    <button
                      type="button"
                      onClick={handleDownloadSvg}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/80 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      <span>ดาวน์โหลดเวกเตอร์ (.svg)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDownloadHtml}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/80 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                    <span>ดาวน์โหลดหน้าเว็บ (.html)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleVectorPrint}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-300 hover:bg-slate-800/80 transition-colors"
                  >
                    <Printer className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span>พิมพ์ / บันทึก Vector PDF</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCopy}
              title="คัดลอกโค้ด"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:text-white transition-colors"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span className="hidden lg:inline">{copied ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่างพรีวิว"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Workspace Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {(layoutMode === 'code' || layoutMode === 'split') && (
            <div
              className={`flex flex-col min-h-0 bg-[#080D1A] ${
                layoutMode === 'split' ? 'w-1/2 border-r border-slate-800' : 'w-full'
              }`}
            >
              <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#0D1424] px-3 py-1.5 text-[11px] font-mono text-slate-400">
                <span>Live Code Editor ({lang || kind})</span>
                <span>{draftCode.split('\n').length} บรรทัด</span>
              </div>
              <textarea
                value={draftCode}
                onChange={(e) => setDraftCode(e.target.value)}
                spellCheck={false}
                className="flex-1 w-full resize-none bg-transparent p-3.5 font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
              />
            </div>
          )}

          {(layoutMode === 'preview' || layoutMode === 'split') && (
            <div
              className={`flex flex-col min-h-0 ${layoutMode === 'split' ? 'w-1/2' : 'w-full'}`}
            >
              <UIPreviewFrame
                code={liveCode}
                kind={kind}
                title={`Live Stage · ${lang || kind}`}
                sourceFilename={sourceFilename || title}
                projectFiles={projectFiles}
                heightClass="h-full"
                onPickElementToChat={
                  onPickElementToChat
                    ? (snippet, instruction) => {
                        onPickElementToChat(snippet, instruction);
                        onClose();
                      }
                    : undefined
                }
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
