import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { SelectionSnippet } from '../types';
import {
  buildSandboxedSrcDoc,
  PreviewBundleFile,
  UIPreviewKind,
} from '../utils/uiPreviewBuilder';
import { UIPreviewFrame } from './UIPreviewFrame';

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

  useEffect(() => {
    if (isOpen) {
      setDraftCode(initialCode);
      setLiveCode(initialCode);
      setLayoutMode(typeof window !== 'undefined' && window.innerWidth < 900 ? 'preview' : 'split');
    }
  }, [isOpen, initialCode]);

  useEffect(() => {
    const t = window.setTimeout(() => setLiveCode(draftCode), 320);
    return () => window.clearTimeout(t);
  }, [draftCode]);

  if (!isOpen) return null;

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
    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ui-preview-${Date.now()}.html`;
    a.click();
    URL.revokeObjectURL(url);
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
                ปรับแก้โค้ดสดแล้วดูพรีวิวได้ทันที · รองรับ Responsive Desktop / Tablet / Mobile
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
            <button
              type="button"
              onClick={handleDownloadHtml}
              title="ดาวน์โหลดเป็นไฟล์ .html พร้อมเปิดดูในเบราว์เซอร์ได้ทันที"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-200 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">.html</span>
            </button>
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
