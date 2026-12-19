import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Paperclip,
  MessageSquarePlus,
  Volume2,
  VolumeX,
  FileCode2,
  GitCompare,
  AlertTriangle,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  X,
  Trash2,
  SlidersHorizontal,
  Code2,
  History,
  Plus,
  FilePenLine,
  MessageCircle,
  Sparkles,
  GitBranch,
  Pencil,
  RefreshCw,
  Pin,
  BookMarked,
  Zap,
  Users2,
  FileText,
  CornerDownRight,
  AtSign,
  Repeat,
  Pause,
  Play,
  Square,
  CornerDownLeft,
} from 'lucide-react';
import {
  AgentMember,
  AppliedFileOp,
  AutoDebateState,
  ChatMessage,
  ChatSession,
  DecisionCardData,
  DecisionOption,
  EngineMode,
  FileIntentMode,
  PatchFailure,
  ProjectFile,
  SelectionSnippet,
  TeamPreset,
  WorkshopPhase,
} from '../types';
import { getAgentColorInlineStyles } from '../data/presets';
import { WORKSHOP_PHASES } from '../services/geminiService';
import { formatTokenCount } from '../utils/tokens';
import { MarkdownRenderer } from './MarkdownRenderer';
import { DecisionVoteCard } from './DecisionVoteCard';
import { ProposalStagingCard } from './ProposalStagingCard';

interface ChatPaneProps {
  team: TeamPreset;
  sessions: ChatSession[];
  activeSession: ChatSession;
  messages: ChatMessage[];
  streamingMessages: ChatMessage[];
  existingFiles: ProjectFile[];
  bibleCount: number;
  totalContextTokens: number;
  engineMode: EngineMode;
  fileIntentMode: FileIntentMode;
  workshopPhase: WorkshopPhase;
  isGenerating: boolean;
  activeSpeaker: { speaker: string; role?: string; modelUsed?: string } | null;
  autoDebate: AutoDebateState;
  attachedSnippet: SelectionSnippet | null;
  onChangeEngineMode: (mode: EngineMode) => void;
  onCycleFileIntentMode: () => void;
  onChangeWorkshopPhase: (phase: WorkshopPhase) => void;
  onSynthesizeBlueprint: () => void;
  onOpenBible: () => void;
  onClearSnippet: () => void;
  onSendMessage: (text: string) => void;
  onContinueDebate: () => void;
  onSummonMember: (memberId: string) => void;
  onStartAutoDebate: (rounds: number) => void;
  onTogglePauseAutoDebate: () => void;
  onStopAutoDebate: () => void;
  onInterjectAutoDebate: (text: string) => void;
  onCancelGeneration: () => void;
  onToggleMemberMute: (memberId: string) => void;
  onUploadProjectFile: (file: File) => void;
  onOpenFile: (filename: string, openDiff?: boolean, fileId?: string) => void;
  onSaveCodeBlockToFile: (code: string, lang: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onEditUserMessage: (messageId: string, newContent: string, createBranch: boolean) => void;
  onRegenerateFromMessage: (messageId: string) => void;
  onSwipeTurnVariant: (turnGroupId: string, delta: -1 | 1) => void;
  onBranchFromMessage: (messageId: string) => void;
  onPinMessageToBible: (msg: ChatMessage) => void;
  onSelectDecisionOption: (
    messageId: string,
    decisionId: string,
    option: DecisionOption,
    followUp: boolean
  ) => void;
  onPinDecisionToBible: (decision: DecisionCardData, option: DecisionOption) => void;
  onAcceptProposal: (messageId: string, proposalId: string) => void;
  onRejectProposal: (messageId: string, proposalId: string) => void;
  onAcceptAllProposals: (messageId: string) => void;
  onNewChatSession: () => void;
  onSelectChatSession: (sessionId: string) => void;
  onDeleteChatSession: (sessionId: string) => void;
  onEditTeam: () => void;
  inputFocusTrigger: number;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('th-TH', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface SessionTreeNode {
  session: ChatSession;
  depth: number;
}

function buildSessionTree(sessions: ChatSession[]): SessionTreeNode[] {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const childrenMap = new Map<string, ChatSession[]>();
  const roots: ChatSession[] = [];

  for (const s of sessions) {
    if (s.parentSessionId && byId.has(s.parentSessionId)) {
      const list = childrenMap.get(s.parentSessionId) || [];
      list.push(s);
      childrenMap.set(s.parentSessionId, list);
    } else {
      roots.push(s);
    }
  }

  roots.sort((a, b) => b.updatedAt - a.updatedAt);
  const result: SessionTreeNode[] = [];

  const visit = (node: ChatSession, depth: number) => {
    result.push({ session: node, depth });
    const kids = (childrenMap.get(node.id) || []).sort((a, b) => b.updatedAt - a.updatedAt);
    for (const child of kids) {
      visit(child, Math.min(depth + 1, 4));
    }
  };

  for (const root of roots) {
    visit(root, 0);
  }
  return result;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderUserTextWithMentions(text: string, members: AgentMember[]): React.ReactNode {
  if (!text.includes('@') || members.length === 0) return text;
  const names = [...members]
    .map((m) => m.name.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (names.length === 0) return text;

  const alternation = names.map(escapeRegExp).join('|');
  const pattern = new RegExp(`(@(?:${alternation}))`, 'gi');
  const parts = text.split(pattern);
  if (parts.length <= 1) return text;

  return parts.map((part, idx) => {
    if (part.startsWith('@')) {
      const matched = members.find(
        (m) => m.name.toLowerCase() === part.slice(1).toLowerCase()
      );
      if (matched) {
        const styles = getAgentColorInlineStyles(matched.color);
        return (
          <span
            key={idx}
            style={styles.avatarStyle}
            className="inline-flex items-center rounded px-1 py-0.2 border text-[12.5px] font-semibold align-baseline"
          >
            {part}
          </span>
        );
      }
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const PatchFailureCard: React.FC<{
  failure: PatchFailure;
  onOpenFile: (filename: string) => void;
}> = ({ failure, onOpenFile }) => {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(failure.replacement);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mt-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="font-medium text-amber-200">
              Patch ไม่สามารถจับคู่ข้อความเดิมใน <span className="font-mono">{failure.filename}</span> ได้อัตโนมัติ
            </div>
            <div className="text-amber-300/80 mt-0.5">{failure.reason}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200 hover:bg-amber-500/20 whitespace-nowrap shrink-0 transition-colors"
        >
          <span>{expanded ? 'ซ่อนโค้ด' : 'ดูโค้ดเพื่อวางเอง'}</span>
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/20 border border-amber-500/40 px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-amber-500/30 transition-colors whitespace-nowrap"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? 'คัดลอกโค้ดใหม่แล้ว' : 'คัดลอก Replacement'}</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenFile(failure.filename)}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900/70 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-slate-600 transition-colors whitespace-nowrap"
        >
          <FileCode2 className="h-3 w-3 text-sky-400" />
          <span>เปิดไฟล์ {failure.filename}</span>
        </button>
      </div>

      {expanded && (
        <div className="grid grid-cols-1 gap-2 pt-1">
          {failure.target && (
            <div className="rounded border border-rose-500/25 bg-[#080D1A] p-2">
              <div className="text-[10px] font-mono text-rose-300 mb-1">
                Target ที่ AI ค้นหา (ไม่พบตรงเป๊ะ):
              </div>
              <pre className="overflow-x-auto text-[11px] font-mono text-slate-300 whitespace-pre-wrap">
                {failure.target}
              </pre>
            </div>
          )}
          <div className="rounded border border-emerald-500/25 bg-[#080D1A] p-2">
            <div className="text-[10px] font-mono text-emerald-300 mb-1">
              Replacement (ข้อความใหม่ที่ AI แนะนำ):
            </div>
            <pre className="overflow-x-auto text-[11px] font-mono text-slate-200 whitespace-pre-wrap">
              {failure.replacement}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};

const FileOpsBlock: React.FC<{
  ops: AppliedFileOp[];
  onOpenFile: (filename: string, openDiff?: boolean, fileId?: string) => void;
}> = ({ ops, onOpenFile }) => {
  return (
    <div className="mt-3 space-y-2">
      {ops.map((op, idx) => (
        <div
          key={`${op.filename}-${idx}`}
          className="rounded-lg border border-slate-800 bg-[#0B1120]/90 p-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <FileCode2 className="h-4 w-4 text-sky-400 shrink-0" />
              <span className="font-mono text-xs font-medium text-slate-100 truncate">
                {op.filename}
              </span>
              <span className="text-xs text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="text-xs text-slate-400 truncate">
                {op.action === 'create'
                  ? 'สร้างไฟล์ใหม่'
                  : op.action === 'overwrite'
                  ? 'เขียนทับไฟล์'
                  : op.status === 'failed'
                  ? 'Patch ไม่สำเร็จ'
                  : op.status === 'partial'
                  ? 'Patch บางส่วน'
                  : 'Patch สำเร็จ'}
                {op.version > 0 ? ` (v${op.version})` : ''}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenFile(op.filename, false, op.fileId);
                }}
                className="rounded-md border border-slate-700/90 bg-slate-800/70 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                เปิดไฟล์
              </button>
              {op.status !== 'failed' && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenFile(op.filename, true, op.fileId);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <GitCompare className="h-3 w-3" />
                  <span>ดู Diff</span>
                </button>
              )}
            </div>
          </div>

          {op.summary && (
            <div className="mt-1 text-xs text-slate-400 pl-6">{op.summary}</div>
          )}

          {op.failures.map((failure, fIdx) => (
            <PatchFailureCard
              key={fIdx}
              failure={failure}
              onOpenFile={(fname) => onOpenFile(fname, false, op.fileId)}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

export const ChatPane: React.FC<ChatPaneProps> = ({
  team,
  sessions,
  activeSession,
  messages,
  streamingMessages,
  existingFiles,
  bibleCount,
  totalContextTokens,
  engineMode,
  fileIntentMode,
  workshopPhase,
  isGenerating,
  activeSpeaker,
  autoDebate,
  attachedSnippet,
  onChangeEngineMode,
  onCycleFileIntentMode,
  onChangeWorkshopPhase,
  onSynthesizeBlueprint,
  onOpenBible,
  onClearSnippet,
  onSendMessage,
  onContinueDebate,
  onSummonMember,
  onStartAutoDebate,
  onTogglePauseAutoDebate,
  onStopAutoDebate,
  onInterjectAutoDebate,
  onCancelGeneration,
  onToggleMemberMute,
  onUploadProjectFile,
  onOpenFile,
  onSaveCodeBlockToFile,
  onDeleteMessage,
  onEditUserMessage,
  onRegenerateFromMessage,
  onSwipeTurnVariant,
  onBranchFromMessage,
  onPinMessageToBible,
  onSelectDecisionOption,
  onPinDecisionToBible,
  onAcceptProposal,
  onRejectProposal,
  onAcceptAllProposals,
  onNewChatSession,
  onSelectChatSession,
  onDeleteChatSession,
  onEditTeam,
  inputFocusTrigger,
}) => {
  const [input, setInput] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showHistoryMenu, setShowHistoryMenu] = useState(false);
  const [showAutoDebateMenu, setShowAutoDebateMenu] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [pinnedFeedbackId, setPinnedFeedbackId] = useState<string | null>(null);

  // @Mention autocomplete state
  const [mentionQuery, setMentionQuery] = useState<{ start: number; end: number; query: string } | null>(null);
  const [mentionActiveIdx, setMentionActiveIdx] = useState(0);

  const feedEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const historyMenuRef = useRef<HTMLDivElement>(null);
  const autoDebateMenuRef = useRef<HTMLDivElement>(null);

  const sessionTree = useMemo(() => buildSessionTree(sessions), [sessions]);
  const parentSession = useMemo(
    () =>
      activeSession.parentSessionId
        ? sessions.find((s) => s.id === activeSession.parentSessionId) || null
        : null,
    [sessions, activeSession.parentSessionId]
  );

  const mentionCandidates = useMemo(() => {
    if (!mentionQuery) return [];
    const q = mentionQuery.query.trim().toLowerCase();
    if (!q) return team.members;
    return team.members.filter(
      (m) => m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)
    );
  }, [mentionQuery, team.members]);

  useEffect(() => {
    setMentionActiveIdx(0);
  }, [mentionQuery?.query]);

  // Auto-grow textarea cleanly for multi-line messages (Enter inserts newline)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 52), 180);
    el.style.height = `${nextHeight}px`;
  }, [input]);

  // Track the last message index for each turnGroupId so Swipe/Regenerate sits cleanly at turn end
  const lastIndexOfTurnGroup = useMemo(() => {
    const map = new Map<string, number>();
    messages.forEach((m, idx) => {
      if (m.turnGroupId) map.set(m.turnGroupId, idx);
    });
    return map;
  }, [messages]);

  useEffect(() => {
    if (!isGenerating) {
      setElapsedSec(0);
      return;
    }
    const start = Date.now();
    setElapsedSec(0);
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isGenerating]);

  const streamingCharCount = streamingMessages.reduce((acc, m) => acc + m.content.length, 0);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: streamingCharCount > 0 ? 'auto' : 'smooth' });
  }, [messages.length, streamingMessages.length, streamingCharCount, isGenerating]);

  useEffect(() => {
    if (inputFocusTrigger > 0) {
      textareaRef.current?.focus();
    }
  }, [inputFocusTrigger]);

  useEffect(() => {
    if (!showHistoryMenu && !showAutoDebateMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        showHistoryMenu &&
        historyMenuRef.current &&
        !historyMenuRef.current.contains(e.target as Node)
      ) {
        setShowHistoryMenu(false);
      }
      if (
        showAutoDebateMenu &&
        autoDebateMenuRef.current &&
        !autoDebateMenuRef.current.contains(e.target as Node)
      ) {
        setShowAutoDebateMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showHistoryMenu, showAutoDebateMenu]);

  const activeCount = team.members.filter((m) => !m.muted).length;
  const canContinue =
    !isGenerating &&
    !autoDebate.active &&
    activeCount > 0 &&
    messages.some((m) => m.senderType === 'user' || m.senderType === 'agent');

  const updateMentionStateFromCursor = (value: string, cursorPos: number) => {
    const beforeCursor = value.slice(0, cursorPos);
    const match = beforeCursor.match(/(?:^|[\s(\[{"'])@([^\s@]*)$/);
    if (match) {
      const query = match[1];
      const atStart = cursorPos - query.length - 1;
      setMentionQuery({ start: atStart, end: cursorPos, query });
    } else {
      setMentionQuery(null);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInput(val);
    updateMentionStateFromCursor(val, e.target.selectionStart ?? val.length);
  };

  const handleInsertMention = (member: AgentMember) => {
    if (!mentionQuery) return;
    const before = input.slice(0, mentionQuery.start);
    const after = input.slice(mentionQuery.end);
    const insertion = `@${member.name} `;
    const nextValue = `${before}${insertion}${after}`;
    const nextCursor = before.length + insertion.length;
    setInput(nextValue);
    setMentionQuery(null);
    window.requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (autoDebate.active) {
      if (!trimmed) return;
      onInterjectAutoDebate(trimmed);
      setInput('');
      setMentionQuery(null);
      return;
    }
    if ((!trimmed && !attachedSnippet) || isGenerating) return;
    onSendMessage(
      trimmed ||
        `ช่วยตรวจสอบและเสนอแนวทางปรับปรุงท่อนข้อความจากไฟล์ ${attachedSnippet?.filename} นี้หน่อย`
    );
    setInput('');
    setMentionQuery(null);
  };

  // Enter ALWAYS inserts a newline so users on desktop & mobile can format multi-line prompts freely.
  // Use Ctrl+Enter / Cmd+Enter or the Send button to submit.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery && mentionCandidates.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionActiveIdx((prev) => (prev + 1) % mentionCandidates.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionActiveIdx((prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen = mentionCandidates[mentionActiveIdx] || mentionCandidates[0];
        if (chosen) handleInsertMention(chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionQuery(null);
        return;
      }
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadProjectFile(file);
    }
    e.target.value = '';
  };

  const triggerPin = (msg: ChatMessage) => {
    onPinMessageToBible(msg);
    setPinnedFeedbackId(msg.id);
    window.setTimeout(() => setPinnedFeedbackId(null), 1600);
  };

  const fileIntentLabel =
    fileIntentMode === 'auto'
      ? 'Auto คิดเอง'
      : fileIntentMode === 'chat-only'
      ? 'คุยอย่างเดียว'
      : 'แก้ไฟล์ทันที';

  const fileIntentTitle =
    fileIntentMode === 'auto'
      ? 'Auto-Intent: AI ประเมินเองว่าจะคุยเฉยๆ เสนอ Proposal Diff หรือแก้ไฟล์ทันที (คลิกเพื่อเปลี่ยนโหมด)'
      : fileIntentMode === 'chat-only'
      ? 'โหมดคุยอย่างเดียว: ปิดการสร้าง/เสนอไฟล์ทั้งหมด (คลิกเพื่อเปลี่ยนโหมด)'
      : 'โหมดแก้ไฟล์ทันที: เขียน/อัปเดตไฟล์ลง Workbench ทันที (คลิกเพื่อเปลี่ยนโหมด)';

  const renderAgentCard = (msg: ChatMessage, idx: number, isLiveStream = false) => {
    const colorStyles = getAgentColorInlineStyles(msg.color);
    const turnId = msg.turnGroupId;
    const isTurnEnd = !isLiveStream && Boolean(turnId && lastIndexOfTurnGroup.get(turnId) === idx);
    const variantGroup =
      turnId && activeSession.turnVariants ? activeSession.turnVariants[turnId] : undefined;
    const totalVariants = variantGroup?.variants.length ?? 0;
    const currentVariantIdx = variantGroup?.activeIndex ?? 0;

    return (
      <div key={msg.id} className="group animate-message-enter flex items-start gap-3">
        <div
          style={colorStyles.avatarStyle}
          className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold shrink-0"
        >
          {msg.speaker.slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5 min-w-0">
              <span style={colorStyles.nameStyle} className="text-sm font-semibold">
                {msg.speaker}
              </span>
              {msg.role && (
                <>
                  <span className="text-xs text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-slate-400">{msg.role}</span>
                </>
              )}
              {msg.modelUsed && (
                <span className="rounded bg-slate-800/80 border border-slate-700/70 px-1.5 py-0.2 text-[10px] font-mono text-slate-400 truncate max-w-[160px]">
                  {msg.modelUsed}
                </span>
              )}
              {!isLiveStream && (
                <>
                  <span className="text-xs text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                    {formatTime(msg.timestamp)}
                  </span>
                </>
              )}
            </div>

            {!isLiveStream && (
              <div className="flex items-center gap-0.5 opacity-85 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity shrink-0">
                <button
                  type="button"
                  onClick={() => triggerPin(msg)}
                  title="ปักหมุดเข้า Project Bible (จำข้ามแชท)"
                  aria-label="ปักหมุดเข้า Project Bible"
                  className={`p-1 rounded hover:bg-slate-800 transition-colors ${
                    pinnedFeedbackId === msg.id
                      ? 'text-amber-300'
                      : 'text-slate-500 hover:text-amber-300'
                  }`}
                >
                  {pinnedFeedbackId === msg.id ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Pin className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onBranchFromMessage(msg.id)}
                  disabled={isGenerating}
                  title="แตกแขนงแชท (Branch) จากข้อความนี้"
                  aria-label="แตกแขนงแชทจากข้อความนี้"
                  className="p-1 rounded text-slate-500 hover:bg-slate-800 hover:text-violet-300 disabled:opacity-35 transition-colors"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                </button>
                {isTurnEnd && (
                  <button
                    type="button"
                    onClick={() => onRegenerateFromMessage(msg.id)}
                    disabled={isGenerating}
                    title="สร้างคำตอบรอบนี้ใหม่ (Regenerate & เก็บเวอร์ชันเก่าไว้สลับ)"
                    aria-label="Regenerate รอบนี้"
                    className="p-1 rounded text-slate-500 hover:bg-slate-800 hover:text-sky-300 disabled:opacity-35 transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteMessage(msg.id)}
                  title="ลบข้อความนี้"
                  aria-label="ลบข้อความนี้"
                  className="p-1 rounded text-slate-500 hover:bg-slate-800 hover:text-rose-400 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div
            className={`rounded-xl border px-4 py-3 ${
              isLiveStream
                ? 'border-sky-500/35 bg-[#162033]/90'
                : 'border-slate-800/90 bg-[#162033]/75'
            }`}
          >
            {msg.content ? (
              <MarkdownRenderer
                content={msg.content}
                compact
                onSaveCodeToFile={isLiveStream ? undefined : onSaveCodeBlockToFile}
              />
            ) : (
              <div className="flex items-center gap-1.5 py-1 text-xs text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce" />
                <span>กำลังเรียบเรียงความคิด...</span>
              </div>
            )}

            {isLiveStream && msg.isStreaming && msg.content && (
              <span className="inline-block ml-1 h-3.5 w-1.5 align-middle bg-sky-400 animate-pulse" />
            )}

            {/* Decision / Option Voting Cards */}
            {!isLiveStream &&
              msg.decisions &&
              msg.decisions.map((dec) => (
                <DecisionVoteCard
                  key={dec.id}
                  decision={dec}
                  team={team}
                  onSelectOption={(decId, opt, followUp) =>
                    onSelectDecisionOption(msg.id, decId, opt, followUp)
                  }
                  onPinDecision={onPinDecisionToBible}
                />
              ))}

            {/* Proposal Diff Staging Cards (Accept / Reject before modifying files) */}
            {!isLiveStream && msg.proposals && msg.proposals.length > 0 && (
              <ProposalStagingCard
                proposals={msg.proposals}
                existingFiles={existingFiles}
                onAcceptProposal={(propId) => onAcceptProposal(msg.id, propId)}
                onRejectProposal={(propId) => onRejectProposal(msg.id, propId)}
                onAcceptAll={() => onAcceptAllProposals(msg.id)}
                onOpenFile={onOpenFile}
              />
            )}

            {/* Directly Applied File Operations */}
            {!isLiveStream && msg.fileOps && msg.fileOps.length > 0 && (
              <FileOpsBlock ops={msg.fileOps} onOpenFile={onOpenFile} />
            )}
          </div>

          {/* Turn Swipe Bar & Quick Regenerate */}
          {isTurnEnd && totalVariants > 1 && turnId && (
            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
              <div className="inline-flex items-center rounded-md border border-slate-800 bg-[#0D1424] px-1 py-0.5 font-mono tabular-nums">
                <button
                  type="button"
                  onClick={() => onSwipeTurnVariant(turnId, -1)}
                  disabled={currentVariantIdx <= 0 || isGenerating}
                  aria-label="เวอร์ชันก่อนหน้า"
                  className="p-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-30"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1.5 text-slate-300">
                  {currentVariantIdx + 1} / {totalVariants}
                </span>
                <button
                  type="button"
                  onClick={() => onSwipeTurnVariant(turnId, 1)}
                  disabled={currentVariantIdx >= totalVariants - 1 || isGenerating}
                  aria-label="เวอร์ชันถัดไป"
                  className="p-0.5 text-slate-400 hover:text-sky-300 disabled:opacity-30"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="text-slate-500">สลับเวอร์ชันบทสนทนารอบนี้</span>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="flex h-full flex-col bg-[#0F172A] min-w-0 overflow-hidden">
      {/* Top Header */}
      <header className="flex items-center justify-between gap-2 px-3.5 sm:px-5 h-13 border-b border-slate-800/90 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-sm font-semibold text-slate-100 truncate">{team.name}</h1>
          <span className="text-xs text-slate-600 shrink-0" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
            {activeCount}/{team.members.length}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Project Bible Button */}
          <button
            type="button"
            onClick={onOpenBible}
            title="เปิด Project Bible (ความจำหลักข้ามแชทและข้าม Branch)"
            className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 sm:px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
          >
            <BookMarked className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">Bible</span>
            <span className="font-mono text-[11px] tabular-nums">({bibleCount})</span>
          </button>

          {/* New Chat Button */}
          <button
            type="button"
            onClick={onNewChatSession}
            title="ขึ้นแชทใหม่ (เก็บประวัติแชทเดิมไว้)"
            className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-800/60 px-2 sm:px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-sky-300 hover:border-sky-500/50 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden md:inline">แชทใหม่</span>
          </button>

          {/* Branch Tree Chat History Dropdown */}
          <div className="relative" ref={historyMenuRef}>
            <button
              type="button"
              onClick={() => setShowHistoryMenu((prev) => !prev)}
              title="ประวัติแชทและ Branch Tree ทั้งหมดของทีมนี้"
              className="inline-flex items-center gap-1 rounded-md px-2 sm:px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-slate-100 transition-colors whitespace-nowrap"
            >
              <History className="h-3.5 w-3.5 text-slate-400" />
              <span className="hidden md:inline">ประวัติ</span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                ({sessions.length})
              </span>
            </button>

            {showHistoryMenu && (
              <div className="absolute right-0 top-full mt-1.5 z-40 w-80 sm:w-96 max-w-[calc(100vw-24px)] rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-slate-200">
                    ประวัติแชท & Branch Tree · {team.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onNewChatSession();
                      setShowHistoryMenu(false);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 hover:text-sky-300"
                  >
                    <Plus className="h-3 w-3" />
                    <span>แชทใหม่</span>
                  </button>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/80">
                  {sessionTree.map(({ session, depth }) => {
                    const isCurrent = session.id === activeSession.id;
                    const msgCount = session.messages.filter(
                      (m) => m.senderType !== 'system'
                    ).length;
                    return (
                      <div
                        key={session.id}
                        style={{ paddingLeft: `${12 + depth * 16}px` }}
                        className={`flex items-center justify-between gap-2 pr-3 py-2.5 transition-colors ${
                          isCurrent ? 'bg-slate-800/75' : 'hover:bg-slate-800/40'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectChatSession(session.id);
                            setShowHistoryMenu(false);
                          }}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            {depth > 0 && (
                              <CornerDownRight className="h-3 w-3 text-violet-400 shrink-0" />
                            )}
                            {session.parentSessionId && (
                              <GitBranch className="h-3 w-3 text-violet-400 shrink-0" />
                            )}
                            <span
                              className={`text-xs font-medium truncate ${
                                isCurrent ? 'text-sky-300' : 'text-slate-200'
                              }`}
                            >
                              {session.title}
                            </span>
                          </div>
                          {session.branchedFromPreview && (
                            <div className="mt-0.5 text-[10px] text-violet-300/75 truncate">
                              แตกจาก: &ldquo;{session.branchedFromPreview}&rdquo;
                            </div>
                          )}
                          <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                            {msgCount} ข้อความ · {formatShortDate(session.updatedAt)}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteChatSession(session.id);
                          }}
                          title="ลบประวัติแชทนี้"
                          aria-label={`ลบแชท ${session.title}`}
                          className="p-1.5 rounded-md text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 shrink-0 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onEditTeam}
            title="ตั้งค่าสมาชิก สี โมเดลแยกตัวละคร และ System Prompt"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 min-h-[34px] text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Member Mute / Unmute + Direct Summon Roster Strip */}
      <div className="flex items-center gap-2 px-3.5 sm:px-5 py-2 border-b border-slate-800/80 bg-[#0D1424]/70 overflow-x-auto shrink-0">
        <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0 mr-1">
          สมาชิก:
        </span>
        {team.members.map((member) => {
          const colorStyles = getAgentColorInlineStyles(member.color);
          return (
            <div
              key={member.id}
              className={`inline-flex items-center rounded-md border text-xs transition-colors whitespace-nowrap shrink-0 overflow-hidden ${
                member.muted
                  ? 'border-slate-800 bg-slate-900/50 text-slate-500 opacity-65 hover:opacity-95'
                  : 'border-slate-700/80 bg-slate-800/60 text-slate-200 hover:border-slate-600'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleMemberMute(member.id)}
                title={
                  member.muted
                    ? `คลิกเพื่อเปิดเสียง ${member.name} (${member.role})`
                    : `คลิกเพื่อ Mute ${member.name} (${member.role})${
                        member.modelOverride ? ` · Model: ${member.modelOverride}` : ''
                      }`
                }
                className="inline-flex items-center gap-1.5 px-2 py-1 hover:bg-slate-700/40 transition-colors"
              >
                <span
                  style={member.muted ? undefined : colorStyles.avatarStyle}
                  className={`inline-flex h-4 w-4 items-center justify-center rounded-full border text-[10px] font-semibold ${
                    member.muted ? 'bg-slate-800 text-slate-500 border-slate-700' : ''
                  }`}
                >
                  {member.name.slice(0, 1).toUpperCase()}
                </span>
                <span className={member.muted ? 'line-through' : 'font-medium'}>
                  {member.name}
                </span>
                <span className="text-[11px] text-slate-500">{member.role}</span>
                {member.muted ? (
                  <VolumeX className="h-3 w-3 text-rose-400/80 ml-0.5" />
                ) : (
                  <Volume2 className="h-3 w-3 text-slate-400 ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onSummonMember(member.id)}
                disabled={isGenerating || autoDebate.active}
                title={`เรียก ${member.name} ออกมาขยายความ/โต้แย้งแทรกกลางวงทันที`}
                aria-label={`เรียก ${member.name} พูดแทรกทันที`}
                className="inline-flex items-center justify-center border-l border-slate-700/70 px-1.5 py-1 text-slate-400 hover:bg-sky-500/20 hover:text-sky-300 disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
              >
                <AtSign className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Workshop Phase Pipeline Strip */}
      <div className="flex items-center justify-between gap-2 px-3.5 sm:px-5 py-1.5 border-b border-slate-800/80 bg-[#0B1120]/70 overflow-x-auto shrink-0">
        <div className="flex items-center gap-1 shrink-0">
          {WORKSHOP_PHASES.map((phase) => {
            const isActive = workshopPhase === phase.id;
            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => onChangeWorkshopPhase(phase.id)}
                title={phase.description}
                className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-500/45'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 border border-transparent'
                }`}
              >
                {phase.shortLabel}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onSynthesizeBlueprint}
          disabled={isGenerating || activeCount === 0}
          title="ให้ทีมสังเคราะห์บทสนทนา + Project Bible ทั้งหมดออกมาเป็นเอกสาร Blueprint เต็มรูปแบบ"
          className="inline-flex items-center gap-1 rounded-md border border-violet-500/35 bg-violet-500/12 px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
        >
          <FileText className="h-3 w-3" />
          <span>สรุป Blueprint</span>
        </button>
      </div>

      {/* Active Branch Banner */}
      {parentSession && (
        <div className="flex items-center justify-between gap-2 border-b border-violet-500/25 bg-violet-500/10 px-3.5 sm:px-5 py-1.5 text-[11px] text-violet-200 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <GitBranch className="h-3.5 w-3.5 text-violet-400 shrink-0" />
            <span className="truncate">
              กำลังอยู่ใน Branch ที่แตกมาจาก <strong>{parentSession.title}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelectChatSession(parentSession.id)}
            className="text-violet-300 underline underline-offset-2 hover:text-white whitespace-nowrap shrink-0"
          >
            กลับแชทแม่
          </button>
        </div>
      )}

      {/* Group Chat Feed */}
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-5 py-5 space-y-5">
        {messages.map((msg, idx) => {
          if (msg.senderType === 'system') {
            return (
              <div
                key={msg.id}
                className={`group animate-message-enter flex items-start justify-between gap-2 rounded-lg border px-4 py-3 text-xs leading-relaxed ${
                  msg.isError
                    ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                    : 'border-slate-800 bg-slate-900/60 text-slate-400'
                }`}
              >
                <span className="break-words min-w-0 flex-1">{msg.content}</span>
                <button
                  type="button"
                  onClick={() => onDeleteMessage(msg.id)}
                  title="ลบข้อความนี้"
                  aria-label="ลบข้อความนี้"
                  className="p-1 rounded text-slate-500 opacity-70 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-slate-800 hover:text-rose-400 shrink-0 transition-opacity"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          }

          if (msg.senderType === 'user') {
            const isEditing = editingMsgId === msg.id;
            return (
              <div key={msg.id} className="group animate-message-enter flex justify-end">
                <div className="max-w-[90%] sm:max-w-[85%] rounded-xl border border-sky-500/25 bg-sky-500/10 px-4 py-3">
                  <div className="flex items-center justify-between gap-4 mb-1">
                    <span className="text-xs font-semibold text-sky-300">คุณ (Director)</span>
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums mr-1">
                        {formatTime(msg.timestamp)}
                      </span>
                      {!isEditing && (
                        <div className="flex items-center gap-0.5 opacity-85 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditingText(msg.content);
                            }}
                            disabled={isGenerating}
                            title="แก้ไขข้อความและส่งใหม่ (Edit & Regenerate)"
                            aria-label="แก้ไขข้อความ"
                            className="p-1 rounded text-slate-400 hover:bg-slate-800 hover:text-sky-300 disabled:opacity-35 transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRegenerateFromMessage(msg.id)}
                            disabled={isGenerating}
                            title="ให้ทีมตอบคำถามนี้ใหม่ (Regenerate)"
                            aria-label="Regenerate จากข้อความนี้"
                            className="p-1 rounded text-slate-400 hover:bg-slate-800 hover:text-sky-300 disabled:opacity-35 transition-colors"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onBranchFromMessage(msg.id)}
                            disabled={isGenerating}
                            title="แตกแขนงแชท (Branch) จากจุดนี้"
                            aria-label="แตกแขนงแชทจากจุดนี้"
                            className="p-1 rounded text-slate-400 hover:bg-slate-800 hover:text-violet-300 disabled:opacity-35 transition-colors"
                          >
                            <GitBranch className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => triggerPin(msg)}
                            title="ปักหมุดเข้า Project Bible"
                            aria-label="ปักหมุดเข้า Project Bible"
                            className="p-1 rounded text-slate-400 hover:bg-slate-800 hover:text-amber-300 transition-colors"
                          >
                            {pinnedFeedbackId === msg.id ? (
                              <Check className="h-3.5 w-3.5 text-amber-300" />
                            ) : (
                              <Pin className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteMessage(msg.id)}
                            title="ลบข้อความนี้"
                            aria-label="ลบข้อความนี้"
                            className="p-1 rounded text-slate-400 hover:bg-slate-800 hover:text-rose-400 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {msg.snippetRef && (
                    <div className="mb-2.5 rounded-md border border-slate-700/80 bg-[#0B1120]/90 p-2.5">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-sky-300 mb-1">
                        <Code2 className="h-3 w-3" />
                        <span>
                          {msg.snippetRef.filename} (L{msg.snippetRef.startLine}–L
                          {msg.snippetRef.endLine})
                        </span>
                      </div>
                      <pre className="max-h-28 overflow-auto text-[11px] font-mono text-slate-300 whitespace-pre-wrap">
                        {msg.snippetRef.text}
                      </pre>
                    </div>
                  )}

                  {isEditing ? (
                    <div className="space-y-2 min-w-[240px] sm:min-w-[340px]">
                      <textarea
                        rows={3}
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        autoFocus
                        className="w-full rounded-lg border border-sky-500/50 bg-[#0B1120] p-2.5 text-xs text-slate-100 leading-relaxed focus:outline-none resize-y"
                      />
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingMsgId(null)}
                          className="rounded-md border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!editingText.trim()) return;
                            onEditUserMessage(msg.id, editingText.trim(), true);
                            setEditingMsgId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25"
                        >
                          <GitBranch className="h-3 w-3" />
                          <span>แตก Branch & ส่งใหม่</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!editingText.trim()) return;
                            onEditUserMessage(msg.id, editingText.trim(), false);
                            setEditingMsgId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>บันทึก & ส่งใหม่</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-[13.5px] leading-relaxed text-slate-100 whitespace-pre-wrap break-words">
                      {renderUserTextWithMentions(msg.content, team.members)}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          return renderAgentCard(msg, idx, false);
        })}

        {/* Live Real-Time Streaming Bubbles */}
        {streamingMessages.map((sMsg, sIdx) => renderAgentCard(sMsg, sIdx, true))}

        {/* Live Status & Cancel Bar */}
        {isGenerating && (
          <div className="animate-message-enter flex items-center justify-between gap-3 rounded-lg border border-slate-800/80 bg-slate-900/60 px-3 py-2 text-xs text-slate-300">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex items-center gap-1 shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce" />
              </div>
              <span className="truncate">
                {activeSpeaker
                  ? `${activeSpeaker.speaker}${activeSpeaker.role ? ` (${activeSpeaker.role})` : ''} กำลังพิมพ์สด...`
                  : engineMode === 'roundtable'
                  ? `${team.name} กำลังประชุม Roundtable ทีละคน...`
                  : `${team.name} กำลังระดมสมองเชิงลึก...`}
              </span>
              {elapsedSec > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                  {elapsedSec}s
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onCancelGeneration}
              className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
            >
              หยุด
            </button>
          </div>
        )}

        <div ref={feedEndRef} />
      </div>

      {/* Bottom Composer */}
      <div className="border-t border-slate-800/90 bg-[#0D1424]/90 p-3 sm:p-3.5 shrink-0 space-y-2">
        {/* Live Auto-Debate Control Banner */}
        {autoDebate.active && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-500/40 bg-violet-500/12 px-3 py-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  autoDebate.paused ? 'bg-amber-400' : 'bg-violet-400 animate-pulse'
                }`}
              />
              <span className="font-semibold text-violet-200 whitespace-nowrap font-mono tabular-nums">
                Auto-Debate · รอบ {autoDebate.currentRound}/{autoDebate.totalRounds}
              </span>
              <span className="text-slate-300 truncate hidden sm:inline">
                {autoDebate.paused
                  ? 'พักชั่วคราว — พิมพ์แทรกกลางวงหรือกดทำต่อได้'
                  : 'กำลังถกอัตโนมัติ — พิมพ์ด้านล่างเพื่อแทรกความเห็นได้ทันที'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onTogglePauseAutoDebate}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  autoDebate.paused
                    ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                    : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                }`}
              >
                {autoDebate.paused ? (
                  <>
                    <Play className="h-3 w-3" />
                    <span>ทำต่อ</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3 w-3" />
                    <span>พัก</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onStopAutoDebate}
                className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/25 transition-colors whitespace-nowrap"
              >
                <Square className="h-3 w-3" />
                <span>หยุด</span>
              </button>
            </div>
          </div>
        )}

        {attachedSnippet && (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-sky-300">
                <Code2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  แนบท่อนจาก {attachedSnippet.filename} (บรรทัด {attachedSnippet.startLine}–
                  {attachedSnippet.endLine})
                </span>
              </div>
              <pre className="mt-1 max-h-16 overflow-hidden text-[11px] font-mono text-slate-300 whitespace-pre-wrap line-clamp-3">
                {attachedSnippet.text}
              </pre>
            </div>
            <button
              type="button"
              onClick={onClearSnippet}
              aria-label="ลบท่อนโค้ดที่แนบ"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Composer Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.json,.js,.html,.py"
              onChange={handleFilePicked}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isGenerating || autoDebate.active}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700/90 bg-slate-800/70 px-2 py-1.5 text-[11.5px] font-medium text-slate-300 hover:border-slate-600 hover:text-slate-100 disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Paperclip className="h-3.5 w-3.5 shrink-0" />
              <span>แนบไฟล์</span>
            </button>

            <button
              type="button"
              onClick={onContinueDebate}
              disabled={!canContinue}
              className="inline-flex items-center gap-1 rounded-md border border-violet-500/35 bg-violet-500/12 px-2 py-1.5 text-[11.5px] font-medium text-violet-200 hover:bg-violet-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <MessageSquarePlus className="h-3.5 w-3.5 shrink-0" />
              <span>ถกกันต่อ</span>
            </button>

            {/* Auto-Debate 2-5 Rounds Popover */}
            <div className="relative" ref={autoDebateMenuRef}>
              <button
                type="button"
                onClick={() => setShowAutoDebateMenu((prev) => !prev)}
                disabled={!canContinue}
                title="สั่งทีมถกเถียงต่อเนื่องอัตโนมัติ 2–5 รอบ (กดพักหรือพิมพ์แทรกกลางวงได้ทุกเมื่อ)"
                className="inline-flex items-center gap-1 rounded-md border border-fuchsia-500/35 bg-fuchsia-500/12 px-2 py-1.5 text-[11.5px] font-medium text-fuchsia-200 hover:bg-fuchsia-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <Repeat className="h-3.5 w-3.5 shrink-0" />
                <span>Auto ถก</span>
                <ChevronUp
                  className={`h-3 w-3 transition-transform ${showAutoDebateMenu ? 'rotate-180' : ''}`}
                />
              </button>

              {showAutoDebateMenu && (
                <div className="absolute left-0 bottom-full mb-1.5 z-40 w-64 rounded-xl border border-slate-700 bg-[#0F172A] p-3 shadow-2xl space-y-2">
                  <div className="text-[11px] font-semibold text-slate-200">
                    Auto-Debate ต่อเนื่อง (แทรกได้ตลอด)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[2, 3, 4, 5].map((rounds) => (
                      <button
                        key={rounds}
                        type="button"
                        onClick={() => {
                          setShowAutoDebateMenu(false);
                          onStartAutoDebate(rounds);
                        }}
                        className="rounded-lg border border-fuchsia-500/35 bg-fuchsia-500/12 py-1.5 text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 hover:border-fuchsia-400 transition-colors font-mono tabular-nums"
                      >
                        {rounds} รอบ
                      </button>
                    ))}
                  </div>
                  <p className="text-[10.5px] leading-relaxed text-slate-400">
                    ทีมจะถกเจาะลึก โต้แย้งจุดอ่อน และสรุปข้อเสนอในรอบสุดท้าย คุณสามารถกดพักหรือพิมพ์แทรกกลางวงได้ทันที
                  </p>
                </div>
              )}
            </div>

            {/* Engine Mode Toggle: XML Stream vs Deep Roundtable */}
            <button
              type="button"
              onClick={() =>
                onChangeEngineMode(engineMode === 'xml-stream' ? 'roundtable' : 'xml-stream')
              }
              title={
                engineMode === 'xml-stream'
                  ? 'โหมด XML Stream: ไหลสดเร็ว ประหยัด โต้เถียงหลายจังหวะใน 1 คอล (คลิกเพื่อสลับเป็น Deep Roundtable)'
                  : 'โหมด Deep Roundtable: เรียก AI ผลัดกันคิดทีละตัวละคร ใช้โมเดล/Temperature แยกตามตัวละครได้ (คลิกเพื่อสลับกลับ)'
              }
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                engineMode === 'roundtable'
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  : 'border-sky-500/35 bg-sky-500/12 text-sky-200 hover:bg-sky-500/20'
              }`}
            >
              {engineMode === 'roundtable' ? (
                <>
                  <Users2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Roundtable</span>
                </>
              ) : (
                <>
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  <span>XML Stream</span>
                </>
              )}
            </button>

            {/* Auto-Intent File Director 3-State Toggle */}
            <button
              type="button"
              onClick={onCycleFileIntentMode}
              title={fileIntentTitle}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                fileIntentMode === 'auto'
                  ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300 hover:bg-emerald-500/20'
                  : fileIntentMode === 'auto-apply'
                  ? 'border-amber-500/35 bg-amber-500/12 text-amber-300 hover:bg-amber-500/20'
                  : 'border-slate-700/90 bg-slate-800/70 text-slate-300 hover:border-slate-600'
              }`}
            >
              {fileIntentMode === 'auto' ? (
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
              ) : fileIntentMode === 'auto-apply' ? (
                <FilePenLine className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{fileIntentLabel}</span>
            </button>
          </div>

          <span
            title="ขนาดบริบทโดยประมาณที่จะส่งในรอบถัดไป (ประวัติแชท + Bible + ไฟล์ที่เลือก)"
            className="hidden sm:inline font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap"
          >
            ~{formatTokenCount(totalContextTokens)} tok
          </span>
        </div>

        {/* Input Box with @Mention Autocomplete & Multi-Line Enter Support */}
        <div className="relative">
          {mentionQuery && mentionCandidates.length > 0 && (
            <div
              role="listbox"
              aria-label="เลือกสมาชิกที่ต้องการ @Mention"
              className="absolute left-0 right-0 bottom-full mb-1.5 z-40 max-h-52 overflow-y-auto rounded-xl border border-slate-700 bg-[#0F172A] p-1.5 shadow-2xl"
            >
              <div className="px-2.5 py-1 text-[10.5px] font-medium text-slate-400">
                เลือกสมาชิกเพื่อเรียกเจาะจง (@Mention)
              </div>
              {mentionCandidates.map((member, idx) => {
                const colorStyles = getAgentColorInlineStyles(member.color);
                const isSelected = idx === mentionActiveIdx;
                return (
                  <button
                    key={member.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleInsertMention(member);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-sky-500/20 text-sky-100'
                        : 'text-slate-200 hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        style={colorStyles.avatarStyle}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-md border text-[10px] font-bold shrink-0"
                      >
                        {member.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="font-semibold truncate">@{member.name}</span>
                      <span className="text-[11px] text-slate-400 truncate">{member.role}</span>
                    </div>
                    {member.muted && (
                      <span className="text-[10px] text-rose-400 shrink-0">Muted</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              rows={2}
              value={input}
              onChange={handleInputChange}
              onClick={(e) =>
                updateMentionStateFromCursor(
                  e.currentTarget.value,
                  e.currentTarget.selectionStart ?? e.currentTarget.value.length
                )
              }
              onKeyUp={(e) => {
                if (
                  e.key === 'ArrowLeft' ||
                  e.key === 'ArrowRight' ||
                  e.key === 'Home' ||
                  e.key === 'End'
                ) {
                  updateMentionStateFromCursor(
                    e.currentTarget.value,
                    e.currentTarget.selectionStart ?? e.currentTarget.value.length
                  );
                }
              }}
              onKeyDown={handleKeyDown}
              disabled={!autoDebate.active && isGenerating}
              placeholder={
                autoDebate.active
                  ? `พิมพ์แทรกกลางวงได้เลย (เช่น @${team.members[0]?.name || 'สมาชิก'} ลองมองมุมกลับดู...)`
                  : activeCount === 0
                  ? 'เปิดเสียงสมาชิกอย่างน้อย 1 คนด้านบนก่อนพิมพ์...'
                  : `คุยปรึกษา ระดมสมอง หรือพิมพ์ @ชื่อสมาชิก เพื่อเรียกเจาะจง...`
              }
              className="flex-1 min-h-[52px] max-h-[180px] overflow-y-auto rounded-lg border border-slate-700/90 bg-[#0B1120] px-3.5 py-2.5 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20 resize-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={
                autoDebate.active
                  ? !input.trim()
                  : isGenerating || activeCount === 0 || (!input.trim() && !attachedSnippet)
              }
              aria-label={autoDebate.active ? 'แทรกกลางวง' : 'ส่งข้อความ'}
              className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-lg px-3.5 sm:px-4 text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 ${
                autoDebate.active
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
              }`}
            >
              <Send className="h-3.5 w-3.5" />
              <span>{autoDebate.active ? 'แทรกกลางวง' : 'ส่ง'}</span>
            </button>
          </form>

          <div className="mt-1 flex items-center justify-between gap-2 px-0.5 text-[10.5px] text-slate-500">
            <span className="inline-flex items-center gap-1 truncate">
              <CornerDownLeft className="h-3 w-3 shrink-0" />
              <span>Enter ขึ้นบรรทัดใหม่ · พิมพ์ @ เรียกชื่อสมาชิก</span>
            </span>
            <span className="hidden sm:inline font-mono shrink-0">Ctrl+Enter ส่ง</span>
          </div>
        </div>
      </div>
    </section>
  );
};
