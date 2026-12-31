import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Users, MessageSquare, FileCode2, Settings, BellRing } from 'lucide-react';
import {
  AgentActivityStep,
  AgentMember,
  AgentSubBatchItem,
  AgentWorkReport,
  AIBibleUpsert,
  AIFileOperation,
  ApiSettings,
  ApiUsageRecord,
  AppliedBibleUpdate,
  AutoDebateState,
  AutonomousPipelineState,
  BibleCategory,
  BibleConflictItem,
  ChatMessage,
  ChatSession,
  CustomPipelinePreset,
  DecisionCardData,
  DecisionOption,
  EngineMode,
  FileAiReadMode,
  FileIntentMode,
  MeetingMinutesData,
  NotificationEventPrefs,
  PendingFileProposal,
  PipelinePresetId,
  ProjectBibleItem,
  ProjectFile,
  ReasoningEffort,
  ReplyQuoteRef,
  SelectionSnippet,
  SkillItem,
  SkillPreset,
  TeamPreset,
  TeamWorkspace,
  UiPreferences,
  WorkbenchViewMode,
  WorkshopPhase,
  WorkspaceBackupPayload,
} from './types';
import {
  createInitialWorkspace,
  createNewChatSession,
  DEFAULT_TEAMS,
} from './data/presets';
import { buildPipelineStages, getAllPipelinePresets } from './data/pipelinePresets';
import { applyStudioThemeToDom } from './data/themes';
import {
  loadActiveTeamId,
  loadApiSettings,
  loadCustomPipelines,
  loadLastSeenAppVersion,
  loadSkillPresets,
  loadSkills,
  loadTeams,
  loadTestedQaIds,
  loadUiPrefs,
  loadUsageRecords,
  loadWorkspaces,
  mergeBackupIntoCurrent,
  saveActiveTeamId,
  saveApiSettings,
  saveCustomPipelines,
  saveLastSeenAppVersion,
  saveSkillPresets,
  saveSkills,
  saveTeams,
  saveTestedQaIds,
  saveUiPrefs,
  saveUsageRecords,
  saveWorkspaces,
} from './utils/storage';
import { loadAllTeamFilesFromIdb, saveAllTeamFilesToIdb } from './utils/idbStorage';
import {
  checkServerGeminiStatus,
  compactSessionHistory,
  generateMeetingMinutes,
  runTeamStreamTurn,
  stitchContinuationText,
} from './services/geminiService';
import { applyAIFileOperations } from './utils/fileEngine';
import { parseStreamingOutput, reparseMergedAgentMessage } from './utils/streamParser';
import { estimateWorkspaceContextTokens } from './utils/tokens';
import { detectBibleUpsertConflicts } from './utils/bibleConflict';
import { calculateUsageCostUsd, resolvePresetPricing } from './utils/pricing';
import { Sidebar } from './components/Sidebar';
import { ChatPane } from './components/ChatPane';
import { ArtifactWorkbench, FileScopeTarget } from './components/ArtifactWorkbench';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { TeamEditorModal } from './components/TeamEditorModal';
import { ProjectBibleModal } from './components/ProjectBibleModal';
import {
  BibleConflictModal,
  BibleConflictResolution,
} from './components/BibleConflictModal';
import { SkillsModal } from './components/SkillsModal';
import { UsageStatsModal } from './components/UsageStatsModal';
import { MeetingMinutesModal } from './components/MeetingMinutesModal';
import { ChatExportModal } from './components/ChatExportModal';
import { BackupModal } from './components/BackupModal';
import { StudioBundleModal } from './components/StudioBundleModal';
import { MergeBundleResult } from './utils/studioBundle';
import { HandbookModal } from './components/HandbookModal';
import {
  StudioSettingsModal,
  StudioSettingsTabInput,
  StudioStorageStats,
} from './components/StudioSettingsModal';
import { UpdateLogModal } from './components/UpdateLogModal';
import { APP_VERSION, UpdateLogDeepLinkAction } from './data/changelog';
import { ExternalBridgeModal, ExternalBridgeTarget } from './components/ExternalBridgeModal';
import { PlaytestModal } from './components/PlaytestModal';
import { PipelineBuilderModal } from './components/PipelineBuilderModal';
import { StudioDecorBackdrop } from './components/StudioDecorBackdrop';
import { StudioSplashScreen } from './components/StudioSplashScreen';
import { HomeHubView, HomeStarterTemplateId } from './components/HomeHubView';
import { SillyTavernCardModal } from './components/SillyTavernCardModal';
import { RegexTesterModal } from './components/RegexTesterModal';
import { GitHubStudioModal } from './components/GitHubStudioModal';
import { ImageToNotesModal, ImageNotesEngineMode } from './components/ImageToNotesModal';
import { GitHubPulledFile } from './utils/githubClient';
import { isBinaryImageProjectFile, processUploadedFile } from './utils/binaryFileProcessor';
import { OfflineIndicator, PWAUpdateToast } from './components/PWAInstallButton';
import {
  acquireGenerationWakeLock,
  clearUnreadTitleBadge,
  playNotificationChime,
  releaseGenerationWakeLock,
  sendStudioNotification,
  setUnreadTitleBadge,
  unlockNotificationAudio,
} from './utils/notifications';

function normalizeFileKey(name: string): string {
  return name.trim().replace(/^\.\//, '').replace(/^\/+/, '').toLowerCase();
}

function getVisibleFilesForSession(ws: TeamWorkspace, sessionId: string): ProjectFile[] {
  return ws.files.filter((f) => !f.sessionId || f.sessionId === sessionId);
}

function getContextFilesForSession(ws: TeamWorkspace, sessionId: string): ProjectFile[] {
  const visible = getVisibleFilesForSession(ws, sessionId);
  const sess = ws.sessions.find((s) => s.id === sessionId);
  const ctxIds =
    sess && sess.contextFileIds !== undefined ? sess.contextFileIds : ws.contextFileIds;
  if (ctxIds === null || ctxIds === undefined) return visible;
  const allowed = new Set(ctxIds);
  return visible.filter((f) => allowed.has(f.id));
}

function guessExtensionFromLang(lang: string): string {
  const clean = lang.trim().toLowerCase();
  if (clean === 'json') return 'json';
  if (clean === 'html' || clean === 'htm') return 'html';
  if (clean === 'python' || clean === 'py') return 'py';
  if (clean === 'javascript' || clean === 'js' || clean === 'jsx') return 'js';
  if (clean === 'typescript' || clean === 'ts' || clean === 'tsx') return 'ts';
  if (clean === 'markdown' || clean === 'md') return 'md';
  if (clean === 'mermaid' || clean === 'mmd') return 'mmd';
  if (clean === 'css') return 'css';
  return 'txt';
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractMentionedMemberNames(
  text: string | undefined,
  members: AgentMember[]
): string[] {
  if (!text || !text.includes('@')) return [];
  const sorted = [...members].sort((a, b) => b.name.length - a.name.length);
  const found: string[] = [];
  for (const member of sorted) {
    const cleanName = member.name.trim();
    if (!cleanName) continue;
    const isAsciiWord = /^[A-Za-z0-9_ ]+$/.test(cleanName);
    const regex = isAsciiWord
      ? new RegExp(`(?:^|[\\s(\\[{"'])@${escapeRegExp(cleanName)}(?=$|[^A-Za-z0-9_])`, 'i')
      : new RegExp(`(?:^|[\\s(\\[{"'])@${escapeRegExp(cleanName)}`, 'i');
    if (regex.test(text) && !found.includes(member.name)) {
      found.push(member.name);
    }
  }
  return found;
}

export default function App() {
  const [teams, setTeams] = useState<TeamPreset[]>(() => loadTeams());
  const [activeTeamId, setActiveTeamId] = useState<string>(() =>
    loadActiveTeamId(loadTeams())
  );
  const [workspaces, setWorkspaces] = useState<Record<string, TeamWorkspace>>(() =>
    loadWorkspaces(loadTeams())
  );
  const workspacesRef = useRef(workspaces);
  workspacesRef.current = workspaces;
  const idbHydratedRef = useRef(false);

  const [apiSettings, setApiSettings] = useState<ApiSettings>(() => loadApiSettings());
  const [serverKeyConfigured, setServerKeyConfigured] = useState(false);

  // V3 Studio States: Skills, Saved Skill Presets, Themes/UI Prefs, Usage Telemetry, Reply Quote
  const [skills, setSkills] = useState<SkillItem[]>(() => loadSkills());
  const [skillPresets, setSkillPresets] = useState<SkillPreset[]>(() => loadSkillPresets());
  const [uiPrefs, setUiPrefs] = useState<UiPreferences>(() => loadUiPrefs());
  const [usageRecords, setUsageRecords] = useState<ApiUsageRecord[]>(() => loadUsageRecords());
  const [replyTo, setReplyTo] = useState<ReplyQuoteRef | null>(null);
  const uiPrefsRef = useRef(uiPrefs);
  uiPrefsRef.current = uiPrefs;
  const unreadBackgroundCountRef = useRef(0);
  const lastNotifiedTargetRef = useRef<{ teamId: string; sessionId: string } | null>(null);

  useEffect(() => {
    checkServerGeminiStatus().then((s) => setServerKeyConfigured(s.serverKeyConfigured));
  }, []);

  // Clear unread title badge when user returns to the app/tab
  useEffect(() => {
    const handleReturn = () => {
      if (!document.hidden) {
        unreadBackgroundCountRef.current = 0;
        clearUnreadTitleBadge();
      }
    };
    document.addEventListener('visibilitychange', handleReturn);
    window.addEventListener('focus', handleReturn);
    return () => {
      document.removeEventListener('visibilitychange', handleReturn);
      window.removeEventListener('focus', handleReturn);
    };
  }, []);

  // Hydrate full Workbench files from IndexedDB on startup (supports massive multi-MB files)
  const [idbReady, setIdbReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadAllTeamFilesFromIdb()
      .then((storedByTeam) => {
        if (cancelled) return;
        idbHydratedRef.current = true;
        if (!storedByTeam) return;
        const entries = Object.entries(storedByTeam);
        if (entries.length === 0) return;
        setWorkspaces((prev) => {
          const next = { ...prev };
          for (const [teamId, idbFiles] of entries) {
            if (next[teamId] && Array.isArray(idbFiles) && idbFiles.length > 0) {
              next[teamId] = {
                ...next[teamId],
                files: idbFiles,
                activeFileId:
                  next[teamId].activeFileId &&
                  idbFiles.some((f) => f.id === next[teamId].activeFileId)
                    ? next[teamId].activeFileId
                    : idbFiles[0]?.id ?? null,
              };
            }
          }
          return next;
        });
      })
      .finally(() => {
        if (!cancelled) setIdbReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Apply studio theme & layout style to document root whenever uiPrefs change
  useEffect(() => {
    applyStudioThemeToDom(
      uiPrefs.theme,
      uiPrefs.layoutStyle || 'clean',
      uiPrefs.ornateTheme || 'celestial-atelier'
    );
    saveUiPrefs(uiPrefs);
  }, [uiPrefs]);

  // Phase 10: Boot Splash Screen, Home Hub Dashboard & Creator Studio Modals
  const [splashVisible, setSplashVisible] = useState<boolean>(
    () => (uiPrefs.splashMode || 'full') !== 'off'
  );
  const [splashPreviewKey, setSplashPreviewKey] = useState(0);
  const [isHomeHubOpen, setIsHomeHubOpen] = useState<boolean>(
    () => uiPrefs.showHomeOnLaunch !== false
  );
  const [isCardStudioOpen, setIsCardStudioOpen] = useState(false);
  const [isRegexTesterOpen, setIsRegexTesterOpen] = useState(false);
  const [isGitHubStudioOpen, setIsGitHubStudioOpen] = useState(false);
  const [imageNotesModal, setImageNotesModal] = useState<{
    open: boolean;
    mode: ImageNotesEngineMode;
    triggerReason?: string | null;
    retryMessageId?: string | null;
  }>({ open: false, mode: 'vision-ai', triggerReason: null, retryMessageId: null });
  const [pendingOcrRetryMsgId, setPendingOcrRetryMsgId] = useState<string | null>(null);

  // Modals
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [isBibleModalOpen, setIsBibleModalOpen] = useState(false);
  const [isSkillsModalOpen, setIsSkillsModalOpen] = useState(false);
  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isBundleModalOpen, setIsBundleModalOpen] = useState(false);
  const [bridgeModalState, setBridgeModalState] = useState<{ open: boolean; draftPrompt: string }>({
    open: false,
    draftPrompt: '',
  });
  const [isPlaytestModalOpen, setIsPlaytestModalOpen] = useState(false);
  const [isPlaytestDocked, setIsPlaytestDocked] = useState(false);
  const [isPipelineBuilderOpen, setIsPipelineBuilderOpen] = useState(false);
  const [customPipelinePresets, setCustomPipelinePresets] = useState<CustomPipelinePreset[]>(() =>
    loadCustomPipelines()
  );
  const [pendingBibleConflicts, setPendingBibleConflicts] = useState<{
    teamId: string;
    sourceSpeaker: string;
    items: BibleConflictItem[];
  } | null>(null);
  const [isUpdateLogOpen, setIsUpdateLogOpen] = useState(false);
  const [lastSeenVersion, setLastSeenVersion] = useState<string | null>(() =>
    loadLastSeenAppVersion()
  );
  const [testedQaIds, setTestedQaIds] = useState<string[]>(() => loadTestedQaIds());
  const hasUnreadUpdate = lastSeenVersion !== APP_VERSION;
  const [studioSettingsModal, setStudioSettingsModal] = useState<{
    open: boolean;
    tab: StudioSettingsTabInput;
  }>({ open: false, tab: 'appearance' });
  const [reparseToast, setReparseToast] = useState<{
    message: string;
    undo?: () => void;
  } | null>(null);
  const reparseToastTimerRef = useRef<number | null>(null);
  const [completionToast, setCompletionToast] = useState<{
    title: string;
    body: string;
    teamId: string;
    sessionId: string;
  } | null>(null);
  const completionToastTimerRef = useRef<number | null>(null);
  const [handbookState, setHandbookState] = useState<{ open: boolean; topic?: string }>({
    open: false,
  });
  const [editingTeam, setEditingTeam] = useState<TeamPreset | null>(null);

  // Meeting Minutes modal state
  const [minutesModalOpen, setMinutesModalOpen] = useState(false);
  const [minutesLoading, setMinutesLoading] = useState(false);
  const [minutesError, setMinutesError] = useState<string | null>(null);
  const [minutesData, setMinutesData] = useState<MeetingMinutesData | null>(null);

  // Studio Modes & Controls (initialized from persisted user defaults)
  const [workbenchViewMode, setWorkbenchViewMode] = useState<WorkbenchViewMode>('code');
  const [engineMode, setEngineMode] = useState<EngineMode>(
    () => uiPrefs.defaultEngineMode || 'xml-stream'
  );
  const [fileIntentMode, setFileIntentMode] = useState<FileIntentMode>(
    () => uiPrefs.defaultFileIntentMode || 'auto'
  );
  const [attachedSnippet, setAttachedSnippet] = useState<SelectionSnippet | null>(null);
  const [chatFocusCounter, setChatFocusCounter] = useState(0);

  useEffect(() => {
    saveTestedQaIds(testedQaIds);
  }, [testedQaIds]);

  const handleSaveCustomPipelines = useCallback((nextPresets: CustomPipelinePreset[]) => {
    setCustomPipelinePresets(nextPresets);
    saveCustomPipelines(nextPresets);
  }, []);

  const handleOpenUpdateLog = useCallback(() => {
    setLastSeenVersion(APP_VERSION);
    saveLastSeenAppVersion(APP_VERSION);
    setIsUpdateLogOpen(true);
  }, []);

  const handleToggleQaItem = useCallback((id: string) => {
    setTestedQaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleResetQaProgress = useCallback(() => {
    setTestedQaIds([]);
  }, []);

  const storageStats = useMemo<StudioStorageStats>(() => {
    let sessionsCount = 0;
    let messagesCount = 0;
    let chatFilesCount = 0;
    let sharedFilesCount = 0;
    let bibleCount = 0;
    let totalBytes = 0;

    for (const ws of Object.values(workspaces)) {
      sessionsCount += ws.sessions.length;
      for (const s of ws.sessions) {
        messagesCount += s.messages.length;
        for (const m of s.messages) {
          totalBytes += (m.content?.length || 0) * 2;
        }
      }
      for (const f of ws.files) {
        if (f.sessionId) chatFilesCount += 1;
        else sharedFilesCount += 1;
        totalBytes += (f.content?.length || 0) * 2;
      }
      bibleCount += (ws.bible || []).length;
    }

    return {
      teamsCount: teams.length,
      sessionsCount,
      messagesCount,
      chatFilesCount,
      sharedFilesCount,
      bibleCount,
      totalBytes,
    };
  }, [teams.length, workspaces]);

  // Live Streaming & Compaction States
  const [isGenerating, setIsGenerating] = useState(false);
  const [continuingMessageId, setContinuingMessageId] = useState<string | null>(null);
  const [isCompactingMemory, setIsCompactingMemory] = useState(false);
  const [streamingMessages, setStreamingMessages] = useState<ChatMessage[]>([]);
  const [activeSpeaker, setActiveSpeaker] = useState<{
    speaker: string;
    role?: string;
    modelUsed?: string;
  } | null>(null);
  const activeRequestRef = useRef<AbortController | null>(null);

  // Auto-Debate Loop States & Refs
  const [autoDebate, setAutoDebate] = useState<AutoDebateState>({
    active: false,
    paused: false,
    currentRound: 0,
    totalRounds: 0,
  });
  const autoDebateActiveRef = useRef(false);
  const autoDebatePausedRef = useRef(false);
  const pauseResolverRef = useRef<(() => void) | null>(null);
  const interjectQueueRef = useRef<{ text: string; message: ChatMessage } | null>(null);
  const interjectAbortRef = useRef(false);

  // Autonomous Multi-Step Pipeline States & Refs
  const [pipeline, setPipeline] = useState<AutonomousPipelineState>({
    active: false,
    paused: false,
    presetId: 'build-polish',
    goal: '',
    pauseAfterEachStage: true,
    currentStageIndex: 0,
    stages: [],
  });
  const pipelineActiveRef = useRef(false);
  const pipelinePausedRef = useRef(false);
  const pipelinePauseResolverRef = useRef<(() => void) | null>(null);
  const pipelineApprovalResolverRef = useRef<
    ((decision: 'approve' | 'skip' | 'stop') => void) | null
  >(null);

  // Resizable 3-Pane widths (Desktop) & Active Tab (Mobile/Tablet < 1024px)
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [mobilePane, setMobilePane] = useState<'teams' | 'chat' | 'workbench'>('chat');
  const [leftWidth, setLeftWidth] = useState<number>(248);
  const [rightWidth, setRightWidth] = useState<number>(520);
  const draggingRef = useRef<'left' | 'right' | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  // Persist to localStorage & IndexedDB
  useEffect(() => {
    saveTeams(teams);
  }, [teams]);

  useEffect(() => {
    saveActiveTeamId(activeTeamId);
  }, [activeTeamId]);

  useEffect(() => {
    saveWorkspaces(workspaces);
    if (!idbHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      const filesByTeam: Record<string, ProjectFile[]> = {};
      for (const [teamId, ws] of Object.entries(workspaces)) {
        filesByTeam[teamId] = ws.files;
      }
      saveAllTeamFilesToIdb(filesByTeam);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [workspaces]);

  useEffect(() => {
    saveApiSettings(apiSettings);
  }, [apiSettings]);

  useEffect(() => {
    saveSkills(skills);
  }, [skills]);

  useEffect(() => {
    saveSkillPresets(skillPresets);
  }, [skillPresets]);

  useEffect(() => {
    saveUsageRecords(usageRecords);
  }, [usageRecords]);

  const apiSettingsRef = useRef(apiSettings);
  apiSettingsRef.current = apiSettings;
  const pipelineDirectionNoteRef = useRef<string | undefined>(undefined);
  const autoCompactInFlightRef = useRef(false);

  const handleRecordUsage = useCallback((rec: ApiUsageRecord) => {
    const currentSettings = apiSettingsRef.current;
    const presets = currentSettings.presets || [];
    const matchedPreset =
      (rec.presetId ? presets.find((p) => p.id === rec.presetId) : undefined) ||
      presets.find((p) => p.name === rec.presetName) ||
      presets.find((p) => p.id === currentSettings.activePresetId);
    const pricing = resolvePresetPricing(matchedPreset, rec.model);
    const enriched: ApiUsageRecord = {
      ...rec,
      presetId: rec.presetId || matchedPreset?.id,
      estimatedCostUsd:
        typeof rec.estimatedCostUsd === 'number'
          ? rec.estimatedCostUsd
          : calculateUsageCostUsd(rec.estInputTokens, rec.estOutputTokens, pricing),
    };
    setUsageRecords((prev) => [enriched, ...prev].slice(0, 300));
  }, []);

  const resetAutoDebateState = useCallback(() => {
    autoDebateActiveRef.current = false;
    autoDebatePausedRef.current = false;
    interjectQueueRef.current = null;
    interjectAbortRef.current = false;
    if (pauseResolverRef.current) {
      const resolve = pauseResolverRef.current;
      pauseResolverRef.current = null;
      resolve();
    }
    setAutoDebate({ active: false, paused: false, currentRound: 0, totalRounds: 0 });
  }, []);

  const resetPipelineState = useCallback(() => {
    pipelineActiveRef.current = false;
    pipelinePausedRef.current = false;
    if (pipelinePauseResolverRef.current) {
      const resolve = pipelinePauseResolverRef.current;
      pipelinePauseResolverRef.current = null;
      resolve();
    }
    if (pipelineApprovalResolverRef.current) {
      const resolve = pipelineApprovalResolverRef.current;
      pipelineApprovalResolverRef.current = null;
      resolve('stop');
    }
    setPipeline((prev) => ({
      ...prev,
      active: false,
      paused: false,
      currentStageIndex: 0,
      stages: [],
    }));
  }, []);

  const handleCancelGeneration = useCallback(() => {
    resetAutoDebateState();
    resetPipelineState();
    activeRequestRef.current?.abort();
    activeRequestRef.current = null;
    setStreamingMessages([]);
    setActiveSpeaker(null);
    setContinuingMessageId(null);
    setIsGenerating(false);
  }, [resetAutoDebateState, resetPipelineState]);

  useEffect(() => {
    return () => {
      autoDebateActiveRef.current = false;
      pipelineActiveRef.current = false;
      if (pauseResolverRef.current) {
        pauseResolverRef.current();
        pauseResolverRef.current = null;
      }
      if (pipelinePauseResolverRef.current) {
        pipelinePauseResolverRef.current();
        pipelinePauseResolverRef.current = null;
      }
      if (pipelineApprovalResolverRef.current) {
        pipelineApprovalResolverRef.current('stop');
        pipelineApprovalResolverRef.current = null;
      }
      activeRequestRef.current?.abort();
    };
  }, []);

  // Resizable Split Pane pointer listeners
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (draggingRef.current === 'left') {
        const nextLeft = Math.min(Math.max(e.clientX - rect.left, 190), 340);
        setLeftWidth(nextLeft);
      } else if (draggingRef.current === 'right') {
        const maxRight = Math.max(360, rect.width - leftWidth - 360);
        const nextRight = Math.min(Math.max(rect.right - e.clientX, 340), maxRight);
        setRightWidth(nextRight);
      }
    };

    const handleMouseUp = () => {
      if (draggingRef.current) {
        draggingRef.current = null;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    const handleWindowResize = () => {
      if (!containerRef.current) return;
      const total = containerRef.current.getBoundingClientRect().width;
      const minCenter = 320;
      setRightWidth((prevRight) => {
        const maxAllowedRight = Math.max(280, total - leftWidth - minCenter);
        return Math.min(prevRight, maxAllowedRight);
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('resize', handleWindowResize);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('resize', handleWindowResize);
    };
  }, [leftWidth]);

  const startDrag = (handle: 'left' | 'right') => {
    draggingRef.current = handle;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  // Active Team, Workspace & Chat Session
  const activeTeam = useMemo(
    () => teams.find((t) => t.id === activeTeamId) || teams[0],
    [teams, activeTeamId]
  );

  const activeWorkspace = useMemo(
    () => workspaces[activeTeam.id] || createInitialWorkspace(activeTeam.id),
    [workspaces, activeTeam.id]
  );

  const activeSession: ChatSession = useMemo(() => {
    const found = activeWorkspace.sessions.find(
      (s) => s.id === activeWorkspace.activeSessionId
    );
    return found || activeWorkspace.sessions[0] || createNewChatSession(activeTeam.name);
  }, [activeWorkspace, activeTeam.name]);

  // Per-chat saved active skill IDs (automatically remembered per session)
  const activeSkillIds = useMemo(
    () => activeSession.activeSkillIds ?? [],
    [activeSession.activeSkillIds]
  );

  // Per-chat visible files (files scoped to this chat + team-shared files)
  const sessionVisibleFiles = useMemo(
    () => getVisibleFilesForSession(activeWorkspace, activeSession.id),
    [activeWorkspace, activeSession.id]
  );

  // Files scoped exclusively to OTHER chat sessions in this team
  const otherChatFiles = useMemo(() => {
    const titleById = new Map(activeWorkspace.sessions.map((s) => [s.id, s.title]));
    return activeWorkspace.files
      .filter((f) => Boolean(f.sessionId && f.sessionId !== activeSession.id))
      .map((file) => ({
        file,
        sessionTitle: (file.sessionId && titleById.get(file.sessionId)) || 'แชทอื่น',
      }));
  }, [activeWorkspace.files, activeWorkspace.sessions, activeSession.id]);

  // Active file ID remembered per chat session
  const activeSessionFileId = useMemo(() => {
    if (
      activeSession.activeFileId &&
      sessionVisibleFiles.some((f) => f.id === activeSession.activeFileId)
    ) {
      return activeSession.activeFileId;
    }
    if (
      activeWorkspace.activeFileId &&
      sessionVisibleFiles.some((f) => f.id === activeWorkspace.activeFileId)
    ) {
      return activeWorkspace.activeFileId;
    }
    return sessionVisibleFiles[0]?.id ?? null;
  }, [activeSession.activeFileId, activeWorkspace.activeFileId, sessionVisibleFiles]);

  // Per-chat context file IDs (null/undefined = all files visible in this chat)
  const activeSessionContextFileIds = useMemo(
    () =>
      activeSession.contextFileIds !== undefined
        ? activeSession.contextFileIds
        : activeWorkspace.contextFileIds,
    [activeSession.contextFileIds, activeWorkspace.contextFileIds]
  );

  const selectedContextFiles = useMemo(
    () => getContextFilesForSession(activeWorkspace, activeSession.id),
    [activeWorkspace, activeSession.id]
  );

  const tokenBreakdown = useMemo(
    () =>
      estimateWorkspaceContextTokens({
        messages: activeSession.messages,
        selectedFiles: selectedContextFiles,
        bible: activeWorkspace.bible || [],
        memberCount: activeTeam.members.filter((m) => !m.muted).length,
      }),
    [activeSession.messages, selectedContextFiles, activeWorkspace.bible, activeTeam.members]
  );

  const sessionTotalTokens = useMemo(() => {
    const byUsage = usageRecords
      .filter((r) => r.sessionId === activeSession.id)
      .reduce((sum, r) => sum + (r.estInputTokens || 0) + (r.estOutputTokens || 0), 0);
    if (byUsage > 0) return byUsage;
    const seenTurns = new Set<string>();
    let total = 0;
    for (const msg of activeSession.messages) {
      if (!msg.metrics) continue;
      if (msg.turnGroupId && seenTurns.has(msg.turnGroupId)) continue;
      if (msg.turnGroupId) seenTurns.add(msg.turnGroupId);
      total += msg.metrics.totalTokens || 0;
    }
    return total;
  }, [usageRecords, activeSession.id, activeSession.messages]);

  const activeApiPreset = useMemo(
    () => apiSettings.presets?.find((p) => p.id === apiSettings.activePresetId),
    [apiSettings]
  );

  const fallbackApiPreset = useMemo(
    () =>
      apiSettings.fallbackPresetId
        ? apiSettings.presets?.find((p) => p.id === apiSettings.fallbackPresetId)
        : undefined,
    [apiSettings]
  );

  const updateWorkspace = useCallback(
    (teamId: string, updater: (prev: TeamWorkspace) => TeamWorkspace) => {
      setWorkspaces((prev) => {
        const current = prev[teamId] || createInitialWorkspace(teamId);
        return {
          ...prev,
          [teamId]: updater(current),
        };
      });
    },
    []
  );

  const updateSession = useCallback(
    (
      teamId: string,
      sessionId: string,
      updater: (prev: ChatSession) => ChatSession
    ) => {
      updateWorkspace(teamId, (ws) => ({
        ...ws,
        sessions: ws.sessions.map((s) => (s.id === sessionId ? updater(s) : s)),
      }));
    },
    [updateWorkspace]
  );

  // Switch API Preset Cartridge
  const handleSelectApiPreset = (presetId: string) => {
    const preset = apiSettings.presets?.find((p) => p.id === presetId);
    if (!preset) return;
    setApiSettings((prev) => ({
      ...prev,
      provider: preset.provider,
      baseUrl: preset.baseUrl,
      apiKey: preset.apiKey,
      selectedModel: preset.selectedModel,
      syncedModels: preset.syncedModels.length > 0 ? preset.syncedModels : prev.syncedModels,
      directBrowserStream: Boolean(preset.directBrowserStream),
      reasoningEffort: preset.reasoningEffort || 'default',
      lastTestedAt: preset.lastTestedAt,
      lastTestStatus: preset.lastTestStatus,
      lastTestLatencyMs: preset.lastTestLatencyMs,
      lastTestMessage: preset.lastTestMessage,
      activePresetId: preset.id,
      fallbackPresetId: prev.fallbackPresetId === preset.id ? undefined : prev.fallbackPresetId,
    }));
  };

  const handleChangeReasoningEffort = (effort: ReasoningEffort) => {
    setApiSettings((prev) => ({
      ...prev,
      reasoningEffort: effort,
      presets: prev.presets?.map((p) =>
        p.id === prev.activePresetId ? { ...p, reasoningEffort: effort } : p
      ),
    }));
  };

  // Per-Chat Skills & Saved Skill Presets CRUD
  const handleToggleSkill = (skillId: string) => {
    updateSession(activeTeam.id, activeSession.id, (sess) => {
      const current = sess.activeSkillIds ?? [];
      const next = current.includes(skillId)
        ? current.filter((id) => id !== skillId)
        : [...current, skillId];
      return { ...sess, activeSkillIds: next };
    });
  };

  const handleApplySkillPreset = (skillIds: string[]) => {
    const validIds = skillIds.filter((id) => skills.some((s) => s.id === id));
    updateSession(activeTeam.id, activeSession.id, (sess) => ({
      ...sess,
      activeSkillIds: validIds,
    }));
  };

  const handleSaveSkillPreset = (preset: SkillPreset) => {
    setSkillPresets((prev) => [preset, ...prev]);
  };

  const handleDeleteSkillPreset = (presetId: string) => {
    setSkillPresets((prev) => prev.filter((p) => p.id !== presetId));
  };

  const handleSaveSkill = (skill: SkillItem) => {
    setSkills((prev) => {
      const exists = prev.some((s) => s.id === skill.id);
      if (exists) return prev.map((s) => (s.id === skill.id ? skill : s));
      return [skill, ...prev];
    });
  };

  const handleDeleteSkill = (skillId: string) => {
    setSkills((prev) => prev.filter((s) => s.id !== skillId));
    updateSession(activeTeam.id, activeSession.id, (sess) => ({
      ...sess,
      activeSkillIds: (sess.activeSkillIds ?? []).filter((id) => id !== skillId),
    }));
  };

  const handleImportSkills = (imported: SkillItem[]) => {
    setSkills((prev) => {
      const map = new Map(prev.map((s) => [s.id, s]));
      for (const item of imported) map.set(item.id, item);
      return Array.from(map.values());
    });
  };

  // Switch Team
  const handleSelectTeam = (teamId: string) => {
    if (teamId !== activeTeamId) {
      handleCancelGeneration();
      setAttachedSnippet(null);
      setReplyTo(null);
      setActiveTeamId(teamId);
    }
    setIsHomeHubOpen(false);
    if (!isDesktop) {
      setMobilePane('chat');
    }
  };

  // Phase 10: Home Hub & Creator Tool Helpers
  const handleResumeSessionFromHome = (teamId: string, sessionId: string) => {
    if (teamId !== activeTeamId) {
      handleCancelGeneration();
      setActiveTeamId(teamId);
    }
    updateWorkspace(teamId, (ws) => ({
      ...ws,
      activeSessionId: sessionId,
    }));
    setIsHomeHubOpen(false);
    if (!isDesktop) setMobilePane('chat');
  };

  const handleOpenFileFromHome = (
    teamId: string,
    fileId: string,
    sessionId?: string | null
  ) => {
    if (teamId !== activeTeamId) {
      handleCancelGeneration();
      setActiveTeamId(teamId);
    }
    updateWorkspace(teamId, (ws) => {
      const targetSessionId =
        sessionId && ws.sessions.some((s) => s.id === sessionId)
          ? sessionId
          : ws.activeSessionId;
      return {
        ...ws,
        activeSessionId: targetSessionId,
        activeFileId: fileId,
        sessions: ws.sessions.map((s) =>
          s.id === targetSessionId ? { ...s, activeFileId: fileId } : s
        ),
      };
    });
    setIsHomeHubOpen(false);
    if (!isDesktop) setMobilePane('workbench');
  };

  const handleImportFilesFromGitHub = (
    pulledFiles: GitHubPulledFile[],
    scope: FileScopeTarget,
    sourceLabel: string
  ) => {
    if (pulledFiles.length === 0) return;
    const now = Date.now();
    const targetSessionId = activeSession.id;
    const importedIds: string[] = [];

    updateWorkspace(activeTeam.id, (ws) => {
      let nextFiles = [...ws.files];
      pulledFiles.forEach((pf, idx) => {
        const clean = pf.filename.trim().replace(/^\/+/, '');
        if (!clean) return;
        const existingIdx = nextFiles.findIndex(
          (f) =>
            normalizeFileKey(f.filename) === normalizeFileKey(clean) &&
            (scope === 'shared' ? !f.sessionId : f.sessionId === targetSessionId || !f.sessionId)
        );
        if (existingIdx >= 0) {
          const existing = nextFiles[existingIdx];
          const nextVer = (existing.versions[existing.versions.length - 1]?.version || 0) + 1;
          nextFiles[existingIdx] = {
            ...existing,
            content: pf.content,
            updatedAt: now + idx,
            versions: [
              ...existing.versions,
              {
                version: nextVer,
                content: pf.content,
                timestamp: now + idx,
                summary: `ดึงจาก GitHub (${sourceLabel})`,
                author: 'GitHub',
              },
            ],
          };
          importedIds.push(existing.id);
        } else {
          const id = `file-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
          const created: ProjectFile = {
            id,
            filename: clean,
            content: pf.content,
            updatedAt: now + idx,
            sessionId: scope === 'shared' ? null : targetSessionId,
            versions: [
              {
                version: 1,
                content: pf.content,
                timestamp: now + idx,
                summary: `ดึงจาก GitHub (${sourceLabel})`,
                author: 'GitHub',
              },
            ],
          };
          nextFiles.push(created);
          importedIds.push(id);
        }
      });

      const firstId = importedIds[0] || ws.activeFileId;
      return {
        ...ws,
        files: nextFiles,
        activeFileId: firstId,
        sessions: ws.sessions.map((s) => {
          if (s.id !== targetSessionId) return s;
          const nextContextIds = Array.isArray(s.contextFileIds)
            ? Array.from(new Set([...s.contextFileIds, ...importedIds]))
            : s.contextFileIds;
          return {
            ...s,
            activeFileId: firstId,
            contextFileIds: nextContextIds,
          };
        }),
      };
    });

    setWorkbenchViewMode('code');
    setIsHomeHubOpen(false);
    if (!isDesktop) setMobilePane('workbench');
  };

  const handleSaveGeneratedStudioFile = (filename: string, content: string) => {
    const clean = filename.trim();
    if (!clean) return;
    const now = Date.now();
    const targetSessionId = activeSession.id;
    updateWorkspace(activeTeam.id, (ws) => {
      const existing = ws.files.find(
        (f) =>
          f.filename.toLowerCase() === clean.toLowerCase() &&
          (f.sessionId === targetSessionId || !f.sessionId)
      );
      if (existing) {
        const nextVer = (existing.versions[existing.versions.length - 1]?.version || 0) + 1;
        const updatedFiles = ws.files.map((f) =>
          f.id === existing.id
            ? {
                ...f,
                content,
                updatedAt: now,
                versions: [
                  ...f.versions,
                  {
                    version: nextVer,
                    content,
                    timestamp: now,
                    summary: 'อัปเดตจากเครื่องมือ Studio',
                    author: 'You',
                  },
                ],
              }
            : f
        );
        return {
          ...ws,
          files: updatedFiles,
          activeFileId: existing.id,
          sessions: ws.sessions.map((s) =>
            s.id === targetSessionId ? { ...s, activeFileId: existing.id } : s
          ),
        };
      }
      const created: ProjectFile = {
        id: `file-${now}-${Math.random().toString(36).slice(2, 6)}`,
        filename: clean,
        content,
        updatedAt: now,
        sessionId: targetSessionId,
        versions: [
          {
            version: 1,
            content,
            timestamp: now,
            summary: 'สร้างจากเครื่องมือ Studio',
            author: 'You',
          },
        ],
      };
      return {
        ...ws,
        files: [...ws.files, created],
        activeFileId: created.id,
        sessions: ws.sessions.map((s) =>
          s.id === targetSessionId ? { ...s, activeFileId: created.id } : s
        ),
      };
    });
  };

  const handleLaunchStarterTemplate = (templateId: HomeStarterTemplateId) => {
    const now = Date.now();
    const makeStarterFile = (
      filename: string,
      content: string,
      sessionId: string
    ): ProjectFile => ({
      id: `file-${now}-${Math.random().toString(36).slice(2, 7)}`,
      filename,
      content,
      updatedAt: now,
      sessionId,
      versions: [
        {
          version: 1,
          content,
          timestamp: now,
          summary: 'Starter Template',
          author: 'Studio',
        },
      ],
    });

    const titleMap: Record<HomeStarterTemplateId, string> = {
      'html5-game': 'โปรเจกต์เกม HTML5 Canvas',
      'novel-world': 'วางโครงนิยาย & ตัวละคร',
      'sillytavern-card': 'ปั้นการ์ดตัวละคร SillyTavern',
      'web-ui-bundle': 'ออกแบบ Web UI หลายไฟล์',
    };

    const newSess = createNewChatSession(titleMap[templateId]);
    const seededFiles: ProjectFile[] = [];

    if (templateId === 'html5-game') {
      seededFiles.push(
        makeStarterFile(
          'index.html',
          `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Star Catcher Prototype</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="shell">
    <header class="hud">
      <h1>Star Catcher</h1>
      <div class="stats">คะแนน: <span id="score">0</span></div>
    </header>
    <canvas id="game" width="420" height="280"></canvas>
    <p class="hint">เลื่อนเมาส์หรือแตะบนจอเพื่อรับดาว · กด Space หรือปุ่มเพื่อเริ่มใหม่</p>
    <button id="restartBtn" type="button">เริ่มรอบใหม่</button>
  </main>
  <script src="game.js"></script>
</body>
</html>`,
          newSess.id
        ),
        makeStarterFile(
          'style.css',
          `body { margin: 0; font-family: system-ui, sans-serif; background: #090e1c; color: #f1f5f9; display: grid; place-items: center; min-height: 100vh; }
.shell { width: min(460px, 94vw); text-align: center; }
.hud { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.hud h1 { font-size: 16px; margin: 0; }
.stats { font-family: monospace; color: #38bdf8; font-weight: 700; }
canvas { width: 100%; border-radius: 12px; border: 1px solid #1e293b; background: #0f172a; touch-action: none; }
.hint { font-size: 12px; color: #94a3b8; margin: 8px 0 12px; }
button { background: #38bdf8; color: #090e1c; border: 0; border-radius: 8px; padding: 8px 16px; font-weight: 600; cursor: pointer; }`,
          newSess.id
        ),
        makeStarterFile(
          'game.js',
          `const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
let score = 0, paddleX = 180;
let star = { x: 210, y: 20, vy: 2.6 };
function reset() { score = 0; scoreEl.textContent = '0'; star = { x: 40 + Math.random() * 340, y: 16, vy: 2.6 }; }
function moveTo(clientX) { const r = canvas.getBoundingClientRect(); paddleX = Math.max(0, Math.min(canvas.width - 76, ((clientX - r.left) / r.width) * canvas.width - 38)); }
canvas.addEventListener('pointermove', (e) => moveTo(e.clientX));
document.getElementById('restartBtn').addEventListener('click', reset);
function loop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  star.y += star.vy;
  if (star.y > canvas.height - 28 && star.x > paddleX - 10 && star.x < paddleX + 86) {
    score++; scoreEl.textContent = String(score);
    star = { x: 30 + Math.random() * 360, y: 14, vy: Math.min(6, star.vy + 0.15) };
  } else if (star.y > canvas.height + 10) {
    star = { x: 30 + Math.random() * 360, y: 14, vy: 2.6 };
  }
  ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(star.x, star.y, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#38bdf8'; ctx.fillRect(paddleX, canvas.height - 20, 76, 10);
  requestAnimationFrame(loop);
}
loop();`,
          newSess.id
        )
      );
    } else if (templateId === 'novel-world') {
      seededFiles.push(
        makeStarterFile(
          'story-outline.md',
          `# โครงเรื่องหลัก (Story Outline)

## แก่นเรื่อง (Premise)
- โลก / ยุคสมัย:
- ปมขัดแย้งหลัก:
- โทนและอารมณ์เรื่อง:

## ตัวละครสำคัญ
1. ตัวเอก:
2. คู่ปรับ / แรงต้าน:

## โครงสร้าง 3 องก์
- องก์ 1 (เปิดโลกและเหตุการณ์เปลี่ยนชีวิต):
- องก์ 2 (การเผชิญหน้าและการสูญเสีย):
- องก์ 3 (จุดไคลแมกซ์และบทสรุป):
`,
          newSess.id
        ),
        makeStarterFile(
          'chapter-01.md',
          `# บทที่ 1: จุดเริ่มต้น

(ให้ทีม AI ช่วยร่างฉากเปิดเรื่องและขัดเกลาสำนวนต่อจากตรงนี้ได้เลย)
`,
          newSess.id
        )
      );
    } else if (templateId === 'web-ui-bundle') {
      seededFiles.push(
        makeStarterFile(
          'index.html',
          `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Studio UI Starter</title>
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <section class="card">
    <p class="kicker">Multi-File UI Preview</p>
    <h1>พร้อมให้ทีม AI ปั้นหน้าเว็บต่อ</h1>
    <p class="desc">ไฟล์ styles.css และ app.js ถูกรวมเข้าพรีวิวให้อัตโนมัติ ลองกดปุ่มหรือใช้ "เลือกจุด UI" จิ้มสั่งแก้ได้เลย</p>
    <button id="demoBtn" type="button">คลิกทดสอบ (<span id="count">0</span>)</button>
  </section>
  <script src="app.js"></script>
</body>
</html>`,
          newSess.id
        ),
        makeStarterFile(
          'styles.css',
          `body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b1120; color: #f1f5f9; font-family: system-ui, sans-serif; }
.card { max-width: 420px; width: 90vw; padding: 28px; border-radius: 16px; border: 1px solid #1e293b; background: #0f172a; }
.kicker { font-size: 12px; color: #38bdf8; margin: 0 0 6px; font-weight: 600; }
h1 { margin: 0 0 10px; font-size: 20px; }
.desc { margin: 0 0 20px; font-size: 13.5px; color: #94a3b8; line-height: 1.6; }
button { background: #38bdf8; color: #0b1120; border: 0; border-radius: 10px; padding: 10px 16px; font-weight: 600; cursor: pointer; }`,
          newSess.id
        ),
        makeStarterFile(
          'app.js',
          `let clicks = 0;
const btn = document.getElementById('demoBtn');
const count = document.getElementById('count');
btn.addEventListener('click', () => {
  clicks += 1;
  count.textContent = String(clicks);
});`,
          newSess.id
        )
      );
    }

    const firstFileId = seededFiles[0]?.id ?? null;
    newSess.activeFileId = firstFileId;

    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      sessions: [newSess, ...ws.sessions],
      activeSessionId: newSess.id,
      files: [...ws.files, ...seededFiles],
      activeFileId: firstFileId ?? ws.activeFileId,
    }));

    setIsHomeHubOpen(false);
    if (templateId === 'sillytavern-card') {
      setIsCardStudioOpen(true);
    } else if (templateId === 'html5-game' || templateId === 'web-ui-bundle') {
      setWorkbenchViewMode('preview');
      if (!isDesktop) setMobilePane('workbench');
    } else {
      setWorkbenchViewMode('code');
      if (!isDesktop) setMobilePane('chat');
    }
  };

  // Team CRUD
  const handleSaveTeam = (savedTeam: TeamPreset) => {
    setTeams((prev) => {
      const exists = prev.some((t) => t.id === savedTeam.id);
      if (exists) {
        return prev.map((t) => (t.id === savedTeam.id ? savedTeam : t));
      }
      return [...prev, savedTeam];
    });
    setWorkspaces((prev) => {
      if (prev[savedTeam.id]) return prev;
      return {
        ...prev,
        [savedTeam.id]: createInitialWorkspace(savedTeam.id),
      };
    });
    setActiveTeamId(savedTeam.id);
  };

  const handleDeleteTeam = (teamId: string) => {
    if (teams.length <= 1) return;
    const remaining = teams.filter((t) => t.id !== teamId);
    setTeams(remaining);
    if (activeTeamId === teamId) {
      setActiveTeamId(remaining[0].id);
    }
  };

  const handleResetDefaultTeams = () => {
    setTeams(DEFAULT_TEAMS);
    setActiveTeamId(DEFAULT_TEAMS[0].id);
    setWorkspaces((prev) => {
      const next = { ...prev };
      for (const t of DEFAULT_TEAMS) {
        if (!next[t.id]) {
          next[t.id] = createInitialWorkspace(t.id);
        }
      }
      return next;
    });
  };

  const handleToggleMemberMute = (memberId: string) => {
    setTeams((prev) =>
      prev.map((team) =>
        team.id === activeTeam.id
          ? {
              ...team,
              members: team.members.map((m) =>
                m.id === memberId ? { ...m, muted: !m.muted } : m
              ),
            }
          : team
      )
    );
  };

  // Full Backup Migration Import (Merge or Replace)
  const handleApplyBackupImport = (
    payload: WorkspaceBackupPayload,
    mode: 'replace' | 'merge'
  ) => {
    handleCancelGeneration();
    if (mode === 'replace') {
      setTeams(payload.teams);
      setWorkspaces(payload.workspaces);
      setActiveTeamId(payload.activeTeamId);
      if (payload.skills) setSkills(payload.skills);
      if (payload.uiPrefs) setUiPrefs(payload.uiPrefs);
      if (payload.apiSettings) setApiSettings(payload.apiSettings);
      if (payload.usageRecords) setUsageRecords(payload.usageRecords);
      const filesByTeam: Record<string, ProjectFile[]> = {};
      for (const [tid, ws] of Object.entries(payload.workspaces)) {
        filesByTeam[tid] = ws.files;
      }
      saveAllTeamFilesToIdb(filesByTeam);
    } else {
      const merged = mergeBackupIntoCurrent({ teams, workspaces, skills }, payload);
      setTeams(merged.teams);
      setWorkspaces(merged.workspaces);
      setSkills(merged.skills);
      if (payload.apiSettings) setApiSettings(payload.apiSettings);
      const filesByTeam: Record<string, ProjectFile[]> = {};
      for (const [tid, ws] of Object.entries(merged.workspaces)) {
        filesByTeam[tid] = ws.files;
      }
      saveAllTeamFilesToIdb(filesByTeam);
    }
  };

  // Portable Studio Bundle Import (Teams + Pipelines + Skills + Skill Presets)
  const allPipelinePresets = useMemo(
    () => getAllPipelinePresets(customPipelinePresets),
    [customPipelinePresets]
  );

  const handleApplyImportedBundle = (
    result: MergeBundleResult,
    switchToImportedTeam: boolean
  ) => {
    setTeams(result.nextTeams);
    handleSaveCustomPipelines(result.nextCustomPipelines);
    setSkills(result.nextSkills);
    setSkillPresets(result.nextSkillPresets);

    // Ensure every imported team has an initialized workspace
    setWorkspaces((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const t of result.nextTeams) {
        if (!next[t.id]) {
          next[t.id] = createInitialWorkspace(t.id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    if (switchToImportedTeam && result.firstImportedTeamId) {
      setActiveTeamId(result.firstImportedTeamId);
      setMobilePane('chat');
    }

    const parts: string[] = [];
    const teamsChanged = result.counts.teamsAdded + result.counts.teamsUpdated;
    const pipesChanged = result.counts.pipelinesAdded + result.counts.pipelinesUpdated;
    const skillsChanged = result.counts.skillsAdded + result.counts.skillsUpdated;
    const presetsChanged = result.counts.skillPresetsAdded + result.counts.skillPresetsUpdated;
    if (teamsChanged > 0) parts.push(`${teamsChanged} ทีม`);
    if (pipesChanged > 0) parts.push(`${pipesChanged} Pipeline`);
    if (skillsChanged > 0) parts.push(`${skillsChanged} สกิล`);
    if (presetsChanged > 0) parts.push(`${presetsChanged} เซ็ตสกิล`);
    const summaryText =
      parts.length > 0
        ? `นำเข้าชุดสำเร็จ: ${parts.join(' · ')}`
        : 'นำเข้าชุดเรียบร้อยแล้ว';
    setReparseToast({ message: summaryText });
    if (reparseToastTimerRef.current) window.clearTimeout(reparseToastTimerRef.current);
    reparseToastTimerRef.current = window.setTimeout(() => setReparseToast(null), 5000);
  };

  // Project Bible CRUD
  const handleAddBibleItem = (item: Omit<ProjectBibleItem, 'id' | 'createdAt'>) => {
    const newItem: ProjectBibleItem = {
      ...item,
      id: `bible-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: Date.now(),
    };
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      bible: [newItem, ...(ws.bible || [])],
    }));
  };

  const handleUpdateBibleItem = (id: string, patch: Partial<ProjectBibleItem>) => {
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      bible: (ws.bible || []).map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const handleDeleteBibleItem = (id: string) => {
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      bible: (ws.bible || []).filter((b) => b.id !== id),
    }));
  };

  const handlePinMessageToBible = (msg: ChatMessage) => {
    const firstLine = msg.content.split('\n').find((l) => l.trim().length > 0) || msg.speaker;
    const cleanTitle = firstLine.replace(/^#+\s*/, '').trim().slice(0, 48);
    handleAddBibleItem({
      title: cleanTitle || `บันทึกจาก ${msg.speaker}`,
      content: msg.content.slice(0, 1200),
      category: msg.senderType === 'user' ? 'core' : 'note',
      sourceSpeaker: msg.senderType === 'user' ? 'Director' : `${msg.speaker} (${msg.role || ''})`,
      enabled: true,
    });
  };

  const handlePinDecisionToBible = (decision: DecisionCardData, option: DecisionOption) => {
    handleAddBibleItem({
      title: `ข้อสรุป: ${decision.title} → ${option.label}`,
      content: [
        `เลือกแนวทาง [${option.id}] ${option.label}`,
        option.pros.length ? `ข้อดี: ${option.pros.join(', ')}` : '',
        option.risk ? `ข้อควรระวัง: ${option.risk}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      category: 'decision',
      sourceSpeaker: 'Team Decision',
      enabled: true,
    });
  };

  const handlePinMinutesItemToBible = (
    title: string,
    content: string,
    category: BibleCategory
  ) => {
    handleAddBibleItem({
      title,
      content,
      category,
      sourceSpeaker: 'Meeting Minutes',
      enabled: true,
    });
  };

  // Workshop Phase
  const handleChangeWorkshopPhase = (phase: WorkshopPhase) => {
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      workshopPhase: phase,
    }));
  };

  // Smart Context File Selector (Per-Chat Scoped)
  const handleToggleContextFile = (fileId: string) => {
    const targetSessionId = activeSession.id;
    updateWorkspace(activeTeam.id, (ws) => {
      const visible = getVisibleFilesForSession(ws, targetSessionId);
      const sess = ws.sessions.find((s) => s.id === targetSessionId);
      const rawList =
        sess && sess.contextFileIds !== undefined
          ? sess.contextFileIds
          : ws.contextFileIds;
      const currentList =
        rawList === null || rawList === undefined ? visible.map((f) => f.id) : rawList;
      const exists = currentList.includes(fileId);
      const nextList = exists
        ? currentList.filter((id) => id !== fileId)
        : [...currentList, fileId];
      return {
        ...ws,
        sessions: ws.sessions.map((s) =>
          s.id === targetSessionId ? { ...s, contextFileIds: nextList } : s
        ),
      };
    });
  };

  const handleSetAllContextFiles = (includeAll: boolean) => {
    const targetSessionId = activeSession.id;
    updateSession(activeTeam.id, targetSessionId, (sess) => ({
      ...sess,
      contextFileIds: includeAll ? null : [],
    }));
  };

  const handleChangeFileAiReadMode = (fileId: string, mode: FileAiReadMode) => {
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      files: ws.files.map((f) =>
        f.id === fileId
          ? { ...f, aiReadMode: mode === 'auto' ? undefined : mode }
          : f
      ),
    }));
  };

  // Chat Session & Branching Management
  const handleNewChatSession = () => {
    handleCancelGeneration();
    setReplyTo(null);
    const newSession = createNewChatSession(activeTeam.name);
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      sessions: [newSession, ...ws.sessions],
      activeSessionId: newSession.id,
    }));
  };

  const handleSelectChatSession = (sessionId: string) => {
    if (sessionId === activeSession.id) return;
    handleCancelGeneration();
    setReplyTo(null);
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      activeSessionId: sessionId,
    }));
  };

  const handleDeleteChatSession = (sessionId: string) => {
    if (sessionId === activeSession.id) {
      handleCancelGeneration();
    }
    updateWorkspace(activeTeam.id, (ws) => {
      const remaining = ws.sessions.filter((s) => s.id !== sessionId);
      // Clean up files exclusively scoped to the deleted chat session (keep team-shared & other chats' files)
      const cleanedFiles = ws.files.filter((f) => f.sessionId !== sessionId);
      const nextActiveFileId =
        ws.activeFileId && cleanedFiles.some((f) => f.id === ws.activeFileId)
          ? ws.activeFileId
          : cleanedFiles[0]?.id ?? null;

      if (remaining.length === 0) {
        const fresh = createNewChatSession(activeTeam.name);
        return {
          ...ws,
          files: cleanedFiles,
          activeFileId: nextActiveFileId,
          sessions: [fresh],
          activeSessionId: fresh.id,
        };
      }
      return {
        ...ws,
        files: cleanedFiles,
        activeFileId: nextActiveFileId,
        sessions: remaining,
        activeSessionId:
          ws.activeSessionId === sessionId ? remaining[0].id : ws.activeSessionId,
      };
    });
  };

  const handleDeleteMessage = (messageId: string) => {
    updateSession(activeTeam.id, activeSession.id, (sess) => ({
      ...sess,
      updatedAt: Date.now(),
      messages: sess.messages.filter((m) => m.id !== messageId),
    }));
  };

  const showReparseFeedback = (message: string, undo?: () => void) => {
    if (reparseToastTimerRef.current) {
      window.clearTimeout(reparseToastTimerRef.current);
    }
    setReparseToast({ message, undo });
    reparseToastTimerRef.current = window.setTimeout(() => {
      setReparseToast(null);
      reparseToastTimerRef.current = null;
    }, 6500);
  };

  const splitSingleAgentMessage = (msg: ChatMessage, members: AgentMember[]): ChatMessage[] => {
    if (msg.senderType !== 'agent' || !msg.content || members.length < 2) {
      return [msg];
    }
    const hints = members.map((m) => ({ name: m.name, role: m.role }));
    const segments = reparseMergedAgentMessage(
      msg.content,
      { speaker: msg.speaker, role: msg.role || '' },
      hints
    );
    if (segments.length <= 1) return [msg];

    const baseTs = msg.timestamp || Date.now();
    return segments.map((seg, idx) => {
      const matched = members.find(
        (m) => m.name.toLowerCase() === seg.speaker.toLowerCase()
      );
      const isLast = idx === segments.length - 1;
      return {
        id: idx === 0 ? msg.id : `${msg.id}-split-${idx}`,
        senderType: 'agent',
        speaker: matched?.name || seg.speaker,
        role: matched?.role || seg.role,
        color: matched?.color || msg.color || 'sky',
        content: seg.content,
        timestamp: baseTs + idx,
        turnGroupId: msg.turnGroupId,
        modelUsed: msg.modelUsed,
        metrics: isLast ? msg.metrics : undefined,
        sources: isLast ? msg.sources : undefined,
        decisions: isLast ? msg.decisions : undefined,
        proposals: isLast ? msg.proposals : undefined,
        fileOps: isLast ? msg.fileOps : undefined,
      };
    });
  };

  const handleReparseMessage = (messageId: string) => {
    const targetTeamId = activeTeam.id;
    const targetSessionId = activeSession.id;
    const prevMessages = activeSession.messages;
    const targetMsg = prevMessages.find((m) => m.id === messageId);
    if (!targetMsg || targetMsg.senderType !== 'agent') return;

    const splitResult = splitSingleAgentMessage(targetMsg, activeTeam.members);
    if (splitResult.length <= 1) {
      showReparseFeedback('ข้อความนี้ไม่มีจุดสลับตัวละครที่แยกเพิ่มได้ (ฟรี 0 Token)');
      return;
    }

    const nextMessages: ChatMessage[] = [];
    for (const m of prevMessages) {
      if (m.id === messageId) {
        nextMessages.push(...splitResult);
      } else {
        nextMessages.push(m);
      }
    }

    updateSession(targetTeamId, targetSessionId, (sess) => ({
      ...sess,
      updatedAt: Date.now(),
      messages: nextMessages,
    }));

    showReparseFeedback(`แยกบับเบิลสำเร็จเป็น ${splitResult.length} ตัวละคร (ฟรี 0 Token)`, () => {
      updateSession(targetTeamId, targetSessionId, (sess) => ({
        ...sess,
        updatedAt: Date.now(),
        messages: prevMessages,
      }));
      setReparseToast(null);
    });
  };

  const handleReparseSession = () => {
    const targetTeamId = activeTeam.id;
    const targetSessionId = activeSession.id;
    const prevMessages = activeSession.messages;
    let splitBubbleCount = 0;
    let expandedCount = 0;
    const nextMessages: ChatMessage[] = [];

    for (const m of prevMessages) {
      if (m.senderType === 'agent' && m.content.length > 180) {
        const parts = splitSingleAgentMessage(m, activeTeam.members);
        if (parts.length > 1) {
          splitBubbleCount += 1;
          expandedCount += parts.length;
          nextMessages.push(...parts);
          continue;
        }
      }
      nextMessages.push(m);
    }

    if (splitBubbleCount === 0) {
      showReparseFeedback('ไม่พบข้อความที่ถูกรวมบับเบิลในห้องแชทนี้ (ฟรี 0 Token)');
      return;
    }

    updateSession(targetTeamId, targetSessionId, (sess) => ({
      ...sess,
      updatedAt: Date.now(),
      messages: nextMessages,
    }));

    showReparseFeedback(
      `แยกย้อนหลัง ${splitBubbleCount} ข้อความ → ${expandedCount} บับเบิลเรียบร้อย (ฟรี 0 Token)`,
      () => {
        updateSession(targetTeamId, targetSessionId, (sess) => ({
          ...sess,
          updatedAt: Date.now(),
          messages: prevMessages,
        }));
        setReparseToast(null);
      }
    );
  };

  const createBranchSession = (
    sourceSession: ChatSession,
    upToMessageId: string,
    overrideLastMessage?: { id: string; content: string }
  ): ChatSession => {
    const idx = sourceSession.messages.findIndex((m) => m.id === upToMessageId);
    const sliced =
      idx >= 0 ? sourceSession.messages.slice(0, idx + 1) : [...sourceSession.messages];
    const clonedMessages = sliced.map((m) =>
      overrideLastMessage && m.id === overrideLastMessage.id
        ? { ...m, content: overrideLastMessage.content, timestamp: Date.now() }
        : { ...m }
    );
    const anchor = sliced[sliced.length - 1];
    const preview = anchor ? anchor.content.replace(/\s+/g, ' ').trim().slice(0, 36) : '';
    const now = Date.now();
    return {
      id: `branch-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: `Branch: ${preview || sourceSession.title}`.slice(0, 38),
      createdAt: now,
      updatedAt: now,
      parentSessionId: sourceSession.id,
      branchedFromMessageId: upToMessageId,
      branchedFromPreview: preview,
      messages: clonedMessages,
      turnVariants: {},
      activeSkillIds: sourceSession.activeSkillIds ? [...sourceSession.activeSkillIds] : [],
      compactedMemory: sourceSession.compactedMemory,
      compactedUpToCount: sourceSession.compactedUpToCount,
    };
  };

  const handleBranchFromMessage = (messageId: string) => {
    handleCancelGeneration();
    const sourceSessionId = activeSession.id;
    const newBranch = createBranchSession(activeSession, messageId);
    const now = Date.now();
    updateWorkspace(activeTeam.id, (ws) => {
      // Clone parent chat's chat-scoped files so edits in the branch never mutate the parent chat
      const idRemap = new Map<string, string>();
      const clonedScopedFiles: ProjectFile[] = ws.files
        .filter((f) => f.sessionId === sourceSessionId)
        .map((f, idx) => {
          const clonedId = `file-br-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
          idRemap.set(f.id, clonedId);
          return {
            ...f,
            id: clonedId,
            sessionId: newBranch.id,
            updatedAt: now,
            versions: f.versions.map((v) => ({ ...v })),
          };
        });

      const remappedActiveFileId = activeSession.activeFileId
        ? idRemap.get(activeSession.activeFileId) || activeSession.activeFileId
        : null;
      const remappedContextIds = Array.isArray(activeSession.contextFileIds)
        ? activeSession.contextFileIds.map((id) => idRemap.get(id) || id)
        : activeSession.contextFileIds;

      const branchWithFiles: ChatSession = {
        ...newBranch,
        activeFileId: remappedActiveFileId,
        contextFileIds: remappedContextIds,
      };

      return {
        ...ws,
        files: [...ws.files, ...clonedScopedFiles],
        sessions: [branchWithFiles, ...ws.sessions],
        activeSessionId: branchWithFiles.id,
      };
    });
  };

  const handleSwipeTurnVariant = (turnGroupId: string, delta: -1 | 1) => {
    updateSession(activeTeam.id, activeSession.id, (sess) => {
      const group = sess.turnVariants?.[turnGroupId];
      if (!group || group.variants.length <= 1) return sess;
      const nextIdx = Math.min(
        Math.max(group.activeIndex + delta, 0),
        group.variants.length - 1
      );
      if (nextIdx === group.activeIndex) return sess;

      const firstIdx = sess.messages.findIndex((m) => m.turnGroupId === turnGroupId);
      if (firstIdx === -1) return sess;

      let lastIdx = firstIdx;
      while (
        lastIdx + 1 < sess.messages.length &&
        sess.messages[lastIdx + 1].turnGroupId === turnGroupId
      ) {
        lastIdx++;
      }

      const replacement = group.variants[nextIdx];
      const nextMessages = [
        ...sess.messages.slice(0, firstIdx),
        ...replacement,
        ...sess.messages.slice(lastIdx + 1),
      ];

      return {
        ...sess,
        updatedAt: Date.now(),
        messages: nextMessages,
        turnVariants: {
          ...(sess.turnVariants || {}),
          [turnGroupId]: {
            ...group,
            activeIndex: nextIdx,
          },
        },
      };
    });
  };

  // File Workbench Operations (Per-Chat Scoped + Shared Team)
  const handleSelectFile = (fileId: string) => {
    const targetSessionId = activeSession.id;
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      activeFileId: fileId,
      sessions: ws.sessions.map((s) =>
        s.id === targetSessionId ? { ...s, activeFileId: fileId } : s
      ),
    }));
  };

  const handleCreateFile = (
    filename: string,
    initialContent?: string,
    scope: FileScopeTarget = 'chat'
  ) => {
    const clean = filename.trim();
    if (!clean) return;
    const now = Date.now();
    const targetSessionId = activeSession.id;
    const defaultContent =
      typeof initialContent === 'string'
        ? initialContent
        : clean.toLowerCase().endsWith('.json')
        ? '{\n  \n}\n'
        : clean.toLowerCase().endsWith('.html')
        ? '<!doctype html>\n<html lang="th">\n<head>\n  <meta charset="UTF-8" />\n  <title>Prototype</title>\n</head>\n<body>\n  <h1>Hello Workbench</h1>\n</body>\n</html>\n'
        : clean.toLowerCase().endsWith('.mmd')
        ? 'flowchart TD\n  A[Start] --> B[Action]\n  B --> C[Reward]\n'
        : '';
    const newFile: ProjectFile = {
      id: `file-${now}-${Math.random().toString(36).slice(2, 6)}`,
      filename: clean,
      content: defaultContent,
      updatedAt: now,
      sessionId: scope === 'shared' ? null : targetSessionId,
      versions: [
        {
          version: 1,
          content: defaultContent,
          timestamp: now,
          summary: scope === 'shared' ? 'สร้างไฟล์กลางทีมใหม่' : 'สร้างไฟล์เฉพาะแชทใหม่',
          author: 'User',
        },
      ],
    };
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      files: [...ws.files, newFile],
      activeFileId: newFile.id,
      sessions: ws.sessions.map((s) => {
        if (s.id !== targetSessionId) return s;
        return {
          ...s,
          activeFileId: newFile.id,
          contextFileIds: Array.isArray(s.contextFileIds)
            ? [...s.contextFileIds, newFile.id]
            : s.contextFileIds,
        };
      }),
    }));
    setWorkbenchViewMode('code');
  };

  const handleOpenImageToNotes = (options?: {
    mode?: ImageNotesEngineMode;
    triggerReason?: string;
    retryMessageId?: string;
  }) => {
    setImageNotesModal({
      open: true,
      mode: options?.mode || 'vision-ai',
      triggerReason: options?.triggerReason || null,
      retryMessageId: options?.retryMessageId || null,
    });
  };

  const handleSaveImageNoteFile = (payload: {
    filename: string;
    content: string;
    hideSourceImageIds: string[];
    retryAfterSave?: boolean;
  }) => {
    const clean = payload.filename.trim();
    if (!clean) return;
    const now = Date.now();
    const targetSessionId = activeSession.id;
    const key = normalizeFileKey(clean);
    const hideSet = new Set(payload.hideSourceImageIds);

    updateWorkspace(activeTeam.id, (ws) => {
      const existing = ws.files.find(
        (f) =>
          normalizeFileKey(f.filename) === key &&
          (!f.sessionId || f.sessionId === targetSessionId)
      );

      let noteFileId: string;
      let nextFiles: ProjectFile[];

      if (existing) {
        noteFileId = existing.id;
        const nextVer = (existing.versions[existing.versions.length - 1]?.version || 1) + 1;
        nextFiles = ws.files.map((f) =>
          f.id !== existing.id
            ? f
            : {
                ...f,
                content: payload.content,
                updatedAt: now,
                versions: [
                  ...f.versions,
                  {
                    version: nextVer,
                    content: payload.content,
                    timestamp: now,
                    summary: 'อัปเดตโน้ตจากภาพ (OCR / Vision)',
                    author: 'Image-to-Notes',
                  },
                ],
              }
        );
      } else {
        noteFileId = `file-${now}-${Math.random().toString(36).slice(2, 6)}`;
        const newFile: ProjectFile = {
          id: noteFileId,
          filename: clean,
          content: payload.content,
          updatedAt: now,
          sessionId: targetSessionId,
          versions: [
            {
              version: 1,
              content: payload.content,
              timestamp: now,
              summary: 'สร้างโน้ตจากภาพ (OCR / Vision)',
              author: 'Image-to-Notes',
            },
          ],
        };
        nextFiles = [...ws.files, newFile];
      }

      const visibleIdsAfter = nextFiles
        .filter((f) => !f.sessionId || f.sessionId === targetSessionId)
        .map((f) => f.id);

      const nextSessions = ws.sessions.map((s) => {
        if (s.id !== targetSessionId) return s;
        const baseContextIds = Array.isArray(s.contextFileIds)
          ? s.contextFileIds
          : visibleIdsAfter;
        const filtered = baseContextIds.filter((id) => !hideSet.has(id));
        const finalContextIds = filtered.includes(noteFileId)
          ? filtered
          : [...filtered, noteFileId];
        return {
          ...s,
          activeFileId: noteFileId,
          contextFileIds: finalContextIds,
        };
      });

      return {
        ...ws,
        files: nextFiles,
        activeFileId: noteFileId,
        sessions: nextSessions,
      };
    });

    setWorkbenchViewMode('preview');
    setReparseToast({
      message:
        hideSet.size > 0
          ? `บันทึก ${clean} และซ่อนภาพต้นฉบับ ${hideSet.size} ภาพจาก AI Context แล้ว`
          : `บันทึกไฟล์โน้ต ${clean} ลง Workbench แล้ว`,
    });

    if (payload.retryAfterSave) {
      const targetMsgId =
        imageNotesModal.retryMessageId ||
        [...activeSession.messages].reverse().find((m) => m.senderType === 'user')?.id ||
        null;
      if (targetMsgId) {
        setPendingOcrRetryMsgId(targetMsgId);
      }
    }
  };

  useEffect(() => {
    if (!pendingOcrRetryMsgId) return;
    const msgId = pendingOcrRetryMsgId;
    setPendingOcrRetryMsgId(null);
    handleRegenerateFromMessage(msgId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOcrRetryMsgId]);

  const handleSaveCodeBlockToFile = (code: string, lang: string) => {
    const ext = guessExtensionFromLang(lang);
    const existingCount = sessionVisibleFiles.length + 1;
    const filename = `snippet_${existingCount}.${ext}`;
    handleCreateFile(filename, code, 'chat');
    if (window.innerWidth < 1024 || !isDesktop) {
      setMobilePane('workbench');
    }
  };

  const handleDeleteFile = (fileId: string) => {
    const targetSessionId = activeSession.id;
    updateWorkspace(activeTeam.id, (ws) => {
      const remaining = ws.files.filter((f) => f.id !== fileId);
      const visibleRemaining = remaining.filter(
        (f) => !f.sessionId || f.sessionId === targetSessionId
      );
      const nextActive =
        ws.activeFileId === fileId ? visibleRemaining[0]?.id ?? null : ws.activeFileId;
      return {
        ...ws,
        files: remaining,
        activeFileId: nextActive,
        contextFileIds: Array.isArray(ws.contextFileIds)
          ? ws.contextFileIds.filter((id) => id !== fileId)
          : ws.contextFileIds,
        sessions: ws.sessions.map((s) => ({
          ...s,
          activeFileId:
            s.activeFileId === fileId ? visibleRemaining[0]?.id ?? null : s.activeFileId,
          contextFileIds: Array.isArray(s.contextFileIds)
            ? s.contextFileIds.filter((id) => id !== fileId)
            : s.contextFileIds,
        })),
      };
    });
  };

  const handleClearAllFiles = (scope: 'chat' | 'all-visible' = 'chat') => {
    const targetSessionId = activeSession.id;
    updateWorkspace(activeTeam.id, (ws) => {
      const remaining = ws.files.filter((f) => {
        if (scope === 'chat') {
          return f.sessionId !== targetSessionId;
        }
        // all-visible: clear current chat files + shared team files, but NEVER touch other chats' files
        return Boolean(f.sessionId && f.sessionId !== targetSessionId);
      });
      const visibleRemaining = remaining.filter(
        (f) => !f.sessionId || f.sessionId === targetSessionId
      );
      const nextActive = visibleRemaining[0]?.id ?? null;
      return {
        ...ws,
        files: remaining,
        activeFileId: nextActive,
        sessions: ws.sessions.map((s) =>
          s.id === targetSessionId
            ? { ...s, activeFileId: nextActive, contextFileIds: null }
            : s
        ),
      };
    });
  };

  const handleChangeFileScope = (fileId: string, targetScope: FileScopeTarget) => {
    const targetSessionId = activeSession.id;
    const nextSessionId = targetScope === 'shared' ? null : targetSessionId;
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      files: ws.files.map((f) =>
        f.id === fileId
          ? { ...f, sessionId: nextSessionId, updatedAt: Date.now() }
          : f
      ),
      activeFileId: fileId,
      sessions: ws.sessions.map((s) =>
        s.id === targetSessionId ? { ...s, activeFileId: fileId } : s
      ),
    }));
  };

  const handleCopyFileToCurrentChat = (fileId: string) => {
    const targetSessionId = activeSession.id;
    const now = Date.now();
    updateWorkspace(activeTeam.id, (ws) => {
      const source = ws.files.find((f) => f.id === fileId);
      if (!source) return ws;
      const originTitle =
        ws.sessions.find((s) => s.id === source.sessionId)?.title || 'แชทอื่น';
      const cloned: ProjectFile = {
        id: `file-copy-${now}-${Math.random().toString(36).slice(2, 6)}`,
        filename: source.filename,
        content: source.content,
        updatedAt: now,
        sessionId: targetSessionId,
        versions: [
          {
            version: 1,
            content: source.content,
            timestamp: now,
            summary: `ดึงสำเนามาจากแชท "${originTitle}"`,
            author: 'User Copy',
          },
        ],
      };
      return {
        ...ws,
        files: [...ws.files, cloned],
        activeFileId: cloned.id,
        sessions: ws.sessions.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                activeFileId: cloned.id,
                contextFileIds: Array.isArray(s.contextFileIds)
                  ? [...s.contextFileIds, cloned.id]
                  : s.contextFileIds,
              }
            : s
        ),
      };
    });
  };

  const handleUploadFile = async (
    file: File,
    announceInChat = false,
    scope: FileScopeTarget = 'chat',
    source: 'upload' | 'paste' | 'drop' = 'upload'
  ) => {
    const targetTeamId = activeTeam.id;
    const targetSessionId = activeSession.id;
    const desiredSessionId = scope === 'shared' ? null : targetSessionId;

    let processed;
    try {
      processed = await processUploadedFile(file);
    } catch {
      const fallbackText = await file.text().catch(() => '');
      processed = {
        content: fallbackText,
        summaryText: `${fallbackText.length.toLocaleString()} ตัวอักษร`,
      };
    }

    const content = processed.content;
    const now = Date.now();
    const isMediaAttachment = Boolean(processed.binaryDataUrl);

    updateWorkspace(targetTeamId, (ws) => {
      // Match existing file ONLY within the same scope so other chats' files are never overwritten
      const existing = ws.files.find(
        (f) =>
          (scope === 'shared' ? !f.sessionId : f.sessionId === targetSessionId) &&
          normalizeFileKey(f.filename) === normalizeFileKey(file.name)
      );
      let nextFiles: ProjectFile[];
      let focusId: string;

      if (existing) {
        const nextVer =
          existing.versions.length > 0
            ? existing.versions[existing.versions.length - 1].version + 1
            : 1;
        focusId = existing.id;
        nextFiles = ws.files.map((f) =>
          f.id === existing.id
            ? {
                ...f,
                content,
                updatedAt: now,
                mimeType: processed.mimeType,
                binaryDataUrl: processed.binaryDataUrl,
                binarySize: processed.binarySize,
                imageWidth: processed.imageWidth,
                imageHeight: processed.imageHeight,
                pageCount: processed.pageCount,
                previewThumbnailUrl: processed.previewThumbnailUrl,
                versions: [
                  ...f.versions,
                  {
                    version: nextVer,
                    content,
                    timestamp: now,
                    summary: `อัปโหลดไฟล์ทับ (${file.name})`,
                    author: 'User Upload',
                  },
                ],
              }
            : f
        );
      } else {
        const created: ProjectFile = {
          id: `file-${now}-${Math.random().toString(36).slice(2, 6)}`,
          filename: file.name,
          content,
          updatedAt: now,
          sessionId: desiredSessionId,
          mimeType: processed.mimeType,
          binaryDataUrl: processed.binaryDataUrl,
          binarySize: processed.binarySize,
          imageWidth: processed.imageWidth,
          imageHeight: processed.imageHeight,
          pageCount: processed.pageCount,
          previewThumbnailUrl: processed.previewThumbnailUrl,
          versions: [
            {
              version: 1,
              content,
              timestamp: now,
              summary: `อัปโหลดไฟล์ ${file.name}`,
              author: 'User Upload',
            },
          ],
        };
        focusId = created.id;
        nextFiles = [...ws.files, created];
      }

      const nextSessions = ws.sessions.map((s) => {
        if (s.id !== targetSessionId) return s;
        const nextSessionContext = Array.isArray(s.contextFileIds)
          ? Array.from(new Set([...s.contextFileIds, focusId]))
          : s.contextFileIds;
        const attachmentKind: 'image' | 'pdf' | 'file' =
          processed.mimeType === 'application/pdf'
            ? 'pdf'
            : processed.mimeType?.startsWith('image/') && processed.mimeType !== 'image/svg+xml'
            ? 'image'
            : 'file';
        const sourcePrefix =
          source === 'paste'
            ? 'วางจากคลิปบอร์ด'
            : source === 'drop'
            ? 'ลากวางไฟล์'
            : 'แนบไฟล์';
        const nextMessages = announceInChat
          ? [
              ...s.messages,
              {
                id: `sys-upload-${now}-${Math.random().toString(36).slice(2, 5)}`,
                senderType: 'system' as const,
                speaker: 'Studio',
                content: `${sourcePrefix} "${file.name}" (${scope === 'shared' ? 'กลางทีม' : 'เฉพาะแชทนี้'}) เรียบร้อยแล้ว — ${processed.summaryText}`,
                timestamp: now,
                attachmentMeta: {
                  fileId: focusId,
                  filename: file.name,
                  kind: attachmentKind,
                  mimeType: processed.mimeType,
                  binarySize: processed.binarySize,
                  imageWidth: processed.imageWidth,
                  imageHeight: processed.imageHeight,
                  pageCount: processed.pageCount,
                  scope,
                  source,
                },
              },
            ]
          : s.messages;
        return {
          ...s,
          activeFileId: focusId,
          contextFileIds: nextSessionContext,
          updatedAt: announceInChat ? now : s.updatedAt,
          messages: nextMessages,
        };
      });

      return {
        ...ws,
        files: nextFiles,
        activeFileId: focusId,
        sessions: nextSessions,
      };
    });

    if (isMediaAttachment) {
      setWorkbenchViewMode('preview');
    }
  };

  const handleUpdateFileContent = (fileId: string, content: string) => {
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      files: ws.files.map((f) =>
        f.id === fileId ? { ...f, content, updatedAt: Date.now() } : f
      ),
    }));
  };

  const handleSaveManualVersion = (
    fileId: string,
    summary = 'บันทึกเวอร์ชันด้วยมือ',
    overrideContent?: string
  ) => {
    const now = Date.now();
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      files: ws.files.map((f) => {
        if (f.id !== fileId) return f;
        const nextContent = typeof overrideContent === 'string' ? overrideContent : f.content;
        const nextVer =
          f.versions.length > 0 ? f.versions[f.versions.length - 1].version + 1 : 1;
        return {
          ...f,
          content: nextContent,
          updatedAt: now,
          versions: [
            ...f.versions,
            {
              version: nextVer,
              content: nextContent,
              timestamp: now,
              summary,
              author: 'User',
            },
          ],
        };
      }),
    }));
  };

  const handleRollbackVersion = (fileId: string, versionNumber: number) => {
    const now = Date.now();
    updateWorkspace(activeTeam.id, (ws) => ({
      ...ws,
      files: ws.files.map((f) => {
        if (f.id !== fileId) return f;
        const targetVer = f.versions.find((v) => v.version === versionNumber);
        if (!targetVer) return f;
        const nextVer =
          f.versions.length > 0 ? f.versions[f.versions.length - 1].version + 1 : 1;
        return {
          ...f,
          content: targetVer.content,
          updatedAt: now,
          versions: [
            ...f.versions,
            {
              version: nextVer,
              content: targetVer.content,
              timestamp: now,
              summary: `Rollback กลับไปใช้ v${versionNumber}`,
              author: 'User Rollback',
            },
          ],
        };
      }),
    }));
  };

  const handleOpenFileByName = (filename: string, openDiff = false, fileId?: string) => {
    const latestWs = workspacesRef.current[activeTeam.id] || activeWorkspace;
    const targetSessionId = activeSession.id;
    const visible = getVisibleFilesForSession(latestWs, targetSessionId);
    const normTarget = normalizeFileKey(filename);
    const targetBasename = normTarget.split('/').pop() || normTarget;

    const target =
      (fileId ? latestWs.files.find((f) => f.id === fileId) : undefined) ||
      visible.find((f) => normalizeFileKey(f.filename) === normTarget) ||
      visible.find(
        (f) => (normalizeFileKey(f.filename).split('/').pop() || '') === targetBasename
      ) ||
      latestWs.files.find((f) => normalizeFileKey(f.filename) === normTarget);

    if (target) {
      updateWorkspace(activeTeam.id, (ws) => ({
        ...ws,
        activeFileId: target.id,
        sessions: ws.sessions.map((s) =>
          s.id === targetSessionId ? { ...s, activeFileId: target.id } : s
        ),
      }));
      setWorkbenchViewMode(openDiff ? 'diff' : 'code');
      if (window.innerWidth < 1024 || !isDesktop) {
        setMobilePane('workbench');
      }
    } else {
      updateSession(activeTeam.id, activeSession.id, (sess) => ({
        ...sess,
        messages: [
          ...sess.messages,
          {
            id: `sys-missing-${Date.now()}`,
            senderType: 'system',
            speaker: 'Studio',
            content: `ไม่พบไฟล์ "${filename}" ใน Workbench (อาจถูกลบไปแล้ว)`,
            timestamp: Date.now(),
            isError: true,
          },
        ],
      }));
    }
  };

  const applyProposalsByIds = (
    messageId: string,
    proposalIds: string[],
    overrides?: Record<string, { content: string; summary?: string }>
  ) => {
    const targetTeamId = activeTeam.id;
    const targetSessionId = activeSession.id;
    const latestWs = workspacesRef.current[targetTeamId];
    const sess = latestWs?.sessions.find((s) => s.id === targetSessionId);
    const msg = sess?.messages.find((m) => m.id === messageId);
    if (!msg?.proposals) return;

    const toApply = msg.proposals.filter(
      (p) => proposalIds.includes(p.id) && p.status === 'pending'
    );
    if (toApply.length === 0) return;

    const aiOps: AIFileOperation[] = toApply.map((p) => {
      const ov = overrides?.[p.id];
      if (ov) {
        return {
          action: 'overwrite',
          filename: p.filename,
          summary: ov.summary || p.summary,
          content: ov.content,
        };
      }
      return {
        action: p.action,
        filename: p.filename,
        summary: p.summary,
        content: p.content,
        patches: p.patches,
      };
    });

    const engineResult = applyAIFileOperations(
      latestWs.files,
      aiOps,
      toApply[0].author || activeTeam.name,
      { targetSessionId }
    );

    const addedIds = engineResult.appliedOps
      .map((op) => op.fileId)
      .filter((id): id is string => Boolean(id));

    updateWorkspace(targetTeamId, (ws) => ({
      ...ws,
      files: engineResult.nextFiles,
      activeFileId: engineResult.focusFileId || ws.activeFileId,
      sessions: ws.sessions.map((s) => {
        if (s.id !== targetSessionId) return s;
        const nextSessCtx = Array.isArray(s.contextFileIds)
          ? Array.from(new Set([...s.contextFileIds, ...addedIds]))
          : s.contextFileIds;
        return {
          ...s,
          activeFileId: engineResult.focusFileId || s.activeFileId,
          contextFileIds: nextSessCtx,
          updatedAt: Date.now(),
          messages: s.messages.map((m) => {
            if (m.id !== messageId || !m.proposals) return m;
            let appliedIdx = 0;
            return {
              ...m,
              proposals: m.proposals.map((prop) => {
                if (!proposalIds.includes(prop.id) || prop.status !== 'pending') {
                  return prop;
                }
                const res = engineResult.appliedOps[appliedIdx++];
                return {
                  ...prop,
                  status: 'accepted' as const,
                  appliedFileId: res?.fileId,
                  appliedVersion: res?.version,
                  failures: res?.failures,
                };
              }),
            };
          }),
        };
      }),
    }));
  };

  const handleRejectProposal = (messageId: string, proposalId: string) => {
    updateSession(activeTeam.id, activeSession.id, (sess) => ({
      ...sess,
      updatedAt: Date.now(),
      messages: sess.messages.map((m) =>
        m.id === messageId && m.proposals
          ? {
              ...m,
              proposals: m.proposals.map((p) =>
                p.id === proposalId ? { ...p, status: 'rejected' as const } : p
              ),
            }
          : m
      ),
    }));
  };

  const handleAcceptAllProposals = (messageId: string) => {
    const msg = activeSession.messages.find((m) => m.id === messageId);
    if (!msg?.proposals) return;
    const pendingIds = msg.proposals.filter((p) => p.status === 'pending').map((p) => p.id);
    applyProposalsByIds(messageId, pendingIds);
  };

  const handleSendSelectionToChat = (snippet: SelectionSnippet, instruction?: string) => {
    if (window.innerWidth < 1024 || !isDesktop) {
      setMobilePane('chat');
    }
    const cleanInstruction = instruction?.trim();
    if (cleanInstruction && !isGenerating && !autoDebateActiveRef.current && !pipelineActiveRef.current) {
      executeTeamTurn({
        userText: cleanInstruction,
        snippet,
      });
      return;
    }
    setAttachedSnippet(snippet);
    setChatFocusCounter((c) => c + 1);
  };

  const isBackendConfigured =
    apiSettings.provider === 'openai-compatible'
      ? apiSettings.baseUrl.trim().length > 0
      : apiSettings.apiKey.trim().length > 0 ||
        apiSettings.baseUrl.trim().length > 0 ||
        serverKeyConfigured;

  // 1-Click Meeting Minutes Generator
  const handleRunMeetingMinutes = async () => {
    unlockNotificationAudio();
    setMinutesModalOpen(true);
    if (!isBackendConfigured) {
      setMinutesError('กรุณาตั้งค่า API Key หรือ Proxy Backend ก่อนสรุปรายงานการประชุม');
      return;
    }
    const nonSystemCount = activeSession.messages.filter(
      (m) => m.senderType !== 'system' && !m.isError
    ).length;
    if (nonSystemCount === 0) {
      setMinutesError('ยังไม่มีบทสนทนาในห้องนี้ให้สรุป');
      return;
    }

    setMinutesLoading(true);
    setMinutesError(null);
    try {
      const result = await generateMeetingMinutes({
        provider: apiSettings.provider,
        baseUrl: apiSettings.baseUrl,
        apiKey: apiSettings.apiKey,
        model: apiSettings.selectedModel,
        presetName: activeApiPreset?.name || 'Primary',
        teamName: activeTeam.name,
        sessionTitle: activeSession.title,
        messages: activeSession.messages,
        onUsageRecord: handleRecordUsage,
      });
      setMinutesData(result);
      notifyBackgroundCompletion({
        title: `สรุป Meeting Minutes เสร็จแล้ว`,
        body: `${activeTeam.name} · "${activeSession.title}" พร้อมดูข้อตกลงและ Action Items`,
        tag: `minutes-${activeSession.id}`,
        teamId: activeTeam.id,
        sessionId: activeSession.id,
        eventType: 'meetingMinutes',
      });
    } catch (err) {
      setMinutesError(err instanceof Error ? err.message : 'ไม่สามารถสร้าง Meeting Minutes ได้');
    } finally {
      setMinutesLoading(false);
    }
  };

  const notifyBackgroundCompletion = (params: {
    title: string;
    body: string;
    tag: string;
    teamId: string;
    sessionId: string;
    eventType: keyof NotificationEventPrefs;
    secondaryEventType?: keyof NotificationEventPrefs;
  }) => {
    const prefs = uiPrefsRef.current;
    if (!prefs.notifyOnComplete) return;

    const events = prefs.notifyEvents;
    if (events) {
      const primaryEnabled = events[params.eventType] !== false;
      const secondaryEnabled = params.secondaryEventType
        ? events[params.secondaryEventType] !== false
        : false;
      if (!primaryEnabled && !secondaryEnabled) return;
    }

    const isInBackground =
      typeof document !== 'undefined' && (document.hidden || !document.hasFocus());

    // Play per-event custom tone (falls back to master tone) + gentle Android haptic vibrate
    if (prefs.notifySound !== false && (isInBackground || prefs.notifySoundWhenFocused !== false)) {
      const resolvedTone =
        prefs.notifyEventTones?.[params.eventType] ||
        (params.secondaryEventType
          ? prefs.notifyEventTones?.[params.secondaryEventType]
          : undefined) ||
        prefs.notifyTone ||
        'soft-chime';
      playNotificationChime(resolvedTone, prefs.notifyVolume ?? 70);
    }

    // Show reliable in-app completion banner whenever focused (or when user returns)
    if (prefs.notifyBannerWhenFocused !== false) {
      if (completionToastTimerRef.current) {
        window.clearTimeout(completionToastTimerRef.current);
      }
      setCompletionToast({
        title: params.title,
        body: params.body,
        teamId: params.teamId,
        sessionId: params.sessionId,
      });
      completionToastTimerRef.current = window.setTimeout(() => {
        setCompletionToast(null);
        completionToastTimerRef.current = null;
      }, 5500);
    }

    // Fire OS/PWA Notification via Service Worker when backgrounded (or if permission granted)
    if (isInBackground) {
      unreadBackgroundCountRef.current += 1;
      lastNotifiedTargetRef.current = {
        teamId: params.teamId,
        sessionId: params.sessionId,
      };
      setUnreadTitleBadge(unreadBackgroundCountRef.current, params.title.slice(0, 20));
      void sendStudioNotification({
        title: params.title,
        body: params.body,
        tag: `${params.tag}-${Date.now()}`,
        onFocus: () => {
          setActiveTeamId(params.teamId);
          updateWorkspace(params.teamId, (ws) => ({
            ...ws,
            activeSessionId: params.sessionId,
          }));
          setMobilePane('chat');
        },
      });
    }
  };

  // Core Real-Time Streaming Multi-Agent Execution
  const executeTeamTurn = async (options: {
    userText?: string;
    snippet?: SelectionSnippet;
    replyRef?: ReplyQuoteRef;
    isContinueDebate?: boolean;
    customDirective?: string;
    overrideSessionId?: string;
    overrideBaseMessages?: ChatMessage[];
    replaceTurnGroupId?: string;
    priorTurnMessages?: ChatMessage[];
    skipAppendUserMessage?: boolean;
    summonedMemberId?: string;
    mentionedNames?: string[];
    debateRoundInfo?: { current: number; total: number };
    suppressAbortError?: boolean;
    ensureTrailingMessage?: ChatMessage;
    stageMeta?: {
      stageLabel?: string;
      ownerName?: string;
      nextOwnerName?: string;
      nextStageLabel?: string;
      extraSkillIds?: string[];
      batchItems?: AgentSubBatchItem[];
    };
  }): Promise<'completed' | 'interjected' | 'aborted' | 'error'> => {
    // Unlock Web Audio synchronously within user click gesture so completion sound works reliably
    unlockNotificationAudio();

    const targetTeam = activeTeam;
    const targetTeamId = targetTeam.id;
    const targetSessionId = options.overrideSessionId || activeSession.id;

    if (!isBackendConfigured) {
      setIsApiModalOpen(true);
      updateSession(targetTeamId, targetSessionId, (sess) => ({
        ...sess,
        messages: [
          ...sess.messages,
          {
            id: `err-nokey-${Date.now()}`,
            senderType: 'system',
            speaker: 'Studio',
            content:
              'กรุณาตั้งค่า API Key หรือ Proxy Backend ในหน้าต่าง API Presets & Backend ก่อนเริ่มคุยกับทีม',
            timestamp: Date.now(),
            isError: true,
          },
        ],
      }));
      return 'error';
    }

    const now = Date.now();
    const latestWsBefore = workspacesRef.current[targetTeamId] || activeWorkspace;
    const latestSessBefore =
      latestWsBefore.sessions.find((s) => s.id === targetSessionId) || activeSession;
    let historyForPrompt = options.overrideBaseMessages || latestSessBefore.messages;

    if (
      options.ensureTrailingMessage &&
      !historyForPrompt.some((m) => m.id === options.ensureTrailingMessage?.id)
    ) {
      historyForPrompt = [...historyForPrompt, options.ensureTrailingMessage];
    }

    const sessionSkillIds = latestSessBefore.activeSkillIds ?? [];
    const mergedSkillIds = options.stageMeta?.extraSkillIds?.length
      ? Array.from(new Set([...sessionSkillIds, ...options.stageMeta.extraSkillIds]))
      : sessionSkillIds;
    const activeSkillsList = skills.filter((s) => mergedSkillIds.includes(s.id));

    if (!options.isContinueDebate && !options.skipAppendUserMessage && options.userText) {
      const userMsg: ChatMessage = {
        id: `user-${now}`,
        senderType: 'user',
        speaker: 'User',
        content: options.userText,
        snippetRef: options.snippet,
        replyTo: options.replyRef,
        usedSkillSlugs:
          activeSkillsList.length > 0 ? activeSkillsList.map((s) => s.slug) : undefined,
        timestamp: now,
      };
      historyForPrompt = [...historyForPrompt, userMsg];
      updateSession(targetTeamId, targetSessionId, (sess) => {
        const hasPriorUser = sess.messages.some((m) => m.senderType === 'user');
        const autoTitle =
          !hasPriorUser && options.userText
            ? options.userText.replace(/\s+/g, ' ').trim().slice(0, 34)
            : sess.title;
        return {
          ...sess,
          title: autoTitle || sess.title,
          updatedAt: now,
          messages: [...sess.messages, userMsg],
        };
      });
      setAttachedSnippet(null);
      setReplyTo(null);
    }

    const detectedMentions =
      options.mentionedNames ?? extractMentionedMemberNames(options.userText, targetTeam.members);

    setIsGenerating(true);
    void acquireGenerationWakeLock();
    setStreamingMessages([]);
    setActiveSpeaker(null);
    activeRequestRef.current?.abort();
    const controller = new AbortController();
    activeRequestRef.current = controller;

    const turnGroupId =
      options.replaceTurnGroupId || `turn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    try {
      const latestWs = workspacesRef.current[targetTeamId] || activeWorkspace;
      const contextFiles = getContextFilesForSession(latestWs, targetSessionId);

      const result = await runTeamStreamTurn({
        provider: apiSettings.provider,
        baseUrl: apiSettings.baseUrl,
        apiKey: apiSettings.apiKey,
        defaultModel: apiSettings.selectedModel,
        presetName: activeApiPreset?.name || 'Primary',
        sessionId: targetSessionId,
        fallbackPreset: fallbackApiPreset,
        directBrowserStream: Boolean(apiSettings.directBrowserStream),
        reasoningEffort: apiSettings.reasoningEffort || 'default',
        engineMode,
        fileIntentMode,
        workshopPhase: latestWs.workshopPhase || 'free',
        team: targetTeam,
        history: historyForPrompt,
        compactedMemory: latestSessBefore.compactedMemory,
        compactedUpToCount: latestSessBefore.compactedUpToCount,
        files: contextFiles,
        bible: latestWs.bible || [],
        userPrompt: options.userText || '',
        snippet: options.snippet,
        replyTo: options.replyRef,
        activeSkills: activeSkillsList,
        isContinueDebate: options.isContinueDebate,
        customDirective: options.customDirective,
        summonedMemberId: options.summonedMemberId,
        mentionedNames: detectedMentions.length > 0 ? detectedMentions : undefined,
        debateRoundInfo: options.debateRoundInfo,
        signal: controller.signal,
        onUsageRecord: handleRecordUsage,
        onProgress: (progress) => {
          setActiveSpeaker(progress.activeSpeaker);
          setStreamingMessages(
            progress.messages.map((m, idx) => {
              const matched = targetTeam.members.find(
                (mem) => mem.name.toLowerCase() === m.speaker.toLowerCase()
              );
              return {
                id: `stream-${turnGroupId}-${idx}`,
                senderType: 'agent',
                speaker: matched?.name || m.speaker,
                role: matched?.role || m.role,
                color: matched?.color || 'sky',
                content: m.content,
                thoughts: m.thoughts,
                timestamp: now,
                turnGroupId,
                modelUsed: m.modelUsed,
                sources: m.sources,
                activityLog: m.activityLog,
                isStreaming: m.isStreaming,
              };
            })
          );
        },
      });

      setStreamingMessages([]);
      setActiveSpeaker(null);
      setIsGenerating(false);

      if (result.messages.length === 0) return 'completed';

      const currentFiles = workspacesRef.current[targetTeamId]?.files ?? [];
      const lastSpeakerName = result.messages[result.messages.length - 1].speaker;
      const aiAuthor = `${lastSpeakerName} (${targetTeam.name})`;

      const directApplyOps: AIFileOperation[] = [];
      const stagedProposals: PendingFileProposal[] = [];

      if (fileIntentMode !== 'chat-only' && result.fileOps.length > 0) {
        for (let i = 0; i < result.fileOps.length; i++) {
          const op = result.fileOps[i];
          if (
            fileIntentMode === 'auto-apply' ||
            (fileIntentMode === 'auto' && op.mode === 'apply')
          ) {
            directApplyOps.push(op);
          } else {
            stagedProposals.push({
              id: `prop-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
              filename: op.filename,
              action: op.action,
              summary: op.summary,
              content: op.content,
              patches: op.patches,
              author: aiAuthor,
              status: 'pending',
            });
          }
        }
      }

      const engineResult =
        directApplyOps.length > 0
          ? applyAIFileOperations(currentFiles, directApplyOps, aiAuthor, { targetSessionId })
          : { nextFiles: currentFiles, appliedOps: [], focusFileId: null };

      if (directApplyOps.length > 0) {
        const appliedIds = engineResult.appliedOps
          .map((op) => op.fileId)
          .filter((id): id is string => Boolean(id));
        updateWorkspace(targetTeamId, (ws) => ({
          ...ws,
          files: engineResult.nextFiles,
          activeFileId: engineResult.focusFileId || ws.activeFileId,
          sessions: ws.sessions.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  activeFileId: engineResult.focusFileId || s.activeFileId,
                  contextFileIds: Array.isArray(s.contextFileIds)
                    ? Array.from(new Set([...s.contextFileIds, ...appliedIds]))
                    : s.contextFileIds,
                }
              : s
          ),
        }));
      }

      // Auto-apply non-conflicting <bible_upsert> items and queue conflicts for Director review
      const appliedBibleUpdates: AppliedBibleUpdate[] =
        result.bibleUpserts && result.bibleUpserts.length > 0
          ? processIncomingBibleUpserts(targetTeamId, result.bibleUpserts, aiAuthor)
          : [];

      // Assemble Claude-style collapsible activity timeline with clear per-actor attribution
      const firstMsgExtraSteps: AgentActivityStep[] = [];
      const lastMsgExtraSteps: AgentActivityStep[] = [];
      let stepSeq = 0;
      const makeStepId = (prefix: string) => `act-${Date.now()}-${prefix}-${++stepSeq}`;

      // 1. User-attached code snippet / picked UI selection read by the team
      if (options.snippet) {
        firstMsgExtraSteps.push({
          id: makeStepId('snippet'),
          kind: 'read_file',
          label: `อ่านโค้ดที่แนบจาก ${options.snippet.filename}`,
          filename: options.snippet.filename,
          lineRange: `L${options.snippet.startLine}–L${options.snippet.endLine}`,
          actor: result.messages[0]?.speaker,
          status: 'done',
        });
      }

      // 2. Fallback: attach any turn-level inspect steps not already attached to individual messages
      const attachedStepIds = new Set<string>();
      for (const m of result.messages) {
        for (const s of m.activityLog || []) {
          attachedStepIds.add(s.id);
        }
      }
      if (result.activityLog && result.activityLog.length > 0) {
        for (const step of result.activityLog) {
          if (attachedStepIds.has(step.id)) continue;
          firstMsgExtraSteps.push({
            ...step,
            id: step.id || makeStepId('pass'),
            actor: step.actor || result.messages[0]?.speaker,
          });
        }
      }

      // 3. Direct applied file operations (attributed to last speaker / owner)
      for (const op of engineResult.appliedOps) {
        const isCreate = op.action === 'create';
        lastMsgExtraSteps.push({
          id: makeStepId('apply'),
          kind: isCreate ? 'create_file' : 'edit_file',
          label: isCreate ? `สร้างไฟล์ ${op.filename}` : `แก้ไขไฟล์ ${op.filename}`,
          detail: op.summary || undefined,
          filename: op.filename,
          actor: lastSpeakerName,
          status: op.status === 'failed' ? 'failed' : 'done',
        });
      }

      // 4. Staged proposals (pending review)
      for (const prop of stagedProposals) {
        const isCreate = prop.action === 'create';
        lastMsgExtraSteps.push({
          id: makeStepId('prop'),
          kind: isCreate ? 'create_file' : 'edit_file',
          label: isCreate
            ? `เสนอสร้างไฟล์ ${prop.filename}`
            : `เสนอแก้ไขไฟล์ ${prop.filename}`,
          detail: prop.summary || undefined,
          filename: prop.filename,
          actor: lastSpeakerName,
          status: 'done',
        });
      }

      // 5. Auto-Bible updates
      for (const b of appliedBibleUpdates) {
        lastMsgExtraSteps.push({
          id: makeStepId('bible'),
          kind: 'bible_update',
          label: `${b.isUpdate ? 'อัปเดตกฎ' : 'เพิ่มกฎใหม่'} ใน Project Bible: ${b.title}`,
          actor: lastSpeakerName,
          status: 'done',
        });
      }

      // 6. Web Search grounding sources
      const totalSources = result.messages.reduce(
        (acc, m) => acc + (m.sources?.length || 0),
        0
      );
      if (totalSources > 0) {
        lastMsgExtraSteps.push({
          id: makeStepId('web'),
          kind: 'web_search',
          label: `ค้นข้อมูลเว็บสด ${totalSources} แหล่ง`,
          actor: lastSpeakerName,
          status: 'done',
        });
      }

      // 7. Pipeline / Agent Handoff step
      const effectiveOwner =
        result.workReport?.currentOwner ||
        options.stageMeta?.ownerName ||
        lastSpeakerName;
      const effectiveNextOwner =
        result.workReport?.nextOwner || options.stageMeta?.nextOwnerName;

      if (effectiveNextOwner) {
        lastMsgExtraSteps.push({
          id: makeStepId('handoff'),
          kind: 'handoff',
          label:
            result.workReport?.nextTask ||
            options.stageMeta?.nextStageLabel ||
            `ส่งไม้ต่อให้ ${effectiveNextOwner}`,
          actor: effectiveOwner,
          targetActor: effectiveNextOwner,
          status: 'done',
        });
      }

      // Synthesize structured workReport when running a Pipeline stage if model omitted <work_status>
      const resolvedWorkReport: AgentWorkReport | undefined =
        result.workReport ||
        (options.stageMeta
          ? {
              currentOwner: effectiveOwner,
              currentTask: options.stageMeta.stageLabel,
              nextOwner: options.stageMeta.nextOwnerName,
              nextTask: options.stageMeta.nextStageLabel,
              batches: options.stageMeta.batchItems,
            }
          : undefined);

      const finalAgentMsgs: ChatMessage[] = result.messages.map((item, idx) => {
        const matchedMember = targetTeam.members.find(
          (m) => m.name.toLowerCase() === item.speaker.toLowerCase()
        );
        const isFirst = idx === 0;
        const isLast = idx === result.messages.length - 1;
        const mergedActivityLog: AgentActivityStep[] = [
          ...(isFirst ? firstMsgExtraSteps : []),
          ...(item.activityLog || []),
          ...(isLast ? lastMsgExtraSteps : []),
        ];
        return {
          id: `agent-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          senderType: 'agent',
          speaker: matchedMember?.name || item.speaker,
          role: matchedMember?.role || item.role,
          color: matchedMember?.color || 'sky',
          content: item.content,
          thoughts: item.thoughts,
          timestamp: Date.now() + idx,
          turnGroupId,
          modelUsed: item.modelUsed,
          metrics: item.metrics,
          sources: item.sources,
          decisions: isLast && result.decisions.length > 0 ? result.decisions : undefined,
          proposals: isLast && stagedProposals.length > 0 ? stagedProposals : undefined,
          fileOps:
            isLast && engineResult.appliedOps.length > 0 ? engineResult.appliedOps : undefined,
          bibleUpdates:
            isLast && appliedBibleUpdates.length > 0 ? appliedBibleUpdates : undefined,
          activityLog: mergedActivityLog.length > 0 ? mergedActivityLog : undefined,
          workReport: isLast ? resolvedWorkReport : undefined,
        };
      });

      updateSession(targetTeamId, targetSessionId, (sess) => {
        const prevVariants = { ...(sess.turnVariants || {}) };
        const existingGroup = prevVariants[turnGroupId];
        if (options.replaceTurnGroupId) {
          const baseList = existingGroup
            ? existingGroup.variants
            : options.priorTurnMessages && options.priorTurnMessages.length > 0
            ? [options.priorTurnMessages]
            : [];
          const nextVariants = [...baseList, finalAgentMsgs];
          prevVariants[turnGroupId] = {
            variants: nextVariants,
            activeIndex: nextVariants.length - 1,
          };
        }

        const baseMessages = options.overrideBaseMessages || sess.messages;
        return {
          ...sess,
          updatedAt: Date.now(),
          messages: [...baseMessages, ...finalAgentMsgs],
          turnVariants: prevVariants,
        };
      });

      // Notify user if they switched apps/tabs while the AI team was generating
      if (!options.debateRoundInfo) {
        const appliedCount = engineResult.appliedOps.length;
        const proposedCount = stagedProposals.length;
        const hasFileChange = appliedCount > 0 || proposedCount > 0;
        const details: string[] = [`ตอบครบ ${finalAgentMsgs.length} ข้อความ`];
        if (appliedCount > 0) details.push(`อัปเดต ${appliedCount} ไฟล์`);
        if (proposedCount > 0) details.push(`เสนอไฟล์ ${proposedCount} รายการ`);
        const latestSessTitle =
          workspacesRef.current[targetTeamId]?.sessions.find((s) => s.id === targetSessionId)
            ?.title || latestSessBefore.title;
        notifyBackgroundCompletion({
          title: `${targetTeam.name} ตอบแล้ว`,
          body: `"${latestSessTitle}" — ${details.join(' · ')}`,
          tag: `reply-${targetSessionId}`,
          teamId: targetTeamId,
          sessionId: targetSessionId,
          eventType: hasFileChange ? 'fileUpdate' : 'teamReply',
          secondaryEventType: hasFileChange ? 'teamReply' : undefined,
        });
      }

      if (!autoDebateActiveRef.current) {
        void releaseGenerationWakeLock();
      }

      // Auto-Memory Compaction background trigger when chat grows past threshold
      if (
        !autoDebateActiveRef.current &&
        !pipelineActiveRef.current &&
        uiPrefsRef.current.autoCompactMemory &&
        !autoCompactInFlightRef.current
      ) {
        const latestSessAfter = workspacesRef.current[targetTeamId]?.sessions.find(
          (s) => s.id === targetSessionId
        );
        const totalMsgCount =
          (latestSessAfter?.messages.length || 0) + finalAgentMsgs.length;
        const alreadyCompacted = latestSessAfter?.compactedUpToCount || 0;
        const threshold = uiPrefsRef.current.autoCompactThreshold ?? 24;
        if (totalMsgCount >= 12 && totalMsgCount - alreadyCompacted >= threshold) {
          window.setTimeout(() => {
            void runMemoryCompaction(targetTeamId, targetSessionId, true);
          }, 400);
        }
      }

      return 'completed';
    } catch (err) {
      setStreamingMessages([]);
      setActiveSpeaker(null);
      setIsGenerating(false);
      if (!autoDebateActiveRef.current) {
        void releaseGenerationWakeLock();
      }

      if (interjectAbortRef.current) {
        interjectAbortRef.current = false;
        return 'interjected';
      }

      if (controller.signal.aborted) {
        if (!options.suppressAbortError) {
          updateSession(targetTeamId, targetSessionId, (sess) => ({
            ...sess,
            messages: [
              ...sess.messages,
              {
                id: `sys-abort-${Date.now()}`,
                senderType: 'system',
                speaker: 'Studio',
                content: 'หยุดการสร้างคำตอบตามคำสั่งแล้ว',
                timestamp: Date.now(),
              },
            ],
          }));
        }
        return 'aborted';
      }

      const errMsg =
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างเรียก AI Backend';
      updateSession(targetTeamId, targetSessionId, (sess) => ({
        ...sess,
        messages: [
          ...sess.messages,
          {
            id: `err-${Date.now()}`,
            senderType: 'system',
            speaker: 'Studio',
            content: errMsg,
            timestamp: Date.now(),
            isError: true,
          },
        ],
      }));
      return 'error';
    }
  };

  const handleSummonMember = (memberId: string) => {
    if (isGenerating || autoDebateActiveRef.current) return;
    const targetMember = activeTeam.members.find((m) => m.id === memberId);
    if (!targetMember) return;
    executeTeamTurn({ summonedMemberId: memberId });
  };

  const waitIfAutoDebatePaused = () =>
    new Promise<void>((resolve) => {
      if (!autoDebatePausedRef.current || !autoDebateActiveRef.current) {
        resolve();
        return;
      }
      pauseResolverRef.current = resolve;
    });

  const handleStartAutoDebate = async (requestedRounds: number) => {
    if (isGenerating || autoDebateActiveRef.current) return;
    const totalRounds = Math.min(Math.max(Math.round(requestedRounds), 2), 5);
    const targetTeamId = activeTeam.id;
    const targetSessionId = activeSession.id;

    if (!isBackendConfigured) {
      setIsApiModalOpen(true);
      return;
    }

    autoDebateActiveRef.current = true;
    autoDebatePausedRef.current = false;
    interjectQueueRef.current = null;
    interjectAbortRef.current = false;
    setAutoDebate({
      active: true,
      paused: false,
      currentRound: 1,
      totalRounds,
    });

    const consumeInterjection = (): { text: string; message: ChatMessage } | null => {
      const queued = interjectQueueRef.current;
      interjectQueueRef.current = null;
      return queued;
    };

    try {
      let round = 1;
      while (round <= totalRounds && autoDebateActiveRef.current) {
        await waitIfAutoDebatePaused();
        if (!autoDebateActiveRef.current) break;

        setAutoDebate((prev) => ({
          ...prev,
          active: true,
          currentRound: round,
          totalRounds,
        }));

        const pendingInterject = consumeInterjection();

        const status = await executeTeamTurn({
          overrideSessionId: targetSessionId,
          isContinueDebate: !pendingInterject,
          userText: pendingInterject?.text,
          skipAppendUserMessage: Boolean(pendingInterject),
          ensureTrailingMessage: pendingInterject?.message,
          debateRoundInfo: { current: round, total: totalRounds },
          suppressAbortError: true,
        });

        if (!autoDebateActiveRef.current) break;

        if (status === 'interjected') {
          continue;
        }

        if (status === 'error' || status === 'aborted') {
          break;
        }

        if (round < totalRounds) {
          await new Promise<void>((resolve) => {
            const timer = window.setTimeout(resolve, 650);
            const checkInterval = window.setInterval(() => {
              if (!autoDebateActiveRef.current || interjectQueueRef.current) {
                window.clearTimeout(timer);
                window.clearInterval(checkInterval);
                resolve();
              }
            }, 80);
            window.setTimeout(() => window.clearInterval(checkInterval), 700);
          });
          if (!autoDebateActiveRef.current) break;
          await waitIfAutoDebatePaused();
          if (!autoDebateActiveRef.current) break;
        }

        round += 1;
      }

      if (autoDebateActiveRef.current) {
        updateSession(targetTeamId, targetSessionId, (sess) => ({
          ...sess,
          updatedAt: Date.now(),
          messages: [
            ...sess.messages,
            {
              id: `sys-debate-done-${Date.now()}`,
              senderType: 'system',
              speaker: 'Studio',
              content: `Auto-Debate ครบ ${totalRounds} รอบเรียบร้อยแล้ว — คุณสามารถสรุป Meeting Minutes เลือกโหวต หรือสั่งถกต่อได้ทันที`,
              timestamp: Date.now(),
            },
          ],
        }));

        const latestSessTitle =
          workspacesRef.current[targetTeamId]?.sessions.find((s) => s.id === targetSessionId)
            ?.title || activeSession.title;
        notifyBackgroundCompletion({
          title: `${activeTeam.name} · Auto-Debate เสร็จแล้ว`,
          body: `"${latestSessTitle}" — ถกครบ ${totalRounds} รอบพร้อมข้อสรุปแล้ว`,
          tag: `debate-${targetSessionId}`,
          teamId: targetTeamId,
          sessionId: targetSessionId,
          eventType: 'autoDebateDone',
        });
      }
    } finally {
      resetAutoDebateState();
      void releaseGenerationWakeLock();
    }
  };

  const handleTogglePauseAutoDebate = () => {
    if (!autoDebateActiveRef.current) return;
    const nextPaused = !autoDebatePausedRef.current;
    autoDebatePausedRef.current = nextPaused;
    setAutoDebate((prev) => ({ ...prev, paused: nextPaused }));
    if (!nextPaused && pauseResolverRef.current) {
      const resolve = pauseResolverRef.current;
      pauseResolverRef.current = null;
      resolve();
    }
  };

  const handleStopAutoDebate = () => {
    handleCancelGeneration();
  };

  // Autonomous Multi-Step Mission Pipeline Orchestration
  const waitIfPipelinePaused = () =>
    new Promise<void>((resolve) => {
      if (!pipelinePausedRef.current || !pipelineActiveRef.current) {
        resolve();
        return;
      }
      pipelinePauseResolverRef.current = resolve;
    });

  const waitForPipelineApproval = () =>
    new Promise<'approve' | 'skip' | 'stop'>((resolve) => {
      if (!pipelineActiveRef.current) {
        resolve('stop');
        return;
      }
      pipelineApprovalResolverRef.current = resolve;
    });

  const handleStartPipeline = async (
    presetId: PipelinePresetId,
    goal: string,
    pauseAfterEachStage: boolean
  ) => {
    if (isGenerating || autoDebateActiveRef.current || pipelineActiveRef.current) return;
    if (!isBackendConfigured) {
      setIsApiModalOpen(true);
      return;
    }

    const targetTeamId = activeTeam.id;
    const targetSessionId = activeSession.id;
    const presetObj = getAllPipelinePresets(customPipelinePresets).find((p) => p.id === presetId);
    const stages = buildPipelineStages(presetId, customPipelinePresets);
    const cleanGoal = goal.trim();

    pipelineActiveRef.current = true;
    pipelinePausedRef.current = false;
    setPipeline({
      active: true,
      paused: false,
      presetId,
      presetName: presetObj?.name,
      goal: cleanGoal,
      pauseAfterEachStage,
      currentStageIndex: 0,
      stages,
    });

    const updateStageStatus = (
      idx: number,
      status: 'pending' | 'running' | 'waiting_approval' | 'done' | 'skipped'
    ) => {
      setPipeline((prev) => ({
        ...prev,
        currentStageIndex: idx,
        stages: prev.stages.map((s, i) => (i === idx ? { ...s, status } : s)),
      }));
    };

    try {
      for (let i = 0; i < stages.length && pipelineActiveRef.current; i++) {
        await waitIfPipelinePaused();
        if (!pipelineActiveRef.current) break;

        // If Checkpoint Pause is enabled, pause before stages 1..N-1 for user approval/skip/steering note
        let checkpointDirectionNote: string | undefined;
        if (i > 0 && pauseAfterEachStage) {
          pipelineDirectionNoteRef.current = undefined;
          updateStageStatus(i, 'waiting_approval');
          const decision = await waitForPipelineApproval();
          checkpointDirectionNote = pipelineDirectionNoteRef.current;
          pipelineDirectionNoteRef.current = undefined;
          if (!pipelineActiveRef.current || decision === 'stop') break;
          if (decision === 'skip') {
            updateStageStatus(i, 'skipped');
            continue;
          }
        }

        const stage = stages[i];
        const nextStage = stages[i + 1];
        updateStageStatus(i, 'running');

        // Align workshop phase with the stage automatically
        updateWorkspace(targetTeamId, (ws) => ({
          ...ws,
          workshopPhase: stage.phase,
        }));

        // Resolve assigned Lead Owner for this stage (and next stage for explicit handoff)
        const ownerMember = stage.ownerMemberId
          ? activeTeam.members.find((m) => m.id === stage.ownerMemberId && !m.muted)
          : stage.ownerName
          ? activeTeam.members.find(
              (m) => m.name.toLowerCase() === stage.ownerName!.toLowerCase() && !m.muted
            )
          : undefined;
        const resolvedOwnerName = ownerMember?.name || stage.ownerName;

        const nextOwnerMember = nextStage?.ownerMemberId
          ? activeTeam.members.find((m) => m.id === nextStage.ownerMemberId && !m.muted)
          : nextStage?.ownerName
          ? activeTeam.members.find(
              (m) => m.name.toLowerCase() === nextStage.ownerName!.toLowerCase() && !m.muted
            )
          : undefined;
        const resolvedNextOwnerName = nextOwnerMember?.name || nextStage?.ownerName;

        const directive = [
          `[AUTONOMOUS PIPELINE · ${presetObj?.name || presetId} · ${stage.label}]`,
          cleanGoal ? `เป้าหมายหลักของภารกิจ: ${cleanGoal}` : '',
          resolvedOwnerName
            ? `ผู้รับผิดชอบหลักในขั้นนี้ (Lead Owner): ${resolvedOwnerName} — ให้ ${resolvedOwnerName} เป็นแกนนำสรุปผลและลงมือในขั้นนี้`
            : '',
          stage.directive,
          nextStage
            ? `เมื่อจบขั้นนี้ให้ระบุการส่งไม้ต่อให้ "${resolvedNextOwnerName || nextStage.shortLabel}" สำหรับขั้นถัดไป (${nextStage.label}) ในแท็ก <work_status owner="${resolvedOwnerName || 'ทีม'}" current="${stage.label}" next_owner="${resolvedNextOwnerName || ''}" next="${nextStage.label}">`
            : `นี่คือขั้นสุดท้ายของภารกิจ ให้สรุปสถานะครบทุกขั้นในแท็ก <work_status owner="${resolvedOwnerName || 'ทีม'}" current="${stage.label}">`,
          checkpointDirectionNote
            ? `คำสั่งปรับทิศทางเพิ่มเติมจาก Director ก่อนเริ่มขั้นนี้: ${checkpointDirectionNote}`
            : '',
        ]
          .filter(Boolean)
          .join('\n');

        const batchItems: AgentSubBatchItem[] = stages.map((st, idx) => ({
          id: st.id || `stage-${idx}`,
          title: st.label,
          owner: st.ownerName,
          status: (idx <= i ? 'done' : 'pending') as 'done' | 'running' | 'pending',
        }));

        const isFirstWithGoal = i === 0 && Boolean(cleanGoal);
        const status = await executeTeamTurn({
          overrideSessionId: targetSessionId,
          userText: isFirstWithGoal ? cleanGoal : undefined,
          isContinueDebate: !isFirstWithGoal,
          customDirective: directive,
          mentionedNames: resolvedOwnerName ? [resolvedOwnerName] : undefined,
          suppressAbortError: true,
          stageMeta: {
            stageLabel: stage.label,
            ownerName: resolvedOwnerName,
            nextOwnerName: resolvedNextOwnerName,
            nextStageLabel: nextStage?.label,
            extraSkillIds: stage.skillIds,
            batchItems,
          },
        });

        if (!pipelineActiveRef.current) break;
        if (status === 'error' || status === 'aborted') {
          break;
        }

        updateStageStatus(i, 'done');

        if (i < stages.length - 1 && !pauseAfterEachStage) {
          await new Promise<void>((resolve) => window.setTimeout(resolve, 550));
        }
      }

      if (pipelineActiveRef.current) {
        updateSession(targetTeamId, targetSessionId, (sess) => ({
          ...sess,
          updatedAt: Date.now(),
          messages: [
            ...sess.messages,
            {
              id: `sys-pipeline-done-${Date.now()}`,
              senderType: 'system',
              speaker: 'Studio',
              content: `ภารกิจอัตโนมัติ (Pipeline ${stages.length} ขั้น) เสร็จสมบูรณ์เรียบร้อยแล้ว — คุณสามารถตรวจ Diff ทีละท่อน พรีวิว UI หรือสั่งต่อยอดได้ทันที`,
              timestamp: Date.now(),
            },
          ],
        }));

        const latestSessTitle =
          workspacesRef.current[targetTeamId]?.sessions.find((s) => s.id === targetSessionId)
            ?.title || activeSession.title;
        notifyBackgroundCompletion({
          title: `${activeTeam.name} · ภารกิจ Pipeline เสร็จแล้ว`,
          body: `"${latestSessTitle}" — ดำเนินการครบ ${stages.length} ขั้นตอนเรียบร้อย`,
          tag: `pipeline-${targetSessionId}`,
          teamId: targetTeamId,
          sessionId: targetSessionId,
          eventType: 'autoDebateDone',
        });
      }
    } finally {
      resetPipelineState();
      void releaseGenerationWakeLock();
    }
  };

  const handleTogglePausePipeline = () => {
    if (!pipelineActiveRef.current) return;
    const nextPaused = !pipelinePausedRef.current;
    pipelinePausedRef.current = nextPaused;
    setPipeline((prev) => ({ ...prev, paused: nextPaused }));
    if (!nextPaused && pipelinePauseResolverRef.current) {
      const resolve = pipelinePauseResolverRef.current;
      pipelinePauseResolverRef.current = null;
      resolve();
    }
  };

  const handleApprovePipelineStage = (directionNote?: string) => {
    pipelineDirectionNoteRef.current = directionNote?.trim() || undefined;
    if (pipelineApprovalResolverRef.current) {
      const resolve = pipelineApprovalResolverRef.current;
      pipelineApprovalResolverRef.current = null;
      resolve('approve');
    }
  };

  const handleSkipPipelineStage = () => {
    if (pipelineApprovalResolverRef.current) {
      const resolve = pipelineApprovalResolverRef.current;
      pipelineApprovalResolverRef.current = null;
      resolve('skip');
    }
  };

  const handleStopPipeline = () => {
    handleCancelGeneration();
  };

  const handleInterjectAutoDebate = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || !autoDebateActiveRef.current) return;

    const now = Date.now();
    const userMsg: ChatMessage = {
      id: `user-interject-${now}`,
      senderType: 'user',
      speaker: 'User',
      content: trimmed,
      snippetRef: attachedSnippet || undefined,
      replyTo: replyTo || undefined,
      timestamp: now,
    };

    updateSession(activeTeam.id, activeSession.id, (sess) => ({
      ...sess,
      updatedAt: now,
      messages: [...sess.messages, userMsg],
    }));
    setAttachedSnippet(null);
    setReplyTo(null);

    interjectQueueRef.current = { text: trimmed, message: userMsg };

    if (autoDebatePausedRef.current) {
      autoDebatePausedRef.current = false;
      setAutoDebate((prev) => ({ ...prev, paused: false }));
      if (pauseResolverRef.current) {
        const resolve = pauseResolverRef.current;
        pauseResolverRef.current = null;
        resolve();
      }
    }

    if (activeRequestRef.current) {
      interjectAbortRef.current = true;
      activeRequestRef.current.abort();
      activeRequestRef.current = null;
    }
  };

  const handleEditUserMessage = (
    messageId: string,
    newContent: string,
    createBranch: boolean
  ) => {
    const idx = activeSession.messages.findIndex((m) => m.id === messageId);
    if (idx < 0) return;
    const origMsg = activeSession.messages[idx];

    if (createBranch) {
      const newBranch = createBranchSession(activeSession, messageId, {
        id: messageId,
        content: newContent,
      });
      updateWorkspace(activeTeam.id, (ws) => ({
        ...ws,
        sessions: [newBranch, ...ws.sessions],
        activeSessionId: newBranch.id,
      }));
      executeTeamTurn({
        userText: newContent,
        snippet: origMsg.snippetRef,
        replyRef: origMsg.replyTo,
        overrideSessionId: newBranch.id,
        overrideBaseMessages: newBranch.messages,
        skipAppendUserMessage: true,
      });
      return;
    }

    const truncated = activeSession.messages.slice(0, idx + 1).map((m) =>
      m.id === messageId ? { ...m, content: newContent, timestamp: Date.now() } : m
    );
    updateSession(activeTeam.id, activeSession.id, (sess) => ({
      ...sess,
      updatedAt: Date.now(),
      messages: truncated,
    }));
    executeTeamTurn({
      userText: newContent,
      snippet: origMsg.snippetRef,
      replyRef: origMsg.replyTo,
      overrideSessionId: activeSession.id,
      overrideBaseMessages: truncated,
      skipAppendUserMessage: true,
    });
  };

  const handleRegenerateFromMessage = (messageId: string) => {
    const idx = activeSession.messages.findIndex((m) => m.id === messageId);
    if (idx < 0) return;
    const target = activeSession.messages[idx];

    if (target.senderType === 'user') {
      const nextMsg = activeSession.messages[idx + 1];
      let priorTurn: ChatMessage[] = [];
      let turnGroupId = `turn-${Date.now()}`;
      if (nextMsg && nextMsg.senderType === 'agent' && nextMsg.turnGroupId) {
        turnGroupId = nextMsg.turnGroupId;
        priorTurn = activeSession.messages.filter((m) => m.turnGroupId === turnGroupId);
      }

      const truncated = activeSession.messages.slice(0, idx + 1);
      updateSession(activeTeam.id, activeSession.id, (sess) => ({
        ...sess,
        updatedAt: Date.now(),
        messages: truncated,
      }));
      executeTeamTurn({
        userText: target.content,
        snippet: target.snippetRef,
        replyRef: target.replyTo,
        overrideSessionId: activeSession.id,
        overrideBaseMessages: truncated,
        replaceTurnGroupId: priorTurn.length > 0 ? turnGroupId : undefined,
        priorTurnMessages: priorTurn.length > 0 ? priorTurn : undefined,
        skipAppendUserMessage: true,
      });
      return;
    }

    if (target.senderType === 'agent') {
      const turnGroupId = target.turnGroupId || `turn-legacy-${target.id}`;
      const firstOfTurn = target.turnGroupId
        ? activeSession.messages.findIndex((m) => m.turnGroupId === target.turnGroupId)
        : idx;
      const priorTurn = target.turnGroupId
        ? activeSession.messages.filter((m) => m.turnGroupId === target.turnGroupId)
        : [target];

      const beforeTurn = activeSession.messages.slice(0, firstOfTurn);
      const lastUserBefore = [...beforeTurn].reverse().find((m) => m.senderType === 'user');

      updateSession(activeTeam.id, activeSession.id, (sess) => ({
        ...sess,
        updatedAt: Date.now(),
        messages: beforeTurn,
      }));

      executeTeamTurn({
        userText: lastUserBefore?.content || '',
        snippet: lastUserBefore?.snippetRef,
        replyRef: lastUserBefore?.replyTo,
        isContinueDebate: !lastUserBefore,
        overrideSessionId: activeSession.id,
        overrideBaseMessages: beforeTurn,
        replaceTurnGroupId: turnGroupId,
        priorTurnMessages: priorTurn,
        skipAppendUserMessage: true,
      });
    }
  };

  // Seamless In-Place Continue: stitches continuation directly onto the tail of the truncated bubble
  const handleContinueTruncated = async (msg: ChatMessage) => {
    if (isGenerating || autoDebate.active) return;
    unlockNotificationAudio();

    const targetTeam = activeTeam;
    const targetTeamId = targetTeam.id;
    const targetSessionId = activeSession.id;
    if (!isBackendConfigured) {
      setIsApiModalOpen(true);
      return;
    }

    const matchedMember = targetTeam.members.find(
      (m) => m.name.toLowerCase() === msg.speaker.toLowerCase()
    );
    const originalContent = msg.content;
    const tailSnippet = originalContent.slice(-340).trim();
    const latestWs = workspacesRef.current[targetTeamId] || activeWorkspace;
    const latestSess =
      latestWs.sessions.find((s) => s.id === targetSessionId) || activeSession;
    const contextFiles = getContextFilesForSession(latestWs, targetSessionId);
    const activeSkillsList = skills.filter((s) =>
      (latestSess.activeSkillIds ?? []).includes(s.id)
    );

    setIsGenerating(true);
    setContinuingMessageId(msg.id);
    setStreamingMessages([]);
    setActiveSpeaker({
      speaker: matchedMember?.name || msg.speaker,
      role: matchedMember?.role || msg.role,
      modelUsed: apiSettings.selectedModel,
    });
    void acquireGenerationWakeLock();
    activeRequestRef.current?.abort();
    const controller = new AbortController();
    activeRequestRef.current = controller;

    try {
      const result = await runTeamStreamTurn({
        provider: apiSettings.provider,
        baseUrl: apiSettings.baseUrl,
        apiKey: apiSettings.apiKey,
        defaultModel: apiSettings.selectedModel,
        presetName: activeApiPreset?.name || 'Primary',
        sessionId: targetSessionId,
        fallbackPreset: fallbackApiPreset,
        directBrowserStream: Boolean(apiSettings.directBrowserStream),
        reasoningEffort: apiSettings.reasoningEffort || 'default',
        engineMode: 'xml-stream',
        fileIntentMode,
        workshopPhase: latestWs.workshopPhase || 'free',
        team: targetTeam,
        history: latestSess.messages,
        compactedMemory: latestSess.compactedMemory,
        compactedUpToCount: latestSess.compactedUpToCount,
        files: contextFiles,
        bible: latestWs.bible || [],
        userPrompt: '',
        activeSkills: activeSkillsList,
        summonedMemberId: matchedMember?.id,
        customDirective: `[SEAMLESS IN-PLACE CONTINUATION] ข้อความก่อนหน้าของคุณ (${msg.speaker}) ถูกตัดจบกลางคันตรงช่วงท้ายนี้พอดี:\n"""\n${tailSnippet}\n"""\nกฎเหล็ก:\n1) เขียนต่อจากอักขระสุดท้ายที่ค้างอยู่ทันที! ห้ามทวนประโยคเดิม ห้ามขึ้นหัวข้อ "(ต่อจากเดิม)" ห้ามทักทายใหม่\n2) หากค้างอยู่ในตาราง, โค้ดบล็อก หรือรายการข้อ ให้สานต่อโครงสร้างเดิมให้จบสมบูรณ์และปิดท้ายให้เรียบร้อย`,
        signal: controller.signal,
        onUsageRecord: handleRecordUsage,
        onProgress: (progress) => {
          setActiveSpeaker(progress.activeSpeaker);
          const streamedAdd = progress.messages.map((m) => m.content).join('\n\n');
          if (!streamedAdd.trim()) return;
          const mergedLive = stitchContinuationText(originalContent, streamedAdd);
          updateSession(targetTeamId, targetSessionId, (sess) => ({
            ...sess,
            messages: sess.messages.map((m) =>
              m.id === msg.id ? { ...m, content: mergedLive } : m
            ),
          }));
        },
      });

      const additionText = result.messages.map((m) => m.content).join('\n\n').trim();
      const finalStitched = additionText
        ? stitchContinuationText(originalContent, additionText)
        : originalContent;
      const newMetrics = result.messages[result.messages.length - 1]?.metrics;

      // Apply any fileOps / proposals / bibleUpserts emitted in the continuation tail
      const currentFiles = workspacesRef.current[targetTeamId]?.files ?? [];
      const aiAuthor = `${msg.speaker} (${targetTeam.name})`;
      const directApplyOps: AIFileOperation[] = [];
      const stagedProposals: PendingFileProposal[] = [];

      if (fileIntentMode !== 'chat-only' && result.fileOps.length > 0) {
        for (let i = 0; i < result.fileOps.length; i++) {
          const op = result.fileOps[i];
          if (
            fileIntentMode === 'auto-apply' ||
            (fileIntentMode === 'auto' && op.mode === 'apply')
          ) {
            directApplyOps.push(op);
          } else {
            stagedProposals.push({
              id: `prop-cont-${Date.now()}-${i}`,
              filename: op.filename,
              action: op.action,
              summary: op.summary,
              content: op.content,
              patches: op.patches,
              author: aiAuthor,
              status: 'pending',
            });
          }
        }
      }

      const engineResult =
        directApplyOps.length > 0
          ? applyAIFileOperations(currentFiles, directApplyOps, aiAuthor, { targetSessionId })
          : { nextFiles: currentFiles, appliedOps: [], focusFileId: null };

      if (directApplyOps.length > 0) {
        updateWorkspace(targetTeamId, (ws) => ({
          ...ws,
          files: engineResult.nextFiles,
          activeFileId: engineResult.focusFileId || ws.activeFileId,
          sessions: ws.sessions.map((s) =>
            s.id === targetSessionId
              ? { ...s, activeFileId: engineResult.focusFileId || s.activeFileId }
              : s
          ),
        }));
      }

      updateSession(targetTeamId, targetSessionId, (sess) => ({
        ...sess,
        updatedAt: Date.now(),
        messages: sess.messages.map((m) => {
          if (m.id !== msg.id) return m;
          const prevMetrics = m.metrics;
          const mergedMetrics = newMetrics
            ? {
                ...newMetrics,
                latencyMs: (prevMetrics?.latencyMs || 0) + newMetrics.latencyMs,
                outputTokens: (prevMetrics?.outputTokens || 0) + newMetrics.outputTokens,
                totalTokens: (prevMetrics?.totalTokens || 0) + newMetrics.outputTokens,
                truncated: Boolean(newMetrics.truncated),
                truncationReason: newMetrics.truncationReason,
              }
            : prevMetrics
            ? { ...prevMetrics, truncated: false, truncationReason: undefined }
            : undefined;
          return {
            ...m,
            content: finalStitched,
            metrics: mergedMetrics,
            decisions:
              result.decisions.length > 0
                ? [...(m.decisions || []), ...result.decisions]
                : m.decisions,
            proposals:
              stagedProposals.length > 0
                ? [...(m.proposals || []), ...stagedProposals]
                : m.proposals,
            fileOps:
              engineResult.appliedOps.length > 0
                ? [...(m.fileOps || []), ...engineResult.appliedOps]
                : m.fileOps,
          };
        }),
      }));

      notifyBackgroundCompletion({
        title: `${msg.speaker} ต่อข้อความเสร็จแล้ว`,
        body: `ต่อเนียนเข้าบับเบิลเดิมเรียบร้อยใน "${latestSess.title}"`,
        tag: `continue-${msg.id}`,
        teamId: targetTeamId,
        sessionId: targetSessionId,
        eventType: 'teamReply',
      });
    } catch (err) {
      if (!controller.signal.aborted) {
        const errMsg = err instanceof Error ? err.message : 'ไม่สามารถต่อข้อความได้';
        updateSession(targetTeamId, targetSessionId, (sess) => ({
          ...sess,
          messages: [
            ...sess.messages,
            {
              id: `err-cont-${Date.now()}`,
              senderType: 'system',
              speaker: 'Studio',
              content: `ต่อข้อความไม่สำเร็จ: ${errMsg}`,
              timestamp: Date.now(),
              isError: true,
            },
          ],
        }));
      }
    } finally {
      setContinuingMessageId(null);
      setActiveSpeaker(null);
      setIsGenerating(false);
      void releaseGenerationWakeLock();
    }
  };

  // 1-Click External Bridge (Gemini Pro / Claude Pro/Max) Reply Importer
  const handleImportBridgeReply = (
    rawReply: string,
    target: ExternalBridgeTarget,
    userPromptUsed: string
  ) => {
    const targetTeam = activeTeam;
    const targetTeamId = targetTeam.id;
    const targetSessionId = activeSession.id;
    const now = Date.now();
    const activeMembers = targetTeam.members.filter((m) => !m.muted);
    const lead = activeMembers[0] || targetTeam.members[0];
    const fallbackSpeaker = {
      speaker: lead?.name || 'AI',
      role: lead?.role || '',
    };

    const parsed = parseStreamingOutput(
      rawReply,
      fallbackSpeaker,
      true,
      targetTeam.members,
      activeMembers.length >= 2
    );

    const modelBadge = target === 'claude' ? 'Claude Bridge' : 'Gemini Pro Bridge';
    const turnGroupId = `bridge-${now}-${Math.random().toString(36).slice(2, 6)}`;
    const aiAuthor = `${parsed.messages[parsed.messages.length - 1]?.speaker || fallbackSpeaker.speaker} (${modelBadge})`;

    const currentFiles = workspacesRef.current[targetTeamId]?.files ?? [];
    const directApplyOps: AIFileOperation[] = [];
    const stagedProposals: PendingFileProposal[] = [];

    if (fileIntentMode !== 'chat-only' && parsed.fileOps.length > 0) {
      for (let i = 0; i < parsed.fileOps.length; i++) {
        const op = parsed.fileOps[i];
        if (
          fileIntentMode === 'auto-apply' ||
          (fileIntentMode === 'auto' && op.mode === 'apply')
        ) {
          directApplyOps.push(op);
        } else {
          stagedProposals.push({
            id: `prop-bridge-${now}-${i}`,
            filename: op.filename,
            action: op.action,
            summary: op.summary,
            content: op.content,
            patches: op.patches,
            author: aiAuthor,
            status: 'pending',
          });
        }
      }
    }

    const engineResult =
      directApplyOps.length > 0
        ? applyAIFileOperations(currentFiles, directApplyOps, aiAuthor, { targetSessionId })
        : { nextFiles: currentFiles, appliedOps: [], focusFileId: null };

    if (directApplyOps.length > 0) {
      updateWorkspace(targetTeamId, (ws) => ({
        ...ws,
        files: engineResult.nextFiles,
        activeFileId: engineResult.focusFileId || ws.activeFileId,
        sessions: ws.sessions.map((s) =>
          s.id === targetSessionId
            ? { ...s, activeFileId: engineResult.focusFileId || s.activeFileId }
            : s
        ),
      }));
    }

    // Auto-apply non-conflicting <bible_upsert> and queue conflicts for review
    const appliedBibleUpdates: AppliedBibleUpdate[] =
      parsed.bibleUpserts.length > 0
        ? processIncomingBibleUpserts(targetTeamId, parsed.bibleUpserts, aiAuthor)
        : [];

    const newMessages: ChatMessage[] = [];
    if (userPromptUsed.trim()) {
      newMessages.push({
        id: `user-bridge-${now}`,
        senderType: 'user',
        speaker: 'User',
        content: userPromptUsed.trim(),
        timestamp: now,
      });
    }

    const parsedMsgs =
      parsed.messages.length > 0
        ? parsed.messages
        : [{ speaker: fallbackSpeaker.speaker, role: fallbackSpeaker.role, content: rawReply.trim() }];

    parsedMsgs.forEach((item, idx) => {
      if (!item.content.trim()) return;
      const matched = targetTeam.members.find(
        (m) => m.name.toLowerCase() === item.speaker.toLowerCase()
      );
      const isLast = idx === parsedMsgs.length - 1;
      newMessages.push({
        id: `agent-bridge-${now}-${idx}`,
        senderType: 'agent',
        speaker: matched?.name || item.speaker,
        role: matched?.role || item.role,
        color: matched?.color || 'sky',
        content: item.content,
        timestamp: now + idx + 1,
        turnGroupId,
        modelUsed: modelBadge,
        decisions: isLast && parsed.decisions.length > 0 ? parsed.decisions : undefined,
        proposals: isLast && stagedProposals.length > 0 ? stagedProposals : undefined,
        fileOps:
          isLast && engineResult.appliedOps.length > 0 ? engineResult.appliedOps : undefined,
        bibleUpdates:
          isLast && appliedBibleUpdates.length > 0 ? appliedBibleUpdates : undefined,
      });
    });

    updateSession(targetTeamId, targetSessionId, (sess) => ({
      ...sess,
      updatedAt: now,
      messages: [...sess.messages, ...newMessages],
    }));

    showReparseFeedback(
      `นำเข้าคำตอบจาก ${modelBadge} สำเร็จ (${parsedMsgs.length} บับเบิล${
        stagedProposals.length + engineResult.appliedOps.length > 0
          ? ` · ${stagedProposals.length + engineResult.appliedOps.length} ไฟล์`
          : ''
      })`
    );
  };

  // Unified Project Bible Upsert with Auto-Conflict Detection
  const processIncomingBibleUpserts = (
    targetTeamId: string,
    upserts: AIBibleUpsert[],
    sourceSpeaker: string
  ): AppliedBibleUpdate[] => {
    const existingBible = [...(workspacesRef.current[targetTeamId]?.bible || [])];
    const { safeUpserts, conflicts } = detectBibleUpsertConflicts(existingBible, upserts);
    const applied: AppliedBibleUpdate[] = [];

    if (safeUpserts.length > 0) {
      const nextBible = [...existingBible];
      const tsBase = Date.now();
      for (let bIdx = 0; bIdx < safeUpserts.length; bIdx++) {
        const upsert = safeUpserts[bIdx];
        const newId = `bible-${tsBase}-${bIdx}-${Math.random().toString(36).slice(2, 6)}`;
        const newItem: ProjectBibleItem = {
          id: newId,
          title: upsert.title.trim(),
          content: upsert.content.trim(),
          category: upsert.category || 'core',
          sourceSpeaker,
          enabled: true,
          createdAt: tsBase + bIdx,
        };
        nextBible.unshift(newItem);
        applied.push({
          id: newId,
          title: newItem.title,
          category: newItem.category,
          isUpdate: false,
        });
      }
      updateWorkspace(targetTeamId, (ws) => ({
        ...ws,
        bible: nextBible,
      }));
    }

    if (conflicts.length > 0) {
      setPendingBibleConflicts((prev) => {
        if (prev && prev.teamId === targetTeamId) {
          return { ...prev, items: [...prev.items, ...conflicts] };
        }
        return { teamId: targetTeamId, sourceSpeaker, items: conflicts };
      });
    }

    return applied;
  };

  const applySingleConflictResolution = (
    teamId: string,
    sourceSpeaker: string,
    conflict: BibleConflictItem,
    resolution: BibleConflictResolution
  ) => {
    if (resolution === 'keep-old') return;
    updateWorkspace(teamId, (ws) => {
      const currentBible = ws.bible || [];
      if (resolution === 'replace') {
        const found = currentBible.some((b) => b.id === conflict.existingItem.id);
        if (found) {
          return {
            ...ws,
            bible: currentBible.map((b) =>
              b.id === conflict.existingItem.id
                ? {
                    ...b,
                    title: conflict.incoming.title,
                    content: conflict.incoming.content,
                    category: conflict.incoming.category || b.category,
                    sourceSpeaker,
                    enabled: true,
                  }
                : b
            ),
          };
        }
      }
      if (resolution === 'merge') {
        const found = currentBible.some((b) => b.id === conflict.existingItem.id);
        if (found) {
          return {
            ...ws,
            bible: currentBible.map((b) =>
              b.id === conflict.existingItem.id
                ? {
                    ...b,
                    content: `${b.content.trim()}\n\n[เพิ่มเติม]: ${conflict.incoming.content.trim()}`,
                    enabled: true,
                  }
                : b
            ),
          };
        }
      }
      return ws;
    });
  };

  const handleResolveBibleConflict = (
    conflictId: string,
    resolution: BibleConflictResolution
  ) => {
    if (!pendingBibleConflicts) return;
    const target = pendingBibleConflicts.items.find((c) => c.id === conflictId);
    if (target) {
      applySingleConflictResolution(
        pendingBibleConflicts.teamId,
        pendingBibleConflicts.sourceSpeaker,
        target,
        resolution
      );
    }
    setPendingBibleConflicts((prev) => {
      if (!prev) return null;
      const remaining = prev.items.filter((c) => c.id !== conflictId);
      return remaining.length > 0 ? { ...prev, items: remaining } : null;
    });
  };

  const handleResolveAllBibleConflicts = (resolution: BibleConflictResolution) => {
    if (!pendingBibleConflicts) return;
    for (const conflict of pendingBibleConflicts.items) {
      applySingleConflictResolution(
        pendingBibleConflicts.teamId,
        pendingBibleConflicts.sourceSpeaker,
        conflict,
        resolution
      );
    }
    setPendingBibleConflicts(null);
    showReparseFeedback(
      resolution === 'keep-old'
        ? 'เก็บกฎ Project Bible เดิมทั้งหมดไว้เรียบร้อย'
        : resolution === 'replace'
        ? 'แทนที่ด้วยกฎใหม่ทั้งหมดใน Project Bible แล้ว'
        : 'รวมรายละเอียดกฎทั้งสองข้อเข้าด้วยกันเรียบร้อย'
    );
  };

  // Smart Memory Compaction for Long Chats (supports manual + auto trigger + optional Bible sync)
  const runMemoryCompaction = async (
    targetTeamId: string,
    targetSessionId: string,
    isAuto = false
  ) => {
    if (autoCompactInFlightRef.current) return;
    const ws = workspacesRef.current[targetTeamId];
    const sess = ws?.sessions.find((s) => s.id === targetSessionId);
    const targetTeamObj = teams.find((t) => t.id === targetTeamId) || activeTeam;
    if (!sess) return;

    const msgs = sess.messages.filter((m) => m.senderType !== 'system' && !m.isError);
    if (msgs.length < 4) {
      if (!isAuto) showReparseFeedback('แชทนี้ยังสั้นอยู่ ยังไม่จำเป็นต้องย่อความจำ');
      return;
    }

    autoCompactInFlightRef.current = true;
    setIsCompactingMemory(true);
    try {
      const currentSettings = apiSettingsRef.current;
      const activePresetObj =
        (currentSettings.presets || []).find(
          (p) => p.id === currentSettings.activePresetId
        ) || (currentSettings.presets || [])[0];
      const syncBible = uiPrefsRef.current.autoCompactSyncBible !== false;

      const compacted = await compactSessionHistory({
        provider: currentSettings.provider,
        baseUrl: currentSettings.baseUrl,
        apiKey: currentSettings.apiKey,
        model: currentSettings.selectedModel,
        presetName: activePresetObj?.name || 'Primary',
        teamName: targetTeamObj.name,
        messages: sess.messages,
        existingMemory: sess.compactedMemory,
        extractBibleRules: syncBible,
        onUsageRecord: handleRecordUsage,
      });

      const compactedCount = Math.max(sess.messages.length - 8, 1);
      updateSession(targetTeamId, targetSessionId, (prevSess) => ({
        ...prevSess,
        compactedMemory: compacted.summary,
        compactedUpToCount: compactedCount,
      }));

      let bibleNote = '';
      if (syncBible && compacted.bibleUpserts.length > 0) {
        const applied = processIncomingBibleUpserts(
          targetTeamId,
          compacted.bibleUpserts,
          'Memory Compactor'
        );
        if (applied.length > 0) {
          bibleNote = ` + อัปเดต Bible ${applied.length} ข้อ`;
        }
      }

      showReparseFeedback(
        `${isAuto ? 'ย่อความจำอัตโนมัติแล้ว' : 'ย่อความจำแชทเรียบร้อย'} (${compactedCount} ข้อความแรก${bibleNote})`
      );
    } finally {
      autoCompactInFlightRef.current = false;
      setIsCompactingMemory(false);
    }
  };

  const handleCompactMemory = async () => {
    if (isCompactingMemory || isGenerating) return;
    await runMemoryCompaction(activeTeam.id, activeSession.id, false);
  };

  const handleClearCompactedMemory = () => {
    updateSession(activeTeam.id, activeSession.id, (sess) => ({
      ...sess,
      compactedMemory: undefined,
      compactedUpToCount: undefined,
    }));
    showReparseFeedback('ล้างความจำบีบอัดแล้ว (กลับไปส่งประวัติแชทปกติ)');
  };

  const handleSelectDecisionOption = (
    messageId: string,
    decisionId: string,
    option: DecisionOption,
    followUp: boolean
  ) => {
    updateSession(activeTeam.id, activeSession.id, (sess) => ({
      ...sess,
      updatedAt: Date.now(),
      messages: sess.messages.map((m) =>
        m.id === messageId && m.decisions
          ? {
              ...m,
              decisions: m.decisions.map((d) =>
                d.id === decisionId ? { ...d, chosenOptionId: option.id } : d
              ),
            }
          : m
      ),
    }));

    if (followUp && !isGenerating) {
      executeTeamTurn({
        userText: `ผมตัดสินใจเลือกแนวทาง [${option.id}] "${option.label}" — ให้ทีมช่วยลงรายละเอียดเชิงลึก วางแผนขั้นถัดไป และจัดการความเสี่ยงของแนวทางนี้ต่อเลย`,
      });
    }
  };

  const handleSynthesizeBlueprint = () => {
    handleChangeWorkshopPhase('blueprint');
    executeTeamTurn({
      userText:
        'ช่วยสังเคราะห์ประเด็นทั้งหมดที่เราคุยกันและข้อสรุปใน Project Bible ออกมาเป็นเอกสาร Master Blueprint ฉบับละเอียด พร้อมโครงสร้าง หัวข้อ ตารางสเปก แผนภาพ Mermaid และเสนอสร้าง/อัปเดตไฟล์ Blueprint ลง Workbench ให้ผมตรวจด้วย',
    });
  };

  const handleCycleFileIntentMode = () => {
    setFileIntentMode((prev) =>
      prev === 'auto' ? 'chat-only' : prev === 'chat-only' ? 'auto-apply' : 'auto'
    );
  };

  const sidebarElement = (
    <Sidebar
      teams={teams}
      activeTeamId={activeTeam.id}
      apiSettings={apiSettings}
      serverKeyConfigured={serverKeyConfigured}
      activeSkillsCount={activeSkillIds.length}
      usageCallsCount={usageRecords.length}
      hasUnreadUpdate={hasUnreadUpdate}
      isHomeHubOpen={isHomeHubOpen}
      onOpenHomeHub={() => {
        setIsHomeHubOpen(true);
        if (!isDesktop) setMobilePane('chat');
      }}
      onSelectTeam={handleSelectTeam}
      onCreateTeam={() => {
        setEditingTeam(null);
        setIsTeamModalOpen(true);
      }}
      onEditTeam={(team) => {
        setEditingTeam(team);
        setIsTeamModalOpen(true);
      }}
      onOpenApiSettings={() => setIsApiModalOpen(true)}
      onSelectApiPreset={handleSelectApiPreset}
      onOpenBackupModal={() => setIsBackupModalOpen(true)}
      onOpenUsageStats={() => setIsUsageModalOpen(true)}
      onOpenSkillsModal={() => setIsSkillsModalOpen(true)}
      onOpenBundleShare={() => setIsBundleModalOpen(true)}
      onOpenCardStudio={() => setIsCardStudioOpen(true)}
      onOpenRegexTester={() => setIsRegexTesterOpen(true)}
      onOpenGitHubStudio={() => setIsGitHubStudioOpen(true)}
      onOpenStudioSettings={(tab = 'appearance') =>
        setStudioSettingsModal({ open: true, tab })
      }
      onOpenUpdateLog={handleOpenUpdateLog}
      onOpenHandbook={(topic) => setHandbookState({ open: true, topic })}
    />
  );

  const handleNavigateUpdateAction = (action: UpdateLogDeepLinkAction) => {
    setIsUpdateLogOpen(false);
    switch (action) {
      case 'settings-appearance':
        setStudioSettingsModal({ open: true, tab: 'appearance' });
        break;
      case 'settings-ai':
        setStudioSettingsModal({ open: true, tab: 'ai' });
        break;
      case 'settings-voice':
        setStudioSettingsModal({ open: true, tab: 'voice' });
        break;
      case 'settings-workspace':
        setStudioSettingsModal({ open: true, tab: 'workspace' });
        break;
      case 'api':
        setIsApiModalOpen(true);
        break;
      case 'playtest':
        setIsPlaytestModalOpen(true);
        break;
      case 'pipeline-builder':
        setIsPipelineBuilderOpen(true);
        break;
      case 'bridge':
        setBridgeModalState({ open: true, draftPrompt: '' });
        break;
      case 'skills':
        setIsSkillsModalOpen(true);
        break;
      case 'bible':
        setIsBibleModalOpen(true);
        break;
      case 'usage':
        setIsUsageModalOpen(true);
        break;
      case 'backup':
        setIsBackupModalOpen(true);
        break;
      case 'bundle-share':
        setIsBundleModalOpen(true);
        break;
      case 'home-hub':
        setIsHomeHubOpen(true);
        if (!isDesktop) setMobilePane('chat');
        break;
      case 'card-studio':
        setIsCardStudioOpen(true);
        break;
      case 'regex-tester':
        setIsRegexTesterOpen(true);
        break;
      case 'github-studio':
        setIsGitHubStudioOpen(true);
        break;
      case 'workbench':
        setIsHomeHubOpen(false);
        setMobilePane('workbench');
        break;
      case 'handbook':
        setHandbookState({ open: true, topic: 'overview' });
        break;
    }
  };

  const defaultFileScope: FileScopeTarget = uiPrefs.defaultFileScope || 'chat';

  const chatElement = (
    <ChatPane
      team={activeTeam}
      sessions={activeWorkspace.sessions}
      activeSession={activeSession}
      messages={activeSession.messages}
      streamingMessages={streamingMessages}
      existingFiles={sessionVisibleFiles}
      bibleCount={(activeWorkspace.bible || []).filter((b) => b.enabled).length}
      totalContextTokens={tokenBreakdown.totalTokens}
      sessionTotalTokens={sessionTotalTokens}
      engineMode={engineMode}
      fileIntentMode={fileIntentMode}
      workshopPhase={activeWorkspace.workshopPhase || 'free'}
      isGenerating={isGenerating}
      activeSpeaker={activeSpeaker}
      autoDebate={autoDebate}
      pipeline={pipeline}
      customPipelinePresets={customPipelinePresets}
      attachedSnippet={attachedSnippet}
      replyTo={replyTo}
      skills={skills}
      activeSkillIds={activeSkillIds}
      uiPrefs={uiPrefs}
      apiPresets={apiSettings.presets || []}
      activeApiPresetId={apiSettings.activePresetId}
      reasoningEffort={apiSettings.reasoningEffort || 'default'}
      continuingMessageId={continuingMessageId}
      isCompactingMemory={isCompactingMemory}
      onSelectApiPreset={handleSelectApiPreset}
      onChangeReasoningEffort={handleChangeReasoningEffort}
      onOpenExternalBridge={(draft = '') =>
        setBridgeModalState({ open: true, draftPrompt: draft })
      }
      onOpenPlaytest={() => setIsPlaytestModalOpen(true)}
      onOpenPipelineBuilder={() => setIsPipelineBuilderOpen(true)}
      onCompactMemory={handleCompactMemory}
      onClearCompactedMemory={handleClearCompactedMemory}
      onUpdateUiPrefs={(patch) => setUiPrefs((prev) => ({ ...prev, ...patch }))}
      onToggleSkill={handleToggleSkill}
      onOpenSkillsModal={() => setIsSkillsModalOpen(true)}
      onOpenStudioSettings={(tab = 'appearance') =>
        setStudioSettingsModal({ open: true, tab })
      }
      onOpenUpdateLog={handleOpenUpdateLog}
      hasUnreadUpdate={hasUnreadUpdate}
      onOpenUsageStats={() => setIsUsageModalOpen(true)}
      onOpenMeetingMinutes={handleRunMeetingMinutes}
      onOpenChatExport={() => setIsExportModalOpen(true)}
      onOpenHandbook={(topic) => setHandbookState({ open: true, topic })}
      onSetReplyTo={setReplyTo}
      onChangeEngineMode={setEngineMode}
      onCycleFileIntentMode={handleCycleFileIntentMode}
      onChangeWorkshopPhase={handleChangeWorkshopPhase}
      onSynthesizeBlueprint={handleSynthesizeBlueprint}
      onOpenBible={() => setIsBibleModalOpen(true)}
      onClearSnippet={() => setAttachedSnippet(null)}
      onSendMessage={(text) =>
        executeTeamTurn({
          userText: text,
          snippet: attachedSnippet || undefined,
          replyRef: replyTo || undefined,
        })
      }
      onContinueDebate={() => executeTeamTurn({ isContinueDebate: true })}
      onSummonMember={handleSummonMember}
      onStartAutoDebate={handleStartAutoDebate}
      onTogglePauseAutoDebate={handleTogglePauseAutoDebate}
      onStopAutoDebate={handleStopAutoDebate}
      onInterjectAutoDebate={handleInterjectAutoDebate}
      onStartPipeline={handleStartPipeline}
      onTogglePausePipeline={handleTogglePausePipeline}
      onApprovePipelineStage={handleApprovePipelineStage}
      onSkipPipelineStage={handleSkipPipelineStage}
      onStopPipeline={handleStopPipeline}
      onCancelGeneration={handleCancelGeneration}
      onToggleMemberMute={handleToggleMemberMute}
      onUploadProjectFile={(file, source) => handleUploadFile(file, true, defaultFileScope, source || 'upload')}
      onOpenFile={handleOpenFileByName}
      onOpenImageToNotes={handleOpenImageToNotes}
      onSaveCodeBlockToFile={handleSaveCodeBlockToFile}
      onPickElementToChat={handleSendSelectionToChat}
      onDeleteMessage={handleDeleteMessage}
      onEditUserMessage={handleEditUserMessage}
      onRegenerateFromMessage={handleRegenerateFromMessage}
      onContinueTruncated={handleContinueTruncated}
      onReparseMessage={handleReparseMessage}
      onReparseSession={handleReparseSession}
      onSwipeTurnVariant={handleSwipeTurnVariant}
      onBranchFromMessage={handleBranchFromMessage}
      onPinMessageToBible={handlePinMessageToBible}
      onSelectDecisionOption={handleSelectDecisionOption}
      onPinDecisionToBible={handlePinDecisionToBible}
      onAcceptProposal={(msgId, propId, overrideContent, customSummary) =>
        applyProposalsByIds(
          msgId,
          [propId],
          typeof overrideContent === 'string'
            ? { [propId]: { content: overrideContent, summary: customSummary } }
            : undefined
        )
      }
      onRejectProposal={handleRejectProposal}
      onAcceptAllProposals={handleAcceptAllProposals}
      onNewChatSession={handleNewChatSession}
      onSelectChatSession={handleSelectChatSession}
      onDeleteChatSession={handleDeleteChatSession}
      onEditTeam={() => {
        setEditingTeam(activeTeam);
        setIsTeamModalOpen(true);
      }}
      inputFocusTrigger={chatFocusCounter}
    />
  );

  const workbenchElement = (
    <ArtifactWorkbench
      files={sessionVisibleFiles}
      otherChatFiles={otherChatFiles}
      activeSessionId={activeSession.id}
      activeSessionTitle={activeSession.title}
      activeFileId={activeSessionFileId}
      contextFileIds={activeSessionContextFileIds}
      totalContextTokens={tokenBreakdown.totalTokens}
      viewMode={workbenchViewMode}
      teamName={activeTeam.name}
      defaultFileScope={defaultFileScope}
      onChangeViewMode={setWorkbenchViewMode}
      onSelectFile={handleSelectFile}
      onCreateFile={(fname, scope = defaultFileScope) =>
        handleCreateFile(fname, undefined, scope)
      }
      onDeleteFile={handleDeleteFile}
      onClearAllFiles={handleClearAllFiles}
      onUploadFile={(file, scope = defaultFileScope) => handleUploadFile(file, false, scope)}
      onUpdateFileContent={handleUpdateFileContent}
      onSaveManualVersion={handleSaveManualVersion}
      onRollbackVersion={handleRollbackVersion}
      onChangeFileScope={handleChangeFileScope}
      onCopyFileToCurrentChat={handleCopyFileToCurrentChat}
      onSendSelectionToChat={handleSendSelectionToChat}
      onToggleContextFile={handleToggleContextFile}
      onSetAllContextFiles={handleSetAllContextFiles}
      onChangeFileAiReadMode={handleChangeFileAiReadMode}
      onOpenRegexTester={() => setIsRegexTesterOpen(true)}
      onOpenCardStudio={() => setIsCardStudioOpen(true)}
      onOpenGitHubStudio={() => setIsGitHubStudioOpen(true)}
      onOpenImageToNotes={(mode = 'vision-ai') => handleOpenImageToNotes({ mode })}
    />
  );

  const totalFilesCount = useMemo(
    () => Object.values(workspaces).reduce((sum, ws) => sum + (ws.files?.length || 0), 0),
    [workspaces]
  );

  const homeHubElement = (
    <HomeHubView
      teams={teams}
      workspaces={workspaces}
      activeTeamId={activeTeam.id}
      layoutStyle={uiPrefs.layoutStyle || 'clean'}
      ornateTheme={uiPrefs.ornateTheme || 'celestial-atelier'}
      onSelectOrnateTheme={(nextTheme) =>
        setUiPrefs((prev) => ({ ...prev, layoutStyle: 'ornate', ornateTheme: nextTheme }))
      }
      onToggleLayoutStyle={(nextStyle) =>
        setUiPrefs((prev) => ({ ...prev, layoutStyle: nextStyle }))
      }
      onResumeSession={handleResumeSessionFromHome}
      onOpenFile={handleOpenFileFromHome}
      onLaunchTemplate={handleLaunchStarterTemplate}
      onOpenCardStudio={() => setIsCardStudioOpen(true)}
      onOpenRegexTester={() => setIsRegexTesterOpen(true)}
      onOpenPlaytest={() => setIsPlaytestModalOpen(true)}
      onOpenBundleShare={() => setIsBundleModalOpen(true)}
      onOpenAppearanceSettings={() =>
        setStudioSettingsModal({ open: true, tab: 'appearance' })
      }
      onEnterWorkspace={() => {
        setIsHomeHubOpen(false);
        if (!isDesktop) setMobilePane('chat');
      }}
    />
  );

  const activeWorkbenchFile = useMemo(
    () => sessionVisibleFiles.find((f) => f.id === activeSessionFileId) || sessionVisibleFiles[0] || null,
    [sessionVisibleFiles, activeSessionFileId]
  );

  return (
    <div
      ref={containerRef}
      className="studio-shell-root relative flex flex-col lg:flex-row h-[100dvh] w-full overflow-hidden bg-[#0B1120] text-slate-100"
    >
      <StudioDecorBackdrop
        layoutStyle={uiPrefs.layoutStyle || 'clean'}
        ornateTheme={uiPrefs.ornateTheme || 'celestial-atelier'}
      />

      {splashVisible && (
        <StudioSplashScreen
          key={splashPreviewKey}
          mode={uiPrefs.splashMode === 'off' ? 'fast' : uiPrefs.splashMode || 'full'}
          themeId={uiPrefs.theme}
          layoutStyle={uiPrefs.layoutStyle || 'clean'}
          ornateTheme={uiPrefs.ornateTheme || 'celestial-atelier'}
          idbReady={idbReady}
          teamsCount={teams.length}
          filesCount={totalFilesCount}
          onFinish={() => setSplashVisible(false)}
        />
      )}

      <OfflineIndicator />
      <PWAUpdateToast />

      {isDesktop ? (
        <>
          <div style={{ width: `${leftWidth}px` }} className="relative z-10 h-full shrink-0">
            {sidebarElement}
          </div>

          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="ปรับขนาดแถบซ้าย"
            onMouseDown={() => startDrag('left')}
            className="relative z-10 w-1 shrink-0 cursor-col-resize bg-transparent hover:bg-sky-500/50 active:bg-sky-400 transition-colors"
          />

          {isHomeHubOpen ? (
            <div className="relative z-10 flex-1 min-w-0 h-full overflow-hidden">
              {homeHubElement}
            </div>
          ) : (
            <>
              <div className="relative z-10 flex-1 min-w-[320px] h-full overflow-hidden">
                {chatElement}
              </div>

              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="ปรับขนาดแถบขวา"
                onMouseDown={() => startDrag('right')}
                className="relative z-10 w-1 shrink-0 cursor-col-resize bg-transparent hover:bg-sky-500/50 active:bg-sky-400 transition-colors"
              />

              <div style={{ width: `${rightWidth}px` }} className="relative z-10 h-full shrink-0">
                {isPlaytestModalOpen && isPlaytestDocked ? (
              <PlaytestModal
                isOpen={true}
                docked={true}
                onToggleDock={() => setIsPlaytestDocked(false)}
                onClose={() => {
                  setIsPlaytestModalOpen(false);
                  setIsPlaytestDocked(false);
                }}
                teamName={activeTeam.name}
                sessionTitle={activeSession.title}
                sessionId={activeSession.id}
                teamId={activeTeam.id}
                visibleFiles={sessionVisibleFiles}
                bibleItems={activeWorkspace.bible || []}
                activePreset={
                  (apiSettings.presets || []).find((p) => p.id === apiSettings.activePresetId) ||
                  (apiSettings.presets || [])[0] || {
                    id: 'default-playtest',
                    name: 'Default',
                    provider: apiSettings.provider,
                    baseUrl: apiSettings.baseUrl,
                    apiKey: apiSettings.apiKey,
                    selectedModel: apiSettings.selectedModel,
                    syncedModels: apiSettings.syncedModels,
                    directBrowserStream: apiSettings.directBrowserStream,
                    reasoningEffort: apiSettings.reasoningEffort,
                  }
                }
                fallbackPreset={
                  apiSettings.fallbackPresetId
                    ? (apiSettings.presets || []).find(
                        (p) => p.id === apiSettings.fallbackPresetId
                      )
                    : undefined
                }
                onUsageRecord={handleRecordUsage}
                onSendReportToTeam={(reportPrompt) => {
                  executeTeamTurn({ userText: reportPrompt });
                }}
              />
            ) : (
                workbenchElement
              )}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="relative z-10 flex-1 min-h-0 w-full overflow-hidden">
            {mobilePane === 'teams' && sidebarElement}
            {mobilePane === 'chat' && (isHomeHubOpen ? homeHubElement : chatElement)}
            {mobilePane === 'workbench' && workbenchElement}
          </div>

          <nav
            aria-label="เมนูหลักบนมือถือ"
            className={`relative z-20 grid grid-cols-4 h-14 shrink-0 border-t border-slate-800/80 bg-[#0B1120]/95 backdrop-blur-md ${
              uiPrefs.layoutStyle === 'ornate' ? 'ornate-floating-dock' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => setMobilePane('teams')}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
                mobilePane === 'teams'
                  ? 'text-sky-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mobilePane === 'teams' && (
                <span aria-hidden="true" className="absolute top-0 h-0.5 w-7 rounded-full bg-sky-400" />
              )}
              <Users className="h-[19px] w-[19px]" />
              <span>ทีม</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsHomeHubOpen(false);
                setMobilePane('chat');
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
                mobilePane === 'chat'
                  ? 'text-sky-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mobilePane === 'chat' && (
                <span aria-hidden="true" className="absolute top-0 h-0.5 w-7 rounded-full bg-sky-400" />
              )}
              <MessageSquare className="h-[19px] w-[19px]" />
              <span>แชท</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsHomeHubOpen(false);
                setMobilePane('workbench');
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
                mobilePane === 'workbench'
                  ? 'text-sky-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mobilePane === 'workbench' && (
                <span aria-hidden="true" className="absolute top-0 h-0.5 w-7 rounded-full bg-sky-400" />
              )}
              <span className="relative">
                <FileCode2 className="h-[19px] w-[19px]" />
                {sessionVisibleFiles.length > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[14px] px-0.5 text-center font-mono text-[9.5px] font-semibold leading-[14px] text-sky-300 tabular-nums">
                    {sessionVisibleFiles.length}
                  </span>
                )}
              </span>
              <span>ไฟล์</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setStudioSettingsModal({
                  open: true,
                  tab: !isBackendConfigured ? 'ai' : 'appearance',
                })
              }
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
                studioSettingsModal.open
                  ? 'text-sky-400'
                  : !isBackendConfigured
                  ? 'text-amber-400'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <span className="relative">
                <Settings className="h-[19px] w-[19px]" />
                {hasUnreadUpdate && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-1 h-1.5 w-1.5 rounded-full bg-sky-400 ring-2 ring-[#0B1120]"
                  />
                )}
              </span>
              <span>ตั้งค่า</span>
            </button>
          </nav>
        </>
      )}

      {/* Modals */}
      <ApiSettingsModal
        isOpen={isApiModalOpen}
        settings={apiSettings}
        serverKeyConfigured={serverKeyConfigured}
        onSave={setApiSettings}
        onClose={() => setIsApiModalOpen(false)}
      />

      <TeamEditorModal
        isOpen={isTeamModalOpen}
        editingTeam={editingTeam}
        availableModels={apiSettings.syncedModels}
        defaultModel={apiSettings.selectedModel}
        onSaveTeam={handleSaveTeam}
        onDeleteTeam={handleDeleteTeam}
        onResetDefaults={handleResetDefaultTeams}
        canDelete={teams.length > 1}
        onClose={() => setIsTeamModalOpen(false)}
      />

      <ProjectBibleModal
        isOpen={isBibleModalOpen}
        teamName={activeTeam.name}
        items={activeWorkspace.bible || []}
        onAddItem={handleAddBibleItem}
        onUpdateItem={handleUpdateBibleItem}
        onDeleteItem={handleDeleteBibleItem}
        onClose={() => setIsBibleModalOpen(false)}
      />

      <SkillsModal
        isOpen={isSkillsModalOpen}
        skills={skills}
        activeSkillIds={activeSkillIds}
        activeSessionTitle={activeSession.title}
        skillPresets={skillPresets}
        onToggleSkill={handleToggleSkill}
        onApplySkillPreset={handleApplySkillPreset}
        onSaveSkillPreset={handleSaveSkillPreset}
        onDeleteSkillPreset={handleDeleteSkillPreset}
        onSaveSkill={handleSaveSkill}
        onDeleteSkill={handleDeleteSkill}
        onImportSkills={handleImportSkills}
        onClose={() => setIsSkillsModalOpen(false)}
      />

      <ExternalBridgeModal
        key={bridgeModalState.open ? `bridge-open-${activeSession.id}` : 'bridge-closed'}
        isOpen={bridgeModalState.open}
        team={activeTeam}
        history={activeSession.messages}
        files={selectedContextFiles}
        bible={activeWorkspace.bible || []}
        activeSkills={skills.filter((s) => activeSkillIds.includes(s.id))}
        workshopPhase={activeWorkspace.workshopPhase || 'free'}
        fileIntentMode={fileIntentMode}
        compactedMemory={activeSession.compactedMemory}
        compactedUpToCount={activeSession.compactedUpToCount}
        initialPrompt={bridgeModalState.draftPrompt}
        onImportReply={handleImportBridgeReply}
        onClose={() => setBridgeModalState({ open: false, draftPrompt: '' })}
      />

      <PlaytestModal
        isOpen={isPlaytestModalOpen && !(isDesktop && isPlaytestDocked)}
        docked={false}
        onToggleDock={isDesktop ? () => setIsPlaytestDocked(true) : undefined}
        onClose={() => setIsPlaytestModalOpen(false)}
        teamName={activeTeam.name}
        sessionTitle={activeSession.title}
        sessionId={activeSession.id}
        teamId={activeTeam.id}
        visibleFiles={sessionVisibleFiles}
        bibleItems={activeWorkspace.bible || []}
        activePreset={
          (apiSettings.presets || []).find((p) => p.id === apiSettings.activePresetId) ||
          (apiSettings.presets || [])[0] || {
            id: 'default-playtest',
            name: 'Default',
            provider: apiSettings.provider,
            baseUrl: apiSettings.baseUrl,
            apiKey: apiSettings.apiKey,
            selectedModel: apiSettings.selectedModel,
            syncedModels: apiSettings.syncedModels,
            directBrowserStream: apiSettings.directBrowserStream,
            reasoningEffort: apiSettings.reasoningEffort,
          }
        }
        fallbackPreset={
          apiSettings.fallbackPresetId
            ? (apiSettings.presets || []).find((p) => p.id === apiSettings.fallbackPresetId)
            : undefined
        }
        onUsageRecord={handleRecordUsage}
        onSendReportToTeam={(reportPrompt) => {
          setMobilePane('chat');
          executeTeamTurn({ userText: reportPrompt });
        }}
      />

      <BibleConflictModal
        isOpen={Boolean(pendingBibleConflicts && pendingBibleConflicts.items.length > 0)}
        conflicts={pendingBibleConflicts?.items || []}
        onResolveOne={handleResolveBibleConflict}
        onResolveAll={handleResolveAllBibleConflicts}
        onClose={() => setPendingBibleConflicts(null)}
      />

      <UsageStatsModal
        isOpen={isUsageModalOpen}
        records={usageRecords}
        presets={apiSettings.presets || []}
        activeSessionId={activeSession.id}
        activeSessionTitle={activeSession.title}
        onOpenApiSettings={() => setIsApiModalOpen(true)}
        onClear={() => setUsageRecords([])}
        onClose={() => setIsUsageModalOpen(false)}
      />

      <StudioSettingsModal
        isOpen={studioSettingsModal.open}
        initialTab={studioSettingsModal.tab}
        teamName={activeTeam.name}
        uiPrefs={uiPrefs}
        apiSettings={apiSettings}
        serverKeyConfigured={serverKeyConfigured}
        engineMode={engineMode}
        fileIntentMode={fileIntentMode}
        storageStats={storageStats}
        hasUnreadUpdate={hasUnreadUpdate}
        onUpdateUiPrefs={(patch) => setUiPrefs((prev) => ({ ...prev, ...patch }))}
        onSelectApiPreset={handleSelectApiPreset}
        onChangeReasoningEffort={handleChangeReasoningEffort}
        onChangeEngineMode={setEngineMode}
        onChangeFileIntentMode={setFileIntentMode}
        onOpenUsageStats={() => setIsUsageModalOpen(true)}
        onOpenApiSettings={() => setIsApiModalOpen(true)}
        onOpenBackupModal={() => setIsBackupModalOpen(true)}
        onOpenBundleShare={() => setIsBundleModalOpen(true)}
        onOpenSkillsModal={() => setIsSkillsModalOpen(true)}
        onOpenBible={() => setIsBibleModalOpen(true)}
        onOpenPlaytest={() => setIsPlaytestModalOpen(true)}
        onOpenExternalBridge={() => setBridgeModalState({ open: true, draftPrompt: '' })}
        onEditTeam={() => {
          setEditingTeam(activeTeam);
          setIsTeamModalOpen(true);
        }}
        onOpenUpdateLog={handleOpenUpdateLog}
        onOpenHandbook={(topic) => setHandbookState({ open: true, topic })}
        onPreviewSplash={() => {
          setSplashPreviewKey((k) => k + 1);
          setSplashVisible(true);
        }}
        onClose={() => setStudioSettingsModal((prev) => ({ ...prev, open: false }))}
      />

      <UpdateLogModal
        isOpen={isUpdateLogOpen}
        testedQaIds={testedQaIds}
        onToggleQaItem={handleToggleQaItem}
        onResetQaProgress={handleResetQaProgress}
        onNavigateAction={handleNavigateUpdateAction}
        onClose={() => setIsUpdateLogOpen(false)}
      />

      <PipelineBuilderModal
        isOpen={isPipelineBuilderOpen}
        customPresets={customPipelinePresets}
        teamMembers={activeTeam.members}
        skills={skills}
        onSavePresets={handleSaveCustomPipelines}
        onRunPreset={handleStartPipeline}
        onClose={() => setIsPipelineBuilderOpen(false)}
      />

      <MeetingMinutesModal
        isOpen={minutesModalOpen}
        isLoading={minutesLoading}
        error={minutesError}
        minutes={minutesData}
        onRegenerate={handleRunMeetingMinutes}
        onPinItemToBible={handlePinMinutesItemToBible}
        onClose={() => setMinutesModalOpen(false)}
      />

      <ChatExportModal
        isOpen={isExportModalOpen}
        teamName={activeTeam.name}
        session={activeSession}
        bible={activeWorkspace.bible || []}
        files={activeWorkspace.files}
        onClose={() => setIsExportModalOpen(false)}
      />

      <BackupModal
        isOpen={isBackupModalOpen}
        teams={teams}
        workspaces={workspaces}
        activeTeamId={activeTeam.id}
        skills={skills}
        uiPrefs={uiPrefs}
        apiSettings={apiSettings}
        usageRecords={usageRecords}
        onApplyImport={handleApplyBackupImport}
        onClose={() => setIsBackupModalOpen(false)}
      />

      <StudioBundleModal
        isOpen={isBundleModalOpen}
        teams={teams}
        activeTeamId={activeTeam.id}
        allPipelines={allPipelinePresets}
        customPipelines={customPipelinePresets}
        skills={skills}
        skillPresets={skillPresets}
        onApplyImportedBundle={handleApplyImportedBundle}
        onClose={() => setIsBundleModalOpen(false)}
      />

      <SillyTavernCardModal
        isOpen={isCardStudioOpen}
        workbenchFiles={sessionVisibleFiles}
        onSaveCardToWorkbench={(filename, jsonContent) => {
          handleSaveGeneratedStudioFile(filename, jsonContent);
        }}
        onSendCardToTeam={(promptText) => {
          setIsHomeHubOpen(false);
          if (!isDesktop) setMobilePane('chat');
          executeTeamTurn({ userText: promptText });
        }}
        onOpenPlaytest={() => setIsPlaytestModalOpen(true)}
        onClose={() => setIsCardStudioOpen(false)}
      />

      <RegexTesterModal
        isOpen={isRegexTesterOpen}
        activeFile={activeWorkbenchFile}
        onSaveRegexToWorkbench={(filename, content) => {
          handleSaveGeneratedStudioFile(filename, content);
        }}
        onClose={() => setIsRegexTesterOpen(false)}
      />

      <GitHubStudioModal
        isOpen={isGitHubStudioOpen}
        teamId={activeTeam.id}
        teamName={activeTeam.name}
        workbenchFiles={sessionVisibleFiles}
        defaultFileScope={defaultFileScope}
        onImportFiles={handleImportFilesFromGitHub}
        onSendPromptToTeam={(promptText) => {
          setIsHomeHubOpen(false);
          if (!isDesktop) setMobilePane('chat');
          executeTeamTurn({ userText: promptText });
        }}
        onClose={() => setIsGitHubStudioOpen(false)}
      />

      <ImageToNotesModal
        isOpen={imageNotesModal.open}
        initialMode={imageNotesModal.mode}
        triggerReason={imageNotesModal.triggerReason}
        imageFiles={sessionVisibleFiles.filter((f) => isBinaryImageProjectFile(f))}
        activeContextIds={activeSessionContextFileIds}
        apiConfig={{
          provider: apiSettings.provider,
          baseUrl: apiSettings.baseUrl,
          apiKey: apiSettings.apiKey,
          model: apiSettings.selectedModel,
          presetName: activeApiPreset?.name || 'Primary',
          fallbackPreset: fallbackApiPreset,
          directBrowserStream: apiSettings.directBrowserStream,
          reasoningEffort: apiSettings.reasoningEffort,
        }}
        sessionId={activeSession.id}
        teamId={activeTeam.id}
        canRetryLastPrompt={activeSession.messages.some((m) => m.senderType === 'user')}
        onUsageRecord={handleRecordUsage}
        onSaveNoteFile={handleSaveImageNoteFile}
        onClose={() =>
          setImageNotesModal((prev) => ({
            ...prev,
            open: false,
            triggerReason: null,
            retryMessageId: null,
          }))
        }
      />

      <HandbookModal
        isOpen={handbookState.open}
        initialTopic={handbookState.topic}
        onClose={() => setHandbookState({ open: false })}
        onQuickAction={(action) => {
          if (action === 'skills') setIsSkillsModalOpen(true);
          else if (action === 'api') setIsApiModalOpen(true);
          else if (action === 'backup') setIsBackupModalOpen(true);
          else if (action === 'bible') setIsBibleModalOpen(true);
          else if (action === 'export') setIsExportModalOpen(true);
          else if (action === 'usage') setIsUsageModalOpen(true);
          else if (action === 'bridge') setBridgeModalState({ open: true, draftPrompt: '' });
        }}
      />

      {/* In-App Completion Notification Banner (ensures users never miss finished turns on mobile/desktop) */}
      {completionToast && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-500/45 bg-[#0F172A]/95 px-3.5 py-2.5 text-xs text-slate-100 shadow-2xl backdrop-blur-md max-w-[92vw] sm:max-w-md animate-message-enter">
          <BellRing className="h-4 w-4 text-emerald-400 shrink-0" />
          <button
            type="button"
            onClick={() => {
              setActiveTeamId(completionToast.teamId);
              updateWorkspace(completionToast.teamId, (ws) => ({
                ...ws,
                activeSessionId: completionToast.sessionId,
              }));
              setMobilePane('chat');
              setCompletionToast(null);
            }}
            className="min-w-0 flex-1 text-left"
          >
            <div className="font-semibold text-emerald-200 truncate">{completionToast.title}</div>
            <div className="text-[11px] text-slate-300 truncate">{completionToast.body}</div>
          </button>
          <button
            type="button"
            onClick={() => setCompletionToast(null)}
            aria-label="ปิดป้ายแจ้งเตือน"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 shrink-0"
          >
            ✕
          </button>
        </div>
      )}

      {/* Zero-Token Re-parse / Action Feedback Toast with Undo */}
      {reparseToast && (
        <div className="fixed bottom-16 lg:bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-500/40 bg-[#0F172A]/95 px-3.5 py-2 text-xs text-slate-100 shadow-2xl backdrop-blur-md max-w-[92vw]">
          <span className="text-emerald-200 truncate">{reparseToast.message}</span>
          {reparseToast.undo && (
            <button
              type="button"
              onClick={reparseToast.undo}
              className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-slate-700 shrink-0"
            >
              เลิกทำ (Undo)
            </button>
          )}
          <button
            type="button"
            onClick={() => setReparseToast(null)}
            aria-label="ปิดการแจ้งเตือน"
            className="text-slate-400 hover:text-slate-200 shrink-0"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
