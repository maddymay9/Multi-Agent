import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileCode2,
  FileJson,
  FileText,
  Globe,
  Plus,
  Upload,
  Download,
  Code2,
  Eye,
  GitCompare,
  History,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Braces,
  X,
  MessageSquareShare,
  Save,
  Copy,
  Check,
  Trash2,
  Sliders,
} from 'lucide-react';
import { ProjectFile, SelectionSnippet, WorkbenchViewMode } from '../types';
import { computeLineDiff } from '../utils/diff';
import { detectLanguage, TOKEN_CLASSES, tokenizeLine } from '../utils/syntax';
import { estimateTextTokens, formatTokenCount } from '../utils/tokens';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ArtifactWorkbenchProps {
  files: ProjectFile[];
  activeFileId: string | null;
  contextFileIds?: string[] | null;
  totalContextTokens: number;
  viewMode: WorkbenchViewMode;
  onChangeViewMode: (mode: WorkbenchViewMode) => void;
  onSelectFile: (fileId: string) => void;
  onCreateFile: (filename: string) => void;
  onDeleteFile: (fileId: string) => void;
  onClearAllFiles: () => void;
  onUploadFile: (file: File) => void;
  onUpdateFileContent: (fileId: string, content: string) => void;
  onSaveManualVersion: (fileId: string, summary?: string) => void;
  onRollbackVersion: (fileId: string, versionNumber: number) => void;
  onSendSelectionToChat: (snippet: SelectionSnippet) => void;
  onToggleContextFile: (fileId: string) => void;
  onSetAllContextFiles: (includeAll: boolean) => void;
}

function getFileIcon(filename: string) {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) return <FileJson className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
  if (lower.endsWith('.html') || lower.endsWith('.htm'))
    return <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
  if (lower.endsWith('.md') || lower.endsWith('.txt'))
    return <FileText className="h-3.5 w-3.5 text-sky-400 shrink-0" />;
  return <FileCode2 className="h-3.5 w-3.5 text-violet-400 shrink-0" />;
}

function formatVersionTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const ArtifactWorkbench: React.FC<ArtifactWorkbenchProps> = ({
  files,
  activeFileId,
  contextFileIds,
  totalContextTokens,
  viewMode,
  onChangeViewMode,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onClearAllFiles,
  onUploadFile,
  onUpdateFileContent,
  onSaveManualVersion,
  onRollbackVersion,
  onSendSelectionToChat,
  onToggleContextFile,
  onSetAllContextFiles,
}) => {
  const activeFile = useMemo(
    () => files.find((f) => f.id === activeFileId) || files[0] || null,
    [files, activeFileId]
  );

  const [isCreatingFile, setIsCreatingFile] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [newFilename, setNewFilename] = useState('');
  const [showVersionMenu, setShowVersionMenu] = useState(false);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [diffBaseVersion, setDiffBaseVersion] = useState<number | null>(null);
  const [jsonStatus, setJsonStatus] = useState<{
    type: 'ok' | 'error';
    message: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Selection-to-Chat floating toolbar state
  const [selectionState, setSelectionState] = useState<{
    snippet: SelectionSnippet;
    x: number;
    y: number;
  } | null>(null);

  const editorContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightPreRef = useRef<HTMLPreElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const versionMenuRef = useRef<HTMLDivElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);

  const isFileInContext = (fileId: string) =>
    contextFileIds === null || contextFileIds === undefined
      ? true
      : contextFileIds.includes(fileId);

  const selectedContextCount = files.filter((f) => isFileInContext(f.id)).length;

  // Clear transient states when active file switches
  useEffect(() => {
    setJsonStatus(null);
    setSelectionState(null);
    setShowVersionMenu(false);
    setDiffBaseVersion(null);
  }, [activeFile?.id]);

  // Close dropdowns on outside click
  useEffect(() => {
    if (!showVersionMenu && !showContextMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        showVersionMenu &&
        versionMenuRef.current &&
        !versionMenuRef.current.contains(e.target as Node)
      ) {
        setShowVersionMenu(false);
      }
      if (
        showContextMenu &&
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target as Node)
      ) {
        setShowContextMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showVersionMenu, showContextMenu]);

  const latestVersion = activeFile
    ? activeFile.versions[activeFile.versions.length - 1]
    : null;

  const hasUnsavedManualChanges = Boolean(
    activeFile && latestVersion && activeFile.content !== latestVersion.content
  );

  const isJsonFile = Boolean(
    activeFile && activeFile.filename.toLowerCase().endsWith('.json')
  );
  const isHtmlFile = Boolean(
    activeFile &&
      (activeFile.filename.toLowerCase().endsWith('.html') ||
        activeFile.filename.toLowerCase().endsWith('.htm'))
  );
  const isMarkdownFile = Boolean(
    activeFile &&
      (activeFile.filename.toLowerCase().endsWith('.md') ||
        activeFile.filename.toLowerCase().endsWith('.markdown'))
  );

  // Compute lines and tokens for Code Editor
  const editorLines = useMemo(() => {
    if (!activeFile) return [];
    const lang = detectLanguage(activeFile.filename);
    return activeFile.content.split('\n').map((line) => tokenizeLine(line, lang));
  }, [activeFile]);

  // Compute Diff
  const diffComparison = useMemo(() => {
    if (!activeFile) return null;
    const versions = activeFile.versions;
    if (versions.length === 0) return null;

    // Default base: if user has unsaved manual edits, compare against latest saved version;
    // otherwise compare against previous version (v_{n-1}) vs latest version (v_n)
    let baseVerObj =
      diffBaseVersion !== null
        ? versions.find((v) => v.version === diffBaseVersion) || versions[0]
        : hasUnsavedManualChanges
        ? versions[versions.length - 1]
        : versions.length >= 2
        ? versions[versions.length - 2]
        : versions[0];

    const oldText = baseVerObj.content;
    const newText = activeFile.content;
    const diff = computeLineDiff(oldText, newText);
    return {
      baseVersion: baseVerObj.version,
      baseSummary: baseVerObj.summary,
      diff,
    };
  }, [activeFile, diffBaseVersion, hasUnsavedManualChanges]);

  const handleEditorScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (highlightPreRef.current) {
      highlightPreRef.current.scrollTop = ta.scrollTop;
      highlightPreRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const updateSelectionPopup = (clientX?: number, clientY?: number) => {
    const ta = textareaRef.current;
    const container = editorContainerRef.current;
    if (!ta || !container || !activeFile) {
      setSelectionState(null);
      return;
    }

    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    if (start === end) {
      setSelectionState(null);
      return;
    }

    const selectedText = ta.value.slice(start, end);
    if (!selectedText.trim()) {
      setSelectionState(null);
      return;
    }

    const startLine = ta.value.slice(0, start).split('\n').length;
    const endLine = ta.value.slice(0, end).split('\n').length;
    const rect = container.getBoundingClientRect();

    let x = rect.width / 2;
    let y = 16;
    if (typeof clientX === 'number' && typeof clientY === 'number') {
      x = Math.min(Math.max(clientX - rect.left, 110), rect.width - 110);
      y = Math.min(Math.max(clientY - rect.top - 44, 10), rect.height - 48);
    }

    setSelectionState({
      snippet: {
        filename: activeFile.filename,
        startLine,
        endLine,
        text: selectedText,
      },
      x,
      y,
    });
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab' && activeFile) {
      e.preventDefault();
      const ta = e.currentTarget;
      const start = ta.selectionStart;
      const end = ta.selectionEnd;
      const nextValue =
        activeFile.content.slice(0, start) + '  ' + activeFile.content.slice(end);
      onUpdateFileContent(activeFile.id, nextValue);
      requestAnimationFrame(() => {
        ta.selectionStart = ta.selectionEnd = start + 2;
      });
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFilename.trim();
    if (!trimmed) return;
    onCreateFile(trimmed);
    setNewFilename('');
    setIsCreatingFile(false);
  };

  const handleUploadPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  };

  const handleDownloadActiveFile = () => {
    if (!activeFile) return;
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = activeFile.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleValidateAndFormatJson = () => {
    if (!activeFile) return;
    try {
      const parsed = JSON.parse(activeFile.content);
      const formatted = JSON.stringify(parsed, null, 2);
      onUpdateFileContent(activeFile.id, formatted);
      setJsonStatus({
        type: 'ok',
        message: 'Valid JSON · จัดรูปแบบ (2-space indent) เรียบร้อย พร้อมดาวน์โหลด',
      });
    } catch (err) {
      setJsonStatus({
        type: 'error',
        message: `JSON ไม่ถูกต้อง: ${err instanceof Error ? err.message : 'Syntax Error'}`,
      });
    }
  };

  const handleCopyContent = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <section className="flex h-full flex-col bg-[#0B1120] lg:border-l border-slate-800/90 min-w-0 overflow-hidden">
      {/* File Tabs & File Operations Strip */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0D1424] px-2.5 h-13 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto min-w-0 py-1">
          {files.map((file) => {
            const isActive = activeFile?.id === file.id;
            const latest = file.versions[file.versions.length - 1];
            const isDirty = latest && file.content !== latest.content;
            return (
              <div
                key={file.id}
                className={`group flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors shrink-0 ${
                  isActive
                    ? 'border-slate-700 bg-[#162033] text-slate-100'
                    : 'border-transparent bg-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectFile(file.id)}
                  className="flex items-center gap-1.5 focus-visible:outline-none whitespace-nowrap"
                >
                  {getFileIcon(file.filename)}
                  <span className="font-mono max-w-[140px] truncate">{file.filename}</span>
                  {isDirty && (
                    <span
                      title="มีการแก้ไขด้วยมือที่ยังไม่บันทึกเวอร์ชัน"
                      className="text-amber-400 text-[10px] font-bold"
                    >
                      *
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFile(file.id)}
                  title={`ลบไฟล์ ${file.filename}`}
                  aria-label={`ลบไฟล์ ${file.filename}`}
                  className="ml-0.5 rounded p-0.5 text-slate-500 opacity-75 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-slate-700 hover:text-rose-300 transition-all"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* File Actions: New, Upload, Download, Delete All */}
        <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setIsCreatingFile((prev) => !prev);
              setConfirmClearAll(false);
            }}
            title="สร้างไฟล์ใหม่"
            aria-label="สร้างไฟล์ใหม่"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-sky-300 transition-colors"
          >
            <Plus className="h-4 w-4" />
          </button>

          <input
            ref={uploadInputRef}
            type="file"
            accept=".txt,.md,.json,.js,.html,.py"
            onChange={handleUploadPicked}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            title="อัปโหลดไฟล์ (.txt, .md, .json, .js, .html, .py)"
            aria-label="อัปโหลดไฟล์"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
          >
            <Upload className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleDownloadActiveFile}
            disabled={!activeFile}
            title="ดาวน์โหลดไฟล์นี้"
            aria-label="ดาวน์โหลดไฟล์นี้"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-emerald-300 disabled:opacity-35 transition-colors"
          >
            <Download className="h-4 w-4" />
          </button>

          {files.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setConfirmClearAll((prev) => !prev);
                setIsCreatingFile(false);
              }}
              title="ลบไฟล์ทั้งหมดในโปรเจคนี้"
              aria-label="ลบไฟล์ทั้งหมด"
              className="rounded-md p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Confirm Clear All Files Bar */}
      {confirmClearAll && files.length > 0 && (
        <div className="flex items-center justify-between gap-2 border-b border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs shrink-0">
          <span className="text-rose-200">
            ลบไฟล์ทั้งหมด {files.length} ไฟล์ออกจาก Workbench?
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClearAllFiles();
                setConfirmClearAll(false);
              }}
              className="rounded-md bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-400 whitespace-nowrap"
            >
              ลบทั้งหมด
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearAll(false)}
              className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:text-white whitespace-nowrap"
            >
              ยกเลิก
            </button>
          </div>
        </div>
      )}

      {/* Inline New File Bar */}
      {isCreatingFile && (
        <form
          onSubmit={handleCreateSubmit}
          className="flex items-center gap-2 border-b border-slate-800 bg-[#111A2E] px-3.5 py-2 shrink-0"
        >
          <input
            type="text"
            value={newFilename}
            onChange={(e) => setNewFilename(e.target.value)}
            placeholder="ชื่อไฟล์ใหม่ เช่น dialogue.json, prototype.html, notes.md"
            autoFocus
            className="flex-1 rounded-md border border-slate-700 bg-[#0B1120] px-2.5 py-1 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-md bg-sky-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-sky-400 whitespace-nowrap"
          >
            สร้างไฟล์
          </button>
          <button
            type="button"
            onClick={() => {
              setIsCreatingFile(false);
              setNewFilename('');
            }}
            className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:text-slate-200 whitespace-nowrap"
          >
            ยกเลิก
          </button>
        </form>
      )}

      {/* Workbench Secondary Toolbar: View Toggle, Version History, JSON Validator */}
      {activeFile && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0F172A]/85 px-3.5 py-2 shrink-0">
          {/* Segmented View Toggle */}
          <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#0B1120] p-0.5">
            <button
              type="button"
              onClick={() => onChangeViewMode('code')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2 sm:px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'code'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Code<span className="hidden sm:inline"> / Edit</span></span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('preview')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2 sm:px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'preview'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Preview</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('diff')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2 sm:px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'diff'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>Diff<span className="hidden sm:inline"> View</span></span>
            </button>
          </div>

          {/* Right Utilities: JSON Validate, Manual Save Version, Version History Dropdown */}
          <div className="flex items-center gap-1.5">
            {isJsonFile && (
              <button
                type="button"
                onClick={handleValidateAndFormatJson}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 sm:px-2.5 py-1 text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
              >
                <Braces className="h-3.5 w-3.5" />
                <span><span className="hidden sm:inline">Validate & </span>Format JSON</span>
              </button>
            )}

            {hasUnsavedManualChanges && (
              <button
                type="button"
                onClick={() => onSaveManualVersion(activeFile.id, 'บันทึกการแก้ไขด้วยมือ')}
                title="บันทึกการแก้ไขด้วยมือเป็นเวอร์ชันใหม่"
                className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>บันทึก v{(latestVersion?.version ?? 0) + 1}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyContent}
              title="คัดลอกเนื้อหาทั้งไฟล์"
              className="rounded-md border border-slate-800 bg-[#0B1120] p-1.5 text-slate-400 hover:border-slate-700 hover:text-slate-200 transition-colors"
            >
              {copiedCode ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Smart Context File Selector & Token Meter */}
            <div className="relative" ref={contextMenuRef}>
              <button
                type="button"
                onClick={() => setShowContextMenu((prev) => !prev)}
                title="เลือกไฟล์ที่จะส่งให้ AI อ่านในรอบถัดไป และดูขนาด Token โดยประมาณ"
                className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-mono transition-colors whitespace-nowrap ${
                  selectedContextCount === 0 && files.length > 0
                    ? 'border-slate-700 bg-slate-900 text-slate-400'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                }`}
              >
                <Sliders className="h-3 w-3 shrink-0" />
                <span>
                  {selectedContextCount}/{files.length}
                </span>
                <span className="hidden sm:inline text-[11px] opacity-80">
                  · ~{formatTokenCount(totalContextTokens)} tok
                </span>
              </button>

              {showContextMenu && (
                <div className="absolute right-0 top-full mt-1.5 z-30 w-72 sm:w-80 max-w-[calc(100vw-24px)] rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
                    <div>
                      <div className="text-xs font-semibold text-slate-200">
                        ไฟล์ที่ส่งเข้า AI Context
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        บริบทรวมทั้งหมด ~{formatTokenCount(totalContextTokens)} tokens
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => onSetAllContextFiles(true)}
                        className="text-sky-400 hover:text-sky-300"
                      >
                        ทั้งหมด
                      </button>
                      <span className="text-slate-600">|</span>
                      <button
                        type="button"
                        onClick={() => onSetAllContextFiles(false)}
                        className="text-slate-400 hover:text-slate-200"
                      >
                        ไม่ส่ง
                      </button>
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/80">
                    {files.map((file) => {
                      const checked = isFileInContext(file.id);
                      const fileToks = estimateTextTokens(file.content);
                      return (
                        <label
                          key={file.id}
                          className="flex items-center justify-between gap-2 px-3.5 py-2 hover:bg-slate-800/45 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleContextFile(file.id)}
                              className="h-3.5 w-3.5 accent-emerald-500 cursor-pointer shrink-0"
                            />
                            {getFileIcon(file.filename)}
                            <span
                              className={`font-mono text-xs truncate ${
                                checked ? 'text-slate-100' : 'text-slate-500 line-through'
                              }`}
                            >
                              {file.filename}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                            ~{formatTokenCount(fileToks)} tok
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Version History Dropdown */}
            <div className="relative" ref={versionMenuRef}>
              <button
                type="button"
                onClick={() => setShowVersionMenu((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/90 bg-slate-800/70 px-2.5 py-1 text-xs font-mono text-slate-200 hover:border-slate-600 transition-colors whitespace-nowrap"
              >
                <History className="h-3.5 w-3.5 text-sky-400" />
                <span>v{latestVersion?.version ?? 1}</span>
              </button>

              {showVersionMenu && (
                <div className="absolute right-0 top-full mt-1.5 z-30 w-72 sm:w-80 max-w-[calc(100vw-24px)] rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-slate-200">
                      ประวัติเวอร์ชัน ({activeFile.versions.length})
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 truncate max-w-[140px]">
                      {activeFile.filename}
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
                    {[...activeFile.versions].reverse().map((ver) => {
                      const isCurrent =
                        ver.version === latestVersion?.version && !hasUnsavedManualChanges;
                      return (
                        <div
                          key={ver.version}
                          className="px-3.5 py-2.5 hover:bg-slate-800/45 transition-colors space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono text-xs font-semibold text-sky-300">
                                v{ver.version}
                              </span>
                              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                                {formatVersionTime(ver.timestamp)}
                              </span>
                              {isCurrent && (
                                <span className="text-[11px] text-emerald-400 font-medium">
                                  · ปัจจุบัน
                                </span>
                              )}
                            </div>

                            {!isCurrent && (
                              <button
                                type="button"
                                onClick={() => {
                                  onRollbackVersion(activeFile.id, ver.version);
                                  setShowVersionMenu(false);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Rollback</span>
                              </button>
                            )}
                          </div>
                          <div className="text-xs text-slate-300 leading-snug">
                            {ver.summary}
                          </div>
                          <div className="text-[11px] text-slate-500">โดย {ver.author}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* JSON Validation Banner */}
      {jsonStatus && (
        <div
          className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 text-xs shrink-0 ${
            jsonStatus.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {jsonStatus.type === 'ok' ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
            )}
            <span className="truncate">{jsonStatus.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setJsonStatus(null)}
            className="p-0.5 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Main Artifact Body */}
      {!activeFile ? (
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <FileCode2 className="h-9 w-9 text-slate-600 mb-3" />
          <p className="text-sm font-medium text-slate-300">ยังไม่มีไฟล์ในโปรเจคนี้</p>
          <p className="mt-1 text-xs text-slate-500 max-w-xs">
            สร้างไฟล์ใหม่ อัปโหลดไฟล์ หรือสั่งให้ทีม AI สร้าง Artifact ให้จากช่องแชท
          </p>
          <button
            type="button"
            onClick={() => setIsCreatingFile(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>สร้างไฟล์แรก</span>
          </button>
        </div>
      ) : viewMode === 'code' ? (
        /* CODE / EDIT MODE */
        <div
          ref={editorContainerRef}
          className="relative flex flex-1 min-h-0 overflow-hidden bg-[#080D1A]"
        >
          {/* Line Number Gutter */}
          <div
            ref={gutterRef}
            aria-hidden="true"
            className="w-12 shrink-0 overflow-hidden border-r border-slate-800/80 bg-[#0B1120] py-3.5 pr-3 text-right font-mono text-[12px] leading-[21px] text-slate-600 select-none tabular-nums"
          >
            {editorLines.map((_, idx) => (
              <div key={idx}>{idx + 1}</div>
            ))}
          </div>

          {/* Synchronized Syntax Highlight Layer + Transparent Editable Textarea */}
          <div className="relative flex-1 min-w-0 overflow-hidden">
            <pre
              ref={highlightPreRef}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 m-0 overflow-hidden p-3.5 font-mono text-[13px] leading-[21px] whitespace-pre"
            >
              {editorLines.map((tokens, lineIdx) => (
                <div key={lineIdx} className="min-h-[21px]">
                  {tokens.map((tok, tIdx) => (
                    <span key={tIdx} className={TOKEN_CLASSES[tok.type]}>
                      {tok.value}
                    </span>
                  ))}
                  {tokens.length === 1 && tokens[0].value === '' ? '\n' : null}
                </div>
              ))}
            </pre>

            <textarea
              ref={textareaRef}
              value={activeFile.content}
              onChange={(e) => {
                onUpdateFileContent(activeFile.id, e.target.value);
                setJsonStatus(null);
              }}
              onScroll={handleEditorScroll}
              onMouseUp={(e) => updateSelectionPopup(e.clientX, e.clientY)}
              onTouchEnd={() => setTimeout(() => updateSelectionPopup(), 60)}
              onSelect={() => updateSelectionPopup()}
              onKeyUp={() => updateSelectionPopup()}
              onKeyDown={handleEditorKeyDown}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              wrap="off"
              aria-label={`แก้ไขไฟล์ ${activeFile.filename}`}
              className="relative z-10 h-full w-full resize-none bg-transparent p-3.5 font-mono text-[13px] leading-[21px] text-transparent caret-sky-400 selection:bg-sky-500/35 focus:outline-none whitespace-pre overflow-auto"
            />
          </div>

          {/* Selection-to-Chat Floating Action Button */}
          {selectionState && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onSendSelectionToChat(selectionState.snippet);
                setSelectionState(null);
              }}
              style={{
                left: `${selectionState.x}px`,
                top: `${selectionState.y}px`,
                transform: 'translateX(-50%)',
              }}
              className="absolute z-30 inline-flex items-center gap-1.5 rounded-lg border border-sky-400/50 bg-[#0F172A]/95 px-3 py-1.5 text-xs font-medium text-sky-200 shadow-xl hover:bg-sky-500 hover:text-slate-950 transition-colors whitespace-nowrap"
            >
              <MessageSquareShare className="h-3.5 w-3.5" />
              <span>ส่งให้ทีมดู/แก้ท่อนนี้</span>
            </button>
          )}
        </div>
      ) : viewMode === 'preview' ? (
        /* PREVIEW MODE */
        <div className="flex-1 min-h-0 overflow-auto bg-[#0B1120]">
          {isHtmlFile ? (
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-slate-800 bg-[#0D1424] px-4 py-1.5 text-[11px] text-slate-400">
                <span>Sandboxed HTML Preview · {activeFile.filename}</span>
                <span className="font-mono text-slate-500">iframe sandbox</span>
              </div>
              <iframe
                title={`Preview ${activeFile.filename}`}
                sandbox="allow-scripts"
                srcDoc={activeFile.content}
                className="flex-1 w-full bg-white border-0"
              />
            </div>
          ) : isMarkdownFile ? (
            <div className="mx-auto max-w-3xl p-6">
              <MarkdownRenderer content={activeFile.content} />
            </div>
          ) : (
            <div className="p-5">
              <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
                <span>
                  {isJsonFile ? 'JSON Document Preview' : `Code Preview · ${activeFile.filename}`}
                </span>
                <span className="font-mono tabular-nums text-slate-500">
                  {activeFile.content.split('\n').length} lines ·{' '}
                  {new Blob([activeFile.content]).size} bytes
                </span>
              </div>
              <pre className="rounded-xl border border-slate-800 bg-[#080D1A] p-4 font-mono text-[13px] leading-relaxed overflow-x-auto">
                {editorLines.map((tokens, lineIdx) => (
                  <div key={lineIdx} className="min-h-[21px]">
                    {tokens.map((tok, tIdx) => (
                      <span key={tIdx} className={TOKEN_CLASSES[tok.type]}>
                        {tok.value}
                      </span>
                    ))}
                  </div>
                ))}
              </pre>
            </div>
          )}
        </div>
      ) : (
        /* DIFF VIEW MODE */
        <div className="flex flex-1 flex-col min-h-0 overflow-hidden bg-[#080D1A]">
          {/* Diff Comparison Selector Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0D1424] px-4 py-2 text-xs shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-slate-400">เทียบจาก:</span>
              <select
                value={diffComparison?.baseVersion ?? 1}
                onChange={(e) => setDiffBaseVersion(Number(e.target.value))}
                className="rounded-md border border-slate-700 bg-[#0B1120] px-2 py-1 font-mono text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
              >
                {activeFile.versions.map((ver) => (
                  <option key={ver.version} value={ver.version} className="bg-[#0F172A]">
                    v{ver.version} — {ver.summary.slice(0, 32)}
                  </option>
                ))}
              </select>
              <span className="text-slate-500">→</span>
              <span className="font-mono text-sky-300">
                {hasUnsavedManualChanges
                  ? 'ฉบับกำลังแก้ปัจจุบัน'
                  : `v${latestVersion?.version ?? 1} (ล่าสุด)`}
              </span>
            </div>

            {diffComparison && (
              <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
                <span className="text-emerald-400">+{diffComparison.diff.addedCount}</span>
                <span className="text-rose-400">-{diffComparison.diff.removedCount}</span>
              </div>
            )}
          </div>

          {/* Diff Lines */}
          {diffComparison &&
          diffComparison.diff.addedCount === 0 &&
          diffComparison.diff.removedCount === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <GitCompare className="h-8 w-8 text-slate-600 mb-2.5" />
              <p className="text-sm font-medium text-slate-300">ไม่พบความแตกต่างระหว่างสองเวอร์ชันนี้</p>
              <p className="mt-1 text-xs text-slate-500 max-w-sm">
                เมื่อคุณแก้ไขไฟล์ด้วยมือหรือให้ทีม AI ส่ง patch / overwrite ระบบจะแสดงแถบสีแดงและสีเขียวเปรียบเทียบทีละบรรทัดที่นี่
              </p>
            </div>
          ) : (
            <div className="flex-1 overflow-auto font-mono text-[12.5px] leading-[21px]">
              {diffComparison?.diff.lines.map((line, idx) => (
                <div
                  key={idx}
                  className={`flex min-w-max ${
                    line.type === 'added'
                      ? 'bg-emerald-500/15 text-emerald-200'
                      : line.type === 'removed'
                      ? 'bg-rose-500/15 text-rose-200'
                      : 'text-slate-300'
                  }`}
                >
                  <span className="w-10 shrink-0 select-none border-r border-slate-800/70 px-2 text-right text-slate-600 tabular-nums">
                    {line.oldLineNo ?? ''}
                  </span>
                  <span className="w-10 shrink-0 select-none border-r border-slate-800/70 px-2 text-right text-slate-600 tabular-nums">
                    {line.newLineNo ?? ''}
                  </span>
                  <span
                    className={`w-6 shrink-0 select-none text-center font-semibold ${
                      line.type === 'added'
                        ? 'text-emerald-400'
                        : line.type === 'removed'
                        ? 'text-rose-400'
                        : 'text-slate-600'
                    }`}
                  >
                    {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                  </span>
                  <span className="pr-4 whitespace-pre">{line.text}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Minimal Quiet Footer Hint inside Code mode */}
      {activeFile && viewMode === 'code' && (
        <div className="flex items-center justify-between border-t border-slate-800/80 bg-[#0D1424] px-3.5 py-1.5 text-[11px] text-slate-500 shrink-0">
          <span className="truncate">
            ลากคลุมข้อความในไฟล์เพื่อส่งให้ทีมดูหรือแก้ไขเฉพาะท่อน
          </span>
          <span className="font-mono tabular-nums whitespace-nowrap ml-3">
            {activeFile.content.split('\n').length} บรรทัด · v{latestVersion?.version ?? 1}
          </span>
        </div>
      )}
    </section>
  );
};
