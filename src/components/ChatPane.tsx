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
  Reply,
  Quote,
  Maximize2,
  Minimize2,
  ClipboardList,
  FileDown,
  HelpCircle,
  Globe,
  ExternalLink,
  Layers,
  MoreHorizontal,
  Sliders,
  Split,
  Clock,
  Activity,
  Brain,
  Wand2,
  Loader2,
  Minimize2 as CompactIcon,
  Rocket,
  SkipForward,
  CheckCircle2,
  Crosshair,
  Mic,
  MicOff,
  Headphones,
  Gamepad2,
  Download,
  Image as ImageIcon,
  ScanText,
} from 'lucide-react';
import {
  AgentMember,
  ApiPreset,
  AppliedFileOp,
  AutoDebateState,
  AutonomousPipelineState,
  ChatMessage,
  ChatSession,
  CustomPipelinePreset,
  DecisionCardData,
  DecisionOption,
  EngineMode,
  FileIntentMode,
  PatchFailure,
  PipelinePresetId,
  ProjectFile,
  ReasoningEffort,
  ReplyQuoteRef,
  SelectionSnippet,
  SkillItem,
  TeamPreset,
  UiPreferences,
  WorkshopPhase,
} from '../types';
import { getAgentColorInlineStyles } from '../data/presets';
import { resolveAgentLiveStatus } from '../utils/agentStatus';
import { getAllPipelinePresets } from '../data/pipelinePresets';
import { formatTokenCount } from '../utils/tokens';
import { WORKSHOP_PHASES } from '../services/geminiService';
import { AgentActivityLog } from './AgentActivityLog';
import {
  createVoiceRecognizer,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  PodcastPlayerSnapshot,
  podcastVoicePlayer,
  VoiceLang,
  VoiceRecognitionController,
} from '../utils/voiceDirector';
import { MarkdownRenderer } from './MarkdownRenderer';
import { DecisionVoteCard } from './DecisionVoteCard';
import { ProposalStagingCard } from './ProposalStagingCard';
import { StudioSettingsTabInput } from './StudioSettingsModal';
import { APP_VERSION } from '../data/changelog';
import { OrnateHeroFrame, OrnateRibbonBadge } from './OrnateSvgArt';
import { buildSandboxedSrcDoc } from '../utils/uiPreviewBuilder';
import {
  exportHtmlToPdf,
  exportHtmlToPng,
  exportMarkdownToPdf,
  exportRawFile,
  exportSvgFile,
  exportSvgToPdf,
  exportSvgToPng,
  exportToDocx,
} from '../utils/artifactExporter';
import { BinaryMediaPreview } from './BinaryMediaPreview';
import {
  formatFileSize,
  isBinaryImageProjectFile,
  isLegacyCorruptedBinaryFile,
  isPdfProjectFile,
} from '../utils/binaryFileProcessor';
import { isMediaVisionFailureText } from '../utils/imageOcrEngine';

interface ChatPaneProps {
  team: TeamPreset;
  sessions: ChatSession[];
  activeSession: ChatSession;
  messages: ChatMessage[];
  streamingMessages: ChatMessage[];
  existingFiles: ProjectFile[];
  bibleCount: number;
  totalContextTokens: number;
  sessionTotalTokens: number;
  engineMode: EngineMode;
  fileIntentMode: FileIntentMode;
  workshopPhase: WorkshopPhase;
  isGenerating: boolean;
  activeSpeaker: { speaker: string; role?: string; modelUsed?: string } | null;
  autoDebate: AutoDebateState;
  pipeline: AutonomousPipelineState;
  attachedSnippet: SelectionSnippet | null;
  replyTo: ReplyQuoteRef | null;
  skills: SkillItem[];
  activeSkillIds: string[];
  uiPrefs: UiPreferences;
  apiPresets: ApiPreset[];
  activeApiPresetId?: string;
  reasoningEffort: ReasoningEffort;
  continuingMessageId?: string | null;
  isCompactingMemory?: boolean;
  onSelectApiPreset: (presetId: string) => void;
  onChangeReasoningEffort: (effort: ReasoningEffort) => void;
  onOpenExternalBridge: (draftPrompt?: string) => void;
  onOpenPlaytest: () => void;
  onCompactMemory: () => void;
  onClearCompactedMemory: () => void;
  onUpdateUiPrefs: (patch: Partial<UiPreferences>) => void;
  onToggleSkill: (skillId: string) => void;
  onOpenSkillsModal: () => void;
  onOpenStudioSettings: (tab?: StudioSettingsTabInput) => void;
  onOpenUpdateLog: () => void;
  hasUnreadUpdate?: boolean;
  onOpenUsageStats: () => void;
  onOpenMeetingMinutes: () => void;
  onOpenChatExport: () => void;
  onOpenHandbook: (topic?: string) => void;
  onSetReplyTo: (ref: ReplyQuoteRef | null) => void;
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
  customPipelinePresets?: CustomPipelinePreset[];
  onOpenPipelineBuilder?: () => void;
  onStartPipeline: (
    presetId: PipelinePresetId,
    goal: string,
    pauseAfterEachStage: boolean
  ) => void;
  onTogglePausePipeline: () => void;
  onApprovePipelineStage: (directionNote?: string) => void;
  onSkipPipelineStage: () => void;
  onStopPipeline: () => void;
  onCancelGeneration: () => void;
  onToggleMemberMute: (memberId: string) => void;
  onUploadProjectFile: (file: File, source?: 'upload' | 'paste' | 'drop') => void;
  onOpenFile: (filename: string, openDiff?: boolean, fileId?: string) => void;
  onOpenImageToNotes?: (options?: {
    mode?: 'local-ocr' | 'vision-ai';
    triggerReason?: string;
    retryMessageId?: string;
  }) => void;
  onSaveCodeBlockToFile: (code: string, lang: string) => void;
  onPickElementToChat?: (snippet: SelectionSnippet, instruction?: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onEditUserMessage: (messageId: string, newContent: string, createBranch: boolean) => void;
  onRegenerateFromMessage: (messageId: string) => void;
  onContinueTruncated: (msg: ChatMessage) => void;
  onReparseMessage: (messageId: string) => void;
  onReparseSession: () => void;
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
  onAcceptProposal: (
    messageId: string,
    proposalId: string,
    overrideContent?: string,
    customSummary?: string
  ) => void;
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
  existingFiles: ProjectFile[];
  onOpenFile: (filename: string, openDiff?: boolean, fileId?: string) => void;
}> = ({ ops, existingFiles, onOpenFile }) => {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [doneKey, setDoneKey] = useState<{ key: string; label: string } | null>(null);

  const findFile = (op: AppliedFileOp): ProjectFile | undefined => {
    if (op.fileId) {
      const byId = existingFiles.find((f) => f.id === op.fileId);
      if (byId) return byId;
    }
    return existingFiles.find(
      (f) => f.filename.toLowerCase() === op.filename.toLowerCase()
    );
  };

  const flashDone = (key: string, label: string) => {
    setDoneKey({ key, label });
    window.setTimeout(() => setDoneKey((prev) => (prev?.key === key ? null : prev)), 1800);
  };

  return (
    <div className="mt-3 space-y-2 min-w-0 max-w-full">
      {ops.map((op, idx) => {
        const key = `${op.filename}-${idx}`;
        const fileObj = findFile(op);
        const content = fileObj?.content || '';
        const lower = op.filename.toLowerCase();
        const ext = lower.includes('.') ? lower.split('.').pop() || '' : '';
        const isSvgDoc = ext === 'svg' || /^<svg\b/i.test(content.trim());
        const isHtmlDoc = ext === 'html' || ext === 'htm';
        const isMdDoc = ext === 'md' || ext === 'markdown';
        const isTextDoc = isMdDoc || ext === 'txt' || !ext;
        const canPdf = Boolean(content) && (isTextDoc || isHtmlDoc || isSvgDoc);
        const canPng = Boolean(content) && (isSvgDoc || isHtmlDoc);
        const canDocx = Boolean(content) && isTextDoc;
        const title = op.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '') || 'document';
        const downloadLabel = isSvgDoc
          ? 'โหลด .svg'
          : isTextDoc
          ? 'โหลด .md'
          : ext
          ? `โหลด .${ext}`
          : 'โหลดไฟล์';
        const downloadFilename = isTextDoc && !isMdDoc ? `${title}.md` : op.filename;

        return (
          <div
            key={key}
            className="rounded-xl border border-slate-800 bg-[#0B1120]/90 p-2.5 space-y-2 overflow-hidden max-w-full min-w-0"
          >
            {/* Header: filename wraps cleanly on narrow mobile viewports */}
            <div className="flex items-start gap-2 min-w-0">
              <FileCode2 className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="font-mono text-xs font-medium text-slate-100 break-all [overflow-wrap:anywhere] leading-snug">
                  {op.filename}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                  <span>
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
                  {doneKey?.key === key && (
                    <span className="font-medium text-emerald-300">· {doneKey.label}</span>
                  )}
                </div>
              </div>
            </div>

            {op.summary && (
              <div className="text-xs text-slate-400 pl-6 break-words [overflow-wrap:anywhere] leading-relaxed">
                {op.summary}
              </div>
            )}

            {/* Action bar: wraps cleanly inside card bounds */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/75">
              {canPdf && (
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={async (e) => {
                    e.stopPropagation();
                    setBusyKey(`${key}-pdf`);
                    try {
                      if (isSvgDoc) {
                        await exportSvgToPdf(content, `${title}.pdf`, { title, theme: 'light' });
                      } else if (isHtmlDoc) {
                        const htmlDoc = buildSandboxedSrcDoc('html', content, 'light', {
                          entryFilename: op.filename,
                          projectFiles: existingFiles,
                          enableBundling: true,
                        });
                        await exportHtmlToPdf(htmlDoc, `${title}.pdf`, { title, theme: 'light' });
                      } else {
                        await exportMarkdownToPdf(content, `${title}.pdf`, {
                          title,
                          theme: 'light',
                        });
                      }
                      flashDone(key, 'โหลด PDF แล้ว');
                    } catch {
                      flashDone(key, 'ส่งออก PDF ไม่สำเร็จ');
                    } finally {
                      setBusyKey(null);
                    }
                  }}
                  title="ดาวน์โหลดไฟล์นี้เป็นเอกสาร PDF"
                  className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/12 px-2 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/25 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {busyKey === `${key}-pdf` ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <FileText className="h-3 w-3" />
                  )}
                  <span>PDF</span>
                </button>
              )}

              {canPng && (
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={async (e) => {
                    e.stopPropagation();
                    setBusyKey(`${key}-png`);
                    try {
                      if (isSvgDoc) {
                        await exportSvgToPng(content, `${title}.png`, {
                          scale: 2,
                          background: 'dark',
                        });
                      } else {
                        const htmlDoc = buildSandboxedSrcDoc('html', content, 'dark', {
                          entryFilename: op.filename,
                          projectFiles: existingFiles,
                          enableBundling: true,
                        });
                        await exportHtmlToPng(htmlDoc, `${title}.png`, {
                          scale: 2,
                          background: 'dark',
                        });
                      }
                      flashDone(key, 'โหลด PNG แล้ว');
                    } catch {
                      flashDone(key, 'ส่งออก PNG ไม่สำเร็จ');
                    } finally {
                      setBusyKey(null);
                    }
                  }}
                  title="ดาวน์โหลดภาพนี้เป็น PNG"
                  className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/12 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {busyKey === `${key}-png` ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ImageIcon className="h-3 w-3" />
                  )}
                  <span>PNG</span>
                </button>
              )}

              {canDocx && (
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={async (e) => {
                    e.stopPropagation();
                    setBusyKey(`${key}-docx`);
                    try {
                      await exportToDocx({
                        title,
                        content,
                        format: isMdDoc ? 'markdown' : 'text',
                        filename: `${title}.docx`,
                      });
                      flashDone(key, 'โหลด .docx แล้ว');
                    } catch {
                      flashDone(key, 'ส่งออก Word ไม่สำเร็จ');
                    } finally {
                      setBusyKey(null);
                    }
                  }}
                  title="ดาวน์โหลดเป็นเอกสาร Word (.docx)"
                  className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/20 disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {busyKey === `${key}-docx` ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Download className="h-3 w-3" />
                  )}
                  <span>Word (.docx)</span>
                </button>
              )}

              {Boolean(content) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isSvgDoc) {
                      exportSvgFile(content, op.filename);
                    } else {
                      exportRawFile(content, downloadFilename);
                    }
                    flashDone(key, `${downloadLabel}แล้ว`);
                  }}
                  title={`ดาวน์โหลดไฟล์ ${downloadFilename}`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700/90 bg-slate-800/80 px-2 py-1 text-[11px] font-medium text-slate-200 hover:border-emerald-500/45 hover:text-emerald-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  <span>{downloadLabel}</span>
                </button>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenFile(op.filename, false, op.fileId);
                }}
                className="rounded-md border border-slate-700/90 bg-slate-800/70 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300 transition-colors whitespace-nowrap cursor-pointer"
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
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <GitCompare className="h-3 w-3" />
                  <span>ดู Diff</span>
                </button>
              )}
            </div>

            {op.failures.map((failure, fIdx) => (
              <PatchFailureCard
                key={fIdx}
                failure={failure}
                onOpenFile={(fname) => onOpenFile(fname, false, op.fileId)}
              />
            ))}
          </div>
        );
      })}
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
  sessionTotalTokens,
  engineMode,
  fileIntentMode,
  workshopPhase,
  isGenerating,
  activeSpeaker,
  autoDebate,
  pipeline,
  attachedSnippet,
  replyTo,
  skills,
  activeSkillIds,
  uiPrefs,
  apiPresets,
  activeApiPresetId,
  reasoningEffort,
  continuingMessageId,
  isCompactingMemory,
  onSelectApiPreset,
  onChangeReasoningEffort,
  onOpenExternalBridge,
  onOpenPlaytest,
  onCompactMemory,
  onClearCompactedMemory,
  onUpdateUiPrefs,
  onToggleSkill,
  onOpenSkillsModal,
  onOpenStudioSettings,
  onOpenUpdateLog,
  hasUnreadUpdate,
  onOpenUsageStats,
  onOpenMeetingMinutes,
  onOpenChatExport,
  onOpenHandbook,
  onSetReplyTo,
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
  customPipelinePresets = [],
  onOpenPipelineBuilder,
  onStartPipeline,
  onTogglePausePipeline,
  onApprovePipelineStage,
  onSkipPipelineStage,
  onStopPipeline,
  onCancelGeneration,
  onToggleMemberMute,
  onUploadProjectFile,
  onOpenFile,
  onOpenImageToNotes,
  onSaveCodeBlockToFile,
  onPickElementToChat,
  onDeleteMessage,
  onEditUserMessage,
  onRegenerateFromMessage,
  onContinueTruncated,
  onReparseMessage,
  onReparseSession,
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
  const [showPipelineMenu, setShowPipelineMenu] = useState(false);
  const [selectedPipelinePreset, setSelectedPipelinePreset] =
    useState<PipelinePresetId>('build-polish');
  const [pipelineGoalDraft, setPipelineGoalDraft] = useState('');
  const [pipelineDirectionNote, setPipelineDirectionNote] = useState('');
  const [pipelineCheckpoint, setPipelineCheckpoint] = useState(true);
  const [showZenToolsMenu, setShowZenToolsMenu] = useState(false);
  const [showRoomControls, setShowRoomControls] = useState(false);
  const [showMoreActionsMenu, setShowMoreActionsMenu] = useState(false);
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [pinnedFeedbackId, setPinnedFeedbackId] = useState<string | null>(null);
  const [expandedMsgIds, setExpandedMsgIds] = useState<Record<string, boolean>>({});
  const [expandedThoughtIds, setExpandedThoughtIds] = useState<Record<string, boolean>>({});
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  // Highlight/select text inside any message to quote & reply
  const [selectionCandidate, setSelectionCandidate] = useState<ReplyQuoteRef | null>(null);

  // @Mention autocomplete state
  const [mentionQuery, setMentionQuery] = useState<{ start: number; end: number; query: string } | null>(null);
  const [mentionActiveIdx, setMentionActiveIdx] = useState(0);

  // /Slash skill autocomplete state
  const [slashQuery, setSlashQuery] = useState<{ start: number; end: number; query: string } | null>(null);
  const [slashActiveIdx, setSlashActiveIdx] = useState(0);

  // Voice Director (Speech-to-Text + Multi-Agent Podcast TTS)
  const sttSupported = useMemo(() => isSpeechRecognitionSupported(), []);
  const ttsSupported = useMemo(() => isSpeechSynthesisSupported(), []);
  const [isListening, setIsListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>(uiPrefs.defaultVoiceLang || 'th-TH');
  const [interimSpeech, setInterimSpeech] = useState('');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [podcastAutoRead, setPodcastAutoRead] = useState<boolean>(
    Boolean(uiPrefs.defaultPodcastAutoRead)
  );
  const [podcastSnap, setPodcastSnap] = useState<PodcastPlayerSnapshot>(() =>
    podcastVoicePlayer.getSnapshot()
  );
  const recognizerRef = useRef<VoiceRecognitionController | null>(null);
  const seenVoiceMsgIdsRef = useRef<Set<string>>(new Set());

  const feedContainerRef = useRef<HTMLDivElement>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const historyMenuRef = useRef<HTMLDivElement>(null);
  const autoDebateMenuRef = useRef<HTMLDivElement>(null);
  const pipelineMenuRef = useRef<HTMLDivElement>(null);
  const zenToolsRef = useRef<HTMLDivElement>(null);
  const moreActionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (uiPrefs.defaultVoiceLang) {
      setVoiceLang(uiPrefs.defaultVoiceLang);
    }
  }, [uiPrefs.defaultVoiceLang]);

  useEffect(() => {
    if (typeof uiPrefs.defaultPodcastSpeed === 'number') {
      podcastVoicePlayer.setSpeed(uiPrefs.defaultPodcastSpeed);
    }
  }, [uiPrefs.defaultPodcastSpeed]);

  useEffect(() => {
    if (typeof uiPrefs.defaultPodcastAutoRead === 'boolean') {
      setPodcastAutoRead(uiPrefs.defaultPodcastAutoRead);
    }
  }, [uiPrefs.defaultPodcastAutoRead]);

  const [expandedMediaFileId, setExpandedMediaFileId] = useState<string | null>(null);
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [isComposerDragOver, setIsComposerDragOver] = useState(false);
  const pasteNoticeTimerRef = useRef<number | null>(null);

  const expandedMediaFile = useMemo(
    () =>
      expandedMediaFileId
        ? existingFiles.find((f) => f.id === expandedMediaFileId) || null
        : null,
    [expandedMediaFileId, existingFiles]
  );

  useEffect(() => {
    if (!expandedMediaFile) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpandedMediaFileId(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [expandedMediaFile]);

  useEffect(() => {
    const unsub = podcastVoicePlayer.subscribe(setPodcastSnap);
    return () => {
      unsub();
      recognizerRef.current?.stop();
      podcastVoicePlayer.stop();
      if (pasteNoticeTimerRef.current !== null) {
        window.clearTimeout(pasteNoticeTimerRef.current);
      }
    };
  }, []);

  // Keep track of seen message IDs; auto-enqueue newly finished AI messages when Podcast Auto-Read is ON
  useEffect(() => {
    const aiMsgs = messages.filter(
      (m) => m.senderType === 'agent' && !m.isError && m.content.trim().length > 0
    );
    if (!podcastAutoRead) {
      seenVoiceMsgIdsRef.current = new Set(aiMsgs.map((m) => m.id));
      return;
    }
    if (isGenerating) return;
    const unseen = aiMsgs.filter((m) => !seenVoiceMsgIdsRef.current.has(m.id));
    if (unseen.length > 0) {
      unseen.forEach((m) => seenVoiceMsgIdsRef.current.add(m.id));
      podcastVoicePlayer.enqueue(
        unseen.map((m) => ({
          id: m.id,
          speaker: m.speaker,
          role: m.role,
          text: m.content,
        }))
      );
    }
  }, [messages, podcastAutoRead, isGenerating]);

  const handleToggleVoiceMic = () => {
    if (!sttSupported) return;
    setVoiceError(null);
    if (isListening) {
      recognizerRef.current?.stop();
      setIsListening(false);
      setInterimSpeech('');
      return;
    }
    const ctrl = createVoiceRecognizer({
      lang: voiceLang,
      onStart: () => {
        setIsListening(true);
        setInterimSpeech('');
      },
      onInterim: (txt) => {
        setInterimSpeech(txt);
      },
      onFinal: (finalText) => {
        setInput((prev) => {
          const trimmed = prev.trimEnd();
          return trimmed ? `${trimmed} ${finalText}` : finalText;
        });
        setInterimSpeech('');
        textareaRef.current?.focus();
      },
      onEnd: () => {
        setIsListening(false);
        setInterimSpeech('');
      },
      onError: (msg) => {
        setIsListening(false);
        setInterimSpeech('');
        setVoiceError(msg);
        window.setTimeout(() => setVoiceError(null), 4000);
      },
    });
    recognizerRef.current = ctrl;
    ctrl?.start();
  };

  const handlePlayLatestTurnPodcast = () => {
    if (!ttsSupported) return;
    const recentAgents: ChatMessage[] = [];
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.senderType === 'user') break;
      if (m.senderType === 'agent' && !m.isError && m.content.trim()) {
        recentAgents.unshift(m);
      }
    }
    if (recentAgents.length === 0) return;
    podcastVoicePlayer.stop();
    podcastVoicePlayer.enqueue(
      recentAgents.map((m) => ({
        id: m.id,
        speaker: m.speaker,
        role: m.role,
        text: m.content,
      }))
    );
  };

  const handleCyclePodcastSpeed = () => {
    const speeds = [0.85, 1.0, 1.15, 1.3, 1.5];
    const curIdx = speeds.findIndex((s) => Math.abs(s - podcastSnap.speed) < 0.06);
    const next = speeds[(curIdx + 1) % speeds.length];
    podcastVoicePlayer.setSpeed(next);
  };

  const sessionTree = useMemo(() => buildSessionTree(sessions), [sessions]);
  const parentSession = useMemo(
    () =>
      activeSession.parentSessionId
        ? sessions.find((s) => s.id === activeSession.parentSessionId) || null
        : null,
    [sessions, activeSession.parentSessionId]
  );

  const activeSkills = useMemo(
    () => skills.filter((s) => activeSkillIds.includes(s.id)),
    [skills, activeSkillIds]
  );

  const mentionCandidates = useMemo(() => {
    if (!mentionQuery) return [];
    const q = mentionQuery.query.trim().toLowerCase();
    if (!q) return team.members;
    return team.members.filter(
      (m) => m.name.toLowerCase().includes(q) || m.role.toLowerCase().includes(q)
    );
  }, [mentionQuery, team.members]);

  const slashCandidates = useMemo(() => {
    if (!slashQuery) return [];
    const q = slashQuery.query.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter(
      (s) =>
        s.slug.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
    );
  }, [slashQuery, skills]);

  useEffect(() => {
    setMentionActiveIdx(0);
  }, [mentionQuery?.query]);

  useEffect(() => {
    setSlashActiveIdx(0);
  }, [slashQuery?.query]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 40), 150);
    el.style.height = `${nextHeight}px`;
  }, [input]);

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
    if (
      !showHistoryMenu &&
      !showAutoDebateMenu &&
      !showPipelineMenu &&
      !showZenToolsMenu &&
      !showMoreActionsMenu
    )
      return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (showHistoryMenu && historyMenuRef.current && !historyMenuRef.current.contains(target)) {
        setShowHistoryMenu(false);
      }
      if (
        showAutoDebateMenu &&
        autoDebateMenuRef.current &&
        !autoDebateMenuRef.current.contains(target)
      ) {
        setShowAutoDebateMenu(false);
      }
      if (
        showPipelineMenu &&
        pipelineMenuRef.current &&
        !pipelineMenuRef.current.contains(target)
      ) {
        setShowPipelineMenu(false);
      }
      if (showZenToolsMenu && zenToolsRef.current && !zenToolsRef.current.contains(target)) {
        setShowZenToolsMenu(false);
      }
      if (
        showMoreActionsMenu &&
        moreActionsRef.current &&
        !moreActionsRef.current.contains(target)
      ) {
        setShowMoreActionsMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [
    showHistoryMenu,
    showAutoDebateMenu,
    showPipelineMenu,
    showZenToolsMenu,
    showMoreActionsMenu,
  ]);

  const activeCount = team.members.filter((m) => !m.muted).length;
  const canContinue =
    !isGenerating &&
    !autoDebate.active &&
    !pipeline.active &&
    activeCount > 0 &&
    messages.some((m) => m.senderType === 'user' || m.senderType === 'agent');
  const canLaunchPipeline =
    !isGenerating && !autoDebate.active && !pipeline.active && activeCount > 0;

  const handleFeedSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setSelectionCandidate(null);
      return;
    }
    const text = sel.toString().trim();
    if (text.length < 4) {
      setSelectionCandidate(null);
      return;
    }
    let node: Node | null = sel.anchorNode;
    let msgEl: HTMLElement | null = null;
    while (node) {
      if (node instanceof HTMLElement && node.dataset.msgId) {
        msgEl = node;
        break;
      }
      node = node.parentNode;
    }
    if (!msgEl) {
      setSelectionCandidate(null);
      return;
    }
    const msgId = msgEl.dataset.msgId;
    const found = messages.find((m) => m.id === msgId);
    if (!found) {
      setSelectionCandidate(null);
      return;
    }
    setSelectionCandidate({
      messageId: found.id,
      speaker: found.speaker,
      role: found.role,
      color: found.color,
      excerpt: text.slice(0, 360),
      isSelection: true,
    });
  };

  const scrollToMessage = (messageId: string) => {
    const el = feedContainerRef.current?.querySelector(`[data-msg-id="${messageId}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(messageId);
      window.setTimeout(() => setHighlightedMsgId(null), 1800);
    }
  };

  const updateTriggersFromCursor = (value: string, cursorPos: number) => {
    const beforeCursor = value.slice(0, cursorPos);
    const atMatch = beforeCursor.match(/(?:^|[\s(\[{"'])@([^\s@]*)$/);
    if (atMatch) {
      const query = atMatch[1];
      const atStart = cursorPos - query.length - 1;
      setMentionQuery({ start: atStart, end: cursorPos, query });
      setSlashQuery(null);
      return;
    }

    const slashMatch = beforeCursor.match(/(?:^|\s)\/([a-zA-Z0-9_-]*)$/);
    if (slashMatch) {
      const query = slashMatch[1];
      const slashStart = cursorPos - query.length - 1;
      setSlashQuery({ start: slashStart, end: cursorPos, query });
      setMentionQuery(null);
      return;
    }

    setMentionQuery(null);
    setSlashQuery(null);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInput(val);
    updateTriggersFromCursor(val, e.target.selectionStart ?? val.length);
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

  const handleSelectSlashSkill = (skill: SkillItem) => {
    if (!slashQuery) return;
    if (!activeSkillIds.includes(skill.id)) {
      onToggleSkill(skill.id);
    }
    const before = input.slice(0, slashQuery.start);
    const after = input.slice(slashQuery.end);
    const nextValue = `${before}${after}`.replace(/^\s+/, '');
    setInput(nextValue);
    setSlashQuery(null);
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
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
      setSlashQuery(null);
      return;
    }
    if ((!trimmed && !attachedSnippet && !replyTo) || isGenerating) return;
    onSendMessage(
      trimmed ||
        (replyTo
          ? `ช่วยขยายความและวิเคราะห์เพิ่มเติมในประเด็นที่อ้างอิงจาก ${replyTo.speaker} นี้หน่อย`
          : `ช่วยตรวจสอบและเสนอแนวทางปรับปรุงท่อนข้อความจากไฟล์ ${attachedSnippet?.filename} นี้หน่อย`)
    );
    setInput('');
    setMentionQuery(null);
    setSlashQuery(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionQuery && mentionCandidates.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionActiveIdx((prev) => (prev + 1) % mentionCandidates.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionActiveIdx(
          (prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length
        );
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

    if (slashQuery && slashCandidates.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashActiveIdx((prev) => (prev + 1) % slashCandidates.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashActiveIdx(
          (prev) => (prev - 1 + slashCandidates.length) % slashCandidates.length
        );
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        const chosen = slashCandidates[slashActiveIdx] || slashCandidates[0];
        if (chosen) handleSelectSlashSkill(chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashQuery(null);
        return;
      }
    }

    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    }
  };

  const flashPasteNotice = (text: string) => {
    setPasteNotice(text);
    if (pasteNoticeTimerRef.current !== null) {
      window.clearTimeout(pasteNoticeTimerRef.current);
    }
    pasteNoticeTimerRef.current = window.setTimeout(() => {
      setPasteNotice(null);
      pasteNoticeTimerRef.current = null;
    }, 2600);
  };

  const createNamedClipboardFile = (rawFile: File, idx: number): File => {
    const existingName = (rawFile.name || '').trim();
    const isGenericName =
      !existingName ||
      /^(image|blob|clipboard|pasted)(\.[a-z0-9]+)?$/i.test(existingName);
    if (!isGenericName) return rawFile;

    const mime = rawFile.type || 'image/png';
    const ext =
      mime === 'image/jpeg'
        ? 'jpg'
        : mime === 'image/webp'
        ? 'webp'
        : mime === 'image/gif'
        ? 'gif'
        : mime === 'application/pdf'
        ? 'pdf'
        : 'png';
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(
      d.getHours()
    )}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const suffix = idx > 0 ? `-${idx + 1}` : '';
    const prefix = ext === 'pdf' ? 'pasted-doc' : 'pasted-image';
    return new File([rawFile], `${prefix}-${stamp}${suffix}.${ext}`, {
      type: mime,
      lastModified: Date.now(),
    });
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    picked.forEach((file) => onUploadProjectFile(file, 'upload'));
    e.target.value = '';
  };

  const handleComposerPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (isGenerating || autoDebate.active) return;
    const dt = e.clipboardData;
    if (!dt) return;

    const pastedFiles: File[] = [];
    const seenKeys = new Set<string>();

    if (dt.items && dt.items.length > 0) {
      for (let i = 0; i < dt.items.length; i += 1) {
        const item = dt.items[i];
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) {
            const key = `${f.name}-${f.size}-${f.type}-${i}`;
            if (!seenKeys.has(key)) {
              seenKeys.add(key);
              pastedFiles.push(f);
            }
          }
        }
      }
    } else if (dt.files && dt.files.length > 0) {
      for (let i = 0; i < dt.files.length; i += 1) {
        pastedFiles.push(dt.files[i]);
      }
    }

    if (pastedFiles.length === 0) return;

    const plainText = dt.getData('text/plain');
    if (!plainText || !plainText.trim()) {
      e.preventDefault();
    }

    const namedFiles = pastedFiles.map((f, idx) => createNamedClipboardFile(f, idx));
    namedFiles.forEach((file) => onUploadProjectFile(file, 'paste'));
    flashPasteNotice(
      namedFiles.length === 1
        ? `วางจากคลิปบอร์ดแล้ว: ${namedFiles[0].name}`
        : `วาง ${namedFiles.length} ไฟล์จากคลิปบอร์ดแล้ว`
    );
  };

  const handleComposerDragOver = (e: React.DragEvent<HTMLFormElement>) => {
    if (isGenerating || autoDebate.active) return;
    if (e.dataTransfer?.types && Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
      if (!isComposerDragOver) setIsComposerDragOver(true);
    }
  };

  const handleComposerDragLeave = (e: React.DragEvent<HTMLFormElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsComposerDragOver(false);
  };

  const handleComposerDrop = (e: React.DragEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsComposerDragOver(false);
    if (isGenerating || autoDebate.active) return;
    const dropped = Array.from(e.dataTransfer?.files || []);
    if (dropped.length === 0) return;
    dropped.forEach((file) => onUploadProjectFile(file, 'drop'));
    flashPasteNotice(
      dropped.length === 1
        ? `แนบไฟล์แล้ว: ${dropped[0].name}`
        : `แนบ ${dropped.length} ไฟล์เรียบร้อยแล้ว`
    );
  };

  const triggerPin = (msg: ChatMessage) => {
    onPinMessageToBible(msg);
    setPinnedFeedbackId(msg.id);
    window.setTimeout(() => setPinnedFeedbackId(null), 1600);
  };

  const startReplyToMessage = (msg: ChatMessage) => {
    const cleanExcerpt = msg.content.replace(/\s+/g, ' ').trim().slice(0, 220);
    onSetReplyTo({
      messageId: msg.id,
      speaker: msg.speaker,
      role: msg.role,
      color: msg.color,
      excerpt: cleanExcerpt,
      isSelection: false,
    });
    textareaRef.current?.focus();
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

  const fontSizeClass =
    uiPrefs.fontSize === 'sm'
      ? 'text-[13px]'
      : uiPrefs.fontSize === 'lg'
      ? 'text-[15.5px]'
      : 'text-sm';

  const densitySpacing = uiPrefs.density === 'compact' ? 'space-y-3 py-3' : 'space-y-5 py-5';

  const renderReplyQuoteChip = (ref: ReplyQuoteRef) => (
    <button
      type="button"
      onClick={() => scrollToMessage(ref.messageId)}
      className="mb-2 flex w-full items-start gap-2 rounded-lg border-l-2 border-sky-400 bg-[#0B1120]/80 px-2.5 py-1.5 text-left hover:bg-[#0B1120] transition-colors"
    >
      <Quote className="h-3 w-3 text-sky-400 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="text-[10.5px] font-semibold text-sky-300 truncate">
          อ้างอิง {ref.speaker}
          {ref.isSelection ? ' (ท่อนที่เลือก)' : ''}
        </div>
        <div className="text-[11px] text-slate-400 line-clamp-2">{ref.excerpt}</div>
      </div>
    </button>
  );

  const renderAgentCard = (msg: ChatMessage, idx: number, isLiveStream = false) => {
    const colorStyles = getAgentColorInlineStyles(msg.color);
    const turnId = msg.turnGroupId;
    const isTurnEnd = !isLiveStream && Boolean(turnId && lastIndexOfTurnGroup.get(turnId) === idx);
    const variantGroup =
      turnId && activeSession.turnVariants ? activeSession.turnVariants[turnId] : undefined;
    const totalVariants = variantGroup?.variants.length ?? 0;
    const currentVariantIdx = variantGroup?.activeIndex ?? 0;

    const isLongFoldable =
      !isLiveStream && uiPrefs.foldLongMessages && msg.content.length > 900;
    const isExpanded = Boolean(expandedMsgIds[msg.id]);
    const shownContent =
      isLongFoldable && !isExpanded ? `${msg.content.slice(0, 620)}\n\n...` : msg.content;

    return (
      <div
        key={msg.id}
        data-msg-id={msg.id}
        className={`group animate-message-enter flex items-start gap-2.5 sm:gap-3 rounded-xl transition-all min-w-0 max-w-full ${
          highlightedMsgId === msg.id ? 'ring-2 ring-sky-400/70 bg-sky-500/5 p-1.5 -m-1.5' : ''
        }`}
      >
        <div
          style={colorStyles.avatarStyle}
          className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold shrink-0"
        >
          {msg.speaker.slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0 max-w-full overflow-x-hidden">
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
                <>
                  <span className="text-xs text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[10.5px] font-mono text-slate-500 truncate max-w-[140px]">
                    {msg.modelUsed}
                  </span>
                </>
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
                {ttsSupported && msg.content.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (podcastSnap.currentId === msg.id && podcastSnap.status !== 'idle') {
                        podcastVoicePlayer.stop();
                      } else {
                        podcastVoicePlayer.speakSingle({
                          id: msg.id,
                          speaker: msg.speaker,
                          role: msg.role,
                          text: msg.content,
                        });
                      }
                    }}
                    title={
                      podcastSnap.currentId === msg.id && podcastSnap.status !== 'idle'
                        ? 'หยุดอ่านออกเสียง'
                        : `ฟัง ${msg.speaker} อ่านออกเสียง (Podcast TTS)`
                    }
                    aria-label="อ่านออกเสียงข้อความนี้"
                    className={`p-1 rounded hover:bg-slate-800 transition-colors ${
                      podcastSnap.currentId === msg.id && podcastSnap.status !== 'idle'
                        ? 'text-emerald-300 bg-emerald-500/15'
                        : 'text-slate-500 hover:text-emerald-300'
                    }`}
                  >
                    {podcastSnap.currentId === msg.id && podcastSnap.status !== 'idle' ? (
                      <Square className="h-3.5 w-3.5 fill-current" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startReplyToMessage(msg)}
                  title="Reply อ้างอิงข้อความนี้"
                  aria-label="Reply ข้อความนี้"
                  className="p-1 rounded text-slate-500 hover:bg-slate-800 hover:text-sky-300 transition-colors"
                >
                  <Reply className="h-3.5 w-3.5" />
                </button>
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
                {msg.content.length > 180 && team.members.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => onReparseMessage(msg.id)}
                    disabled={isGenerating}
                    title="แยกบับเบิลย้อนหลัง (Re-parse ออฟไลน์ ฟรี 0 Token)"
                    aria-label="แยกบับเบิลย้อนหลัง"
                    className="p-1 rounded text-slate-500 hover:bg-slate-800 hover:text-emerald-300 disabled:opacity-35 transition-colors"
                  >
                    <Split className="h-3.5 w-3.5" />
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
            className={`rounded-xl border px-4 py-3 ${fontSizeClass} ${
              isLiveStream || continuingMessageId === msg.id
                ? 'border-sky-500/35 bg-[#162033]/90'
                : 'border-slate-800/90 bg-[#162033]/75'
            }`}
          >
            {/* Collapsible Model Thinking / Reasoning Accordion */}
            {msg.thoughts && msg.thoughts.trim().length > 0 && (
              <div className="mb-2.5 rounded-lg border border-violet-500/25 bg-violet-950/20 overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedThoughtIds((prev) => ({
                      ...prev,
                      [msg.id]: !prev[msg.id],
                    }))
                  }
                  className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] font-medium text-violet-300 hover:bg-violet-500/10 transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <Brain
                      className={`h-3.5 w-3.5 text-violet-400 shrink-0 ${
                        isLiveStream && !msg.content ? 'animate-pulse' : ''
                      }`}
                    />
                    <span className="truncate">
                      {isLiveStream && !msg.content
                        ? 'กำลังคิดวิเคราะห์เบื้องหลัง...'
                        : `ความคิดเบื้องหลัง (${msg.thoughts.length.toLocaleString()} ตัวอักษร)`}
                    </span>
                  </span>
                  {expandedThoughtIds[msg.id] ? (
                    <ChevronUp className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 shrink-0" />
                  )}
                </button>
                {expandedThoughtIds[msg.id] && (
                  <div className="border-t border-violet-500/20 px-3 py-2 text-[11.5px] leading-relaxed text-violet-200/80 whitespace-pre-wrap max-h-64 overflow-y-auto font-mono">
                    {msg.thoughts}
                  </div>
                )}
              </div>
            )}

            {/* Claude-Style Live & Completed Activity Log (Top of card — before & after answering) */}
            {msg.activityLog && msg.activityLog.length > 0 && (
              <AgentActivityLog
                steps={msg.activityLog}
                teamMembers={team.members}
                isLive={isLiveStream}
                placement="top"
                onOpenFileByName={(filename) => onOpenFile(filename)}
              />
            )}

            {msg.content ? (
              <>
                <MarkdownRenderer
                  content={shownContent}
                  compact={uiPrefs.fontSize === 'sm'}
                  isStreaming={isLiveStream || continuingMessageId === msg.id}
                  teamMembers={team.members}
                  onSaveCodeToFile={
                    isLiveStream || continuingMessageId === msg.id
                      ? undefined
                      : onSaveCodeBlockToFile
                  }
                  onPickElementToChat={
                    isLiveStream || continuingMessageId === msg.id
                      ? undefined
                      : onPickElementToChat
                  }
                />
                {isLongFoldable && (
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedMsgIds((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
                    }
                    className="mt-2 inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-slate-700/80"
                  >
                    {isExpanded ? (
                      <>
                        <ChevronUp className="h-3 w-3" />
                        <span>พับเก็บข้อความยาว</span>
                      </>
                    ) : (
                      <>
                        <ChevronDown className="h-3 w-3" />
                        <span>อ่านฉบับเต็ม ({msg.content.length.toLocaleString()} ตัวอักษร)</span>
                      </>
                    )}
                  </button>
                )}
              </>
            ) : (
              <div className="flex items-center gap-1.5 py-1 text-xs text-slate-400">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.2s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce [animation-delay:-0.1s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-bounce" />
                <span>
                  {msg.thoughts ? 'กำลังคิดวิเคราะห์และเตรียมตอบ...' : 'กำลังเรียบเรียงความคิด...'}
                </span>
              </div>
            )}

            {((isLiveStream && msg.isStreaming) || continuingMessageId === msg.id) &&
              msg.content && (
                <span className="inline-block ml-1 h-3.5 w-1.5 align-middle bg-sky-400 animate-pulse" />
              )}

            {/* Live Google Search Grounding Sources */}
            {msg.sources && msg.sources.length > 0 && (
              <div className="mt-3 pt-2.5 border-t border-slate-800/80 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-emerald-400">
                  <Globe className="h-3 w-3" />
                  <span>แหล่งอ้างอิงจาก Google Search ({msg.sources.length})</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {msg.sources.map((src, sIdx) => (
                    <a
                      key={sIdx}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-200 hover:bg-emerald-500/20 max-w-[260px]"
                    >
                      <span className="truncate">{src.title || src.url}</span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0 opacity-80" />
                    </a>
                  ))}
                </div>
              </div>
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

            {/* Handoff & Sub-Batch Progress Report Card */}
            {!isLiveStream && msg.workReport && (
              <AgentActivityLog
                workReport={msg.workReport}
                teamMembers={team.members}
                onOpenFileByName={(filename) => onOpenFile(filename)}
                onTriggerHandoff={(nextOwner, nextTask) => {
                  const directive = nextTask
                    ? `@${nextOwner} รับไม้ต่อเลยครับ — งานถัดไป: ${nextTask}`
                    : `@${nextOwner} รับไม้ต่อจากรอบก่อนหน้าและทำขั้นถัดไปต่อเลยครับ`;
                  onSendMessage(directive);
                }}
                isBusy={isGenerating || autoDebate.active || pipeline.active}
              />
            )}

            {/* Proposal Diff Staging Cards */}
            {!isLiveStream && msg.proposals && msg.proposals.length > 0 && (
              <ProposalStagingCard
                proposals={msg.proposals}
                existingFiles={existingFiles}
                activeSessionId={activeSession.id}
                onAcceptProposal={(propId, overrideContent, customSummary) =>
                  onAcceptProposal(msg.id, propId, overrideContent, customSummary)
                }
                onRejectProposal={(propId) => onRejectProposal(msg.id, propId)}
                onAcceptAll={() => onAcceptAllProposals(msg.id)}
                onOpenFile={onOpenFile}
              />
            )}

            {/* Directly Applied File Operations */}
            {!isLiveStream && msg.fileOps && msg.fileOps.length > 0 && (
              <FileOpsBlock
                ops={msg.fileOps}
                existingFiles={existingFiles}
                onOpenFile={onOpenFile}
              />
            )}

            {/* Auto-Updated Project Bible Entries */}
            {!isLiveStream && msg.bibleUpdates && msg.bibleUpdates.length > 0 && (
              <div className="mt-3 rounded-lg border border-amber-500/35 bg-amber-500/10 p-2.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-amber-200">
                    <BookMarked className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span>
                      อัปเดต Project Bible อัตโนมัติแล้ว ({msg.bibleUpdates.length} รายการ)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenBible}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                  >
                    <span>เปิด Project Bible</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {msg.bibleUpdates.map((upd) => (
                    <span
                      key={upd.id}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] border ${
                        upd.isUpdate
                          ? 'border-sky-500/35 bg-sky-500/10 text-sky-200'
                          : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                      }`}
                    >
                      <span className="font-mono text-[10px]">
                        {upd.isUpdate ? '↻' : '+'}
                      </span>
                      <span className="truncate max-w-[220px]">{upd.title}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Smart Media/Vision Failure Recovery Banner (Switch to Local OCR or Batched Vision -> .md) */}
            {!isLiveStream &&
              onOpenImageToNotes &&
              isMediaVisionFailureText(msg.content) &&
              existingFiles.some((f) => isBinaryImageProjectFile(f)) && (
                <div className="mt-3 rounded-xl border border-emerald-500/40 bg-emerald-950/35 px-3 py-2.5 space-y-2">
                  <div className="flex items-start gap-2">
                    <ScanText className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-emerald-200">
                        โมเดลอ่านภาพไม่สำเร็จหรือไม่รองรับภาพโดยตรง
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed mt-0.5">
                        แปลงภาพทั้งชุด ({existingFiles.filter((f) => isBinaryImageProjectFile(f)).length} ภาพ) เป็นไฟล์โน้ต <span className="font-mono text-emerald-300">.md</span> ครั้งเดียวแล้วซ่อนไฟล์ภาพจาก AI อัตโนมัติ เพื่อให้ทีมอ่านข้อความได้ 100% ทุกโมเดล
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() =>
                        onOpenImageToNotes({
                          mode: 'local-ocr',
                          triggerReason:
                            'ตรวจพบว่าโมเดลหรือ CLI ไม่สามารถอ่านไฟล์ภาพได้โดยตรง — ใช้โหมดสแกน OCR ในเครื่อง (ไทย+อังกฤษ) แปลงภาพเป็นไฟล์ .md แล้วส่งให้ทีมตอบใหม่ได้ทันที',
                          retryMessageId: msg.id,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors"
                    >
                      <ScanText className="h-3.5 w-3.5" />
                      <span>เปลี่ยนเป็นการสแกน OCR → .md</span>
                    </button>
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() =>
                        onOpenImageToNotes({
                          mode: 'vision-ai',
                          triggerReason:
                            'ให้ AI Vision ทยอยสรุปภาพทีละ 2–3 รูปเป็นไฟล์ .md เดียวแทนการส่งทั้งหมดพร้อมกันในรอบเดียว',
                          retryMessageId: msg.id,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-500/15 hover:bg-indigo-500/25 disabled:opacity-45 px-2.5 py-1.5 text-[11px] font-medium text-indigo-200 transition-colors"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>AI Vision ทยอยสรุปทีละชุด</span>
                    </button>
                  </div>
                </div>
              )}

            {/* Truncated Output Detection & 1-Click In-Place Seamless Continue */}
            {!isLiveStream && msg.metrics?.truncated && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <div className="text-[11.5px] text-amber-200 leading-snug">
                    {msg.metrics.truncationReason === 'timeout'
                      ? 'ข้อความถูกตัดเพราะเกินเพดาน 60 วินาทีของเซิร์ฟเวอร์ (เปิด Direct Browser Stream ในตั้งค่า API หรือลดระดับ Thinking เพื่อแก้ถาวร)'
                      : 'ข้อความนี้ถูกตัดจบก่อนครบ (ถึงเพดาน Token ของโมเดลปลายทาง)'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onContinueTruncated(msg)}
                  disabled={isGenerating || autoDebate.active}
                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-400/50 bg-amber-500/20 px-2.5 py-1 text-[11.5px] font-semibold text-amber-100 hover:bg-amber-500/30 disabled:opacity-45 transition-colors whitespace-nowrap"
                >
                  {continuingMessageId === msg.id ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>กำลังต่อข้อความ...</span>
                    </>
                  ) : (
                    <>
                      <CornerDownRight className="h-3.5 w-3.5" />
                      <span>ต่อเนียนเข้าบับเบิลเดิม</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Per-Message Latency & Token Ledger */}
            {!isLiveStream && uiPrefs.showMessageLedger !== false && msg.metrics && (
              <div className="mt-2.5 pt-2 border-t border-slate-800/70 space-y-1.5">
                {msg.metrics.notice && (
                  <div className="flex items-start gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10.5px] text-amber-200 leading-snug">
                    <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5 text-amber-400" />
                    <span>{msg.metrics.notice}</span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={onOpenUsageStats}
                    title="คลิกเพื่อเปิด Usage & Token Ledger ละเอียด"
                    className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] font-mono tabular-nums text-slate-400 hover:text-sky-300 transition-colors text-left"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-slate-500" />
                      <span>
                        {msg.metrics.latencyMs >= 1000
                          ? `${(msg.metrics.latencyMs / 1000).toFixed(1)}s`
                          : `${Math.round(msg.metrics.latencyMs)}ms`}
                      </span>
                      {typeof msg.metrics.firstTokenMs === 'number' && msg.metrics.firstTokenMs > 0 && (
                        <span className="text-slate-500">
                          (TTFT{' '}
                          {msg.metrics.firstTokenMs >= 1000
                            ? `${(msg.metrics.firstTokenMs / 1000).toFixed(1)}s`
                            : `${Math.round(msg.metrics.firstTokenMs)}ms`}
                          )
                        </span>
                      )}
                    </span>
                    <span className="text-slate-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span>↑ {formatTokenCount(msg.metrics.inputTokens)}</span>
                      <span className="text-slate-600">/</span>
                      <span>↓ {formatTokenCount(msg.metrics.outputTokens)}</span>
                      <span className="text-slate-300 font-semibold">
                        ({formatTokenCount(msg.metrics.totalTokens)} tok)
                      </span>
                      <span
                        className={`rounded px-1 py-0 text-[9.5px] ${
                          msg.metrics.isExact
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700/70'
                        }`}
                      >
                        {msg.metrics.isExact ? 'exact' : '~est'}
                      </span>
                      {msg.metrics.usedDirectStream && (
                        <span className="rounded px-1 py-0 text-[9.5px] bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          Direct
                        </span>
                      )}
                    </span>
                  </button>

                  {engineMode === 'xml-stream' &&
                    isTurnEnd &&
                    turnId &&
                    team.members.filter((m) => !m.muted).length >= 2 &&
                    messages.filter(
                      (m) => m.turnGroupId === turnId && m.senderType === 'agent'
                    ).length === 1 && (
                      <button
                        type="button"
                        onClick={() => onChangeEngineMode('roundtable')}
                        title="Proxy รุ่นนี้ตอบรวมเป็นข้อความเดียว — สลับเป็น Roundtable เพื่อแยกคอลทีละตัวละคร 100%"
                        className="inline-flex items-center gap-1 rounded border border-violet-500/35 bg-violet-500/10 px-2 py-0.5 text-[10px] font-medium text-violet-300 hover:bg-violet-500/20 transition-colors whitespace-nowrap"
                      >
                        <Users2 className="h-3 w-3" />
                        <span>แยก 100% ด้วย Roundtable</span>
                      </button>
                    )}
                </div>
              </div>
            )}
          </div>

          {/* Turn Swipe Bar */}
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

  const currentPhaseObj =
    WORKSHOP_PHASES.find((p) => p.id === workshopPhase) || WORKSHOP_PHASES[0];

  const reasoningShortLabel =
    reasoningEffort === 'off'
      ? 'Think ปิด'
      : reasoningEffort === 'low'
      ? 'Think ต่ำ'
      : reasoningEffort === 'medium'
      ? 'Think กลาง'
      : reasoningEffort === 'high'
      ? 'Think สูง'
      : '';

  const compactModeSummary = [
    engineMode === 'roundtable' ? 'Roundtable' : 'XML',
    fileIntentMode === 'chat-only'
      ? 'คุยเท่านั้น'
      : fileIntentMode === 'auto-apply'
      ? 'แก้ไฟล์เลย'
      : 'Auto',
    reasoningShortLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  const isFreshWelcomeOnly =
    messages.length === 1 &&
    messages[0].senderType === 'system' &&
    !messages[0].isError &&
    streamingMessages.length === 0;

  const renderStudioToolsSheet = () => (
    <div className="space-y-3.5 text-xs">
      {/* Section 1: Team Actions & Automation */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[11px] font-semibold text-slate-400">
            สั่งทีม &amp; เวิร์กโฟลว์อัตโนมัติ
          </span>
          {onOpenPipelineBuilder && (
            <button
              type="button"
              onClick={() => {
                setShowZenToolsMenu(false);
                onOpenPipelineBuilder();
              }}
              className="text-[11px] font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
            >
              + สร้างสูตร Pipeline
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={!canContinue}
            onClick={() => {
              setShowZenToolsMenu(false);
              onContinueDebate();
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2.5 text-left text-slate-200 hover:border-violet-500/40 hover:bg-slate-800/70 disabled:opacity-40 transition-colors"
          >
            <MessageSquarePlus className="h-4 w-4 text-violet-400 shrink-0" />
            <div className="min-w-0">
              <div className="font-medium truncate">ถกกันต่อ</div>
              <div className="text-[10px] text-slate-500 truncate">ให้ทีมต่อยอด 1 รอบ</div>
            </div>
          </button>

          <button
            type="button"
            disabled={!canLaunchPipeline}
            onClick={() => {
              setShowZenToolsMenu(false);
              if (!pipelineGoalDraft && input.trim()) {
                setPipelineGoalDraft(input.trim());
              }
              setShowPipelineMenu(true);
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2.5 text-left text-slate-200 hover:border-cyan-500/40 hover:bg-slate-800/70 disabled:opacity-40 transition-colors"
          >
            <Rocket className="h-4 w-4 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <div className="font-medium truncate">ภารกิจ Auto</div>
              <div className="text-[10px] text-slate-500 truncate">รัน Pipeline ส่งไม้ต่อ</div>
            </div>
          </button>
        </div>

        {/* Auto-Debate Compact Strip */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-300 whitespace-nowrap">
            <Repeat className="h-3.5 w-3.5 text-fuchsia-400 shrink-0" />
            <span>Auto ถกต่อเนื่อง</span>
          </span>
          <div className="flex items-center gap-1">
            {[2, 3, 4, 5].map((rounds) => (
              <button
                key={rounds}
                type="button"
                disabled={!canContinue}
                onClick={() => {
                  setShowZenToolsMenu(false);
                  onStartAutoDebate(rounds);
                }}
                className="min-w-[32px] rounded-lg border border-slate-700/80 bg-slate-800/70 px-2 py-1 font-mono text-[11px] font-medium text-fuchsia-200 hover:border-fuchsia-400/60 hover:bg-fuchsia-500/20 disabled:opacity-40 transition-colors tabular-nums"
              >
                {rounds}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Section 2: Tools & Sandboxes */}
      <div className="space-y-2 border-t border-slate-800/80 pt-3">
        <div className="text-[11px] font-semibold text-slate-400 px-0.5">
          เครื่องมือ &amp; ห้องทดสอบ
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setShowZenToolsMenu(false);
              onOpenPlaytest();
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-left text-slate-200 hover:border-emerald-500/40 hover:bg-slate-800/70 transition-colors"
          >
            <Gamepad2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span className="truncate font-medium">Playtest</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowZenToolsMenu(false);
              onOpenExternalBridge(input);
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-left text-slate-200 hover:border-sky-500/40 hover:bg-slate-800/70 transition-colors"
          >
            <Wand2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <span className="truncate font-medium">Bridge AI</span>
          </button>

          {ttsSupported && (
            <button
              type="button"
              onClick={() => {
                const next = !podcastAutoRead;
                setPodcastAutoRead(next);
                if (!next && podcastSnap.status !== 'idle') {
                  podcastVoicePlayer.stop();
                }
                setShowZenToolsMenu(false);
              }}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                podcastAutoRead || podcastSnap.status !== 'idle'
                  ? 'border-violet-500/50 bg-violet-500/15 text-violet-200'
                  : 'border-slate-800 bg-[#0B1120] text-slate-200 hover:border-violet-500/40 hover:bg-slate-800/70'
              }`}
            >
              <Headphones className="h-3.5 w-3.5 text-violet-400 shrink-0" />
              <span className="truncate font-medium">
                {podcastAutoRead ? 'Podcast: เปิด' : 'ฟัง Podcast'}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={isGenerating || activeCount === 0}
            onClick={() => {
              setShowZenToolsMenu(false);
              onSynthesizeBlueprint();
            }}
            className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-left text-slate-200 hover:border-violet-500/40 hover:bg-slate-800/70 disabled:opacity-40 transition-colors"
          >
            <FileText className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="truncate font-medium">สรุป Blueprint</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!activeSkillIds.includes('skill-visual-sketch')) {
                onToggleSkill('skill-visual-sketch');
              }
              setShowZenToolsMenu(false);
              setInput((prev) =>
                prev.trim()
                  ? prev
                  : 'ช่วยวาดภาพแผนระบบ/ร่างภาพคอนเซปต์ด้วย SVG ให้เห็นภาพชัดเจนเรื่อง: '
              );
              window.setTimeout(() => textareaRef.current?.focus(), 60);
            }}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
              activeSkillIds.includes('skill-visual-sketch')
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                : 'border-slate-800 bg-[#0B1120] text-slate-200 hover:border-amber-500/40 hover:bg-slate-800/70'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="truncate font-medium">วาดภาพ SVG</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!activeSkillIds.includes('skill-pdf-report')) {
                onToggleSkill('skill-pdf-report');
              }
              setShowZenToolsMenu(false);
              setInput((prev) =>
                prev.trim()
                  ? prev
                  : 'ช่วยสรุปงานทั้งหมดเป็นไฟล์รายงาน PDF พร้อมแผนภาพ SVG ประกอบเรื่อง: '
              );
              window.setTimeout(() => textareaRef.current?.focus(), 60);
            }}
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
              activeSkillIds.includes('skill-pdf-report')
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                : 'border-slate-800 bg-[#0B1120] text-slate-200 hover:border-rose-500/40 hover:bg-slate-800/70'
            }`}
          >
            <FileDown className="h-3.5 w-3.5 text-rose-400 shrink-0" />
            <span className="truncate font-medium">สร้างไฟล์ PDF</span>
          </button>

          {onOpenImageToNotes && (
            <button
              type="button"
              onClick={() => {
                setShowZenToolsMenu(false);
                onOpenImageToNotes({ mode: 'vision-ai' });
              }}
              className="col-span-2 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-left text-emerald-200 hover:border-emerald-500/45 hover:bg-slate-800/70 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <ScanText className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span className="truncate font-medium">สแกน OCR / สรุปภาพเป็นโน้ต .md</span>
              </span>
              <span className="rounded-md bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300 shrink-0">
                {existingFiles.filter((f) => isBinaryImageProjectFile(f)).length} ภาพ
              </span>
            </button>
          )}

          {(Boolean(activeSession.compactedMemory) || messages.length >= 12) && (
            <button
              type="button"
              disabled={isCompactingMemory || isGenerating}
              onClick={() => {
                setShowZenToolsMenu(false);
                onCompactMemory();
              }}
              className="col-span-2 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-left text-emerald-200 hover:border-emerald-500/40 hover:bg-slate-800/70 disabled:opacity-45 transition-colors"
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                {isCompactingMemory ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400 shrink-0" />
                ) : (
                  <CompactIcon className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                )}
                <span className="truncate font-medium">
                  {activeSession.compactedMemory
                    ? `อัปเดตความจำบีบอัด (${activeSession.compactedUpToCount || 0} ข้อความ)`
                    : 'ย่อความจำแชท (ประหยัด Token)'}
                </span>
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Section 3: AI & Mode Settings */}
      <div className="space-y-2 border-t border-slate-800/80 pt-3">
        <div className="text-[11px] font-semibold text-slate-400 px-0.5">
          โหมดการทำงานของรอบนี้
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              onChangeEngineMode(engineMode === 'xml-stream' ? 'roundtable' : 'xml-stream')
            }
            className="flex flex-col items-start rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-left hover:border-slate-700 transition-colors"
          >
            <span className="text-[10px] text-slate-500">Engine</span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-sky-300">
              {engineMode === 'roundtable' ? (
                <>
                  <Users2 className="h-3 w-3 shrink-0" />
                  <span>Roundtable</span>
                </>
              ) : (
                <>
                  <Zap className="h-3 w-3 shrink-0" />
                  <span>XML Stream</span>
                </>
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={onCycleFileIntentMode}
            title={fileIntentTitle}
            className="flex flex-col items-start rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-left hover:border-slate-700 transition-colors"
          >
            <span className="text-[10px] text-slate-500">โหมดไฟล์</span>
            <span className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-emerald-300">
              {fileIntentMode === 'auto' ? (
                <Sparkles className="h-3 w-3 shrink-0" />
              ) : fileIntentMode === 'auto-apply' ? (
                <FilePenLine className="h-3 w-3 shrink-0" />
              ) : (
                <MessageCircle className="h-3 w-3 shrink-0" />
              )}
              <span>{fileIntentLabel}</span>
            </span>
          </button>

          <label className="flex flex-col rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2">
            <span className="text-[10px] text-slate-500">ระดับการคิด (Think)</span>
            <select
              value={reasoningEffort}
              onChange={(e) => onChangeReasoningEffort(e.target.value as ReasoningEffort)}
              className="mt-0.5 bg-transparent text-[11.5px] font-semibold text-violet-300 focus:outline-none cursor-pointer"
            >
              <option value="default" className="bg-[#0F172A] text-slate-100">ปกติ (Default)</option>
              <option value="off" className="bg-[#0F172A] text-slate-100">ปิด (ไวสุด)</option>
              <option value="low" className="bg-[#0F172A] text-slate-100">ต่ำ (Low)</option>
              <option value="medium" className="bg-[#0F172A] text-slate-100">กลาง (Medium)</option>
              <option value="high" className="bg-[#0F172A] text-slate-100">สูง (Deep)</option>
            </select>
          </label>

          <label className="flex flex-col rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2">
            <span className="text-[10px] text-slate-500">เฟสงาน</span>
            <select
              value={workshopPhase}
              onChange={(e) => onChangeWorkshopPhase(e.target.value as WorkshopPhase)}
              className="mt-0.5 bg-transparent text-[11.5px] font-semibold text-slate-200 focus:outline-none cursor-pointer"
            >
              {WORKSHOP_PHASES.map((phase) => (
                <option key={phase.id} value={phase.id} className="bg-[#0F172A] text-slate-100">
                  {phase.shortLabel}
                </option>
              ))}
            </select>
          </label>
        </div>

        {apiPresets.length > 1 && (
          <label className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 shrink-0">
              <Layers className="h-3.5 w-3.5 text-sky-400" />
              <span>ตลับ API</span>
            </span>
            <select
              value={activeApiPresetId || apiPresets[0].id}
              onChange={(e) => onSelectApiPreset(e.target.value)}
              className="bg-transparent text-right text-[11.5px] font-semibold text-sky-300 focus:outline-none max-w-[190px] cursor-pointer"
            >
              {apiPresets.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#0F172A] text-slate-100">
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 font-mono tabular-nums">
          <span>บริบท ~{formatTokenCount(totalContextTokens)} tok</span>
          <button
            type="button"
            onClick={() => {
              setShowZenToolsMenu(false);
              onOpenUsageStats();
            }}
            className="text-sky-400 hover:text-sky-300 font-sans"
          >
            ดูสถิติ Token →
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <section className="studio-pane-main flex h-full flex-col bg-[#0F172A] min-w-0 overflow-hidden">
      {/* Clean Single-Row Top Header */}
      <header className="flex items-center justify-between gap-2 px-3 sm:px-4 h-12 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setShowRoomControls((prev) => !prev)}
            title="แตะเพื่อเปิด/ซ่อนรายชื่อสมาชิก (Mute / เรียกพูดแทรก) และเฟสการทำงาน"
            className="group flex items-center gap-2 min-w-0 rounded-lg px-1.5 py-1 -ml-1.5 hover:bg-slate-800/60 transition-colors text-left"
          >
            <span className="text-sm font-semibold text-slate-100 truncate">{team.name}</span>
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap shrink-0">
              {activeCount}/{team.members.length}
            </span>
            <span className="hidden xs:inline text-slate-600 shrink-0" aria-hidden="true">
              ·
            </span>
            <span className="hidden xs:inline text-[11.5px] text-sky-300/90 whitespace-nowrap shrink-0">
              {currentPhaseObj.shortLabel}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-500 group-hover:text-slate-300 transition-transform shrink-0 ${
                showRoomControls ? 'rotate-180 text-sky-400' : ''
              }`}
            />
          </button>

          {/* Desktop Quick API Preset Switcher */}
          {apiPresets.length > 1 && (
            <div className="hidden xl:flex items-center gap-1 rounded-md border border-slate-800/90 bg-[#0B1120] px-2 py-0.5 ml-1">
              <Layers className="h-3 w-3 text-sky-400 shrink-0" />
              <select
                value={activeApiPresetId || apiPresets[0].id}
                onChange={(e) => onSelectApiPreset(e.target.value)}
                title="สลับตลับ API อย่างรวดเร็ว"
                className="bg-transparent text-[11px] font-medium text-slate-300 focus:outline-none max-w-[140px] cursor-pointer"
              >
                {apiPresets.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0F172A] text-slate-100">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Project Bible Button */}
          <button
            type="button"
            onClick={onOpenBible}
            title="เปิด Project Bible (ความจำหลักข้ามแชท)"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 min-h-[36px] text-xs font-medium text-amber-300/90 hover:bg-slate-800/80 transition-colors whitespace-nowrap"
          >
            <BookMarked className="h-4 w-4 text-amber-400" />
            <span className="hidden md:inline">Bible</span>
            {bibleCount > 0 && (
              <span className="font-mono text-[11px] tabular-nums text-amber-300">
                {bibleCount}
              </span>
            )}
          </button>

          {/* New Chat Button */}
          <button
            type="button"
            onClick={onNewChatSession}
            title="ขึ้นแชทใหม่"
            aria-label="ขึ้นแชทใหม่"
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 min-h-[36px] text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-sky-300 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden lg:inline">แชทใหม่</span>
          </button>

          {/* Branch Tree Chat History Dropdown */}
          <div className="relative" ref={historyMenuRef}>
            <button
              type="button"
              onClick={() => setShowHistoryMenu((prev) => !prev)}
              title="ประวัติแชท & Branch Tree"
              aria-label="ประวัติแชท"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 min-h-[36px] text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-slate-100 transition-colors whitespace-nowrap"
            >
              <History className="h-4 w-4 text-slate-400" />
              {sessions.length > 1 && (
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {sessions.length}
                </span>
              )}
            </button>

            {showHistoryMenu && (
              <div className="fixed inset-x-3 top-14 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 z-50 sm:w-96 max-h-[calc(100dvh-5.5rem)] flex flex-col rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-slate-200">
                    ประวัติแชท &amp; Branch Tree · {team.name}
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

          {/* More Chat Tools Dropdown */}
          <div className="relative" ref={moreActionsRef}>
            <button
              type="button"
              onClick={() => setShowMoreActionsMenu((prev) => !prev)}
              title="เครื่องมือแชทเพิ่มเติม"
              aria-label="เครื่องมือเพิ่มเติม"
              className="inline-flex items-center justify-center rounded-lg px-2 py-1.5 min-h-[36px] text-xs text-slate-400 hover:bg-slate-800/80 hover:text-slate-100 transition-colors"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            {showMoreActionsMenu && (
              <div className="fixed inset-x-3 top-14 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-1.5 z-50 sm:w-64 max-h-[calc(100dvh-5.5rem)] overflow-y-auto rounded-xl border border-slate-700 bg-[#0F172A] p-1.5 shadow-2xl space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    setShowRoomControls((prev) => !prev);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <Users2 className="h-3.5 w-3.5 text-sky-400" />
                  <span>{showRoomControls ? 'ซ่อนแถบสมาชิก & เฟส' : 'แสดงสมาชิก & เฟสงาน'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onUpdateUiPrefs({ zenMode: !uiPrefs.zenMode });
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-200 hover:bg-slate-800"
                >
                  {uiPrefs.zenMode ? (
                    <Minimize2 className="h-3.5 w-3.5 text-sky-400" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5 text-slate-400" />
                  )}
                  <span>{uiPrefs.zenMode ? 'ปิด Focus Mode' : 'เปิด Focus Mode'}</span>
                </button>
                <div className="my-1 border-t border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onOpenMeetingMinutes();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <ClipboardList className="h-3.5 w-3.5 text-violet-400" />
                  <span>สรุป Meeting Minutes (1 คลิก)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onOpenChatExport();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <FileDown className="h-3.5 w-3.5 text-sky-400" />
                  <span>Export แชท &amp; AI Handoff</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onReparseSession();
                  }}
                  disabled={isGenerating || team.members.length < 2}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-emerald-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  <Split className="h-3.5 w-3.5 text-emerald-400" />
                  <span>แยกบับเบิลย้อนหลังทั้งห้อง (0 Token)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onOpenUsageStats();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <Activity className="h-3.5 w-3.5 text-amber-400" />
                  <span>Usage &amp; Token Ledger</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onEditTeam();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
                  <span>ตั้งค่าสมาชิก &amp; System Prompt</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onOpenStudioSettings('appearance');
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-200 hover:bg-slate-800"
                >
                  <Sliders className="h-3.5 w-3.5 text-sky-400" />
                  <span>ตั้งค่าสตูดิโอทั้งหมด (6 หมวด)</span>
                </button>
                <div className="my-1 border-t border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onOpenUpdateLog();
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-sky-300 hover:bg-slate-800"
                >
                  <span className="inline-flex items-center gap-2">
                    <History className="h-3.5 w-3.5" />
                    <span>อัปเดต {APP_VERSION} &amp; วิธีเทส</span>
                  </span>
                  {hasUnreadUpdate && (
                    <span className="font-mono text-[10px] font-semibold text-sky-300">NEW</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreActionsMenu(false);
                    onOpenHandbook('modes');
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-violet-400" />
                  <span>สมุดคู่มือ Studio Handbook</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Collapsible Room Controls Drawer (Members + Workshop Phase) — 1 tap from Header */}
      {showRoomControls && !uiPrefs.zenMode && (
        <div className="border-b border-slate-800/80 bg-[#0B1120]/90 px-3 sm:px-4 py-2.5 space-y-2 shrink-0">
          {/* Member Roster */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap shrink-0 mr-1">
              สมาชิก
            </span>
            {team.members.map((member) => {
              const colorStyles = getAgentColorInlineStyles(member.color);
              return (
                <div
                  key={member.id}
                  className={`inline-flex items-center rounded-lg border text-xs transition-colors whitespace-nowrap shrink-0 overflow-hidden ${
                    member.muted
                      ? 'border-slate-800 bg-slate-900/50 text-slate-500 opacity-60'
                      : 'border-slate-700/80 bg-[#0F172A] text-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleMemberMute(member.id)}
                    title={
                      member.muted
                        ? `เปิดเสียง ${member.name} (${member.role})`
                        : `ปิดเสียง (Mute) ${member.name} (${member.role})`
                    }
                    className="inline-flex items-center gap-1.5 px-2 py-1 hover:bg-slate-800/70 transition-colors"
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
                    {member.muted ? (
                      <VolumeX className="h-3 w-3 text-rose-400/80" />
                    ) : (
                      <Volume2 className="h-3 w-3 text-slate-500" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowRoomControls(false);
                      onSummonMember(member.id);
                    }}
                    disabled={isGenerating || autoDebate.active}
                    title={`เรียก ${member.name} พูดแทรกกลางวงทันที`}
                    aria-label={`เรียก ${member.name} พูดแทรกทันที`}
                    className="inline-flex items-center justify-center border-l border-slate-800 px-1.5 py-1 text-slate-400 hover:bg-sky-500/20 hover:text-sky-300 disabled:opacity-35 transition-colors"
                  >
                    <AtSign className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Workshop Phases + Blueprint */}
          <div className="flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center gap-1 shrink-0">
              {WORKSHOP_PHASES.map((phase) => {
                const isActive = workshopPhase === phase.id;
                return (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => onChangeWorkshopPhase(phase.id)}
                    title={phase.description}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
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
              onClick={() => {
                setShowRoomControls(false);
                onSynthesizeBlueprint();
              }}
              disabled={isGenerating || activeCount === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-[#0F172A] px-2.5 py-1 text-[11px] font-medium text-violet-300 hover:border-violet-500/40 disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <FileText className="h-3 w-3" />
              <span>สรุป Blueprint</span>
            </button>
          </div>
        </div>
      )}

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
      <div
        ref={feedContainerRef}
        onMouseUp={handleFeedSelection}
        onTouchEnd={handleFeedSelection}
        className={`flex-1 overflow-y-auto px-3.5 sm:px-5 ${densitySpacing}`}
      >
        {isFreshWelcomeOnly ? (
          uiPrefs.layoutStyle === 'ornate' ? (
            <div className="flex min-h-full flex-col items-center justify-center py-6 max-w-lg mx-auto w-full">
              <OrnateHeroFrame
                theme={uiPrefs.ornateTheme || 'celestial-atelier'}
                uid="chat-welcome"
                className="w-full"
              >
                <div className="flex flex-col items-center text-center space-y-4">
                  <div className="flex items-center -space-x-2">
                    {team.members.slice(0, 6).map((member) => {
                      const style = getAgentColorInlineStyles(member.color);
                      return (
                        <span
                          key={member.id}
                          title={`${member.name} · ${member.role}`}
                          style={member.muted ? undefined : style.avatarStyle}
                          className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold border ring-2 ring-black/35 ${
                            member.muted
                              ? 'bg-slate-800 text-slate-500 border-slate-700 opacity-60'
                              : ''
                          }`}
                        >
                          {member.name.slice(0, 1).toUpperCase()}
                        </span>
                      );
                    })}
                  </div>
                  <h2 className="ornate-display-font text-xl font-bold tracking-wide text-slate-100">
                    {team.name}
                  </h2>
                  <OrnateRibbonBadge
                    theme={uiPrefs.ornateTheme || 'celestial-atelier'}
                    label={`สมาชิกพร้อมทำงาน ${team.members.filter((m) => !m.muted).length} คน`}
                  />
                  <p className="ornate-thai-serif italic text-xs sm:text-[13px] leading-relaxed text-slate-300 max-w-sm">
                    {messages[0].content}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowRoomControls(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#0B1120] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-sky-500/50 transition-colors"
                    >
                      <Users2 className="h-3.5 w-3.5 text-sky-400" />
                      <span>สมาชิก &amp; เฟสงาน</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPipelineMenu(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#0B1120] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40 transition-colors"
                    >
                      <Rocket className="h-3.5 w-3.5 text-cyan-400" />
                      <span>รันภารกิจ Auto</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenPlaytest}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-[#0B1120] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-emerald-500/40 transition-colors"
                    >
                      <Gamepad2 className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Playtest</span>
                    </button>
                  </div>
                </div>
              </OrnateHeroFrame>
            </div>
          ) : (
            <div className="flex min-h-full flex-col items-center justify-center py-8 text-center max-w-md mx-auto space-y-5">
              <div className="flex items-center -space-x-2">
                {team.members.slice(0, 6).map((member) => {
                  const style = getAgentColorInlineStyles(member.color);
                  return (
                    <span
                      key={member.id}
                      title={`${member.name} · ${member.role}`}
                      style={member.muted ? undefined : style.avatarStyle}
                      className={`inline-flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold border ring-2 ring-[#0F172A] ${
                        member.muted
                          ? 'bg-slate-800 text-slate-500 border-slate-700 opacity-60'
                          : ''
                      }`}
                    >
                      {member.name.slice(0, 1).toUpperCase()}
                    </span>
                  );
                })}
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-slate-100">{team.name}</h2>
                <p className="text-xs leading-relaxed text-slate-400">
                  {messages[0].content}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowRoomControls(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white transition-colors"
                >
                  <Users2 className="h-3.5 w-3.5 text-sky-400" />
                  <span>สมาชิก &amp; เฟสงาน</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPipelineMenu(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs font-medium text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200 transition-colors"
                >
                  <Rocket className="h-3.5 w-3.5 text-cyan-400" />
                  <span>รันภารกิจ Auto</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenPlaytest}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs font-medium text-slate-300 hover:border-emerald-500/40 hover:text-emerald-200 transition-colors"
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Playtest</span>
                </button>
              </div>
            </div>
          )
        ) : (
          messages.map((msg, idx) => {
            if (msg.senderType === 'system') {
              const meta = msg.attachmentMeta;
              const matchedLegacyFilename = !meta
                ? msg.content.match(/^(?:แนบไฟล์|วางจากคลิปบอร์ด|ลากวางไฟล์)\s+"([^"]+)"/)?.[1]
                : undefined;
              const linkedFile = meta
                ? existingFiles.find((f) => f.id === meta.fileId) ||
                  existingFiles.find((f) => f.filename === meta.filename)
                : matchedLegacyFilename
                ? existingFiles.find((f) => f.filename === matchedLegacyFilename)
                : undefined;
              const isMediaCard = Boolean(
                (meta && (meta.kind === 'image' || meta.kind === 'pdf')) ||
                  (linkedFile &&
                    (isBinaryImageProjectFile(linkedFile) ||
                      isPdfProjectFile(linkedFile) ||
                      isLegacyCorruptedBinaryFile(linkedFile)))
              );

              if (isMediaCard) {
                const displayFilename =
                  linkedFile?.filename || meta?.filename || matchedLegacyFilename || 'ไฟล์แนบ';
                const isPdf =
                  meta?.kind === 'pdf' || (linkedFile ? isPdfProjectFile(linkedFile) : false);
                const isImage =
                  !isPdf &&
                  (meta?.kind === 'image' ||
                    (linkedFile ? isBinaryImageProjectFile(linkedFile) : false));
                const isLegacy = linkedFile ? isLegacyCorruptedBinaryFile(linkedFile) : false;
                const thumbSrc = isImage
                  ? linkedFile?.binaryDataUrl || linkedFile?.previewThumbnailUrl
                  : isPdf
                  ? linkedFile?.previewThumbnailUrl
                  : undefined;
                const fileExt =
                  displayFilename.split('.').pop()?.toUpperCase() || (isPdf ? 'PDF' : 'IMG');
                const sizeVal = linkedFile?.binarySize ?? meta?.binarySize;
                const imgW = linkedFile?.imageWidth ?? meta?.imageWidth;
                const imgH = linkedFile?.imageHeight ?? meta?.imageHeight;
                const pages = linkedFile?.pageCount ?? meta?.pageCount;
                const sourceLabel =
                  meta?.source === 'paste'
                    ? 'วางจากคลิปบอร์ด'
                    : meta?.source === 'drop'
                    ? 'ลากวาง'
                    : meta?.scope === 'shared'
                    ? 'กลางทีม'
                    : 'เฉพาะแชทนี้';

                return (
                  <div
                    key={msg.id}
                    data-msg-id={msg.id}
                    className="group animate-message-enter flex items-center gap-3 rounded-xl border border-slate-800/90 bg-[#0C1324]/90 p-2.5 text-xs min-w-0 max-w-full overflow-hidden"
                  >
                    {/* Clickable Compact Thumbnail */}
                    <button
                      type="button"
                      onClick={() => {
                        if (linkedFile) {
                          setExpandedMediaFileId(linkedFile.id);
                        } else {
                          onOpenFile(displayFilename, false, meta?.fileId);
                        }
                      }}
                      title="คลิกเพื่อขยายดูภาพ/เอกสารเต็มจอ"
                      aria-label={`ขยายดู ${displayFilename}`}
                      className="relative h-16 w-16 sm:h-[72px] sm:w-[72px] shrink-0 overflow-hidden rounded-lg border border-slate-700/80 bg-[#070B16] hover:border-sky-400/70 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                    >
                      {thumbSrc ? (
                        <img
                          src={thumbSrc}
                          alt={displayFilename}
                          referrerPolicy="no-referrer"
                          className={
                            isPdf
                              ? 'h-full w-full object-contain bg-white p-0.5'
                              : 'h-full w-full object-cover'
                          }
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-400">
                          {isPdf ? (
                            <FileText className="h-5 w-5 text-rose-400" />
                          ) : (
                            <ImageIcon className="h-5 w-5 text-amber-400" />
                          )}
                          <span className="font-mono text-[9.5px] text-slate-500">{fileExt}</span>
                        </div>
                      )}
                      <span
                        aria-hidden="true"
                        className="absolute right-1 bottom-1 flex h-5 w-5 items-center justify-center rounded bg-slate-950/75 text-slate-200 opacity-85 group-hover:opacity-100"
                      >
                        <Maximize2 className="h-3 w-3" />
                      </span>
                    </button>

                    {/* Clean Unboxed File Metadata & Actions */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (linkedFile) {
                            setExpandedMediaFileId(linkedFile.id);
                          } else {
                            onOpenFile(displayFilename, false, meta?.fileId);
                          }
                        }}
                        className="block max-w-full text-left text-xs font-semibold text-slate-100 hover:text-sky-300 truncate transition-colors cursor-pointer"
                      >
                        {displayFilename}
                      </button>

                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-400 font-mono tabular-nums">
                        <span className={isPdf ? 'text-rose-300' : 'text-amber-300'}>
                          {isPdf ? 'PDF' : fileExt}
                        </span>
                        {isImage && imgW && imgH && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              {imgW}×{imgH}
                            </span>
                          </>
                        )}
                        {isPdf && pages && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{pages} หน้า</span>
                          </>
                        )}
                        {typeof sizeVal === 'number' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{formatFileSize(sizeVal)}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-sans text-slate-400">{sourceLabel}</span>
                        {!isLegacy && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans text-emerald-300/90">
                              {isPdf ? 'ทีม AI อ่านได้' : 'ทีม AI มองเห็นได้'}
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {linkedFile && (
                          <button
                            type="button"
                            onClick={() => setExpandedMediaFileId(linkedFile.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-500/40 bg-sky-500/12 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Maximize2 className="h-3 w-3" />
                            <span>ขยายดู</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenFile(displayFilename, false, linkedFile?.id || meta?.fileId)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-slate-600 hover:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>เปิดในไฟล์</span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteMessage(msg.id)}
                      title="ลบข้อความนี้"
                      aria-label="ลบข้อความนี้"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 opacity-70 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-slate-800 hover:text-rose-400 shrink-0 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={msg.id}
                  data-msg-id={msg.id}
                  className={`group animate-message-enter flex items-start justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.isError
                      ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                      : 'border-slate-800/80 bg-[#0B1120]/70 text-slate-400'
                  }`}
                >
                  <span className="break-words min-w-0 flex-1">{msg.content}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteMessage(msg.id)}
                    title="ลบข้อความนี้"
                    aria-label="ลบข้อความนี้"
                    className="p-1 rounded text-slate-600 opacity-60 lg:opacity-0 lg:group-hover:opacity-100 hover:bg-slate-800 hover:text-rose-400 shrink-0 transition-opacity"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            }

          if (msg.senderType === 'user') {
            const isEditing = editingMsgId === msg.id;
            return (
              <div
                key={msg.id}
                data-msg-id={msg.id}
                className={`group animate-message-enter flex justify-end rounded-xl transition-all ${
                  highlightedMsgId === msg.id ? 'ring-2 ring-sky-400/70 p-1 -m-1' : ''
                }`}
              >
                <div className="max-w-[90%] sm:max-w-[85%] rounded-xl border border-sky-500/25 bg-sky-500/10 px-4 py-3">
                  <div className="flex items-center justify-between gap-4 mb-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-semibold text-sky-300">คุณ (Director)</span>
                      {msg.usedSkillSlugs &&
                        msg.usedSkillSlugs.map((slug) => (
                          <span
                            key={slug}
                            className="rounded bg-sky-500/20 px-1.5 py-0.2 text-[10px] font-mono text-sky-200"
                          >
                            /{slug}
                          </span>
                        ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums mr-1">
                        {formatTime(msg.timestamp)}
                      </span>
                      {!isEditing && (
                        <div className="flex items-center gap-0.5 opacity-85 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => startReplyToMessage(msg)}
                            title="Reply อ้างอิงข้อความนี้"
                            aria-label="Reply ข้อความนี้"
                            className="p-1 rounded text-slate-400 hover:bg-slate-800 hover:text-sky-300 transition-colors"
                          >
                            <Reply className="h-3.5 w-3.5" />
                          </button>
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

                  {msg.replyTo && renderReplyQuoteChip(msg.replyTo)}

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
                    <div
                      className={`${fontSizeClass} leading-relaxed text-slate-100 whitespace-pre-wrap break-words`}
                    >
                      {renderUserTextWithMentions(msg.content, team.members)}
                    </div>
                  )}
                </div>
              </div>
            );
          }

          return renderAgentCard(msg, idx, false);
          })
        )}

        {/* Live Real-Time Streaming Bubbles */}
        {streamingMessages.map((sMsg, sIdx) => renderAgentCard(sMsg, sIdx, true))}

        {/* Role-Aware Agent Live Status & Typing Waveform Bar */}
        {isGenerating && (() => {
          const latestStreamContent =
            streamingMessages[streamingMessages.length - 1]?.content || '';
          const liveStatus = resolveAgentLiveStatus({
            activeSpeaker,
            members: team.members,
            teamName: team.name,
            workshopPhase,
            engineMode,
            elapsedSec,
            streamingText: latestStreamContent,
          });
          const agentColorStyle = getAgentColorInlineStyles(liveStatus.color);
          const barColor = agentColorStyle.nameStyle.color || '#38bdf8';

          return (
            <div
              className="animate-message-enter flex items-center justify-between gap-3 rounded-xl border bg-[#0D1424]/90 px-3.5 py-2.5 text-xs text-slate-200"
              style={{
                borderColor: `${barColor}45`,
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* Per-Agent Tinted Animated Waveform Bars */}
                <div
                  aria-hidden="true"
                  className="flex items-end gap-[3px] h-4 shrink-0"
                >
                  {[0, 140, 280, 180, 70].map((delay, idx) => (
                    <span
                      key={idx}
                      className="studio-wave-bar w-[3px] rounded-full"
                      style={{
                        height: idx % 2 === 0 ? '14px' : '11px',
                        backgroundColor: barColor,
                        animationDelay: `${delay}ms`,
                      }}
                    />
                  ))}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="font-semibold truncate"
                      style={agentColorStyle.nameStyle}
                    >
                      {liveStatus.speakerLabel}
                    </span>
                    {liveStatus.roleLabel && (
                      <span className="text-[11px] text-slate-500 truncate hidden sm:inline">
                        · {liveStatus.roleLabel}
                      </span>
                    )}
                    {elapsedSec > 0 && (
                      <span className="font-mono tabular-nums text-[10.5px] text-slate-500 shrink-0">
                        · {elapsedSec}s
                      </span>
                    )}
                  </div>
                  <div className="text-[11.5px] text-slate-300 truncate">
                    {liveStatus.verbPhrase}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onCancelGeneration}
                className="rounded-lg border border-slate-700/80 bg-slate-800/80 px-3 py-1.5 min-h-[34px] text-[11px] font-medium text-slate-200 hover:border-rose-500/45 hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
              >
                หยุด
              </button>
            </div>
          );
        })()}

        <div ref={feedEndRef} />
      </div>

      {/* Clean Claude-Style Bottom Composer */}
      <div className="border-t border-slate-800/80 bg-[#0D1424]/95 px-2.5 sm:px-4 pt-2 pb-2 sm:pb-2.5 shrink-0 space-y-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".txt,.md,.json,.js,.ts,.tsx,.jsx,.html,.css,.py,.mmd,.csv,.xml,.yaml,.yml,.svg,.pdf,.png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,image/*,application/pdf"
          onChange={handleFilePicked}
          className="hidden"
        />

        {/* Floating Selection Quote Action Bar */}
        {selectionCandidate && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/50 bg-sky-500/15 px-3 py-1.5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Quote className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span className="text-sky-100 truncate">
                คลุมข้อความจาก <strong>{selectionCandidate.speaker}</strong>: &ldquo;
                {selectionCandidate.excerpt.slice(0, 72)}&rdquo;
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onSetReplyTo(selectionCandidate);
                  setSelectionCandidate(null);
                  window.getSelection()?.removeAllRanges();
                  textareaRef.current?.focus();
                }}
                className="rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400"
              >
                อ้างอิง/ถามเจาะท่อนนี้
              </button>
              <button
                type="button"
                onClick={() => setSelectionCandidate(null)}
                className="rounded p-1 text-slate-400 hover:text-slate-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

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

        {/* Live Voice Director Podcast Playback Bar */}
        {ttsSupported && (podcastAutoRead || podcastSnap.status !== 'idle') && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-500/35 bg-[#121024] px-3 py-1.5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Headphones className="h-3.5 w-3.5 text-violet-400 shrink-0" />
              {podcastSnap.status !== 'idle' && podcastSnap.currentSpeaker ? (
                <>
                  <span className="font-semibold text-violet-200 truncate">
                    กำลังอ่าน: {podcastSnap.currentSpeaker}
                  </span>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                    คิว {podcastSnap.queueLength}
                  </span>
                </>
              ) : (
                <span className="text-violet-200/90 truncate">
                  โหมด Podcast เปิดอยู่ — จะอ่านคำตอบทีมรอบใหม่ให้อัตโนมัติ
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {podcastSnap.status === 'idle' ? (
                <button
                  type="button"
                  onClick={handlePlayLatestTurnPodcast}
                  className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/20 px-2 py-0.5 text-[11px] font-medium text-violet-200 hover:bg-violet-500/30 whitespace-nowrap"
                >
                  <Play className="h-3 w-3" />
                  <span>อ่านรอบล่าสุด</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      podcastSnap.status === 'playing'
                        ? podcastVoicePlayer.pause()
                        : podcastVoicePlayer.resume()
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/20 px-2 py-0.5 text-[11px] font-medium text-violet-200 hover:bg-violet-500/30 whitespace-nowrap"
                  >
                    {podcastSnap.status === 'playing' ? (
                      <>
                        <Pause className="h-3 w-3" />
                        <span>พัก</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" />
                        <span>เล่นต่อ</span>
                      </>
                    )}
                  </button>
                  {podcastSnap.queueLength > 1 && (
                    <button
                      type="button"
                      onClick={() => podcastVoicePlayer.skipNext()}
                      title="ข้ามไปตัวละครถัดไป"
                      className="rounded-md border border-slate-700 bg-slate-800/80 p-1 text-slate-300 hover:text-white"
                    >
                      <SkipForward className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => podcastVoicePlayer.stop()}
                    title="หยุดอ่าน"
                    className="rounded-md border border-rose-500/35 bg-rose-500/15 p-1 text-rose-300 hover:bg-rose-500/25"
                  >
                    <Square className="h-3 w-3 fill-current" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleCyclePodcastSpeed}
                title="ปรับความเร็วเสียงอ่าน"
                className="rounded-md border border-slate-700 bg-slate-800/80 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-300 hover:text-white tabular-nums whitespace-nowrap"
              >
                {podcastSnap.speed.toFixed(2).replace(/0$/, '')}x
              </button>

              <button
                type="button"
                onClick={() => {
                  setPodcastAutoRead(false);
                  podcastVoicePlayer.stop();
                }}
                aria-label="ปิดโหมด Podcast"
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        {/* Live Autonomous Mission Pipeline Stepper Banner */}
        {pipeline.active && (
          <div className="rounded-lg border border-cyan-500/40 bg-[#0A1525] px-3 py-2.5 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Rocket className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                <span className="font-semibold text-cyan-200 whitespace-nowrap font-mono tabular-nums">
                  Pipeline · ขั้นที่ {Math.min(pipeline.currentStageIndex + 1, pipeline.stages.length)}/{pipeline.stages.length}
                </span>
                {pipeline.goal && (
                  <span className="text-slate-400 truncate hidden sm:inline">
                    · {pipeline.goal}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {pipeline.stages[pipeline.currentStageIndex]?.status === 'waiting_approval' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        const note = pipelineDirectionNote.trim();
                        setPipelineDirectionNote('');
                        onApprovePipelineStage(note || undefined);
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
                    >
                      <Check className="h-3 w-3" />
                      <span>อนุมัติไปขั้นถัดไป</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPipelineDirectionNote('');
                        onSkipPipelineStage();
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] text-slate-300 hover:text-white transition-colors whitespace-nowrap"
                    >
                      <SkipForward className="h-3 w-3" />
                      <span>ข้ามขั้นนี้</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={onTogglePausePipeline}
                    className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      pipeline.paused
                        ? 'border-emerald-500/45 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    }`}
                  >
                    {pipeline.paused ? (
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
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPipelineDirectionNote('');
                    onStopPipeline();
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/25 transition-colors whitespace-nowrap"
                >
                  <Square className="h-3 w-3" />
                  <span>หยุด</span>
                </button>
              </div>
            </div>

            {pipeline.stages[pipeline.currentStageIndex]?.status === 'waiting_approval' && (
              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="text"
                  value={pipelineDirectionNote}
                  onChange={(e) => setPipelineDirectionNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const note = pipelineDirectionNote.trim();
                      setPipelineDirectionNote('');
                      onApprovePipelineStage(note || undefined);
                    }
                  }}
                  placeholder="ปรับทิศทาง/โน้ตเพิ่มเติมก่อนเริ่มขั้นถัดไป (ไม่บังคับ — กด Enter เพื่ออนุมัติทันที)..."
                  className="flex-1 rounded-md border border-cyan-500/35 bg-[#0B1120] px-2.5 py-1.5 text-[11.5px] text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            )}

            {/* Stage Stepper Track with Per-Stage Owner / Handoff */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {pipeline.stages.map((st, idx) => (
                <React.Fragment key={st.id}>
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] whitespace-nowrap shrink-0 ${
                      st.status === 'done'
                        ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200'
                        : st.status === 'running'
                        ? 'border-cyan-500/55 bg-cyan-500/18 text-cyan-100 font-medium'
                        : st.status === 'waiting_approval'
                        ? 'border-amber-500/55 bg-amber-500/15 text-amber-200 font-medium'
                        : st.status === 'skipped'
                        ? 'border-slate-800 bg-slate-900/50 text-slate-500 line-through'
                        : 'border-slate-800 bg-[#0B1120] text-slate-400'
                    }`}
                  >
                    {st.status === 'done' ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                    ) : st.status === 'running' ? (
                      <Loader2 className="h-3 w-3 text-cyan-300 animate-spin shrink-0" />
                    ) : st.status === 'waiting_approval' ? (
                      <Pause className="h-3 w-3 text-amber-300 shrink-0" />
                    ) : (
                      <span className="font-mono text-[10px] opacity-70">{idx + 1}</span>
                    )}
                    <span>{st.shortLabel}</span>
                    {st.ownerName && (
                      <>
                        <span className="opacity-40" aria-hidden="true">·</span>
                        <span className="text-[10.5px] text-violet-300 font-normal">
                          {st.ownerName}
                        </span>
                      </>
                    )}
                  </div>
                  {idx < pipeline.stages.length - 1 && (
                    <ChevronRight className="h-3 w-3 text-slate-600 shrink-0" />
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        )}

        {/* Active Reply Quote Banner */}
        {replyTo && (
          <div className="flex items-start justify-between gap-2.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-sky-300">
                <Reply className="h-3.5 w-3.5 shrink-0" />
                <span>
                  กำลัง Reply ถึง {replyTo.speaker}
                  {replyTo.isSelection ? ' (ท่อนที่เลือก)' : ''}
                </span>
                {team.members.some((m) => m.name === replyTo.speaker) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!input.includes(`@${replyTo.speaker}`)) {
                        setInput((prev) => `@${replyTo.speaker} ${prev}`);
                        textareaRef.current?.focus();
                      }
                    }}
                    className="rounded border border-sky-500/35 bg-sky-500/15 px-1.5 py-0.2 text-[10px] font-mono text-sky-200 hover:bg-sky-500/25"
                  >
                    +@{replyTo.speaker}
                  </button>
                )}
              </div>
              <p className="mt-0.5 text-[11.5px] text-slate-300 line-clamp-2">{replyTo.excerpt}</p>
            </div>
            <button
              type="button"
              onClick={() => onSetReplyTo(null)}
              aria-label="ยกเลิกการ Reply"
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Active Compacted Memory Indicator */}
        {activeSession.compactedMemory && (
          <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] text-emerald-200">
            <span className="truncate">
              กำลังใช้ความจำบีบอัด (ย่อประวัติ {activeSession.compactedUpToCount || 0} ข้อความแรก + เก็บ 8 เทิร์นล่าสุด)
            </span>
            <button
              type="button"
              onClick={onClearCompactedMemory}
              className="text-[10.5px] text-emerald-300/80 hover:text-white underline whitespace-nowrap shrink-0"
            >
              ล้างการย่อ
            </button>
          </div>
        )}

        {attachedSnippet && (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-sky-300">
                {attachedSnippet.uiSelector ? (
                  <Crosshair className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <Code2 className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate">
                  {attachedSnippet.uiSelector
                    ? `จุด UI: ${attachedSnippet.uiSelector} (${attachedSnippet.filename} L${attachedSnippet.startLine}–${attachedSnippet.endLine})`
                    : `แนบท่อนจาก ${attachedSnippet.filename} (บรรทัด ${attachedSnippet.startLine}–${attachedSnippet.endLine})`}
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

        {/* Unified Claude-Style Input Box with @Mention, /Slash & Tools Sheet */}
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

          {slashQuery && slashCandidates.length > 0 && (
            <div
              role="listbox"
              aria-label="เลือกสกิล /Slash"
              className="absolute left-0 right-0 bottom-full mb-1.5 z-40 max-h-56 overflow-y-auto rounded-xl border border-slate-700 bg-[#0F172A] p-1.5 shadow-2xl"
            >
              <div className="px-2.5 py-1 text-[10.5px] font-medium text-emerald-400">
                เปิดใช้งาน Studio Skill (/slug)
              </div>
              {slashCandidates.map((sk, idx) => {
                const isSelected = idx === slashActiveIdx;
                const isActive = activeSkillIds.includes(sk.id);
                return (
                  <button
                    key={sk.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectSlashSkill(sk);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      isSelected
                        ? 'bg-sky-500/20 text-sky-100'
                        : 'text-slate-200 hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-sky-400">/{sk.slug}</span>
                        <span className="font-medium truncate">{sk.name}</span>
                        {sk.enableGoogleSearch && (
                          <Globe className="h-3 w-3 text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[10.5px] text-slate-400 truncate">{sk.description}</div>
                    </div>
                    {isActive && (
                      <span className="text-[10px] text-emerald-400 shrink-0">เปิดอยู่</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Voice Director Live Listening / Error Strip */}
          {(isListening || voiceError) && (
            <div
              className={`mb-1.5 flex items-center justify-between gap-2 rounded-xl border px-3 py-1.5 text-[11.5px] ${
                voiceError
                  ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                  : 'border-emerald-500/45 bg-emerald-950/35 text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {voiceError ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                ) : (
                  <Mic className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                )}
                <span className="truncate">
                  {voiceError
                    ? voiceError
                    : interimSpeech
                    ? `กำลังฟัง: "${interimSpeech}"`
                    : `กำลังฟังเสียงสั่งงาน (${voiceLang === 'th-TH' ? 'ภาษาไทย' : 'English'})...`}
                </span>
              </div>
              {isListening && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      recognizerRef.current?.stop();
                      setIsListening(false);
                      setVoiceLang((prev) => (prev === 'th-TH' ? 'en-US' : 'th-TH'));
                    }}
                    className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10.5px] text-emerald-200"
                  >
                    {voiceLang === 'th-TH' ? 'TH' : 'EN'}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleVoiceMic}
                    className="text-emerald-300 hover:text-white whitespace-nowrap"
                  >
                    หยุดฟัง
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Clipboard Paste / Drop Instant Feedback Strip */}
          {(pasteNotice || isComposerDragOver) && (
            <div className="mb-1.5 flex items-center justify-between gap-2 rounded-lg border border-sky-500/40 bg-sky-500/12 px-3 py-1.5 text-[11.5px] text-sky-200">
              <span className="inline-flex items-center gap-1.5 truncate">
                <ImageIcon className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                <span className="truncate">
                  {isComposerDragOver
                    ? 'ปล่อยไฟล์ภาพหรือเอกสาร PDF ตรงนี้เพื่อแนบเข้าแชททันที'
                    : pasteNotice}
                </span>
              </span>
              {pasteNotice && !isComposerDragOver && (
                <button
                  type="button"
                  onClick={() => setPasteNotice(null)}
                  aria-label="ปิดการแจ้งเตือน"
                  className="text-sky-300/70 hover:text-sky-100 shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Unified Rounded Composer Dock */}
          <form
            onSubmit={handleSubmit}
            onDragOver={handleComposerDragOver}
            onDragLeave={handleComposerDragLeave}
            onDrop={handleComposerDrop}
            className={`rounded-2xl border bg-[#0B1120] transition-colors ${
              isComposerDragOver
                ? 'border-sky-400 ring-2 ring-sky-500/35'
                : 'border-slate-700/80 focus-within:border-sky-500/70'
            }`}
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleInputChange}
              onPaste={handleComposerPaste}
              onClick={(e) =>
                updateTriggersFromCursor(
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
                  updateTriggersFromCursor(
                    e.currentTarget.value,
                    e.currentTarget.selectionStart ?? e.currentTarget.value.length
                  );
                }
              }}
              onKeyDown={handleKeyDown}
              disabled={!autoDebate.active && isGenerating}
              placeholder={
                autoDebate.active
                  ? `พิมพ์แทรกกลางวงได้เลย (@${team.members[0]?.name || 'สมาชิก'})...`
                  : activeCount === 0
                  ? 'เปิดเสียงสมาชิกอย่างน้อย 1 คนด้านบนก่อนพิมพ์...'
                  : 'พิมพ์คุย, @ชื่อสมาชิก, /สกิล หรือวางภาพ (Ctrl+V)...'
              }
              className="block w-full min-h-[40px] max-h-[150px] overflow-y-auto bg-transparent px-3.5 pt-2.5 pb-1 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none disabled:opacity-50"
            />

            {/* Single Clean Inline Action Bar inside Composer */}
            <div className="flex items-center justify-between gap-2 px-2 pb-2 pt-0.5">
              <div className="flex items-center gap-1 min-w-0" ref={zenToolsRef}>
                {/* '+' Organized Studio Tools Sheet Trigger */}
                <button
                  type="button"
                  onClick={() => setShowZenToolsMenu((prev) => !prev)}
                  title="เครื่องมือทีมทั้งหมด (ภารกิจ Auto, Auto ถก, Playtest, Bridge, โหมด AI)"
                  aria-label="เปิดเครื่องมือแชท"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors shrink-0 ${
                    showZenToolsMenu
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                  }`}
                >
                  <Plus
                    className={`h-4 w-4 transition-transform ${showZenToolsMenu ? 'rotate-45' : ''}`}
                  />
                </button>

                {/* Quick Attach File */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isGenerating || autoDebate.active}
                  title="แนบไฟล์เข้า Workbench"
                  aria-label="แนบไฟล์"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40 transition-colors shrink-0"
                >
                  <Paperclip className="h-4 w-4" />
                </button>

                {/* Quick Skills */}
                <button
                  type="button"
                  onClick={onOpenSkillsModal}
                  title="เปิดคลัง Studio Skills (/slug)"
                  aria-label="เปิด Skills"
                  className={`inline-flex h-8 items-center justify-center gap-1 rounded-xl px-2 text-xs font-medium transition-colors shrink-0 ${
                    activeSkills.length > 0
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                  }`}
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  {activeSkills.length > 0 && (
                    <span className="font-mono text-[11px] tabular-nums">{activeSkills.length}</span>
                  )}
                </button>

                {/* Quiet Clickable Active Mode Summary (Unboxed Metadata, Opens Tools Sheet) */}
                <button
                  type="button"
                  onClick={() => setShowZenToolsMenu(true)}
                  title="แตะเพื่อเปลี่ยนโหมด Engine, โหมดไฟล์, ระดับการคิด หรือเปิดเครื่องมือทีม"
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 transition-colors truncate min-w-0"
                >
                  <span className="truncate">{compactModeSummary}</span>
                </button>

                {/* Studio Tools Popover (Desktop) / Bottom Sheet (Mobile) */}
                {showZenToolsMenu && (
                  <>
                    <div
                      onClick={() => setShowZenToolsMenu(false)}
                      className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-[1px] sm:hidden"
                      aria-hidden="true"
                    />
                    <div className="fixed inset-x-0 bottom-0 z-50 max-h-[78dvh] overflow-y-auto rounded-t-3xl border-t border-slate-700/90 bg-[#0F172A] px-4 pt-2.5 pb-6 shadow-2xl sm:absolute sm:inset-x-auto sm:left-0 sm:bottom-full sm:mb-2 sm:w-[370px] sm:max-h-[72dvh] sm:rounded-2xl sm:border sm:p-3.5">
                      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-700 sm:hidden" />
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-semibold text-slate-100">
                          เครื่องมือ &amp; โหมดห้องแชท
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowZenToolsMenu(false)}
                          aria-label="ปิดหน้าต่างเครื่องมือ"
                          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      {renderStudioToolsSheet()}
                    </div>
                  </>
                )}
              </div>

              {/* Right Controls: Mic + Send/Stop */}
              <div className="flex items-center gap-1.5 shrink-0">
                {sttSupported && (
                  <button
                    type="button"
                    onClick={handleToggleVoiceMic}
                    disabled={!autoDebate.active && isGenerating}
                    title={
                      isListening
                        ? 'แตะเพื่อหยุดรับเสียงพูด'
                        : `สั่งงานด้วยเสียง (${voiceLang === 'th-TH' ? 'ภาษาไทย' : 'English'})`
                    }
                    aria-label={isListening ? 'หยุดรับเสียงพูด' : 'สั่งงานด้วยเสียง'}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-colors shrink-0 disabled:opacity-40 ${
                      isListening
                        ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/60'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-emerald-300'
                    }`}
                  >
                    {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                )}

                {isGenerating && !autoDebate.active ? (
                  <button
                    type="button"
                    onClick={onCancelGeneration}
                    title="หยุดการตอบ"
                    aria-label="หยุดการตอบ"
                    className="inline-flex h-8 w-8 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-xl bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30 text-xs font-semibold transition-colors shrink-0"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span className="hidden sm:inline">หยุด</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={
                      autoDebate.active
                        ? !input.trim()
                        : isGenerating ||
                          activeCount === 0 ||
                          (!input.trim() && !attachedSnippet && !replyTo)
                    }
                    aria-label={autoDebate.active ? 'แทรกกลางวง' : 'ส่งข้อความ'}
                    className={`inline-flex h-8 w-8 sm:w-auto sm:px-3.5 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 ${
                      autoDebate.active
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                    }`}
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {autoDebate.active ? 'แทรก' : 'ส่ง'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </form>

          {/* Pipeline Launch Modal/Sheet (opened from Tools Sheet or Welcome Card) */}
          {showPipelineMenu && (
            <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 backdrop-blur-[1px] p-0 sm:p-4">
              <div
                ref={pipelineMenuRef}
                className="w-full sm:max-w-md max-h-[84dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl border border-slate-700/90 bg-[#0F172A] p-4 shadow-2xl space-y-3"
              >
                <div className="mx-auto h-1 w-10 rounded-full bg-slate-700 sm:hidden" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-100 inline-flex items-center gap-1.5">
                    <Rocket className="h-4 w-4 text-cyan-400" />
                    <span>ภารกิจอัตโนมัติ (Pipeline)</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onOpenPipelineBuilder && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowPipelineMenu(false);
                          onOpenPipelineBuilder();
                        }}
                        className="rounded-lg border border-cyan-500/40 bg-cyan-500/12 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap"
                      >
                        + สร้าง/แก้สูตร
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowPipelineMenu(false)}
                      aria-label="ปิดหน้าต่างภารกิจ"
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {getAllPipelinePresets(customPipelinePresets).map((preset) => {
                    const selected = selectedPipelinePreset === preset.id;
                    const owners = preset.stages.map((s) => s.ownerName).filter(Boolean);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setSelectedPipelinePreset(preset.id);
                          if (typeof preset.defaultPauseAfterEachStage === 'boolean') {
                            setPipelineCheckpoint(preset.defaultPauseAfterEachStage);
                          }
                        }}
                        className={`w-full text-left rounded-xl border px-3 py-2.5 transition-colors ${
                          selected
                            ? 'border-cyan-500/60 bg-cyan-500/12'
                            : 'border-slate-800 bg-[#0B1120] hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100 truncate">
                            {preset.name}
                          </span>
                          {!preset.isBuiltIn && (
                            <span className="text-[10.5px] text-violet-300 shrink-0">กำหนดเอง</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{preset.description}</div>
                        {owners.length > 0 && (
                          <div className="text-[10.5px] text-violet-300/90 mt-1 truncate">
                            ส่งไม้ต่อ: {owners.join(' → ')}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-slate-400 block">
                    เป้าหมายภารกิจ (เว้นว่างเพื่อต่อจากบทสนทนาล่าสุด)
                  </label>
                  <input
                    type="text"
                    value={pipelineGoalDraft}
                    onChange={(e) => setPipelineGoalDraft(e.target.value)}
                    placeholder="เช่น ออกแบบและสร้างหน้าจอ Inventory RPG พร้อมไฟล์ HTML..."
                    className="w-full rounded-xl border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pipelineCheckpoint}
                    onChange={(e) => setPipelineCheckpoint(e.target.checked)}
                    className="h-4 w-4 accent-cyan-500 cursor-pointer"
                  />
                  <span>พักรอคุณอนุมัติหลังจบแต่ละขั้น (Checkpoint Pause)</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    const goal = pipelineGoalDraft.trim() || input.trim();
                    setShowPipelineMenu(false);
                    setPipelineGoalDraft('');
                    if (input.trim()) setInput('');
                    onStartPipeline(selectedPipelinePreset, goal, pipelineCheckpoint);
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors"
                >
                  <Rocket className="h-4 w-4" />
                  <span>เริ่มภารกิจ</span>
                </button>
              </div>
            </div>
          )}

          {/* Quiet Desktop-Only Hint & Token Counter */}
          <div className="hidden sm:flex mt-1.5 items-center justify-between gap-2 px-1 text-[10.5px] text-slate-500">
            <span className="inline-flex items-center gap-1 truncate">
              <CornerDownLeft className="h-3 w-3 shrink-0" />
              <span>@ เรียกชื่อ · / เปิดสกิล · Ctrl+V วางภาพ · Ctrl+Enter ส่ง</span>
            </span>
            <button
              type="button"
              onClick={onOpenUsageStats}
              className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-slate-500 hover:text-sky-300 tabular-nums shrink-0 transition-colors"
            >
              <span>~{formatTokenCount(totalContextTokens)} tok</span>
              {sessionTotalTokens > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-sky-400/80">
                    แชทนี้ {formatTokenCount(sessionTotalTokens)}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Media Lightbox Modal for Chat Image / PDF Thumbnails */}
      {expandedMediaFile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`พรีวิว ${expandedMediaFile.filename}`}
          onClick={() => setExpandedMediaFileId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-2 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#080D1A] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 bg-[#0D1424] px-3.5 py-2.5 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                {isPdfProjectFile(expandedMediaFile) ? (
                  <FileText className="h-4 w-4 text-rose-400 shrink-0" />
                ) : (
                  <ImageIcon className="h-4 w-4 text-amber-400 shrink-0" />
                )}
                <span className="text-xs font-semibold text-slate-100 truncate">
                  {expandedMediaFile.filename}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const target = expandedMediaFile;
                    setExpandedMediaFileId(null);
                    onOpenFile(target.filename, false, target.id);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 text-xs font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-200 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>เปิดใน Workbench</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedMediaFileId(null)}
                  aria-label="ปิดหน้าต่างพรีวิว"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex flex-1 min-h-0 flex-col overflow-hidden">
              <BinaryMediaPreview
                file={expandedMediaFile}
                onRequestReupload={() => {
                  setExpandedMediaFileId(null);
                  fileInputRef.current?.click();
                }}
                onSendSelectionToChat={(snippet, instruction) => {
                  setExpandedMediaFileId(null);
                  onPickElementToChat?.(snippet, instruction);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
