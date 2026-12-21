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
} from 'lucide-react';
import { PickedUIElement, SelectionSnippet } from '../types';
import {
  buildSandboxedSrcDoc,
  locatePickedElementLines,
  UIPreviewKind,
} from '../utils/uiPreviewBuilder';

export type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

interface UIPreviewFrameProps {
  code: string;
  kind: UIPreviewKind;
  title?: string;
  sourceFilename?: string;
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
  const [pickerActive, setPickerActive] = useState(false);
  const [pickedEl, setPickedEl] = useState<PickedUIElement | null>(null);
  const [pickInstruction, setPickInstruction] = useState('');
  const [sentFeedback, setSentFeedback] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const srcDoc = useMemo(
    () => buildSandboxedSrcDoc(kind, code, canvasBg),
    [kind, code, canvasBg]
  );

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

  // Listen for element picks from this specific iframe instance
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (!iframeRef.current || e.source !== iframeRef.current.contentWindow) return;
      const data = e.data;
      if (data && data.type === '__studio_picker_selected' && data.element) {
        setPickedEl(data.element as PickedUIElement);
        setSentFeedback(false);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const clearPicked = () => {
    setPickedEl(null);
    setPickInstruction('');
    try {
      iframeRef.current?.contentWindow?.postMessage({ type: '__studio_picker_clear' }, '*');
    } catch {
      // ignore
    }
  };

  const handleSendPickedToChat = () => {
    if (!pickedEl || !onPickElementToChat) return;
    const { startLine, endLine } = locatePickedElementLines(code, pickedEl);
    const filename = sourceFilename || title || `ui-preview.${kind}`;
    const snippetLines = [
      `[UI Element: ${pickedEl.selector} · ${pickedEl.width}×${pickedEl.height}px]`,
      pickedEl.textPreview ? `Text: "${pickedEl.textPreview}"` : '',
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

    const note = pickInstruction.trim() || undefined;
    onPickElementToChat(snippet, note);
    setSentFeedback(true);
    setPickerActive(false);
    setPickInstruction('');
    window.setTimeout(() => {
      setSentFeedback(false);
    }, 1800);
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

      {/* Picked Element Inspector Strip */}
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
            <button
              type="button"
              onClick={clearPicked}
              aria-label="ล้างจุดที่เลือก"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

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
              placeholder="พิมพ์คำสั่งแก้จุดนี้ (เว้นว่างเพื่อแนบเข้าช่องแชทก่อน)..."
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
                  <span>{pickInstruction.trim() ? 'สั่งแก้จุดนี้' : 'แนบเข้าแชท'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
