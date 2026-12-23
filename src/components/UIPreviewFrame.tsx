import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  Sun,
  Moon,
  RotateCw,
  Maximize2,
  Sparkles,
  Crosshair,
  Send,
  X,
  Check,
  AlertTriangle,
  Wrench,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  RotateCcw,
  Layers,
} from 'lucide-react';
import { PickedElementComputedStyle, PickedUIElement, SelectionSnippet } from '../types';
import {
  buildSandboxedBundle,
  locatePickedElementLines,
  PreviewBundleFile,
  PreviewRuntimeError,
  UIPreviewKind,
} from '../utils/uiPreviewBuilder';

export type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

interface UIPreviewFrameProps {
  code: string;
  kind: UIPreviewKind;
  title?: string;
  sourceFilename?: string;
  /** Optional sibling/project files for Multi-File Live Preview bundling */
  projectFiles?: PreviewBundleFile[];
  /** Optional quiet note shown in the bundle strip (e.g. previewing CSS/JS via linked index.html) */
  bundleNote?: string;
  heightClass?: string;
  initialViewport?: PreviewViewport;
  initialBg?: 'dark' | 'light';
  showToolbar?: boolean;
  onExpand?: () => void;
  onPickElementToChat?: (snippet: SelectionSnippet, instruction?: string) => void;
}

const VIEWPORT_WIDTHS: Record<PreviewViewport, string> = {
  desktop: '100%',
  tablet: '768px',
  mobile: '375px',
};

export const UIPreviewFrame: React.FC<UIPreviewFrameProps> = ({
  code,
  kind,
  title = 'UI Live Preview',
  sourceFilename,
  projectFiles,
  bundleNote,
  heightClass = 'h-[400px]',
  initialViewport = 'desktop',
  initialBg = 'dark',
  showToolbar = true,
  onExpand,
  onPickElementToChat,
}) => {
  const [viewport, setViewport] = useState<PreviewViewport>(initialViewport);
  const [canvasBg, setCanvasBg] = useState<'dark' | 'light'>(initialBg);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [bundleEnabled, setBundleEnabled] = useState(true);
  const [pickerActive, setPickerActive] = useState(false);
  const [pickedEl, setPickedEl] = useState<PickedUIElement | null>(null);
  const [pickInstruction, setPickInstruction] = useState('');
  const [sentFeedback, setSentFeedback] = useState(false);
  const [showStyleInspector, setShowStyleInspector] = useState(false);
  const [styleDraft, setStyleDraft] = useState<PickedElementComputedStyle | null>(null);
  const [styleDirty, setStyleDirty] = useState(false);
  const [runtimeErrors, setRuntimeErrors] = useState<PreviewRuntimeError[]>([]);
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [autoFixSent, setAutoFixSent] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const bundleResult = useMemo(
    () =>
      buildSandboxedBundle(kind, code, canvasBg, {
        entryFilename: sourceFilename || title,
        projectFiles,
        enableBundling: bundleEnabled,
      }),
    [kind, code, canvasBg, sourceFilename, title, projectFiles, bundleEnabled]
  );

  const srcDoc = bundleResult.srcDoc;
  const hasProjectBundleCandidates = Boolean(projectFiles && projectFiles.length > 1);
  const showBundleStrip =
    showToolbar &&
    (bundleResult.bundledFiles.length > 0 ||
      bundleResult.missingRefs.length > 0 ||
      Boolean(bundleNote) ||
      (!bundleEnabled && hasProjectBundleCandidates));

  // Clear captured errors whenever code or reload changes
  useEffect(() => {
    setRuntimeErrors([]);
    setShowAllErrors(false);
    setAutoFixSent(false);
  }, [srcDoc, reloadNonce]);

  // Sync picker mode into sandboxed iframe without reloading it
  const postPickerToggle = (enabled: boolean) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { type: '__studio_picker_toggle', enabled },
        '*'
      );
    } catch {
      // ignore cross-frame errors
    }
  };

  useEffect(() => {
    postPickerToggle(pickerActive);
  }, [pickerActive]);

  // Listen for element picks and runtime errors from this specific iframe instance
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
      const data = e.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === '__studio_picker_selected' && data.element) {
        const el = data.element as PickedUIElement;
        setPickedEl(el);
        setStyleDraft(
          el.computedStyle || {
            color: '#e2e8f0',
            backgroundColor: '#0f172a',
            fontSizePx: 14,
            paddingPx: 12,
            borderRadiusPx: 8,
            fontWeight: '500',
          }
        );
        setStyleDirty(false);
        setSentFeedback(false);
      } else if (data.type === '__studio_preview_error' && data.error) {
        const err = data.error as PreviewRuntimeError;
        setRuntimeErrors((prev) => {
          if (prev.some((item) => item.message === err.message && item.line === err.line)) {
            return prev;
          }
          return [...prev.slice(-7), err];
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const clearPicked = () => {
    setPickedEl(null);
    setPickInstruction('');
    setStyleDraft(null);
    setStyleDirty(false);
    setShowStyleInspector(false);
    try {
      iframeRef.current?.contentWindow?.postMessage({ type: '__studio_picker_clear' }, '*');
    } catch {
      // ignore
    }
  };

  const applyLiveStyleChange = (patch: Partial<PickedElementComputedStyle>) => {
    setStyleDraft((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: '__studio_style_preview', styles: next },
          '*'
        );
      } catch {
        // ignore
      }
      return next;
    });
    setStyleDirty(true);
  };

  const resetLiveStyle = () => {
    if (!pickedEl) return;
    setStyleDraft(
      pickedEl.computedStyle || {
        color: '#e2e8f0',
        backgroundColor: '#0f172a',
        fontSizePx: 14,
        paddingPx: 12,
        borderRadiusPx: 8,
        fontWeight: '500',
      }
    );
    setStyleDirty(false);
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { type: '__studio_style_preview', reset: true },
        '*'
      );
    } catch {
      // ignore
    }
  };

  const buildStyleDeltaSummary = (): string => {
    if (!styleDirty || !styleDraft) return '';
    const orig = pickedEl?.computedStyle;
    const diffs: string[] = [];
    if (!orig || styleDraft.backgroundColor !== orig.backgroundColor) {
      if (styleDraft.backgroundColor) {
        diffs.push(`background-color: ${styleDraft.backgroundColor}`);
      }
    }
    if (!orig || styleDraft.color !== orig.color) {
      if (styleDraft.color) diffs.push(`color: ${styleDraft.color}`);
    }
    if (!orig || styleDraft.fontSizePx !== orig.fontSizePx) {
      diffs.push(`font-size: ${styleDraft.fontSizePx}px`);
    }
    if (!orig || styleDraft.paddingPx !== orig.paddingPx) {
      diffs.push(`padding: ${styleDraft.paddingPx}px`);
    }
    if (!orig || styleDraft.borderRadiusPx !== orig.borderRadiusPx) {
      diffs.push(`border-radius: ${styleDraft.borderRadiusPx}px`);
    }
    if (diffs.length === 0) return '';
    return `ปรับสไตล์ของ ${pickedEl?.selector || 'องค์ประกอบนี้'} เป็น: ${diffs.join(', ')} (แปลงเป็น Tailwind/CSS ให้สะอาดตรงกับโครงสร้างโค้ดเดิม)`;
  };

  const handleSendPickedToChat = () => {
    if (!pickedEl || !onPickElementToChat) return;
    const { startLine, endLine } = locatePickedElementLines(code, pickedEl);
    const filename = sourceFilename || title || `ui-preview.${kind}`;
    const styleDelta = buildStyleDeltaSummary();
    const snippetLines = [
      `[UI Element: ${pickedEl.selector} · ${pickedEl.width}×${pickedEl.height}px]`,
      pickedEl.textPreview ? `Text: "${pickedEl.textPreview}"` : '',
      styleDelta ? `Visual Style Inspector: ${styleDelta}` : '',
      pickedEl.outerHtml,
    ]
      .filter(Boolean)
      .join('\n');

    const snippet: SelectionSnippet = {
      filename,
      startLine,
      endLine,
      text: snippetLines,
      uiSelector: pickedEl.selector,
    };

    const userNote = pickInstruction.trim();
    const combinedNote = [styleDelta, userNote].filter(Boolean).join('\n') || undefined;
    onPickElementToChat(snippet, combinedNote);
    setSentFeedback(true);
    setPickerActive(false);
    setPickInstruction('');
    setStyleDirty(false);
    window.setTimeout(() => {
      setSentFeedback(false);
    }, 1800);
  };

  const handleSendErrorsToAutoFix = () => {
    if (runtimeErrors.length === 0 || !onPickElementToChat) return;
    const filename = sourceFilename || title || `ui-preview.${kind}`;
    const totalLines = code.split('\n').length;
    const firstWithLine = runtimeErrors.find((e) => e.line && e.line > 0);
    const startLine = firstWithLine?.line ? Math.min(firstWithLine.line, totalLines) : 1;
    const endLine = Math.min(totalLines, startLine + 8);

    const errorList = runtimeErrors
      .map(
        (e, i) =>
          `${i + 1}. [${e.kind.toUpperCase()}${e.line ? ` L${e.line}` : ''}] ${e.message}`
      )
      .join('\n');

    const excerpt =
      code.length <= 2400 ? code : `${code.slice(0, 2400)}\n/* ...truncated... */`;

    const snippet: SelectionSnippet = {
      filename,
      startLine,
      endLine,
      text: `[Live UI Preview Runtime Error Report]\n${errorList}\n\n--- Preview Source ---\n${excerpt}`,
      uiSelector: `preview-error (${runtimeErrors.length})`,
    };

    const instruction = `ช่วยตรวจและแก้บั๊ก Runtime Error ในหน้า UI Preview (${filename}) ให้รันผ่าน 100% โดยไม่พังและคงดีไซน์เดิมไว้:\n${errorList}`;
    onPickElementToChat(snippet, instruction);
    setAutoFixSent(true);
    window.setTimeout(() => setAutoFixSent(false), 2200);
  };

  const kindLabel = kind === 'jsx' ? 'React JSX' : kind === 'svg' ? 'SVG' : 'HTML / Tailwind';

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-[#070B14]">
      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0D1424] px-2.5 py-1.5 text-[11px] shrink-0">
          <div className="flex items-center gap-1.5 text-slate-300 min-w-0">
            <Sparkles className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <span className="font-medium truncate">{title}</span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="text-[10.5px] font-mono text-sky-300/90 shrink-0 whitespace-nowrap">
              {kindLabel}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Visual UI Element Picker Toggle */}
            {onPickElementToChat && (
              <button
                type="button"
                onClick={() => {
                  const next = !pickerActive;
                  setPickerActive(next);
                  if (!next && !pickedEl) clearPicked();
                }}
                title="เปิดโหมดชี้เลือกจุด UI บนหน้าพรีวิว เพื่อส่งให้ทีม AI แก้เฉพาะชิ้นส่วนนั้น"
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  pickerActive
                    ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-200'
                    : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-sky-500/40 hover:text-sky-200'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5 shrink-0" />
                <span>{pickerActive ? 'กำลังเลือกจุด...' : 'เลือกจุด UI'}</span>
              </button>
            )}

            {/* Viewport Switcher */}
            <div className="inline-flex items-center rounded-md border border-slate-800 bg-[#0B1120] p-0.5">
              <button
                type="button"
                onClick={() => setViewport('desktop')}
                title="มุมมอง Desktop (100%)"
                className={`rounded p-1 transition-colors ${
                  viewport === 'desktop'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport('tablet')}
                title="มุมมอง Tablet (768px)"
                className={`rounded p-1 transition-colors ${
                  viewport === 'tablet'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Tablet className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport('mobile')}
                title="มุมมองมือถือ (375px)"
                className={`rounded p-1 transition-colors ${
                  viewport === 'mobile'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Canvas Background Toggle */}
            <button
              type="button"
              onClick={() => setCanvasBg((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              title={
                canvasBg === 'dark'
                  ? 'สลับพื้นหลังพรีวิวเป็นโหมดสว่าง'
                  : 'สลับพื้นหลังพรีวิวเป็นโหมดมืด'
              }
              className="rounded-md border border-slate-800 bg-[#0B1120] p-1.5 text-slate-400 hover:text-amber-300 transition-colors"
            >
              {canvasBg === 'dark' ? (
                <Sun className="h-3.5 w-3.5" />
              ) : (
                <Moon className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Reload */}
            <button
              type="button"
              onClick={() => {
                setReloadNonce((n) => n + 1);
                setPickedEl(null);
              }}
              title="รีโหลดพรีวิว"
              className="rounded-md border border-slate-800 bg-[#0B1120] p-1.5 text-slate-400 hover:text-sky-300 transition-colors"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>

            {onExpand && (
              <button
                type="button"
                onClick={onExpand}
                title="เปิดหน้าต่าง Studio UI Preview เต็มจอ (แก้โค้ดสด & ดาวน์โหลดได้)"
                className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/15 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap"
              >
                <Maximize2 className="h-3 w-3" />
                <span className="hidden sm:inline">เต็มจอ</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Multi-File Bundle Status Strip */}
      {showBundleStrip && (
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0A101E] px-2.5 py-1 text-[11px] shrink-0">
          <div className="flex items-center gap-1.5 min-w-0 text-slate-400">
            <Layers className="h-3 w-3 text-sky-400 shrink-0" />
            {bundleNote ? (
              <span className="text-sky-200 truncate">{bundleNote}</span>
            ) : bundleEnabled ? (
              <span className="truncate">
                {bundleResult.bundledFiles.length > 0 ? (
                  <>
                    <span className="text-slate-300 font-medium">
                      Bundle ({bundleResult.bundledFiles.length}):
                    </span>{' '}
                    <span className="font-mono text-sky-300/90">
                      {bundleResult.bundledFiles.map((b) => b.filename).join(' · ')}
                    </span>
                  </>
                ) : (
                  <span>Multi-File Bundle พร้อมทำงาน</span>
                )}
                {bundleResult.missingRefs.length > 0 && (
                  <span className="text-amber-300/90 ml-1.5">
                    · ไม่พบไฟล์: {bundleResult.missingRefs.join(', ')}
                  </span>
                )}
              </span>
            ) : (
              <span className="text-slate-500 truncate">
                ปิดโหมดรวมไฟล์อัตโนมัติ (กำลังแสดงเฉพาะไฟล์เดียว)
              </span>
            )}
          </div>

          {hasProjectBundleCandidates && !bundleNote && (
            <button
              type="button"
              onClick={() => setBundleEnabled((prev) => !prev)}
              className="text-[11px] font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap shrink-0"
            >
              {bundleEnabled ? 'ดูไฟล์เดี่ยว' : 'เปิดรวมไฟล์'}
            </button>
          )}
        </div>
      )}

      {/* Active Picker Hint Bar */}
      {pickerActive && !pickedEl && (
        <div className="flex items-center justify-between gap-2 border-b border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] text-emerald-200 shrink-0">
          <span>แตะหรือคลิกที่องค์ประกอบใดก็ได้บนหน้าพรีวิว เพื่อจับชิ้นส่วนนั้นส่งให้ทีม AI แก้ไข</span>
          <button
            type="button"
            onClick={() => setPickerActive(false)}
            className="text-emerald-300/80 hover:text-emerald-100 whitespace-nowrap"
          >
            ปิดโหมดเลือก
          </button>
        </div>
      )}

      {/* Sandboxed Responsive Stage */}
      <div
        className={`relative flex-1 ${heightClass} w-full overflow-auto flex justify-center ${
          viewport === 'desktop' ? '' : 'p-3 bg-[#060912]'
        }`}
      >
        <div
          style={{ width: VIEWPORT_WIDTHS[viewport], maxWidth: '100%' }}
          className={`h-full transition-[width] duration-200 ${
            viewport !== 'desktop'
              ? 'rounded-xl border-2 border-slate-700/80 shadow-2xl overflow-hidden'
              : ''
          }`}
        >
          <iframe
            ref={iframeRef}
            key={reloadNonce}
            title={title}
            sandbox="allow-scripts allow-forms allow-modals"
            srcDoc={srcDoc}
            onLoad={() => {
              if (pickerActive) postPickerToggle(true);
            }}
            className="h-full w-full border-0 bg-transparent"
          />
        </div>
      </div>

      {/* Live Error Catcher & 1-Click Auto-Fix Strip */}
      {runtimeErrors.length > 0 && (
        <div className="border-t border-rose-500/40 bg-[#1B0D14] px-3 py-2 space-y-1.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 min-w-0 text-rose-200">
              <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
              <span className="font-semibold whitespace-nowrap tabular-nums">
                พบ Error ในพรีวิว ({runtimeErrors.length})
              </span>
              {runtimeErrors[0].line && (
                <>
                  <span className="text-rose-500/70" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono tabular-nums text-rose-300/90 whitespace-nowrap">
                    L{runtimeErrors[0].line}
                  </span>
                </>
              )}
              <span className="font-mono text-rose-200/90 truncate">
                {runtimeErrors[0].message}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {runtimeErrors.length > 1 && (
                <button
                  type="button"
                  onClick={() => setShowAllErrors((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-200 hover:bg-rose-500/20 whitespace-nowrap"
                >
                  <span>{showAllErrors ? 'ซ่อน' : `ดูทั้งหมด`}</span>
                  {showAllErrors ? (
                    <ChevronUp className="h-3 w-3" />
                  ) : (
                    <ChevronDown className="h-3 w-3" />
                  )}
                </button>
              )}
              {onPickElementToChat && (
                <button
                  type="button"
                  onClick={handleSendErrorsToAutoFix}
                  className="inline-flex items-center gap-1.5 rounded-md bg-rose-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-400 transition-colors whitespace-nowrap"
                >
                  {autoFixSent ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>ส่งให้ทีมแก้แล้ว</span>
                    </>
                  ) : (
                    <>
                      <Wrench className="h-3.5 w-3.5" />
                      <span>ส่ง Error ให้ทีมแก้อัตโนมัติ</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setRuntimeErrors([])}
                aria-label="ปิดแถบแจ้ง Error"
                className="rounded p-1 text-rose-300/80 hover:bg-rose-500/20 hover:text-rose-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {showAllErrors && runtimeErrors.length > 1 && (
            <div className="max-h-28 overflow-y-auto space-y-1 border-t border-rose-500/25 pt-1.5 font-mono text-[11px] text-rose-200/90">
              {runtimeErrors.map((err, idx) => (
                <div key={idx} className="break-words">
                  <span className="text-rose-400 tabular-nums">{idx + 1}.</span>{' '}
                  <span className="text-rose-300/80">[{err.kind}]</span>{' '}
                  {err.line ? <span className="text-amber-300">L{err.line}: </span> : null}
                  {err.message}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Picked Element Inspector Strip + Visual Style Inspector */}
      {pickedEl && onPickElementToChat && (
        <div className="border-t border-slate-800 bg-[#0D1424] px-3 py-2 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <Crosshair className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <code className="font-mono font-semibold text-emerald-300 truncate">
                {pickedEl.selector}
              </code>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
                {pickedEl.width}×{pickedEl.height}px
              </span>
              {pickedEl.textPreview && (
                <>
                  <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-400 truncate hidden sm:inline">
                    "{pickedEl.textPreview}"
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setShowStyleInspector((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  showStyleInspector || styleDirty
                    ? 'border-sky-500/50 bg-sky-500/18 text-sky-200'
                    : 'border-slate-700/80 bg-[#0B1120] text-slate-300 hover:text-sky-200'
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" />
                <span>ปรับสไตล์{styleDirty ? ' •' : ''}</span>
              </button>
              <button
                type="button"
                onClick={clearPicked}
                aria-label="ล้างจุดที่เลือก"
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Visual Style Inspector Controls (Live Preview on Locked Element) */}
          {showStyleInspector && styleDraft && (
            <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-400">
                <span>ปรับสไตล์สดบนพรีวิว (ส่งเป็นคำสั่งแก้โค้ดอัตโนมัติ)</span>
                {styleDirty && (
                  <button
                    type="button"
                    onClick={resetLiveStyle}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-300 whitespace-nowrap"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>คืนค่าเดิม</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                <label className="flex items-center justify-between gap-1.5 rounded border border-slate-800 bg-[#0B1120] px-2 py-1">
                  <span className="text-slate-400 whitespace-nowrap">พื้นหลัง</span>
                  <input
                    type="color"
                    value={styleDraft.backgroundColor || '#0f172a'}
                    onChange={(e) =>
                      applyLiveStyleChange({ backgroundColor: e.target.value })
                    }
                    className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-1.5 rounded border border-slate-800 bg-[#0B1120] px-2 py-1">
                  <span className="text-slate-400 whitespace-nowrap">สีอักษร</span>
                  <input
                    type="color"
                    value={styleDraft.color || '#e2e8f0'}
                    onChange={(e) => applyLiveStyleChange({ color: e.target.value })}
                    className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>

                <label className="flex flex-col gap-0.5 rounded border border-slate-800 bg-[#0B1120] px-2 py-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-400">ฟอนต์</span>
                    <span className="font-mono text-sky-300 tabular-nums">
                      {styleDraft.fontSizePx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={48}
                    value={styleDraft.fontSizePx}
                    onChange={(e) =>
                      applyLiveStyleChange({ fontSizePx: Number(e.target.value) })
                    }
                    className="w-full accent-sky-400 h-1.5"
                  />
                </label>

                <label className="flex flex-col gap-0.5 rounded border border-slate-800 bg-[#0B1120] px-2 py-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-400">Padding</span>
                    <span className="font-mono text-sky-300 tabular-nums">
                      {styleDraft.paddingPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={48}
                    value={styleDraft.paddingPx}
                    onChange={(e) =>
                      applyLiveStyleChange({ paddingPx: Number(e.target.value) })
                    }
                    className="w-full accent-sky-400 h-1.5"
                  />
                </label>

                <label className="flex flex-col gap-0.5 rounded border border-slate-800 bg-[#0B1120] px-2 py-1 col-span-2 sm:col-span-1">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-slate-400">มุมโค้ง</span>
                    <span className="font-mono text-sky-300 tabular-nums">
                      {styleDraft.borderRadiusPx}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={36}
                    value={styleDraft.borderRadiusPx}
                    onChange={(e) =>
                      applyLiveStyleChange({ borderRadiusPx: Number(e.target.value) })
                    }
                    className="w-full accent-sky-400 h-1.5"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={pickInstruction}
              onChange={(e) => setPickInstruction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSendPickedToChat();
                }
              }}
              placeholder={
                styleDirty
                  ? 'เพิ่มคำสั่งเสริม (หรือไม่พิมพ์ก็ได้ — ค่าสไตล์ที่ปรับจะส่งไปให้ทีมอัตโนมัติ)...'
                  : 'พิมพ์คำสั่งแก้จุดนี้ (เว้นว่างเพื่อแนบเข้าช่องแชทก่อน)...'
              }
              className="flex-1 min-w-0 rounded-md border border-slate-700/90 bg-[#080D1A] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSendPickedToChat}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap shrink-0"
            >
              {sentFeedback ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>ส่งแล้ว</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>
                    {styleDirty
                      ? 'ส่งแก้สไตล์นี้'
                      : pickInstruction.trim()
                      ? 'สั่งแก้จุดนี้'
                      : 'แนบเข้าแชท'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
