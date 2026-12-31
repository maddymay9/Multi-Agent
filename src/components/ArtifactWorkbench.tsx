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
  EyeOff,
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
  Folder,
  FolderOpen,
  FolderTree,
  Archive,
  Gauge,
  ChevronRight,
  ChevronDown,
  MessageSquare,
  Users2,
  CopyPlus,
  Share2,
  ListChecks,
  MoreHorizontal,
  Regex,
  IdCard,
  Image as ImageIcon,
  Printer,
  Loader2,
  LayoutGrid,
  BookOpen,
  FolderGit2,
  ScanText,
} from 'lucide-react';
import { FileAiReadMode, ProjectFile, SelectionSnippet, WorkbenchViewMode } from '../types';
import { applySelectedHunks, computeDiffHunks } from '../utils/diff';
import { detectLanguage, TOKEN_CLASSES, tokenizeLine } from '../utils/syntax';
import { estimateTextTokens, formatTokenCount } from '../utils/tokens';
import { isEditorVirtualFile, isLargeFile, shouldSendFileAsOutline } from '../utils/largeFileEngine';
import { downloadProjectAsZip } from '../utils/exporters';
import {
  buildStyledDocumentHtml,
  exportHtmlToPdf,
  exportHtmlToPng,
  exportMarkdownToPdf,
  exportRawFile,
  exportSvgToPdf,
  exportSvgToPng,
  exportToDocx,
  markdownToBodyHtml,
  printDocumentViaHiddenIframe,
} from '../utils/artifactExporter';
import { MarkdownRenderer } from './MarkdownRenderer';
import { MermaidBlock } from './MermaidBlock';
import { VirtualizedCodeEditor } from './VirtualizedCodeEditor';
import {
  buildSandboxedSrcDoc,
  detectPreviewableUIByFilename,
  findLinkedHtmlEntryForAsset,
} from '../utils/uiPreviewBuilder';
import { UIPreviewFrame } from './UIPreviewFrame';
import { UIPreviewModal } from './UIPreviewModal';
import { CrossChatDiffModal } from './CrossChatDiffModal';
import { BookExportModal } from './BookExportModal';
import { VisualGalleryShelf } from './VisualGalleryShelf';
import { BinaryMediaPreview } from './BinaryMediaPreview';
import {
  isBinaryImageFilename,
  isBinaryImageProjectFile,
  isLegacyCorruptedBinaryFile,
  isPdfFilename,
  isPdfProjectFile,
} from '../utils/binaryFileProcessor';

export type FileScopeTarget = 'chat' | 'shared';

interface ArtifactWorkbenchProps {
  /** Files visible in the current chat session (chat-scoped + team-shared) */
  files: ProjectFile[];
  /** Files scoped to OTHER chat sessions in this same team (shown cleanly in a collapsible section) */
  otherChatFiles?: Array<{ file: ProjectFile; sessionTitle: string }>;
  activeSessionId: string;
  activeSessionTitle: string;
  activeFileId: string | null;
  contextFileIds?: string[] | null;
  totalContextTokens: number;
  viewMode: WorkbenchViewMode;
  teamName?: string;
  defaultFileScope?: FileScopeTarget;
  onChangeViewMode: (mode: WorkbenchViewMode) => void;
  onSelectFile: (fileId: string) => void;
  onCreateFile: (filename: string, scope?: FileScopeTarget) => void;
  onDeleteFile: (fileId: string) => void;
  onClearAllFiles: (scope?: 'chat' | 'all-visible') => void;
  onUploadFile: (file: File, scope?: FileScopeTarget) => void;
  onUpdateFileContent: (fileId: string, content: string) => void;
  onSaveManualVersion: (fileId: string, summary?: string, overrideContent?: string) => void;
  onRollbackVersion: (fileId: string, versionNumber: number) => void;
  onChangeFileScope?: (fileId: string, targetScope: FileScopeTarget) => void;
  onCopyFileToCurrentChat?: (fileId: string) => void;
  onSendSelectionToChat: (snippet: SelectionSnippet, instruction?: string) => void;
  onToggleContextFile: (fileId: string) => void;
  onSetAllContextFiles: (includeAll: boolean) => void;
  onChangeFileAiReadMode?: (fileId: string, mode: FileAiReadMode) => void;
  onOpenRegexTester?: () => void;
  onOpenCardStudio?: () => void;
  onOpenGitHubStudio?: () => void;
  onOpenImageToNotes?: (mode?: 'local-ocr' | 'vision-ai') => void;
}

function getFileIcon(filename: string) {
  const lower = filename.toLowerCase();
  if (isBinaryImageFilename(filename))
    return <ImageIcon className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
  if (isPdfFilename(filename))
    return <FileText className="h-3.5 w-3.5 text-rose-400 shrink-0" />;
  if (lower.endsWith('.svg'))
    return <ImageIcon className="h-3.5 w-3.5 text-pink-400 shrink-0" />;
  if (lower.endsWith('.json')) return <FileJson className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
  if (lower.endsWith('.html') || lower.endsWith('.htm'))
    return <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
  if (lower.endsWith('.md') || lower.endsWith('.txt') || lower.endsWith('.mmd'))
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

interface FolderNode {
  name: string;
  path: string;
  folders: Map<string, FolderNode>;
  files: ProjectFile[];
}

function buildVirtualFolderTree(files: ProjectFile[]): FolderNode {
  const root: FolderNode = { name: '', path: '', folders: new Map(), files: [] };
  for (const f of files) {
    const clean = f.filename.replace(/^\/+/, '');
    const parts = clean.split('/').filter(Boolean);
    if (parts.length <= 1) {
      root.files.push(f);
      continue;
    }
    let current = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      const nextPath = current.path ? `${current.path}/${seg}` : seg;
      let child = current.folders.get(seg);
      if (!child) {
        child = { name: seg, path: nextPath, folders: new Map(), files: [] };
        current.folders.set(seg, child);
      }
      current = child;
    }
    current.files.push(f);
  }
  return root;
}

export const ArtifactWorkbench: React.FC<ArtifactWorkbenchProps> = ({
  files,
  otherChatFiles = [],
  activeSessionId,
  activeSessionTitle,
  activeFileId,
  contextFileIds,
  totalContextTokens,
  viewMode,
  teamName = 'project',
  defaultFileScope = 'chat',
  onChangeViewMode,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onClearAllFiles,
  onUploadFile,
  onUpdateFileContent,
  onSaveManualVersion,
  onRollbackVersion,
  onChangeFileScope,
  onCopyFileToCurrentChat,
  onSendSelectionToChat,
  onToggleContextFile,
  onSetAllContextFiles,
  onChangeFileAiReadMode,
  onOpenRegexTester,
  onOpenCardStudio,
  onOpenGitHubStudio,
  onOpenImageToNotes,
}) => {
  const [scopeFilter, setScopeFilter] = useState<'all' | 'chat' | 'shared'>('all');
  const [createScope, setCreateScope] = useState<FileScopeTarget>(defaultFileScope);
  const [showOtherChatsGroup, setShowOtherChatsGroup] = useState(false);
  const [crossChatDiffSource, setCrossChatDiffSource] = useState<{
    file: ProjectFile;
    sessionTitle: string;
  } | null>(null);

  useEffect(() => {
    setCreateScope(defaultFileScope);
  }, [defaultFileScope]);

  const chatScopedFiles = useMemo(
    () => files.filter((f) => f.sessionId === activeSessionId),
    [files, activeSessionId]
  );
  const sharedTeamFiles = useMemo(
    () => files.filter((f) => !f.sessionId),
    [files]
  );

  const displayedFiles = useMemo(() => {
    if (scopeFilter === 'chat') return chatScopedFiles;
    if (scopeFilter === 'shared') return sharedTeamFiles;
    return files;
  }, [scopeFilter, chatScopedFiles, sharedTeamFiles, files]);

  const activeFile = useMemo(
    () =>
      files.find((f) => f.id === activeFileId) ||
      displayedFiles[0] ||
      files[0] ||
      null,
    [files, displayedFiles, activeFileId]
  );

  const [showFolderTree, setShowFolderTree] = useState(false);
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [virtualEditorPref, setVirtualEditorPref] = useState<'auto' | 'on' | 'off'>(() => {
    try {
      const saved = window.localStorage.getItem('ma_studio_virtual_editor_mode_v1');
      if (saved === 'on' || saved === 'off' || saved === 'auto') return saved;
    } catch {
      // ignore storage errors
    }
    return 'auto';
  });

  const updateVirtualEditorPref = (next: 'auto' | 'on' | 'off') => {
    setVirtualEditorPref(next);
    try {
      window.localStorage.setItem('ma_studio_virtual_editor_mode_v1', next);
    } catch {
      // ignore storage errors
    }
  };

  const [isCreatingFile, setIsCreatingFile] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [newFilename, setNewFilename] = useState('');
  const [showVersionMenu, setShowVersionMenu] = useState(false);
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [showFileActionsMenu, setShowFileActionsMenu] = useState(false);
  const [diffBaseVersion, setDiffBaseVersion] = useState<number | null>(null);
  const [diffDisplayMode, setDiffDisplayMode] = useState<'unified' | 'hunks'>('unified');
  const [keptHunkIds, setKeptHunkIds] = useState<Set<string>>(new Set());
  const [hunkSavedToast, setHunkSavedToast] = useState(false);
  const [jsonStatus, setJsonStatus] = useState<{
    type: 'ok' | 'error';
    message: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isUiPreviewModalOpen, setIsUiPreviewModalOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState<'pdf' | 'png' | 'docx' | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);
  const [isBookExportOpen, setIsBookExportOpen] = useState(false);
  const [bookExportInitialIds, setBookExportInitialIds] = useState<string[] | undefined>(undefined);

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
  const fileActionsMenuRef = useRef<HTMLDivElement>(null);

  const chatFolderTree = useMemo(
    () => buildVirtualFolderTree(chatScopedFiles),
    [chatScopedFiles]
  );
  const sharedFolderTree = useMemo(
    () => buildVirtualFolderTree(sharedTeamFiles),
    [sharedTeamFiles]
  );
  const hasAnyFolders =
    chatFolderTree.folders.size > 0 || sharedFolderTree.folders.size > 0;

  // Auto-open folder tree if project actually uses subfolders
  useEffect(() => {
    if (hasAnyFolders) {
      setShowFolderTree(true);
    }
  }, [hasAnyFolders]);

  const isFileInContext = (fileId: string) =>
    contextFileIds === null || contextFileIds === undefined
      ? true
      : contextFileIds.includes(fileId);

  const selectedContextCount = files.filter((f) => isFileInContext(f.id)).length;

  useEffect(() => {
    setJsonStatus(null);
    setSelectionState(null);
    setShowVersionMenu(false);
    setDiffBaseVersion(null);
    setHunkSavedToast(false);
  }, [activeFile?.id]);

  useEffect(() => {
    if (!showVersionMenu && !showContextMenu && !showFileActionsMenu) return;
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
      if (
        showFileActionsMenu &&
        fileActionsMenuRef.current &&
        !fileActionsMenuRef.current.contains(e.target as Node)
      ) {
        setShowFileActionsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showVersionMenu, showContextMenu, showFileActionsMenu]);

  const latestVersion = activeFile
    ? activeFile.versions[activeFile.versions.length - 1]
    : null;

  const hasUnsavedManualChanges = Boolean(
    activeFile && latestVersion && activeFile.content !== latestVersion.content
  );

  const activeIsLarge = Boolean(activeFile && isLargeFile(activeFile.content));
  const activeNeedsVirtualEditor = Boolean(
    activeFile && isEditorVirtualFile(activeFile.content)
  );
  const useVirtualizedEditor =
    virtualEditorPref === 'on'
      ? true
      : virtualEditorPref === 'off'
      ? false
      : activeNeedsVirtualEditor;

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
  const isMermaidFile = Boolean(
    activeFile &&
      (activeFile.filename.toLowerCase().endsWith('.mmd') ||
        activeFile.filename.toLowerCase().endsWith('.mermaid'))
  );
  const isSvgFile = Boolean(
    activeFile &&
      (activeFile.filename.toLowerCase().endsWith('.svg') ||
        /^<svg\b/i.test(activeFile.content.trim()))
  );
  const isBinaryImageFile = isBinaryImageProjectFile(activeFile);
  const isPdfFile = isPdfProjectFile(activeFile);
  const isLegacyBinaryFile = isLegacyCorruptedBinaryFile(activeFile);
  const isBinaryMediaFile = isBinaryImageFile || isPdfFile || isLegacyBinaryFile;

  const flashExportToast = (label: string) => {
    setExportToast(label);
    window.setTimeout(() => setExportToast(null), 2000);
  };

  const handleExportActiveAsPdf = async (paperTheme: 'light' | 'dark' = 'light') => {
    if (!activeFile || exportBusy) return;
    setExportBusy('pdf');
    try {
      const title = activeFile.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
      if (isSvgFile) {
        await exportSvgToPdf(activeFile.content, `${title}.pdf`, { title, theme: paperTheme });
      } else if (isHtmlFile) {
        const bundledHtml = buildSandboxedSrcDoc('html', activeFile.content, paperTheme, {
          entryFilename: activeFile.filename,
          projectFiles: files,
          enableBundling: true,
        });
        await exportHtmlToPdf(bundledHtml, `${title}.pdf`, { title, theme: paperTheme });
      } else if (isMarkdownFile) {
        await exportMarkdownToPdf(activeFile.content, `${title}.pdf`, { title, theme: paperTheme });
      } else {
        const bodyHtml = `<pre class="code-box" style="padding:14px;white-space:pre-wrap;">${activeFile.content
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')}</pre>`;
        const htmlDoc = buildStyledDocumentHtml({ title, bodyHtml, theme: paperTheme });
        await exportHtmlToPdf(htmlDoc, `${title}.pdf`, { title, theme: paperTheme });
      }
      flashExportToast('ส่งออก PDF แล้ว');
    } catch {
      flashExportToast('ส่งออก PDF ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportActiveAsPng = async () => {
    if (!activeFile || exportBusy) return;
    setExportBusy('png');
    try {
      const title = activeFile.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
      if (isSvgFile) {
        await exportSvgToPng(activeFile.content, `${title}.png`, { scale: 2, background: 'dark' });
      } else if (isHtmlFile) {
        const bundledHtml = buildSandboxedSrcDoc('html', activeFile.content, 'dark', {
          entryFilename: activeFile.filename,
          projectFiles: files,
          enableBundling: true,
        });
        await exportHtmlToPng(bundledHtml, `${title}.png`, { scale: 2, background: 'dark' });
      } else if (isMarkdownFile) {
        const htmlDoc = buildStyledDocumentHtml({
          title,
          bodyHtml: markdownToBodyHtml(activeFile.content),
          theme: 'light',
        });
        await exportHtmlToPng(htmlDoc, `${title}.png`, { scale: 2, background: 'light', width: 820 });
      }
      flashExportToast('ส่งออก PNG แล้ว');
    } catch {
      flashExportToast('ส่งออก PNG ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportActiveAsWord = async () => {
    if (!activeFile || exportBusy) return;
    setExportBusy('docx');
    try {
      const title = activeFile.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '') || 'document';
      await exportToDocx({
        title,
        content: activeFile.content,
        format: isMarkdownFile ? 'markdown' : isHtmlFile ? 'html' : isSvgFile ? 'svg' : 'text',
        filename: `${title}.docx`,
      });
      flashExportToast('ส่งออก Word (.docx) แล้ว');
    } catch {
      flashExportToast('ส่งออก Word ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const handleExportActiveAsMarkdown = () => {
    if (!activeFile) return;
    const base = activeFile.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '') || 'document';
    const targetName = activeFile.filename.toLowerCase().endsWith('.md')
      ? activeFile.filename
      : `${base}.md`;
    exportRawFile(activeFile.content, targetName);
    flashExportToast('ดาวน์โหลด .md แล้ว');
  };

  const handlePrintActiveVectorPdf = () => {
    if (!activeFile) return;
    const title = activeFile.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
    if (isHtmlFile) {
      const bundledHtml = buildSandboxedSrcDoc('html', activeFile.content, 'light', {
        entryFilename: activeFile.filename,
        projectFiles: files,
        enableBundling: true,
      });
      printDocumentViaHiddenIframe(bundledHtml);
    } else if (isMarkdownFile) {
      const htmlDoc = buildStyledDocumentHtml({
        title,
        bodyHtml: markdownToBodyHtml(activeFile.content),
        theme: 'light',
      });
      printDocumentViaHiddenIframe(htmlDoc);
    } else if (isSvgFile) {
      const htmlDoc = buildStyledDocumentHtml({
        title,
        bodyHtml: `<figure class="svg-figure">${activeFile.content}</figure>`,
        theme: 'light',
      });
      printDocumentViaHiddenIframe(htmlDoc);
    }
  };

  // Skip heavy tokenizing when file is in Virtualized Large-File Mode
  const editorLines = useMemo(() => {
    if (!activeFile || useVirtualizedEditor) return [];
    const lang = detectLanguage(activeFile.filename);
    return activeFile.content.split('\n').map((line) => tokenizeLine(line, lang));
  }, [activeFile, useVirtualizedEditor]);

  const diffComparison = useMemo(() => {
    if (!activeFile) return null;
    const versions = activeFile.versions;
    if (versions.length === 0) return null;

    const baseVerObj =
      diffBaseVersion !== null
        ? versions.find((v) => v.version === diffBaseVersion) || versions[0]
        : hasUnsavedManualChanges
        ? versions[versions.length - 1]
        : versions.length >= 2
        ? versions[versions.length - 2]
        : versions[0];

    const oldText = baseVerObj.content;
    const newText = activeFile.content;
    const hunked = computeDiffHunks(oldText, newText, 3);
    return {
      baseVersion: baseVerObj.version,
      baseSummary: baseVerObj.summary,
      diff: hunked.diff,
      hunks: hunked.hunks,
      hunked,
    };
  }, [activeFile, diffBaseVersion, hasUnsavedManualChanges]);

  // Reset kept hunks to "all kept" whenever active file or base version changes
  const hunkSignature = diffComparison
    ? `${activeFile?.id}:${diffComparison.baseVersion}:${diffComparison.hunks.length}:${diffComparison.diff.addedCount}:${diffComparison.diff.removedCount}`
    : '';
  useEffect(() => {
    if (!diffComparison) {
      setKeptHunkIds(new Set());
      return;
    }
    setKeptHunkIds(new Set(diffComparison.hunks.map((h) => h.id)));
  }, [hunkSignature]);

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
    onCreateFile(trimmed, createScope);
    setNewFilename('');
    setIsCreatingFile(false);
  };

  const defaultUploadScope: FileScopeTarget = scopeFilter === 'shared' ? 'shared' : 'chat';

  const handleUploadPicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (list && list.length > 0) {
      Array.from(list).forEach((f) => onUploadFile(f, defaultUploadScope));
    }
    e.target.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDraggingOver) setIsDraggingOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    const dropped = Array.from(e.dataTransfer.files || []);
    dropped.forEach((f) => onUploadFile(f, defaultUploadScope));
  };

  const handleDownloadActiveFile = () => {
    if (!activeFile) return;
    const downloadName = activeFile.filename.split('/').pop() || activeFile.filename;
    if (activeFile.binaryDataUrl) {
      const link = document.createElement('a');
      link.href = activeFile.binaryDataUrl;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadZip = async () => {
    if (files.length === 0 || isZipping) return;
    setIsZipping(true);
    try {
      await downloadProjectAsZip(teamName, files);
    } finally {
      setIsZipping(false);
    }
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

  const renderFolderNode = (node: FolderNode, depth = 0): React.ReactNode => {
    const sortedFolders = Array.from(node.folders.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    const sortedFiles = [...node.files].sort((a, b) => a.filename.localeCompare(b.filename));

    return (
      <div key={node.path || 'root'}>
        {sortedFolders.map((sub) => {
          const isCollapsed = Boolean(collapsedFolders[sub.path]);
          return (
            <div key={sub.path}>
              <div
                style={{ paddingLeft: `${8 + depth * 12}px` }}
                className="group flex items-center justify-between gap-1 rounded px-1.5 py-1 text-[11.5px] text-slate-300 hover:bg-slate-800/60"
              >
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedFolders((prev) => ({ ...prev, [sub.path]: !prev[sub.path] }))
                  }
                  className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-3 w-3 text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="h-3 w-3 text-slate-500 shrink-0" />
                  )}
                  {isCollapsed ? (
                    <Folder className="h-3.5 w-3.5 text-amber-400/90 shrink-0" />
                  ) : (
                    <FolderOpen className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  )}
                  <span className="font-mono truncate">{sub.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewFilename(`${sub.path}/`);
                    setIsCreatingFile(true);
                  }}
                  title={`สร้างไฟล์ใหม่ในโฟลเดอร์ ${sub.path}/`}
                  className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-slate-400 hover:text-sky-300"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
              {!isCollapsed && renderFolderNode(sub, depth + 1)}
            </div>
          );
        })}

        {sortedFiles.map((file) => {
          const isActive = activeFile?.id === file.id;
          const inContext = isFileInContext(file.id);
          const shortName = file.filename.split('/').pop() || file.filename;
          const outlineMode = shouldSendFileAsOutline(file);
          return (
            <div
              key={file.id}
              style={{ paddingLeft: `${12 + depth * 12}px` }}
              className={`group flex items-center justify-between gap-1 rounded pr-1.5 py-1 text-[11.5px] transition-colors ${
                isActive
                  ? 'bg-sky-500/20 text-sky-200 font-medium'
                  : inContext
                  ? 'text-slate-300 hover:bg-slate-800/50 hover:text-slate-100'
                  : 'text-slate-500 hover:bg-slate-800/40 hover:text-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectFile(file.id)}
                className={`flex items-center gap-1.5 min-w-0 flex-1 text-left ${
                  !inContext ? 'opacity-60' : ''
                }`}
              >
                {getFileIcon(file.filename)}
                <span className={`font-mono truncate ${!inContext ? 'line-through' : ''}`}>
                  {shortName}
                </span>
                {inContext && file.aiReadMode === 'full' && (
                  <span
                    title="บังคับให้ AI อ่านเต็มไฟล์"
                    className="rounded bg-amber-500/20 px-1 text-[9px] font-mono text-amber-300 shrink-0"
                  >
                    FULL
                  </span>
                )}
                {inContext && file.aiReadMode !== 'full' && outlineMode && (
                  <span
                    title="ส่งเฉพาะสารบัญ + ค้นหาอัตโนมัติ"
                    className="rounded bg-emerald-500/20 px-1 text-[9px] font-mono text-emerald-300 shrink-0"
                  >
                    L
                  </span>
                )}
              </button>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleContextFile(file.id);
                  }}
                  title={
                    inContext
                      ? 'ปิดชั่วคราว (ซ่อนจาก AI โดยไม่ลบไฟล์)'
                      : 'เปิดให้ AI อ่านไฟล์นี้อีกครั้ง'
                  }
                  className={`rounded p-1 transition-colors ${
                    inContext
                      ? 'text-emerald-400/80 hover:bg-emerald-500/15 hover:text-emerald-300'
                      : 'text-slate-500 bg-slate-800/70 hover:text-sky-300'
                  }`}
                >
                  {inContext ? (
                    <Eye className="h-3 w-3" />
                  ) : (
                    <EyeOff className="h-3 w-3" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteFile(file.id);
                  }}
                  title={`ลบไฟล์ ${file.filename}`}
                  className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 rounded p-1 text-slate-500 hover:text-rose-400 transition-opacity"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <section
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="studio-pane-workbench relative flex h-full flex-col bg-[#0B1120] lg:border-l border-slate-800/90 min-w-0 overflow-hidden"
    >
      {/* Drag & Drop Full Overlay */}
      {isDraggingOver && (
        <div className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-sky-400 bg-slate-950/85 backdrop-blur-xs">
          <Upload className="h-9 w-9 text-sky-400 animate-bounce" />
          <div className="text-sm font-semibold text-sky-200">
            ปล่อยไฟล์ตรงนี้เพื่ออัปโหลดเข้า Workbench
          </div>
          <div className="text-xs text-slate-400">
            รองรับหลายไฟล์พร้อมกัน และรองรับไฟล์ขนาดใหญ่ผ่าน IndexedDB
          </div>
        </div>
      )}

      {/* Single-Line File Tabs & Compact Actions Strip */}
      <div className="flex items-center justify-between gap-1.5 border-b border-slate-800/80 bg-[#0D1424] px-2 h-11 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto min-w-0 py-1">
          <button
            type="button"
            onClick={() => setShowFolderTree((p) => !p)}
            title="เปิด/ซ่อนแถบโฟลเดอร์โปรเจค (แยกหมวด เฉพาะแชท / กลางทีม / แชทอื่น)"
            className={`relative rounded-md p-1.5 shrink-0 transition-colors ${
              showFolderTree
                ? 'bg-sky-500/20 text-sky-300'
                : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
            }`}
          >
            <FolderTree className="h-4 w-4" />
            {otherChatFiles.length > 0 && !showFolderTree && (
              <span
                aria-hidden="true"
                className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-sky-400"
              />
            )}
          </button>

          {scopeFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setScopeFilter('all')}
              title="คลิกเพื่อล้างตัวกรองขอบเขตไฟล์"
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[10.5px] font-medium shrink-0 whitespace-nowrap transition-colors ${
                scopeFilter === 'chat'
                  ? 'bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                  : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
              }`}
            >
              <span>{scopeFilter === 'chat' ? 'เฉพาะแชท' : 'กลางทีม'}</span>
              <X className="h-2.5 w-2.5" />
            </button>
          )}

          {displayedFiles.length === 0 && files.length === 0 ? (
            <span className="px-1.5 text-xs text-slate-500 whitespace-nowrap">
              Workbench
            </span>
          ) : (
            displayedFiles.map((file) => {
              const isActive = activeFile?.id === file.id;
              const latest = file.versions[file.versions.length - 1];
              const isDirty = latest && file.content !== latest.content;
              const isChatScoped = Boolean(file.sessionId);
              return (
                <div
                  key={file.id}
                  className={`group flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors shrink-0 ${
                    isActive
                      ? 'border-slate-700/90 bg-[#162033] text-slate-100'
                      : 'border-transparent bg-transparent text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectFile(file.id)}
                    title={
                      isChatScoped
                        ? `${file.filename} · เฉพาะแชทนี้`
                        : `${file.filename} · ไฟล์กลางทีม (ใช้ร่วมกันทุกแชท)`
                    }
                    className="flex items-center gap-1.5 focus-visible:outline-none whitespace-nowrap"
                  >
                    {getFileIcon(file.filename)}
                    <span className="font-mono max-w-[130px] truncate">{file.filename}</span>
                    {!isChatScoped && (
                      <Users2 className="h-2.5 w-2.5 text-amber-400/80 shrink-0" />
                    )}
                    {isDirty && (
                      <span
                        title="มีการแก้ไขด้วยมือที่ยังไม่บันทึกเวอร์ชัน"
                        className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteFile(file.id)}
                    title={`ลบไฟล์ ${file.filename}`}
                    aria-label={`ลบไฟล์ ${file.filename}`}
                    className={`ml-0.5 rounded p-0.5 text-slate-500 hover:bg-slate-700 hover:text-rose-300 transition-all ${
                      isActive ? 'opacity-80' : 'opacity-0 group-hover:opacity-80'
                    }`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Hidden Multi-File Upload Input */}
        <input
          ref={uploadInputRef}
          type="file"
          multiple
          accept=".txt,.md,.json,.js,.ts,.tsx,.jsx,.html,.css,.py,.mmd,.csv,.xml,.yaml,.yml,.svg,.pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,image/*,application/pdf"
          onChange={handleUploadPicked}
          className="hidden"
        />

        {/* Compact Right Controls: + New File & ... File Actions / Scope Menu */}
        <div className="flex items-center gap-0.5 shrink-0 pl-1 border-l border-slate-800/80">
          <button
            type="button"
            onClick={() => {
              setIsCreatingFile((prev) => !prev);
              setConfirmClearAll(false);
              setShowFileActionsMenu(false);
            }}
            title="สร้างไฟล์ใหม่ (พิมพ์ชื่อโฟลเดอร์ได้ เช่น docs/spec.md)"
            aria-label="สร้างไฟล์ใหม่"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-sky-300 transition-colors"
          >
            <Plus className="h-4 w-4" />
          </button>

          <div className="relative" ref={fileActionsMenuRef}>
            <button
              type="button"
              onClick={() => setShowFileActionsMenu((prev) => !prev)}
              title="จัดการไฟล์ ตัวกรองขอบเขต และเครื่องมือ"
              aria-label="เมนูจัดการไฟล์"
              className={`rounded-md p-1.5 transition-colors ${
                showFileActionsMenu
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {showFileActionsMenu && (
              <div className="absolute right-0 top-full mt-1.5 z-40 w-64 max-w-[calc(100vw-24px)] rounded-xl border border-slate-700/90 bg-[#0F172A] shadow-2xl overflow-hidden py-1.5 text-xs">
                {/* Scope Filter Segmented Row */}
                <div className="px-3 py-2 border-b border-slate-800/90 space-y-1.5">
                  <div className="flex items-center justify-between text-[10.5px] text-slate-400">
                    <span>กรองขอบเขตไฟล์</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {files.length} ไฟล์
                    </span>
                  </div>
                  <div className="grid grid-cols-3 rounded-lg bg-[#090E1A] p-0.5 border border-slate-800 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setScopeFilter('all')}
                      className={`rounded-md py-1 font-medium transition-colors tabular-nums ${
                        scopeFilter === 'all'
                          ? 'bg-slate-800 text-slate-100'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      ทั้งหมด
                    </button>
                    <button
                      type="button"
                      onClick={() => setScopeFilter('chat')}
                      className={`rounded-md py-1 font-medium transition-colors tabular-nums ${
                        scopeFilter === 'chat'
                          ? 'bg-sky-500/20 text-sky-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      แชท ({chatScopedFiles.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setScopeFilter('shared')}
                      className={`rounded-md py-1 font-medium transition-colors tabular-nums ${
                        scopeFilter === 'shared'
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      ทีม ({sharedTeamFiles.length})
                    </button>
                  </div>

                  {otherChatFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowFolderTree(true);
                        setShowOtherChatsGroup(true);
                        setShowFileActionsMenu(false);
                      }}
                      className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[11px] text-sky-300 hover:bg-sky-500/10 transition-colors"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <CopyPlus className="h-3.5 w-3.5" />
                        <span>ดึงไฟล์จากแชทอื่นในทีม</span>
                      </span>
                      <span className="font-mono tabular-nums text-sky-400">
                        {otherChatFiles.length}
                      </span>
                    </button>
                  )}
                </div>

                {/* Active File Per-File Controls */}
                {activeFile && (
                  <div className="py-1 border-b border-slate-800/90">
                    {onChangeFileScope && (
                      <button
                        type="button"
                        onClick={() => {
                          onChangeFileScope(
                            activeFile.id,
                            activeFile.sessionId ? 'shared' : 'chat'
                          );
                          setShowFileActionsMenu(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          {activeFile.sessionId ? (
                            <Users2 className="h-3.5 w-3.5 text-amber-400" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5 text-sky-400" />
                          )}
                          <span>
                            {activeFile.sessionId
                              ? 'ย้ายเป็นไฟล์กลางทีม'
                              : 'ย้ายเป็นไฟล์เฉพาะแชทนี้'}
                          </span>
                        </span>
                      </button>
                    )}

                    {viewMode === 'code' && (
                      <button
                        type="button"
                        onClick={() => {
                          updateVirtualEditorPref(useVirtualizedEditor ? 'off' : 'on');
                          setShowFileActionsMenu(false);
                        }}
                        title="จำค่าไว้ถาวรแม้สลับไปหน้าแชท (ไม่กระทบการค้นหาอัจฉริยะของ AI)"
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Gauge
                            className={`h-3.5 w-3.5 ${
                              useVirtualizedEditor ? 'text-emerald-400' : 'text-slate-400'
                            }`}
                          />
                          <span>โหมดไฟล์ใหญ่ (Virtual)</span>
                        </span>
                        <span className="text-[10.5px] font-mono text-slate-400">
                          {useVirtualizedEditor ? 'เปิด' : 'ปิด'}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Import / Export & Creator Tools */}
                <div className="py-1">
                  {onOpenRegexTester && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowFileActionsMenu(false);
                        onOpenRegexTester();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 transition-colors"
                    >
                      <Regex className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Live Regex Tester</span>
                    </button>
                  )}

                  {onOpenCardStudio && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowFileActionsMenu(false);
                        onOpenCardStudio();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 transition-colors"
                    >
                      <IdCard className="h-3.5 w-3.5 text-amber-400" />
                      <span>SillyTavern Card Studio</span>
                    </button>
                  )}

                  {onOpenGitHubStudio && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowFileActionsMenu(false);
                        onOpenGitHubStudio();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 transition-colors"
                    >
                      <FolderGit2 className="h-3.5 w-3.5 text-sky-400" />
                      <span>GitHub Repo Studio (Pull / Push / PR)</span>
                    </button>
                  )}

                  {onOpenImageToNotes && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowFileActionsMenu(false);
                        onOpenImageToNotes('vision-ai');
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-emerald-200 hover:bg-slate-800/70 transition-colors"
                    >
                      <ScanText className="h-3.5 w-3.5 text-emerald-400" />
                      <span>สแกน OCR / สรุปภาพเป็นโน้ต .md</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowFileActionsMenu(false);
                      uploadInputRef.current?.click();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 transition-colors"
                  >
                    <Upload className="h-3.5 w-3.5 text-slate-400" />
                    <span>อัปโหลดไฟล์จากเครื่อง</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleDownloadActiveFile();
                      setShowFileActionsMenu(false);
                    }}
                    disabled={!activeFile}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 disabled:opacity-40 transition-colors"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-400" />
                    <span>
                      {activeFile
                        ? `ดาวน์โหลดไฟล์ (${activeFile.filename.includes('.') ? '.' + activeFile.filename.split('.').pop() : 'ต้นฉบับ'})`
                        : 'ดาวน์โหลดไฟล์ต้นฉบับ'}
                    </span>
                  </button>

                  {activeFile && !isMarkdownFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowFileActionsMenu(false);
                        handleExportActiveAsMarkdown();
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 transition-colors"
                    >
                      <FileText className="h-3.5 w-3.5 text-emerald-300" />
                      <span>ดาวน์โหลดเป็น Markdown (.md)</span>
                    </button>
                  )}

                  {activeFile && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setShowFileActionsMenu(false);
                          handleExportActiveAsPdf('light');
                        }}
                        disabled={exportBusy !== null}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 disabled:opacity-40 transition-colors"
                      >
                        <FileText className="h-3.5 w-3.5 text-rose-400" />
                        <span>ส่งออกเป็น PDF (A4 + ภาพ SVG)</span>
                      </button>

                      {(isSvgFile || isHtmlFile || isMarkdownFile) && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowFileActionsMenu(false);
                            handleExportActiveAsPng();
                          }}
                          disabled={exportBusy !== null}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 disabled:opacity-40 transition-colors"
                        >
                          <ImageIcon className="h-3.5 w-3.5 text-amber-400" />
                          <span>ส่งออกเป็นภาพ PNG (HD)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setShowFileActionsMenu(false);
                          handleExportActiveAsWord();
                        }}
                        disabled={exportBusy !== null}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 disabled:opacity-40 transition-colors"
                      >
                        <FileText className="h-3.5 w-3.5 text-sky-400" />
                        <span>ส่งออกเป็น Word (.docx)</span>
                      </button>

                      {(isMarkdownFile || isHtmlFile || isSvgFile) && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowFileActionsMenu(false);
                            handlePrintActiveVectorPdf();
                          }}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-300 hover:bg-slate-800/70 transition-colors"
                        >
                          <Printer className="h-3.5 w-3.5 text-slate-400" />
                          <span>พิมพ์ / บันทึก Vector PDF</span>
                        </button>
                      )}
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setBookExportInitialIds(undefined);
                      setIsBookExportOpen(true);
                      setShowFileActionsMenu(false);
                    }}
                    disabled={files.length === 0}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sky-200 hover:bg-sky-500/12 disabled:opacity-40 transition-colors"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-sky-400" />
                    <span>รวมเล่มหลายไฟล์ (PDF / DOCX / HTML)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onChangeViewMode('gallery');
                      setShowFileActionsMenu(false);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 transition-colors"
                  >
                    <LayoutGrid className="h-3.5 w-3.5 text-amber-400" />
                    <span>เปิด Visual Gallery / คลังภาพ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleDownloadZip();
                      setShowFileActionsMenu(false);
                    }}
                    disabled={files.length === 0 || isZipping}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-200 hover:bg-slate-800/70 disabled:opacity-40 transition-colors"
                  >
                    <Archive className="h-3.5 w-3.5 text-sky-400" />
                    <span>ดาวน์โหลดทั้งโปรเจค (.zip)</span>
                  </button>
                </div>

                {files.length > 0 && (
                  <div className="border-t border-slate-800/90 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmClearAll(true);
                        setIsCreatingFile(false);
                        setShowFileActionsMenu(false);
                      }}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-rose-300 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-400" />
                      <span>ล้างไฟล์ในโปรเจค...</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Inline Confirm Clear All Files Bar */}
      {confirmClearAll && files.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs shrink-0">
          <span className="text-rose-200">
            เลือกขอบเขตการลบ (ไม่กระทบไฟล์ของแชทอื่นในทีม):
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {chatScopedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClearAllFiles('chat');
                  setConfirmClearAll(false);
                }}
                className="rounded-md bg-rose-500/90 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-400 whitespace-nowrap"
              >
                ลบเฉพาะแชทนี้ ({chatScopedFiles.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClearAllFiles('all-visible');
                setConfirmClearAll(false);
              }}
              className="rounded-md border border-rose-500/50 bg-rose-500/20 px-2.5 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 whitespace-nowrap"
            >
              ลบทั้งหมดในหน้านี้ ({files.length})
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

      {/* Inline New File Bar with Scope Picker */}
      {isCreatingFile && (
        <form
          onSubmit={handleCreateSubmit}
          className="flex flex-wrap items-center gap-2 border-b border-slate-800 bg-[#111A2E] px-3.5 py-2 shrink-0"
        >
          <input
            type="text"
            value={newFilename}
            onChange={(e) => setNewFilename(e.target.value)}
            placeholder="ชื่อไฟล์ เช่น docs/GDD.md, src/ui.html, data/cards.json"
            autoFocus
            className="flex-1 min-w-[160px] rounded-md border border-slate-700 bg-[#0B1120] px-2.5 py-1 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <div className="inline-flex items-center rounded-md border border-slate-700 bg-[#0B1120] p-0.5 text-[11px] shrink-0">
            <button
              type="button"
              onClick={() => setCreateScope('chat')}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                createScope === 'chat'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <MessageSquare className="h-3 w-3" />
              <span>เฉพาะแชทนี้</span>
            </button>
            <button
              type="button"
              onClick={() => setCreateScope('shared')}
              className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                createScope === 'shared'
                  ? 'bg-amber-500/20 text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users2 className="h-3 w-3" />
              <span>กลางทีม</span>
            </button>
          </div>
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

      {/* Strictly Single-Line Workbench Secondary Toolbar */}
      {(activeFile || files.length > 0 || viewMode === 'gallery') && (
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0F172A]/75 px-2.5 h-10 shrink-0">
          <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#0B1120] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onChangeViewMode('code')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'code'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Code</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('preview')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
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
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'diff'
                  ? 'bg-slate-800 text-slate-100'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>Diff</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('gallery')}
              title="Visual Gallery: ดูรูปย่อภาพ SVG, หน้าเว็บ HTML และรายงานทั้งหมด"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                viewMode === 'gallery'
                  ? 'bg-amber-500/20 text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden xs:inline sm:inline">แกลเลอรี</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {files.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setBookExportInitialIds(undefined);
                  setIsBookExportOpen(true);
                }}
                title="รวมหลายไฟล์ส่งออกเป็นเล่มเดียว (PDF พร้อมสารบัญ / Word .docx / HTML)"
                className="inline-flex items-center gap-1 rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-1 text-[11.5px] font-medium text-sky-300 hover:bg-sky-500/20 transition-colors whitespace-nowrap"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">รวมเล่ม</span>
              </button>
            )}
            {isJsonFile && viewMode !== 'gallery' && (
              <button
                type="button"
                onClick={handleValidateAndFormatJson}
                title="ตรวจสอบและจัดรูปแบบ JSON"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-medium text-amber-300 hover:bg-amber-500/15 transition-colors whitespace-nowrap"
              >
                <Braces className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Format</span>
              </button>
            )}

            {activeFile && viewMode !== 'gallery' && hasUnsavedManualChanges && (
              <button
                type="button"
                onClick={() => onSaveManualVersion(activeFile.id, 'บันทึกการแก้ไขด้วยมือ')}
                title="บันทึกการแก้ไขด้วยมือเป็นเวอร์ชันใหม่"
                className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-1 text-[11.5px] font-medium text-sky-300 hover:bg-sky-500/25 transition-colors whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">บันทึก v{(latestVersion?.version ?? 0) + 1}</span>
              </button>
            )}

            {activeFile && viewMode !== 'gallery' && (
              <button
                type="button"
                onClick={handleCopyContent}
                title="คัดลอกเนื้อหาทั้งไฟล์"
                aria-label="คัดลอกเนื้อหาทั้งไฟล์"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
              >
                {copiedCode ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            )}

            {/* Smart Context File Selector & Token Meter */}
            <div className="relative" ref={contextMenuRef}>
              <button
                type="button"
                onClick={() => setShowContextMenu((prev) => !prev)}
                title={`เลือกไฟล์ที่จะส่งให้ AI อ่าน (~${formatTokenCount(totalContextTokens)} tokens)`}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-mono tabular-nums transition-colors whitespace-nowrap ${
                  selectedContextCount === 0 && files.length > 0
                    ? 'text-slate-400 hover:bg-slate-800'
                    : 'text-emerald-300 hover:bg-emerald-500/15'
                }`}
              >
                <Sliders className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {selectedContextCount}/{files.length}
                </span>
                <span className="hidden md:inline text-[11px] text-slate-400">
                  · ~{formatTokenCount(totalContextTokens)}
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
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80">
                    {files.map((file) => {
                      const checked = isFileInContext(file.id);
                      const readMode: FileAiReadMode = file.aiReadMode || 'auto';
                      const effectiveOutline = shouldSendFileAsOutline(file);
                      const isBinaryImg = isBinaryImageProjectFile(file);
                      const fileToks = estimateTextTokens(file.content);
                      return (
                        <div
                          key={file.id}
                          className={`px-3.5 py-2 space-y-1.5 transition-colors ${
                            checked ? 'hover:bg-slate-800/40' : 'bg-slate-950/35 opacity-75'
                          }`}
                        >
                          <label className="flex items-center justify-between gap-2 cursor-pointer">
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
                            <span className="font-mono text-[10.5px] text-slate-400 tabular-nums shrink-0">
                              {!checked
                                ? 'ปิดชั่วคราว'
                                : isBinaryImg
                                ? 'Vision'
                                : effectiveOutline
                                ? 'สารบัญ'
                                : `~${formatTokenCount(fileToks)} tok`}
                            </span>
                          </label>

                          {checked && !isBinaryImg && onChangeFileAiReadMode && (
                            <div className="flex items-center justify-between gap-2 pl-5">
                              <span className="text-[10px] text-slate-500">การส่งให้ AI:</span>
                              <div className="inline-flex items-center rounded-md border border-slate-800 bg-slate-950/75 p-0.5 text-[10px]">
                                {(
                                  [
                                    { id: 'auto', label: 'อัตโนมัติ' },
                                    { id: 'full', label: 'อ่านเต็ม' },
                                    { id: 'outline', label: 'เฉพาะสารบัญ' },
                                  ] as Array<{ id: FileAiReadMode; label: string }>
                                ).map((opt) => {
                                  const active = readMode === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() => onChangeFileAiReadMode(file.id, opt.id)}
                                      className={`rounded px-1.5 py-0.5 transition-colors whitespace-nowrap ${
                                        active
                                          ? opt.id === 'full'
                                            ? 'bg-amber-500/25 text-amber-200 font-semibold'
                                            : opt.id === 'outline'
                                            ? 'bg-emerald-500/25 text-emerald-200 font-semibold'
                                            : 'bg-sky-500/25 text-sky-200 font-semibold'
                                          : 'text-slate-400 hover:text-slate-200'
                                      }`}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Version History Dropdown */}
            {activeFile && viewMode !== 'gallery' && (
            <div className="relative" ref={versionMenuRef}>
              <button
                type="button"
                onClick={() => setShowVersionMenu((prev) => !prev)}
                title="ประวัติเวอร์ชันและย้อนกลับ"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-mono tabular-nums text-slate-300 hover:bg-slate-800 transition-colors whitespace-nowrap"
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
                          <div className="text-xs text-slate-300 leading-snug">{ver.summary}</div>
                          <div className="text-[11px] text-slate-500">โดย {ver.author}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            )}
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

      {/* Main Split: Optional Virtual Folder Tree + Artifact Editor/Preview/Diff */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {showFolderTree && (
          <>
            <button
              type="button"
              aria-label="ปิดแถบโฟลเดอร์"
              onClick={() => setShowFolderTree(false)}
              className="sm:hidden absolute inset-0 z-20 bg-slate-950/60 backdrop-blur-[1px]"
            />
            <aside className="absolute sm:static inset-y-0 left-0 z-30 w-64 sm:w-56 shrink-0 border-r border-slate-800 bg-[#0D1424] flex flex-col overflow-hidden shadow-2xl sm:shadow-none">
              <div className="flex items-center justify-between border-b border-slate-800 px-3 py-2 text-[11px] font-semibold text-slate-400">
                <span>EXPLORER · {files.length}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setIsCreatingFile(true)}
                    title="สร้างไฟล์ใหม่"
                    className="rounded p-1 hover:bg-slate-800 hover:text-sky-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowFolderTree(false)}
                    title="ปิดแถบโฟลเดอร์"
                    className="sm:hidden rounded p-1 hover:bg-slate-800 hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            <div className="flex-1 overflow-y-auto p-1.5 space-y-3">
              {/* Group 1: Chat-scoped files */}
              <div>
                <div className="flex items-center justify-between px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sky-400/90">
                  <span className="inline-flex items-center gap-1 truncate">
                    <MessageSquare className="h-3 w-3 shrink-0" />
                    <span className="truncate">เฉพาะแชทนี้ ({chatScopedFiles.length})</span>
                  </span>
                </div>
                {chatScopedFiles.length === 0 ? (
                  <div className="px-2 py-1.5 text-[11px] text-slate-500">
                    ยังไม่มีไฟล์เฉพาะแชทนี้
                  </div>
                ) : (
                  renderFolderNode(chatFolderTree)
                )}
              </div>

              {/* Group 2: Shared team files */}
              <div className="border-t border-slate-800/80 pt-2">
                <div className="flex items-center justify-between px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-amber-400/90">
                  <span className="inline-flex items-center gap-1 truncate">
                    <Users2 className="h-3 w-3 shrink-0" />
                    <span className="truncate">ไฟล์กลางทีม ({sharedTeamFiles.length})</span>
                  </span>
                </div>
                {sharedTeamFiles.length === 0 ? (
                  <div className="px-2 py-1.5 text-[11px] text-slate-500">
                    ยังไม่มีไฟล์กลางทีม
                  </div>
                ) : (
                  renderFolderNode(sharedFolderTree)
                )}
              </div>

              {/* Group 3: Files isolated in other chat sessions of the same team */}
              {otherChatFiles.length > 0 && (
                <div className="border-t border-slate-800/80 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowOtherChatsGroup((prev) => !prev)}
                    className="flex w-full items-center justify-between px-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 hover:text-slate-200"
                  >
                    <span className="inline-flex items-center gap-1 truncate">
                      {showOtherChatsGroup ? (
                        <ChevronDown className="h-3 w-3 shrink-0" />
                      ) : (
                        <ChevronRight className="h-3 w-3 shrink-0" />
                      )}
                      <span>แชทอื่นในทีม ({otherChatFiles.length})</span>
                    </span>
                  </button>
                  {showOtherChatsGroup && (
                    <div className="space-y-1 pt-1">
                      {otherChatFiles.map(({ file, sessionTitle }) => (
                        <div
                          key={file.id}
                          className="rounded-md border border-slate-800/90 bg-[#0A101E] px-2 py-1.5 space-y-1"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {getFileIcon(file.filename)}
                            <span className="font-mono text-[11px] text-slate-200 truncate">
                              {file.filename}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500">
                            <span className="truncate">จาก: {sessionTitle}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setCrossChatDiffSource({ file, sessionTitle })}
                                title="เทียบ Diff ไฟล์นี้กับไฟล์ในแชทปัจจุบัน และเลือกดึงมารวมเฉพาะท่อนได้"
                                className="inline-flex items-center gap-0.5 rounded border border-violet-500/35 bg-violet-500/12 px-1.5 py-0.5 text-[10px] text-violet-200 hover:bg-violet-500/25 whitespace-nowrap"
                              >
                                <GitCompare className="h-2.5 w-2.5" />
                                <span>เทียบ Diff</span>
                              </button>
                              {onCopyFileToCurrentChat && (
                                <button
                                  type="button"
                                  onClick={() => onCopyFileToCurrentChat(file.id)}
                                  title="คัดลอกไฟล์นี้มาใช้ในแชทปัจจุบัน (แยกชุด ไม่กระทบแชทเดิม)"
                                  className="inline-flex items-center gap-0.5 rounded border border-sky-500/35 bg-sky-500/12 px-1.5 py-0.5 text-[10px] text-sky-300 hover:bg-sky-500/25 whitespace-nowrap"
                                >
                                  <CopyPlus className="h-2.5 w-2.5" />
                                  <span>ดึงมา</span>
                                </button>
                              )}
                              {onChangeFileScope && (
                                <button
                                  type="button"
                                  onClick={() => onChangeFileScope(file.id, 'shared')}
                                  title="ย้ายเป็นไฟล์กลางทีมเพื่อให้ทุกแชทในทีมใช้งานร่วมกันได้"
                                  className="inline-flex items-center gap-0.5 rounded border border-amber-500/35 bg-amber-500/12 px-1.5 py-0.5 text-[10px] text-amber-300 hover:bg-amber-500/25 whitespace-nowrap"
                                >
                                  <Share2 className="h-2.5 w-2.5" />
                                  <span>แชร์ทีม</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
          </>
        )}

        <div className="flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden">
          {viewMode === 'gallery' ? (
            <VisualGalleryShelf
              files={displayedFiles}
              allProjectFiles={files}
              onOpenFile={(fileId, targetMode) => {
                onSelectFile(fileId);
                onChangeViewMode(targetMode);
              }}
              onOpenBookExport={(selectedIds) => {
                setBookExportInitialIds(selectedIds.length > 0 ? selectedIds : undefined);
                setIsBookExportOpen(true);
              }}
              onCreateNewFile={() => setIsCreatingFile(true)}
            />
          ) : !activeFile ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/60 text-slate-400 mb-3.5">
                <FileCode2 className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-200">ยังไม่มีไฟล์ในห้องนี้</p>
              <p className="mt-1 text-xs text-slate-500 max-w-xs leading-relaxed">
                สร้างไฟล์ใหม่ อัปโหลดจากเครื่อง หรือสั่งทีม AI สร้างโค้ดและเอกสารจากหน้าแชทได้ทันที
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreatingFile(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>สร้างไฟล์แรก</span>
                </button>
                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-slate-100 transition-colors"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>อัปโหลดไฟล์</span>
                </button>
              </div>
            </div>
          ) : viewMode === 'code' ? (
            isBinaryImageFile || isLegacyBinaryFile ? (
              <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
                {isBinaryImageFile && onOpenImageToNotes && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-500/25 bg-emerald-950/20 px-3.5 py-2 text-xs shrink-0">
                    <span className="text-emerald-200/90 text-[11.5px]">
                      แปลงสกรีนช็อตเป็นโน้ต .md เก็บอ้างอิงระยะยาว (ไม่ต้องส่งภาพซ้ำทุกเทิร์น)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenImageToNotes('local-ocr')}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-100 hover:bg-emerald-500/30 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ScanText className="h-3 w-3" />
                        <span>สแกน OCR ในเครื่อง</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenImageToNotes('vision-ai')}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-400/40 bg-indigo-500/20 px-2.5 py-1 text-[11px] font-medium text-indigo-100 hover:bg-indigo-500/30 transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <FileText className="h-3 w-3" />
                        <span>AI Vision สรุปเป็น .md</span>
                      </button>
                    </div>
                  </div>
                )}
                <BinaryMediaPreview
                  file={activeFile}
                  onRequestReupload={() => uploadInputRef.current?.click()}
                  onSendSelectionToChat={onSendSelectionToChat}
                />
              </div>
            ) : (
              <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
                {isPdfFile && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-500/25 bg-rose-950/20 px-3.5 py-2 text-xs shrink-0">
                    <span className="text-rose-200/90">
                      กำลังดูข้อความที่สกัดจาก PDF (แก้ไข/ไฮไลต์ส่งให้ทีมได้)
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeViewMode('preview')}
                      className="inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-medium text-rose-100 hover:bg-rose-500/30 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      <span>ดูหน้า PDF จริง</span>
                    </button>
                  </div>
                )}
                {useVirtualizedEditor ? (
                  <VirtualizedCodeEditor
                    file={activeFile}
                    onUpdateContent={(next) => {
                      onUpdateFileContent(activeFile.id, next);
                      setJsonStatus(null);
                    }}
                    onSendSelectionToChat={onSendSelectionToChat}
                  />
                ) : (
              /* STANDARD SYNTAX-HIGHLIGHT CODE EDITOR */
              <div
                ref={editorContainerRef}
                className="relative flex flex-1 min-h-0 overflow-hidden bg-[#080D1A]"
              >
                <div
                  ref={gutterRef}
                  aria-hidden="true"
                  className="w-12 shrink-0 overflow-hidden border-r border-slate-800/80 bg-[#0B1120] py-3.5 pr-3 text-right font-mono text-[12px] leading-[21px] text-slate-600 select-none tabular-nums"
                >
                  {editorLines.map((_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>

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
                )}
              </div>
            )
          ) : viewMode === 'preview' ? (
            /* PREVIEW MODE */
            <div className="flex-1 min-h-0 overflow-auto bg-[#0B1120] flex flex-col">
              {(() => {
                if (isBinaryMediaFile) {
                  return (
                    <BinaryMediaPreview
                      file={activeFile}
                      onRequestReupload={() => uploadInputRef.current?.click()}
                      onSendSelectionToChat={onSendSelectionToChat}
                    />
                  );
                }
                const uiPreviewKind =
                  detectPreviewableUIByFilename(activeFile.filename, activeFile.content) ||
                  (isHtmlFile ? 'html' : null);
                if (uiPreviewKind) {
                  return (
                    <div className="flex-1 min-h-0 flex flex-col">
                      <UIPreviewFrame
                        code={activeFile.content}
                        kind={uiPreviewKind}
                        title={activeFile.filename}
                        sourceFilename={activeFile.filename}
                        projectFiles={files}
                        heightClass="flex-1 min-h-[380px]"
                        onExpand={() => setIsUiPreviewModalOpen(true)}
                        onPickElementToChat={onSendSelectionToChat}
                      />
                      <UIPreviewModal
                        isOpen={isUiPreviewModalOpen}
                        initialCode={activeFile.content}
                        kind={uiPreviewKind}
                        lang={activeFile.filename.split('.').pop() || uiPreviewKind}
                        title={`UI Preview Studio · ${activeFile.filename}`}
                        sourceFilename={activeFile.filename}
                        projectFiles={files}
                        onSaveToWorkbench={(editedCode) => {
                          onUpdateFileContent(activeFile.id, editedCode);
                          onSaveManualVersion(
                            activeFile.id,
                            'แก้ไขโค้ดจาก UI Preview Studio',
                            editedCode
                          );
                        }}
                        onPickElementToChat={onSendSelectionToChat}
                        onClose={() => setIsUiPreviewModalOpen(false)}
                      />
                    </div>
                  );
                }

                // Multi-File Preview: when viewing a linked .css or .js file, live-render through its HTML entry
                const linkedHtmlEntry = findLinkedHtmlEntryForAsset(activeFile.filename, files);
                if (linkedHtmlEntry) {
                  return (
                    <div className="flex-1 min-h-0 flex flex-col">
                      <UIPreviewFrame
                        code={linkedHtmlEntry.content}
                        kind="html"
                        title={linkedHtmlEntry.filename}
                        sourceFilename={linkedHtmlEntry.filename}
                        projectFiles={files}
                        bundleNote={`กำลังพรีวิว ${activeFile.filename} ผ่าน ${linkedHtmlEntry.filename} (เชื่อมอัตโนมัติ)`}
                        heightClass="flex-1 min-h-[380px]"
                        onPickElementToChat={onSendSelectionToChat}
                      />
                    </div>
                  );
                }
                if (isMermaidFile) {
                  return (
                    <div className="mx-auto max-w-4xl w-full p-5">
                      <MermaidBlock code={activeFile.content} />
                    </div>
                  );
                }
                if (isMarkdownFile) {
                  return (
                    <div className="mx-auto max-w-3xl w-full p-5 sm:p-6">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0D1424] px-3 py-2 text-xs min-w-0 max-w-full overflow-hidden">
                        <span className="font-medium text-slate-300 break-all [overflow-wrap:anywhere] min-w-0">
                          พรีวิวเอกสาร · {activeFile.filename}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {exportToast && (
                            <span className="text-[11px] font-medium text-emerald-300">
                              {exportToast}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleExportActiveAsPdf('light')}
                            disabled={exportBusy !== null}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/12 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/25 disabled:opacity-50 transition-colors whitespace-nowrap"
                          >
                            {exportBusy === 'pdf' ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <FileText className="h-3 w-3" />
                            )}
                            <span>โหลด PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleExportActiveAsPng}
                            disabled={exportBusy !== null}
                            className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/12 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 transition-colors whitespace-nowrap"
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
                            onClick={handleExportActiveAsWord}
                            disabled={exportBusy !== null}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/12 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 disabled:opacity-50 transition-colors whitespace-nowrap"
                          >
                            {exportBusy === 'docx' ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Download className="h-3 w-3" />
                            )}
                            <span>Word (.docx)</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleExportActiveAsMarkdown}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                          >
                            <Download className="h-3 w-3" />
                            <span>โหลด .md</span>
                          </button>
                        </div>
                      </div>
                      <MarkdownRenderer
                        content={activeFile.content}
                        onPickElementToChat={onSendSelectionToChat}
                      />
                    </div>
                  );
                }
                return (
                  <div className="p-5">
                    <div className="mb-3 flex items-center justify-between text-xs text-slate-400">
                      <span>
                        {isJsonFile
                          ? 'JSON Document Preview'
                          : `Code Preview · ${activeFile.filename}`}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {activeFile.content.split('\n').length.toLocaleString()} lines ·{' '}
                        {new Blob([activeFile.content]).size.toLocaleString()} bytes
                      </span>
                    </div>
                    <pre className="rounded-xl border border-slate-800 bg-[#080D1A] p-4 font-mono text-[13px] leading-relaxed overflow-x-auto text-slate-200">
                      {activeIsLarge
                        ? `${activeFile.content.slice(0, 12000)}\n\n... (แสดงตัวอย่าง 12,000 ตัวอักษรแรก — ใช้โหมด Code / Large Mode เพื่อค้นหาทั้งไฟล์)`
                        : activeFile.content}
                    </pre>
                  </div>
                );
              })()}
            </div>
          ) : (
            /* DIFF VIEW MODE (Unified + Hunk-by-Hunk Review) */
            <div className="flex flex-1 flex-col min-h-0 overflow-hidden bg-[#080D1A]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0D1424] px-3.5 py-2 text-xs shrink-0">
                <div className="flex flex-wrap items-center gap-2">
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
                  <div className="flex items-center gap-2.5 shrink-0">
                    {diffComparison.hunks.length > 0 && (
                      <div className="inline-flex items-center rounded-md border border-slate-800 bg-[#0B1120] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setDiffDisplayMode('unified')}
                          className={`rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                            diffDisplayMode === 'unified'
                              ? 'bg-slate-800 text-slate-100'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Unified
                        </button>
                        <button
                          type="button"
                          onClick={() => setDiffDisplayMode('hunks')}
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap tabular-nums ${
                            diffDisplayMode === 'hunks'
                              ? 'bg-sky-500/20 text-sky-200'
                              : 'text-slate-400 hover:text-sky-200'
                          }`}
                        >
                          <ListChecks className="h-3 w-3" />
                          <span>ทีละท่อน ({diffComparison.hunks.length})</span>
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-2 font-mono tabular-nums text-xs">
                      <span className="text-emerald-400">+{diffComparison.diff.addedCount}</span>
                      <span className="text-rose-400">-{diffComparison.diff.removedCount}</span>
                    </div>
                  </div>
                )}
              </div>

              {diffComparison &&
              diffComparison.diff.addedCount === 0 &&
              diffComparison.diff.removedCount === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                  <GitCompare className="h-8 w-8 text-slate-600 mb-2.5" />
                  <p className="text-sm font-medium text-slate-300">
                    ไม่พบความแตกต่างระหว่างสองเวอร์ชันนี้
                  </p>
                  <p className="mt-1 text-xs text-slate-500 max-w-sm">
                    เมื่อคุณแก้ไขไฟล์ด้วยมือหรือให้ทีม AI ส่ง patch / overwrite ระบบจะแสดงแถบสีแดงและสีเขียวเปรียบเทียบทีละบรรทัดหรือเลือกเก็บทีละท่อนที่นี่
                  </p>
                </div>
              ) : diffComparison && diffDisplayMode === 'hunks' ? (
                <div className="flex flex-1 flex-col min-h-0 overflow-hidden">
                  {/* Hunk Selection Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0B1120] px-3.5 py-2 text-xs shrink-0">
                    <div className="flex items-center gap-2 text-slate-300 tabular-nums">
                      <span>
                        เลือกเก็บ{' '}
                        <strong className="text-emerald-300">{keptHunkIds.size}</strong>/
                        {diffComparison.hunks.length} ท่อน
                      </span>
                      <span className="text-slate-700" aria-hidden="true">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setKeptHunkIds(new Set(diffComparison.hunks.map((h) => h.id)))
                        }
                        className="text-sky-400 hover:text-sky-300 whitespace-nowrap"
                      >
                        เก็บทั้งหมด
                      </button>
                      <button
                        type="button"
                        onClick={() => setKeptHunkIds(new Set())}
                        className="text-slate-400 hover:text-rose-300 whitespace-nowrap"
                      >
                        ย้อนทั้งหมด
                      </button>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {hunkSavedToast && (
                        <span className="text-[11px] text-emerald-300 font-medium">
                          บันทึกเวอร์ชันเฉพาะท่อนที่เลือกแล้ว
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={keptHunkIds.size === diffComparison.hunks.length}
                        onClick={() => {
                          const merged = applySelectedHunks(
                            diffComparison.hunked,
                            keptHunkIds
                          );
                          onUpdateFileContent(activeFile.id, merged);
                          onSaveManualVersion(
                            activeFile.id,
                            `เลือกเก็บ ${keptHunkIds.size}/${diffComparison.hunks.length} ท่อน (Hunk Review จาก v${diffComparison.baseVersion})`,
                            merged
                          );
                          setHunkSavedToast(true);
                          window.setTimeout(() => setHunkSavedToast(false), 2400);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500 px-3 py-1 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>บันทึกเฉพาะท่อนที่เลือก</span>
                      </button>
                    </div>
                  </div>

                  {/* Hunk Cards */}
                  <div className="flex-1 overflow-auto p-3 space-y-3">
                    {diffComparison.hunks.map((hunk) => {
                      const isKept = keptHunkIds.has(hunk.id);
                      return (
                        <div
                          key={hunk.id}
                          className={`rounded-lg border overflow-hidden transition-colors ${
                            isKept
                              ? 'border-slate-800 bg-[#0A101E]'
                              : 'border-rose-500/35 bg-rose-950/15 opacity-75'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#0D1424] px-3 py-1.5 text-[11px]">
                            <div className="flex items-center gap-2 font-mono tabular-nums text-slate-300">
                              <span className="font-semibold text-sky-300">
                                Hunk #{hunk.index + 1}
                              </span>
                              <span className="text-slate-600" aria-hidden="true">
                                ·
                              </span>
                              <span className="text-slate-400">
                                L{hunk.oldStartLine} → L{hunk.newStartLine}
                              </span>
                              <span className="text-emerald-400">+{hunk.addedCount}</span>
                              <span className="text-rose-400">-{hunk.removedCount}</span>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                setKeptHunkIds((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(hunk.id)) next.delete(hunk.id);
                                  else next.add(hunk.id);
                                  return next;
                                });
                              }}
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                                isKept
                                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                                  : 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                              }`}
                            >
                              {isKept ? (
                                <>
                                  <Check className="h-3 w-3" />
                                  <span>เก็บท่อนนี้</span>
                                </>
                              ) : (
                                <>
                                  <RotateCcw className="h-3 w-3" />
                                  <span>ย้อนกลับ (ไม่เอาท่อนนี้)</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="overflow-x-auto font-mono text-[12px] leading-[20px]">
                            {hunk.lines.map((line, lIdx) => (
                              <div
                                key={lIdx}
                                className={`flex min-w-max ${
                                  line.type === 'added'
                                    ? isKept
                                      ? 'bg-emerald-500/15 text-emerald-200'
                                      : 'bg-slate-900/60 text-slate-500 line-through'
                                    : line.type === 'removed'
                                    ? isKept
                                      ? 'bg-rose-500/15 text-rose-200'
                                      : 'bg-sky-500/12 text-sky-200'
                                    : 'text-slate-400'
                                }`}
                              >
                                <span className="w-9 shrink-0 select-none border-r border-slate-800/70 px-1.5 text-right text-slate-600 tabular-nums">
                                  {line.oldLineNo ?? ''}
                                </span>
                                <span className="w-9 shrink-0 select-none border-r border-slate-800/70 px-1.5 text-right text-slate-600 tabular-nums">
                                  {line.newLineNo ?? ''}
                                </span>
                                <span
                                  className={`w-5 shrink-0 select-none text-center font-semibold ${
                                    line.type === 'added'
                                      ? 'text-emerald-400'
                                      : line.type === 'removed'
                                      ? 'text-rose-400'
                                      : 'text-slate-600'
                                  }`}
                                >
                                  {line.type === 'added'
                                    ? '+'
                                    : line.type === 'removed'
                                    ? '-'
                                    : ' '}
                                </span>
                                <span className="pr-4 whitespace-pre">{line.text}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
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

          {/* Footer Hint inside standard Code mode */}
          {activeFile && viewMode === 'code' && !useVirtualizedEditor && (
            <div className="flex items-center justify-between border-t border-slate-800/80 bg-[#0D1424] px-3.5 py-1.5 text-[11px] text-slate-500 shrink-0">
              <span className="truncate">
                ลากคลุมข้อความเพื่อส่งให้ทีมดู หรือลากไฟล์จากเครื่องมาปล่อยเพื่ออัปโหลด
              </span>
              <span className="font-mono tabular-nums whitespace-nowrap ml-3">
                {activeFile.content.split('\n').length.toLocaleString()} บรรทัด · v
                {latestVersion?.version ?? 1}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Cross-Chat File Diff Modal (Phase 8) */}
      <CrossChatDiffModal
        isOpen={Boolean(crossChatDiffSource)}
        sourceFile={crossChatDiffSource?.file || null}
        sourceSessionTitle={crossChatDiffSource?.sessionTitle || ''}
        currentChatFiles={files}
        activeSessionTitle={activeSessionTitle}
        onMergeIntoTarget={(targetFileId, mergedContent, summary) => {
          onSaveManualVersion(targetFileId, summary, mergedContent);
          onSelectFile(targetFileId);
        }}
        onCopyAsNewFile={(sourceFileId) => {
          onCopyFileToCurrentChat?.(sourceFileId);
        }}
        onClose={() => setCrossChatDiffSource(null)}
      />
      {/* Multi-File Combined Book Exporter (Phase 12) */}
      <BookExportModal
        isOpen={isBookExportOpen}
        files={files}
        initialSelectedIds={bookExportInitialIds}
        defaultTitle={
          activeSessionTitle && activeSessionTitle !== 'แชทหลัก'
            ? activeSessionTitle
            : teamName || 'Studio Compiled Dossier'
        }
        defaultAuthor={teamName || 'Multi-Agent AI Studio'}
        onClose={() => setIsBookExportOpen(false)}
      />
    </section>
  );
};
