import React, { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  FilePlus2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  AlertCircle,
  Image as ImageIcon,
  FileText,
  Loader2,
} from 'lucide-react';
import { triggerTextDownload } from '../utils/exporters';
import { exportSvgToPdf, exportSvgToPng } from '../utils/artifactExporter';

interface MermaidBlockProps {
  code: string;
  onSaveCodeToFile?: (code: string, lang: string) => void;
}

let lastInitTheme: string | null = null;

export const MermaidBlock: React.FC<MermaidBlockProps> = ({ code, onSaveCodeToFile }) => {
  const uniqueId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [exportingKind, setExportingKind] = useState<'png' | 'pdf' | null>(null);

  useEffect(() => {
    let cancelled = false;
    const trimmed = code.trim();
    if (!trimmed) {
      setSvgMarkup('');
      setErrorMsg(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      const renderId = `mmd_${uniqueId}_${Date.now()}`;
      try {
        const currentTheme =
          document.documentElement.getAttribute('data-theme') === 'paper' ? 'default' : 'dark';
        if (lastInitTheme !== currentTheme) {
          mermaid.initialize({
            startOnLoad: false,
            securityLevel: 'strict',
            theme: currentTheme,
            suppressErrorRendering: true,
            fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
          });
          lastInitTheme = currentTheme;
        }

        const { svg } = await mermaid.render(renderId, trimmed);
        if (!cancelled) {
          setSvgMarkup(svg);
          setErrorMsg(null);
        }
      } catch (err) {
        document.getElementById(`d${renderId}`)?.remove();
        document.getElementById(renderId)?.remove();
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'กำลังรอโค้ดแผนภาพ Mermaid ให้สมบูรณ์...'
          );
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [code, uniqueId]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    triggerTextDownload(
      `diagram-${Date.now()}.svg`,
      svgMarkup,
      'image/svg+xml;charset=utf-8'
    );
  };

  const handleDownloadPng = async () => {
    if (!svgMarkup || exportingKind) return;
    setExportingKind('png');
    try {
      await exportSvgToPng(svgMarkup, `diagram-${Date.now()}.png`, {
        scale: 2,
        background: 'dark',
      });
    } finally {
      setExportingKind(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!svgMarkup || exportingKind) return;
    setExportingKind('pdf');
    try {
      await exportSvgToPdf(svgMarkup, `diagram-${Date.now()}.pdf`, {
        title: 'System Diagram',
        theme: 'dark',
      });
    } finally {
      setExportingKind(null);
    }
  };

  const handleSave = () => {
    if (!onSaveCodeToFile) return;
    onSaveCodeToFile(code, 'mmd');
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1800);
  };

  return (
    <div className="my-3 rounded-xl border border-slate-800 bg-[#080D1A] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0B1120] px-3 py-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono font-semibold text-sky-400">mermaid</span>
          <div className="inline-flex rounded-md border border-slate-800 bg-slate-900/90 p-0.5 text-[10.5px]">
            <button
              type="button"
              onClick={() => setShowSource(false)}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 transition-colors ${
                !showSource ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="h-3 w-3" />
              <span>แผนภาพ</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSource(true)}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 transition-colors ${
                showSource ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="h-3 w-3" />
              <span>โค้ด</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0">
          {!showSource && svgMarkup && (
            <>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                title="ซูมออก"
                className="rounded border border-slate-800 bg-slate-900/80 p-1 text-slate-400 hover:text-slate-100"
              >
                <ZoomOut className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                title="รีเซ็ตซูม"
                className="rounded border border-slate-800 bg-slate-900/80 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 hover:text-slate-100"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                title="ซูมเข้า"
                className="rounded border border-slate-800 bg-slate-900/80 p-1 text-slate-400 hover:text-slate-100"
              >
                <ZoomIn className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={exportingKind !== null}
                title="ดาวน์โหลดแผนภาพเป็น PNG"
                className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
              >
                {exportingKind === 'png' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <ImageIcon className="h-3 w-3" />
                )}
                <span className="hidden sm:inline">PNG</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={exportingKind !== null}
                title="ดาวน์โหลดแผนภาพเป็น PDF"
                className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[11px] text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
              >
                {exportingKind === 'pdf' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <FileText className="h-3 w-3" />
                )}
                <span className="hidden sm:inline">PDF</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                title="ดาวน์โหลดแผนภาพเป็น SVG"
                className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300 hover:bg-emerald-500/20"
              >
                <Download className="h-3 w-3" />
                <span className="hidden sm:inline">SVG</span>
              </button>
            </>
          )}
          {onSaveCodeToFile && (
            <button
              type="button"
              onClick={handleSave}
              title="บันทึกเป็นไฟล์ .mmd ใน Workbench"
              className="inline-flex items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] text-sky-300 hover:bg-sky-500/20"
            >
              {saved ? <Check className="h-3 w-3 text-emerald-300" /> : <FilePlus2 className="h-3 w-3" />}
              <span className="hidden sm:inline">{saved ? 'บันทึกแล้ว' : 'ลงไฟล์'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            title="คัดลอกโค้ด Mermaid"
            className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-slate-800/70 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            <span className="hidden sm:inline">{copied ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
          </button>
        </div>
      </div>

      {showSource ? (
        <pre className="overflow-x-auto p-3.5 text-xs font-mono leading-relaxed text-slate-200">
          <code>{code}</code>
        </pre>
      ) : svgMarkup ? (
        <div className="overflow-auto p-4 max-h-[520px] flex justify-center bg-[#090F1E]/70">
          <div
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: 'top center',
            }}
            className="transition-transform duration-150"
            // Mermaid generates sanitized SVG under securityLevel: 'strict'
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        </div>
      ) : errorMsg ? (
        <div className="p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs text-amber-300">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span>ยังไม่สามารถเรนเดอร์แผนภาพได้ (อาจกำลังพิมพ์ไม่ครบ หรือ Syntax ผิดพลาด)</span>
            <button
              type="button"
              onClick={() => setShowSource(true)}
              className="ml-auto inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              <span>ดูโค้ด</span>
            </button>
          </div>
          <pre className="overflow-x-auto rounded bg-[#0B1120] p-2.5 text-[11px] font-mono text-slate-400">
            <code>{code}</code>
          </pre>
        </div>
      ) : (
        <div className="p-4 text-center text-xs text-slate-400">กำลังวาดแผนภาพ Mermaid...</div>
      )}
    </div>
  );
};
