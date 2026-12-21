import React, { useState } from 'react';
import { Check, Copy, FilePlus2, Eye, Code2, Maximize2 } from 'lucide-react';
import { SelectionSnippet } from '../types';
import { MermaidBlock } from './MermaidBlock';
import { detectPreviewableUI } from '../utils/uiPreviewBuilder';
import { UIPreviewFrame } from './UIPreviewFrame';
import { UIPreviewModal } from './UIPreviewModal';

interface MarkdownRendererProps {
  content: string;
  compact?: boolean;
  isStreaming?: boolean;
  onSaveCodeToFile?: (code: string, lang: string) => void;
  onPickElementToChat?: (snippet: SelectionSnippet, instruction?: string) => void;
}

const CodeBlockCard: React.FC<{
  code: string;
  lang: string;
  isStreaming?: boolean;
  onSaveCodeToFile?: (code: string, lang: string) => void;
  onPickElementToChat?: (snippet: SelectionSnippet, instruction?: string) => void;
}> = ({ code, lang, isStreaming = false, onSaveCodeToFile, onPickElementToChat }) => {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [viewMode, setViewMode] = useState<'code' | 'preview'>('code');
  const [isModalOpen, setIsModalOpen] = useState(false);

  const previewKind = !isStreaming ? detectPreviewableUI(lang, code) : null;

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

  return (
    <div className="my-3 rounded-lg border border-slate-800 bg-[#080D1A] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0B1120] px-3 py-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-mono text-slate-400 truncate">
            {lang || 'code'}
          </span>
          {previewKind && (
            <div className="inline-flex items-center rounded-md border border-slate-700/80 bg-slate-900/90 p-0.5 text-[10.5px]">
              <button
                type="button"
                onClick={() => setViewMode('code')}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors ${
                  viewMode === 'code'
                    ? 'bg-slate-700 text-slate-100'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Code2 className="h-3 w-3" />
                <span>โค้ด</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors ${
                  viewMode === 'preview'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-emerald-300/80 hover:text-emerald-200'
                }`}
              >
                <Eye className="h-3 w-3" />
                <span>พรีวิว UI</span>
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {previewKind && (
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              title="เปิดหน้าต่าง UI Preview Studio เต็มจอ (แก้โค้ดสด + พรีวิวมือถือ/แท็บเล็ต)"
              className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
            >
              <Maximize2 className="h-3 w-3" />
              <span>ขยายเต็มจอ</span>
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
                  <span className="text-emerald-300">ส่งลง Workbench แล้ว</span>
                </>
              ) : (
                <>
                  <FilePlus2 className="h-3 w-3" />
                  <span>สร้างเป็นไฟล์</span>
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
                <span>คัดลอกแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                <span>คัดลอก</span>
              </>
            )}
          </button>
        </div>
      </div>

      {previewKind && viewMode === 'preview' ? (
        <UIPreviewFrame
          code={code}
          kind={previewKind}
          title={`${lang || previewKind.toUpperCase()} Live Preview`}
          sourceFilename={`chat-snippet.${lang || previewKind}`}
          heightClass="h-[420px]"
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
          title={`UI Preview Studio · ${(lang || previewKind).toUpperCase()}`}
          sourceFilename={`chat-snippet.${lang || previewKind}`}
          onSaveToWorkbench={onSaveCodeToFile}
          onPickElementToChat={onPickElementToChat}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </div>
  );
};

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex =
    /(`[^`]+`|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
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
      nodes.push(
        <strong key={keyIdx++} className="font-semibold text-slate-50">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('~~') && token.endsWith('~~')) {
      nodes.push(
        <del key={keyIdx++} className="line-through text-slate-500">
          {token.slice(2, -2)}
        </del>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={keyIdx++} className="italic text-slate-300">
          {token.slice(1, -1)}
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
    nodes.push(text.slice(lastIndex));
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
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-slate-800/35">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 text-slate-300 align-top leading-relaxed">
                      {renderInline(row[cIdx] ?? '')}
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
          {renderInline(text)}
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
              {renderInline(ql)}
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
                    {renderInline(checkboxMatch[2])}
                  </span>
                </li>
              );
            }
            return (
              <li key={idx} style={indentStyle} className="leading-relaxed">
                {renderInline(item.text)}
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
              {renderInline(item)}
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
        {renderInline(paraLines.join('\n'))}
      </p>
    );
  }

  return <div className="break-words">{elements}</div>;
};
