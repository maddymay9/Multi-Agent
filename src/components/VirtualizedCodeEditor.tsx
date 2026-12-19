import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ListTree,
  MessageSquareShare,
  ChevronUp,
  ChevronDown,
  CornerDownRight,
  Pencil,
  Check,
  X,
  Regex,
} from 'lucide-react';
import { ProjectFile, SelectionSnippet } from '../types';
import { buildFileOutline, searchInFile } from '../utils/largeFileEngine';

interface VirtualizedCodeEditorProps {
  file: ProjectFile;
  onUpdateContent: (nextContent: string) => void;
  onSendSelectionToChat: (snippet: SelectionSnippet) => void;
}

const ROW_HEIGHT = 22;
const OVERSCAN = 20;

export const VirtualizedCodeEditor: React.FC<VirtualizedCodeEditorProps> = ({
  file,
  onUpdateContent,
  onSendSelectionToChat,
}) => {
  const lines = useMemo(() => file.content.split('\n'), [file.content]);
  const outline = useMemo(
    () => buildFileOutline(file.filename, file.content, 100),
    [file.filename, file.content]
  );

  const viewportRef = useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(520);

  const [showOutline, setShowOutline] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [useRegex, setUseRegex] = useState(false);
  const [matchIndex, setMatchIndex] = useState(0);
  const [gotoLine, setGotoLine] = useState('');
  const [highlightLine, setHighlightLine] = useState<number | null>(null);

  // Send line range to Chat controls
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(Math.min(80, lines.length));

  // Chunk inline editor (edit any slice safely without lagging DOM)
  const [editingSlice, setEditingSlice] = useState<{
    startLine: number;
    endLine: number;
    text: string;
  } | null>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => setViewportHeight(el.clientHeight || 520);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setRangeStart(1);
    setRangeEnd(Math.min(80, lines.length));
    setEditingSlice(null);
    setHighlightLine(null);
  }, [file.id, lines.length]);

  const matches = useMemo(
    () => (searchQuery.trim() ? searchInFile(file.content, searchQuery, useRegex, 250) : []),
    [file.content, searchQuery, useRegex]
  );

  const matchedLineSet = useMemo(() => new Set(matches.map((m) => m.line)), [matches]);

  const jumpToLine = (lineNo: number) => {
    const clamped = Math.max(1, Math.min(lineNo, lines.length));
    setHighlightLine(clamped);
    setRangeStart(clamped);
    setRangeEnd(Math.min(lines.length, clamped + 80));
    if (viewportRef.current) {
      const targetScroll = Math.max(0, (clamped - 6) * ROW_HEIGHT);
      viewportRef.current.scrollTop = targetScroll;
      setScrollTop(targetScroll);
    }
  };

  useEffect(() => {
    if (matches.length > 0) {
      setMatchIndex(0);
      jumpToLine(matches[0].line);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, useRegex]);

  const navigateMatch = (delta: -1 | 1) => {
    if (matches.length === 0) return;
    const nextIdx = (matchIndex + delta + matches.length) % matches.length;
    setMatchIndex(nextIdx);
    jumpToLine(matches[nextIdx].line);
  };

  const handleGotoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(gotoLine.trim());
    if (Number.isFinite(num) && num >= 1) {
      jumpToLine(Math.floor(num));
    }
  };

  const handleSendRange = () => {
    const s = Math.max(1, Math.min(rangeStart, lines.length));
    const e = Math.max(s, Math.min(rangeEnd, s + 250, lines.length));
    const text = lines.slice(s - 1, e).join('\n');
    onSendSelectionToChat({
      filename: file.filename,
      startLine: s,
      endLine: e,
      text,
    });
  };

  const openChunkEditor = (centerLine: number) => {
    const start = Math.max(1, centerLine - 30);
    const end = Math.min(lines.length, centerLine + 50);
    setEditingSlice({
      startLine: start,
      endLine: end,
      text: lines.slice(start - 1, end).join('\n'),
    });
  };

  const saveChunkEdit = () => {
    if (!editingSlice) return;
    const before = lines.slice(0, editingSlice.startLine - 1);
    const after = lines.slice(editingSlice.endLine);
    const nextContent = [...before, editingSlice.text, ...after].join('\n');
    onUpdateContent(nextContent);
    setEditingSlice(null);
  };

  const totalHeight = lines.length * ROW_HEIGHT;
  const startIdx = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(viewportHeight / ROW_HEIGHT) + OVERSCAN * 2;
  const endIdx = Math.min(lines.length, startIdx + visibleCount);

  return (
    <div className="flex flex-1 flex-col min-h-0 bg-[#080D1A] overflow-hidden">
      {/* Large-File Controls Strip */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-[#0D1424] px-3 py-2 text-xs shrink-0">
        <button
          type="button"
          onClick={() => setShowOutline((p) => !p)}
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
            showOutline
              ? 'border-sky-500/45 bg-sky-500/15 text-sky-200'
              : 'border-slate-700 bg-slate-800/70 text-slate-300'
          }`}
        >
          <ListTree className="h-3.5 w-3.5" />
          <span>สารบัญ ({outline.length})</span>
        </button>

        {/* Search / RegEx */}
        <div className="flex items-center gap-1 rounded-md border border-slate-700 bg-[#0B1120] px-2 py-1 flex-1 min-w-[160px] max-w-[260px]">
          <Search className="h-3.5 w-3.5 text-slate-500 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาในไฟล์ใหญ่..."
            className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setUseRegex((r) => !r)}
            title="สลับโหมด Regular Expression"
            className={`rounded p-0.5 ${
              useRegex ? 'bg-sky-500/25 text-sky-300' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            <Regex className="h-3.5 w-3.5" />
          </button>
          {matches.length > 0 && (
            <div className="flex items-center gap-0.5 pl-1 border-l border-slate-800 text-[10px] font-mono text-sky-300 shrink-0">
              <span>
                {matchIndex + 1}/{matches.length}
              </span>
              <button type="button" onClick={() => navigateMatch(-1)} className="p-0.5 hover:text-white">
                <ChevronUp className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => navigateMatch(1)} className="p-0.5 hover:text-white">
                <ChevronDown className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {/* Go-to-Line */}
        <form onSubmit={handleGotoSubmit} className="flex items-center gap-1">
          <CornerDownRight className="h-3 w-3 text-slate-500" />
          <input
            type="number"
            min={1}
            max={lines.length}
            value={gotoLine}
            onChange={(e) => setGotoLine(e.target.value)}
            placeholder="ไปบรรทัด..."
            className="w-20 rounded-md border border-slate-700 bg-[#0B1120] px-2 py-1 text-[11px] font-mono text-slate-200 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </form>

        {/* Send Line Range to Chat */}
        <div className="flex items-center gap-1 ml-auto">
          <span className="text-[10.5px] text-slate-400 hidden sm:inline">ช่วง L</span>
          <input
            type="number"
            min={1}
            max={lines.length}
            value={rangeStart}
            onChange={(e) => setRangeStart(Number(e.target.value) || 1)}
            className="w-16 rounded border border-slate-700 bg-[#0B1120] px-1.5 py-1 text-[11px] font-mono text-slate-200"
          />
          <span className="text-slate-500">–</span>
          <input
            type="number"
            min={1}
            max={lines.length}
            value={rangeEnd}
            onChange={(e) => setRangeEnd(Number(e.target.value) || 1)}
            className="w-16 rounded border border-slate-700 bg-[#0B1120] px-1.5 py-1 text-[11px] font-mono text-slate-200"
          />
          <button
            type="button"
            onClick={handleSendRange}
            title="ส่งช่วงบรรทัดที่ระบุให้ทีม AI วิเคราะห์หรือวางแผนแก้"
            className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
          >
            <MessageSquareShare className="h-3 w-3" />
            <span>ส่งช่วงนี้เข้าแชท</span>
          </button>
          <button
            type="button"
            onClick={() => openChunkEditor(highlightLine || rangeStart)}
            title="แก้ไขช่วงบรรทัดนี้แบบ Chunk โดยไม่ทำให้เบราว์เซอร์ค้าง"
            className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20 whitespace-nowrap"
          >
            <Pencil className="h-3 w-3" />
            <span className="hidden md:inline">แก้ช่วงนี้</span>
          </button>
        </div>
      </div>

      {/* Inline Chunk Editor Drawer */}
      {editingSlice && (
        <div className="border-b border-amber-500/35 bg-[#0F172A] p-3 space-y-2 shrink-0">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono text-amber-300">
              แก้ไขช่วงบรรทัด L{editingSlice.startLine} – L{editingSlice.endLine} (โหมดปลอดภัยสำหรับไฟล์ใหญ่)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={saveChunkEdit}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400"
              >
                <Check className="h-3 w-3" />
                <span>บันทึกช่วงนี้ลงไฟล์</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingSlice(null)}
                className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
          <textarea
            rows={9}
            value={editingSlice.text}
            onChange={(e) => setEditingSlice({ ...editingSlice, text: e.target.value })}
            spellCheck={false}
            className="w-full rounded-lg border border-slate-700 bg-[#080D1A] p-2.5 font-mono text-xs leading-relaxed text-slate-100 focus:border-amber-400 focus:outline-none"
          />
        </div>
      )}

      {/* Body: Outline Drawer + Virtualized Lines Viewport */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {showOutline && (
          <aside className="w-52 shrink-0 border-r border-slate-800 bg-[#0B1120] overflow-y-auto p-2 space-y-0.5 hidden sm:block">
            <div className="px-2 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">
              สารบัญโครงสร้าง (Outline)
            </div>
            {outline.length === 0 ? (
              <div className="px-2 py-3 text-[11px] text-slate-500">
                ไม่พบหัวข้ออัตโนมัติ — ใช้ช่องค้นหาด้านบนเพื่อกระโดดไปยังบรรทัด
              </div>
            ) : (
              outline.map((entry, idx) => (
                <button
                  key={`${entry.line}-${idx}`}
                  type="button"
                  onClick={() => jumpToLine(entry.line)}
                  className={`flex w-full items-center justify-between gap-1.5 rounded px-2 py-1 text-left text-[11px] transition-colors ${
                    highlightLine === entry.line
                      ? 'bg-sky-500/20 text-sky-200'
                      : 'text-slate-300 hover:bg-slate-800/70'
                  }`}
                >
                  <span className="truncate">{entry.label}</span>
                  <span className="font-mono text-[10px] text-slate-500 shrink-0">
                    L{entry.line}
                  </span>
                </button>
              ))
            )}
          </aside>
        )}

        <div
          ref={viewportRef}
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          className="flex-1 overflow-auto font-mono text-[12.5px]"
        >
          <div style={{ height: `${totalHeight}px`, position: 'relative', minWidth: '100%' }}>
            {lines.slice(startIdx, endIdx).map((lineText, offset) => {
              const lineNo = startIdx + offset + 1;
              const isHighlighted = highlightLine === lineNo;
              const isMatch = matchedLineSet.has(lineNo);
              return (
                <div
                  key={lineNo}
                  onClick={() => {
                    setHighlightLine(lineNo);
                    setRangeStart(lineNo);
                    setRangeEnd(Math.min(lines.length, lineNo + 60));
                  }}
                  style={{
                    position: 'absolute',
                    top: `${(lineNo - 1) * ROW_HEIGHT}px`,
                    left: 0,
                    right: 0,
                    height: `${ROW_HEIGHT}px`,
                    lineHeight: `${ROW_HEIGHT}px`,
                  }}
                  className={`flex items-center whitespace-pre cursor-pointer ${
                    isHighlighted
                      ? 'bg-sky-500/20 text-sky-100'
                      : isMatch
                      ? 'bg-amber-500/15 text-amber-100'
                      : 'text-slate-200 hover:bg-slate-800/35'
                  }`}
                >
                  <span className="w-14 shrink-0 select-none border-r border-slate-800/80 bg-[#0B1120] px-2 text-right text-[11px] text-slate-500 tabular-nums">
                    {lineNo}
                  </span>
                  <span className="pl-3 pr-6">{lineText || ' '}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Large File Status Footer */}
      <div className="flex items-center justify-between border-t border-slate-800 bg-[#0D1424] px-3 py-1.5 text-[11px] text-emerald-300/90 shrink-0">
        <span className="truncate">
          Virtualized Large-File Mode · เรนเดอร์เฉพาะบรรทัดบนจอ (ลื่นไหลแม้หลักแสนบรรทัด)
        </span>
        <span className="font-mono text-slate-400 shrink-0 ml-2">
          {lines.length.toLocaleString()} lines · {(file.content.length / 1024).toFixed(1)} KB
        </span>
      </div>
    </div>
  );
};
