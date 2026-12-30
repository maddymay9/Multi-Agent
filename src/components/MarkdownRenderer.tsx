import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FilePlus2,
  Eye,
  Code2,
  Maximize2,
  Download,
  Image as ImageIcon,
  FileText,
  Loader2,
} from 'lucide-react';
import { AgentMember, SelectionSnippet } from '../types';
import { getAgentColorInlineStyles } from '../data/presets';
import { MermaidBlock } from './MermaidBlock';
import { buildSandboxedSrcDoc, detectPreviewableUI } from '../utils/uiPreviewBuilder';
import { UIPreviewFrame } from './UIPreviewFrame';
import { UIPreviewModal } from './UIPreviewModal';
import {
  exportHtmlToPdf,
  exportHtmlToPng,
  exportMarkdownToPdf,
  exportRawFile,
  exportSvgFile,
  exportSvgToPdf,
  exportSvgToPng,
} from '../utils/artifactExporter';

interface MarkdownRendererProps {
  content: string;
  compact?: boolean;
  isStreaming?: boolean;
  teamMembers?: AgentMember[];
  onSaveCodeToFile?: (code: string, lang: string) => void;
  onPickElementToChat?: (snippet: SelectionSnippet, instruction?: string) => void;
}

function shouldAutoPreviewVisual(previewKind: 'html' | 'svg' | 'jsx' | null, code: string): boolean {
  if (!previewKind) return false;
  if (previewKind === 'svg') return true;
  if (previewKind === 'html') {
    const trimmed = code.trim();
    return (
      /<svg\b/i.test(trimmed) ||
      /<canvas\b/i.test(trimmed) ||
      /^<!doctype\s+html/i.test(trimmed) ||
      /<html\b/i.test(trimmed)
    );
  }
  return false;
}

const CodeBlockCard: React.FC<{
  code: string;
  lang: string;
  isStreaming?: boolean;
  onSaveCodeToFile?: (code: string, lang: string) => void;
  onPickElementToChat?: (snippet: SelectionSnippet, instruction?: string) => void;
}> = ({ code, lang, isStreaming = false, onSaveCodeToFile, onPickElementToChat }) => {
  const previewKind = !isStreaming ? detectPreviewableUI(lang, code) : null;
  const autoVisual = shouldAutoPreviewVisual(previewKind, code);

  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [viewMode, setViewMode] = useState<'code' | 'preview'>(autoVisual ? 'preview' : 'code');
  const userToggledRef = useRef(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState<'png' | 'pdf' | null>(null);
  const [exportDoneLabel, setExportDoneLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!isStreaming && !userToggledRef.current && autoVisual) {
      setViewMode('preview');
    }
  }, [isStreaming, autoVisual]);

  const showDoneBadge = (label: string) => {
    setExportDoneLabel(label);
    window.setTimeout(() => setExportDoneLabel(null), 1800);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleSave = () => {
    if (!onSaveCodeToFile) return;
    onSaveCodeToFile(code, lang);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleExportPng = async () => {
    if (exportBusy) return;
    setExportBusy('png');
    try {
      const base = `studio-visual-${Date.now()}`;
      if (previewKind === 'svg') {
        await exportSvgToPng(code, `${base}.png`, { scale: 2, background: 'dark' });
      } else if (previewKind) {
        const htmlDoc = buildSandboxedSrcDoc(previewKind, code, 'dark');
        await exportHtmlToPng(htmlDoc, `${base}.png`, { scale: 2, background: 'dark' });
      }
      showDoneBadge('โหลด PNG แล้ว');
    } catch {
      showDoneBadge('ส่งออก PNG ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportPdf = async () => {
    if (exportBusy) return;
    setExportBusy('pdf');
    try {
      const base = `studio-document-${Date.now()}`;
      const normLang = lang.trim().toLowerCase();
      if (previewKind === 'svg') {
        await exportSvgToPdf(code, `${base}.pdf`, { title: 'Visual Blueprint', theme: 'light' });
      } else if (previewKind) {
        const htmlDoc = buildSandboxedSrcDoc(previewKind, code, 'light');
        await exportHtmlToPdf(htmlDoc, `${base}.pdf`, { title: 'Studio Visual Report', theme: 'light' });
      } else if (normLang === 'md' || normLang === 'markdown') {
        await exportMarkdownToPdf(code, `${base}.pdf`, { title: 'Studio Report', theme: 'light' });
      }
      showDoneBadge('โหลด PDF แล้ว');
    } catch {
      showDoneBadge('ส่งออก PDF ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const extMap: Record<string, string> = {
    svg: 'svg',
    html: 'html',
    htm: 'html',
    md: 'md',
    markdown: 'md',
    txt: 'md',
    text: 'md',
    plaintext: 'md',
    csv: 'csv',
    json: 'json',
    xml: 'xml',
    css: 'css',
    js: 'js',
    ts: 'ts',
    tsx: 'tsx',
    jsx: 'jsx',
    py: 'py',
    sql: 'sql',
  };
  const normLang = lang.trim().toLowerCase();
  const resolvedExt =
    extMap[normLang] || (previewKind === 'svg' ? 'svg' : previewKind === 'html' ? 'html' : 'md');
  const isMarkdownBlock =
    normLang === 'md' || normLang === 'markdown' || normLang === 'txt' || normLang === 'text';

  const handleDownloadRaw = () => {
    if (resolvedExt === 'svg') {
      exportSvgFile(code, `studio-visual-${Date.now()}.svg`);
    } else {
      exportRawFile(code, `studio-file-${Date.now()}.${resolvedExt}`);
    }
    showDoneBadge(`โหลด .${resolvedExt} แล้ว`);
  };

  return (
    <div className="my-3 rounded-xl border border-slate-800 bg-[#080D1A] overflow-hidden max-w-full min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0B1120] px-3 py-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-mono text-slate-400 truncate">
            {previewKind === 'svg' ? 'svg · ภาพเวกเตอร์' : lang || 'code'}
          </span>
          {previewKind && (
            <div className="inline-flex items-center rounded-md border border-slate-700/80 bg-slate-900/90 p-0.5 text-[10.5px]">
              <button
                type="button"
                onClick={() => {
                  userToggledRef.current = true;
                  setViewMode('preview');
                }}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors ${
                  viewMode === 'preview'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-emerald-300/80 hover:text-emerald-200'
                }`}
              >
                <Eye className="h-3 w-3" />
                <span>{previewKind === 'svg' ? 'ดูภาพ' : 'พรีวิว UI'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  userToggledRef.current = true;
                  setViewMode('code');
                }}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors ${
                  viewMode === 'code'
                    ? 'bg-slate-700 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Code2 className="h-3 w-3" />
                <span>โค้ด</span>
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1 shrink-0">
          {exportDoneLabel && (
            <span className="text-[10.5px] font-medium text-emerald-300 mr-1 whitespace-nowrap">
              {exportDoneLabel}
            </span>
          )}
          {previewKind && (
            <>
              <button
                type="button"
                onClick={handleExportPng}
                disabled={exportBusy !== null}
                title="บันทึกภาพนี้เป็นไฟล์รูป .png ความละเอียดสูง"
                className="inline-flex items-center gap-1 rounded border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {exportBusy === 'png' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <ImageIcon className="h-3 w-3" />
                )}
                <span>PNG</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exportBusy !== null}
                title="ส่งออกภาพ/เอกสารนี้เป็นไฟล์ .pdf"
                className="inline-flex items-center gap-1 rounded border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {exportBusy === 'pdf' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <FileText className="h-3 w-3" />
                )}
                <span>PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setIsModalOpen(true)}
                title="เปิดหน้าต่าง Studio Preview เต็มจอ (แก้โค้ดสด + ส่งออกไฟล์)"
                className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
              >
                <Maximize2 className="h-3 w-3" />
                <span className="hidden sm:inline">เต็มจอ</span>
              </button>
            </>
          )}
          {!previewKind && isMarkdownBlock && !isStreaming && (
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportBusy !== null}
              title="ส่งออกรายงาน Markdown นี้เป็นไฟล์ .pdf"
              className="inline-flex items-center gap-1 rounded border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {exportBusy === 'pdf' ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <FileText className="h-3 w-3" />
              )}
              <span>PDF</span>
            </button>
          )}
          {!isStreaming && (
            <button
              type="button"
              onClick={handleDownloadRaw}
              title={`ดาวน์โหลดบล็อกนี้เป็นไฟล์ .${resolvedExt} ลงเครื่องทันที`}
              className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-slate-800/70 px-2 py-0.5 text-[11px] text-slate-300 hover:border-sky-500/40 hover:text-sky-200 transition-colors whitespace-nowrap"
            >
              <Download className="h-3 w-3" />
              <span>.{resolvedExt}</span>
            </button>
          )}
          {onSaveCodeToFile && (
            <button
              type="button"
              onClick={handleSave}
              title="สร้างหรือส่งบล็อกนี้เป็นไฟล์ใน Workbench"
              className="inline-flex items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap"
            >
              {saved ? (
                <>
                  <Check className="h-3 w-3 text-emerald-300" />
                  <span className="text-emerald-300 hidden sm:inline">ลง Workbench แล้ว</span>
                </>
              ) : (
                <>
                  <FilePlus2 className="h-3 w-3" />
                  <span className="hidden sm:inline">ลงไฟล์</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            title="คัดลอกโค้ด"
            className="inline-flex items-center gap-1 rounded border border-slate-700/80 bg-slate-800/70 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white transition-colors whitespace-nowrap"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                <span className="hidden sm:inline">คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span className="hidden sm:inline">คัดลอก</span>
              </>
            )}
          </button>
        </div>
      </div>

      {previewKind && viewMode === 'preview' ? (
        <UIPreviewFrame
          code={code}
          kind={previewKind}
          title={
            previewKind === 'svg'
              ? 'SVG Visual Diagram'
              : `${lang || previewKind.toUpperCase()} Live Preview`
          }
          sourceFilename={`chat-snippet.${lang || previewKind}`}
          heightClass={previewKind === 'svg' ? 'h-[380px]' : 'h-[420px]'}
          onExpand={() => setIsModalOpen(true)}
          onPickElementToChat={onPickElementToChat}
        />
      ) : (
        <pre className="overflow-x-auto p-3.5 text-xs font-mono leading-relaxed text-slate-200">
          <code>{code}</code>
        </pre>
      )}

      {previewKind && (
        <UIPreviewModal
          isOpen={isModalOpen}
          initialCode={code}
          kind={previewKind}
          lang={lang || previewKind}
          title={`Visual & UI Preview Studio · ${(lang || previewKind).toUpperCase()}`}
          sourceFilename={`chat-snippet.${lang || previewKind}`}
          onSaveToWorkbench={onSaveCodeToFile}
          onPickElementToChat={onPickElementToChat}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
};

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderTextWithMentions(
  text: string,
  teamMembers: AgentMember[] | undefined,
  keyPrefix: string
): React.ReactNode {
  if (!text.includes('@') || !teamMembers || teamMembers.length === 0) {
    return text;
  }

  const names = teamMembers
    .map((m) => m.name.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (names.length === 0) return text;

  const alternation = names.map(escapeRegExp).join('|');
  const pattern = new RegExp(`(@(?:${alternation}))(?=$|[\\s,.;:!?()\\[\\]{}"'“”’…/—–-])`, 'gi');
  const out: React.ReactNode[] = [];
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = pattern.exec(text)) !== null) {
    const start = m.index;
    const prevChar = start > 0 ? text[start - 1] : '';
    // Avoid matching emails like user@Aris
    if (prevChar && /[A-Za-z0-9._-]/.test(prevChar)) {
      continue;
    }
    if (start > lastIdx) {
      out.push(text.slice(lastIdx, start));
    }
    const token = m[1];
    const matched = teamMembers.find(
      (mem) => mem.name.toLowerCase() === token.slice(1).toLowerCase()
    );
    if (matched) {
      const styles = getAgentColorInlineStyles(matched.color);
      out.push(
        <span
          key={`${keyPrefix}-m-${idx++}`}
          style={{
            color: styles.hex,
            backgroundColor: `${styles.hex}1c`,
            borderColor: `${styles.hex}44`,
          }}
          className="inline rounded px-1 py-0.2 border font-semibold whitespace-nowrap align-baseline"
        >
          {token}
        </span>
      );
    } else {
      out.push(token);
    }
    lastIdx = pattern.lastIndex;
  }

  if (out.length === 0) return text;
  if (lastIdx < text.length) {
    out.push(text.slice(lastIdx));
  }
  return out;
}

function renderInline(text: string, teamMembers?: AgentMember[]): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex =
    /(`[^`]+`|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      const plain = text.slice(lastIndex, match.index);
      nodes.push(
        <React.Fragment key={`p-${keyIdx++}`}>
          {renderTextWithMentions(plain, teamMembers, `p${keyIdx}`)}
        </React.Fragment>
      );
    }

    const token = match[0];
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={keyIdx++}
          className="rounded bg-slate-800/95 border border-slate-700/60 px-1.5 py-0.5 text-[0.85em] font-mono text-sky-300"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      const inner = token.slice(2, -2);
      nodes.push(
        <strong key={keyIdx++} className="font-semibold text-slate-50">
          {renderTextWithMentions(inner, teamMembers, `b${keyIdx}`)}
        </strong>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <del key={keyIdx++} className="line-through text-slate-500">
          {token.slice(2, -2)}
        </del>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      const inner = token.slice(1, -1);
      nodes.push(
        <em key={keyIdx++} className="italic text-slate-300">
          {renderTextWithMentions(inner, teamMembers, `i${keyIdx}`)}
        </em>
      );
    } else if (match[2] && match[3]) {
      nodes.push(
        <a
          key={keyIdx++}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-400 underline underline-offset-2 hover:text-sky-300"
        >
          {match[2]}
        </a>
      );
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    const tail = text.slice(lastIndex);
    nodes.push(
      <React.Fragment key={`t-${keyIdx++}`}>
        {renderTextWithMentions(tail, teamMembers, `t${keyIdx}`)}
      </React.Fragment>
    );
  }

  return nodes;
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = trimmed
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

/**
 * Rich, safe React-based Markdown renderer (zero dangerouslySetInnerHTML).
 * Supports headings, GFM tables, fenced code blocks with Copy & Send-to-Workbench,
 * blockquotes, checklists, ordered/unordered lists, and full inline formatting.
 */
export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  compact = false,
  isStreaming = false,
  teamMembers,
  onSaveCodeToFile,
  onPickElementToChat,
}) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing fence
      const rawBlock = codeLines.join('\n');
      const normalizedLang = lang.toLowerCase();
      if (normalizedLang === 'mermaid' || normalizedLang === 'mmd') {
        elements.push(
          <MermaidBlock
            key={blockKey++}
            code={rawBlock}
            onSaveCodeToFile={onSaveCodeToFile}
          />
        );
      } else {
        elements.push(
          <CodeBlockCard
            key={blockKey++}
            code={rawBlock}
            lang={lang}
            isStreaming={isStreaming}
            onSaveCodeToFile={onSaveCodeToFile}
            onPickElementToChat={onPickElementToChat}
          />
        );
      }
      continue;
    }

    // Blank line
    if (line.trim() === '') {
      i++;
      continue;
    }

    // GFM Markdown Table
    if (
      line.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorLine(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      elements.push(
        <div
          key={blockKey++}
          className="my-3 overflow-x-auto rounded-lg border border-slate-800 bg-[#0B1120]/80"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/90">
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3 py-2 font-semibold text-slate-200 whitespace-nowrap"
                  >
                    {renderInline(h, teamMembers)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-800/35">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-slate-300 align-top leading-relaxed">
                      {renderInline(row[cIdx] ?? '', teamMembers)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const cls =
        level === 1
          ? compact
            ? 'text-base font-bold text-slate-50 mt-4 mb-2 pb-1 border-b border-slate-800/80'
            : 'text-xl font-bold text-slate-50 mt-5 mb-2.5 pb-1.5 border-b border-slate-800'
          : level === 2
          ? compact
            ? 'text-[15px] font-semibold text-sky-200 mt-3.5 mb-1.5'
            : 'text-base font-semibold text-sky-200 mt-4 mb-2'
          : level === 3
          ? 'text-sm font-semibold text-slate-100 mt-3 mb-1'
          : 'text-xs font-semibold uppercase tracking-wide text-slate-300 mt-2.5 mb-1';

      elements.push(
        <div key={blockKey++} className={cls}>
          {renderInline(text, teamMembers)}
        </div>
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line.trim())) {
      elements.push(<hr key={blockKey++} className="my-4 border-slate-800" />);
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      elements.push(
        <blockquote
          key={blockKey++}
          className="my-2.5 rounded-r-lg border-l-2 border-sky-500/60 bg-slate-900/70 px-3.5 py-2.5 text-[13.5px] text-slate-300"
        >
          {quoteLines.map((ql, idx) => (
            <p key={idx} className="leading-relaxed">
              {renderInline(ql, teamMembers)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Unordered list (including task checkboxes & nested indents)
    if (/^\s*[-*+]\s+/.test(line)) {
      const listItems: Array<{ indent: number; text: string }> = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const leadingSpaces = lines[i].match(/^(\s*)/)?.[1].length ?? 0;
        listItems.push({
          indent: Math.min(Math.floor(leadingSpaces / 2), 3),
          text: lines[i].replace(/^\s*[-*+]\s+/, ''),
        });
        i++;
      }
      elements.push(
        <ul
          key={blockKey++}
          className="my-2.5 space-y-1.5 pl-5 list-disc marker:text-sky-400/70 text-[13.5px] text-slate-200"
        >
          {listItems.map((item, idx) => {
            const checkboxMatch = item.text.match(/^\[( |x|X)\]\s+(.*)$/);
            const indentStyle =
              item.indent > 0 ? { marginLeft: `${item.indent * 16}px` } : undefined;
            if (checkboxMatch) {
              const checked = checkboxMatch[1].toLowerCase() === 'x';
              return (
                <li
                  key={idx}
                  style={indentStyle}
                  className="list-none -ml-5 flex items-start gap-2 leading-relaxed"
                >
                  <span
                    className={`mt-1 inline-flex h-3.5 w-3.5 items-center justify-center rounded border text-[10px] shrink-0 ${
                      checked
                        ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-600 bg-slate-900 text-transparent'
                    }`}
                  >
                    ✓
                  </span>
                  <span className={checked ? 'line-through text-slate-400' : ''}>
                    {renderInline(checkboxMatch[2], teamMembers)}
                  </span>
                </li>
              );
            }
            return (
              <li key={idx} style={indentStyle} className="leading-relaxed">
                {renderInline(item.text, teamMembers)}
              </li>
            );
          })}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol
          key={blockKey++}
          className="my-2.5 space-y-1.5 pl-5 list-decimal marker:text-sky-400/80 marker:font-mono text-[13.5px] text-slate-200"
        >
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item, teamMembers)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Paragraph (collect consecutive regular lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !(
        lines[i].includes('|') &&
        i + 1 < lines.length &&
        isTableSeparatorLine(lines[i + 1])
      ) &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }

    elements.push(
      <p
        key={blockKey++}
        className={`${compact ? 'text-[13.5px]' : 'text-sm'} leading-[1.7] text-slate-200 my-2 whitespace-pre-wrap`}
      >
        {renderInline(paraLines.join('\n'), teamMembers)}
      </p>
    );
  }

  return <div className="break-words">{elements}</div>;
};
