import React, { useMemo, useState } from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  Sun,
  Moon,
  RotateCw,
  Maximize2,
  Sparkles,
} from 'lucide-react';
import { buildSandboxedSrcDoc, UIPreviewKind } from '../utils/uiPreviewBuilder';

export type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

interface UIPreviewFrameProps {
  code: string;
  kind: UIPreviewKind;
  title?: string;
  heightClass?: string;
  initialViewport?: PreviewViewport;
  initialBg?: 'dark' | 'light';
  showToolbar?: boolean;
  onExpand?: () => void;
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
  heightClass = 'h-[400px]',
  initialViewport = 'desktop',
  initialBg = 'dark',
  showToolbar = true,
  onExpand,
}) => {
  const [viewport, setViewport] = useState<PreviewViewport>(initialViewport);
  const [canvasBg, setCanvasBg] = useState<'dark' | 'light'>(initialBg);
  const [reloadNonce, setReloadNonce] = useState(0);

  const srcDoc = useMemo(
    () => buildSandboxedSrcDoc(kind, code, canvasBg),
    [kind, code, canvasBg]
  );

  const kindLabel = kind === 'jsx' ? 'React JSX' : kind === 'svg' ? 'SVG' : 'HTML / Tailwind';

  return (
    <div className="flex flex-col w-full h-full overflow-hidden bg-[#070B14]">
      {showToolbar && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0D1424] px-2.5 py-1.5 text-[11px] shrink-0">
          <div className="flex items-center gap-1.5 text-slate-300 min-w-0">
            <Sparkles className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <span className="font-medium truncate">{title}</span>
            <span className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-0 text-[10px] font-mono text-sky-300 shrink-0">
              {kindLabel}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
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
              title={canvasBg === 'dark' ? 'สลับพื้นหลังพรีวิวเป็นโหมดสว่าง' : 'สลับพื้นหลังพรีวิวเป็นโหมดมืด'}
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
              onClick={() => setReloadNonce((n) => n + 1)}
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
                className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/15 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 transition-colors"
              >
                <Maximize2 className="h-3 w-3" />
                <span className="hidden sm:inline">เต็มจอ</span>
              </button>
            )}
          </div>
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
            key={reloadNonce}
            title={title}
            sandbox="allow-scripts allow-forms allow-modals"
            srcDoc={srcDoc}
            className="h-full w-full border-0 bg-transparent"
          />
        </div>
      </div>
    </div>
  );
};
