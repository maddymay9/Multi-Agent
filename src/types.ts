export type AgentColor =
  | 'sky'
  | 'blue'
  | 'indigo'
  | 'violet'
  | 'purple'
  | 'fuchsia'
  | 'pink'
  | 'rose'
  | 'red'
  | 'orange'
  | 'amber'
  | 'yellow'
  | 'lime'
  | 'emerald'
  | 'teal'
  | 'cyan'
  | `#${string}`;

export interface AgentMember {
  id: string;
  name: string;
  role: string;
  color: AgentColor;
  systemPrompt: string;
  muted: boolean;
  /** Optional model override per character (blank = use studio default) */
  modelOverride?: string;
  /** Optional sampling temperature per character (0.0 - 2.0) */
  temperature?: number;
}

export interface TeamPreset {
  id: string;
  name: string;
  description: string;
  isBuiltIn?: boolean;
  members: AgentMember[];
}

export type EngineMode = 'xml-stream' | 'roundtable';
export type FileIntentMode = 'auto' | 'chat-only' | 'auto-apply';
export type WorkshopPhase = 'free' | 'brainstorm' | 'critique' | 'blueprint' | 'production';

export interface AutoDebateState {
  active: boolean;
  paused: boolean;
  currentRound: number;
  totalRounds: number;
}

export type BuiltInPipelinePresetId = 'build-polish' | 'full-workshop' | 'ui-craft';
export type PipelinePresetId = BuiltInPipelinePresetId | (string & {});

export type PipelineStageStatus =
  | 'pending'
  | 'running'
  | 'waiting_approval'
  | 'done'
  | 'skipped';

export interface PipelineStage {
  id: string;
  label: string;
  shortLabel: string;
  phase: WorkshopPhase;
  directive: string;
  status: PipelineStageStatus;
  /** Optional assigned lead agent member ID / name who holds the baton in this stage */
  ownerMemberId?: string;
  ownerName?: string;
  /** Optional skill IDs temporarily enabled for this stage */
  skillIds?: string[];
}

export interface CustomPipelinePreset {
  id: string;
  name: string;
  description: string;
  isBuiltIn?: boolean;
  defaultPauseAfterEachStage?: boolean;
  stages: Array<Omit<PipelineStage, 'status'>>;
}

export interface AutonomousPipelineState {
  active: boolean;
  paused: boolean;
  presetId: PipelinePresetId;
  presetName?: string;
  goal: string;
  pauseAfterEachStage: boolean;
  currentStageIndex: number;
  stages: PipelineStage[];
}

export type StudioThemeId = 'midnight' | 'paper' | 'nord' | 'tokyo' | 'espresso' | 'forest';

export type StudioLayoutStyle = 'clean' | 'ornate';

export type StudioOrnateThemeId =
  | 'celestial-atelier'
  | 'botanical-noir'
  | 'kyoto-sakura'
  | 'porcelain-gilded';

export type SplashMode = 'full' | 'fast' | 'off';

export type NotificationToneId =
  | 'soft-chime'
  | 'studio-bell'
  | 'crystal-chord'
  | 'arcade-ping'
  | 'zen-gong';

export interface NotificationEventPrefs {
  teamReply: boolean;
  fileUpdate: boolean;
  autoDebateDone: boolean;
  meetingMinutes: boolean;
}

export interface UiPreferences {
  theme: StudioThemeId;
  /** Visual layout style: 'clean' (lightweight minimal IDE) vs 'ornate' (rich decorative SVG studio) */
  layoutStyle?: StudioLayoutStyle;
  /** Active ornate theme when layoutStyle === 'ornate' */
  ornateTheme?: StudioOrnateThemeId;
  /** Boot splash screen behavior: 'full' (~1s), 'fast' (~0.45s), or 'off' */
  splashMode?: SplashMode;
  /** Show Home Hub / Continue Working dashboard when opening the app */
  showHomeOnLaunch?: boolean;
  fontSize: 'sm' | 'md' | 'lg';
  density: 'compact' | 'cozy';
  zenMode: boolean;
  foldLongMessages: boolean;
  showMessageLedger?: boolean;
  notifyOnComplete?: boolean;
  notifySound?: boolean;
  notifyTone?: NotificationToneId;
  notifyVolume?: number;
  notifySoundWhenFocused?: boolean;
  notifyBannerWhenFocused?: boolean;
  notifyEvents?: NotificationEventPrefs;
  /** Optional custom tone override per notification event */
  notifyEventTones?: Partial<Record<keyof NotificationEventPrefs, NotificationToneId>>;
  // Studio Control Center persisted defaults
  defaultVoiceLang?: 'th-TH' | 'en-US';
  defaultPodcastSpeed?: number;
  defaultPodcastAutoRead?: boolean;
  defaultFileScope?: 'chat' | 'shared';
  defaultEngineMode?: EngineMode;
  defaultFileIntentMode?: FileIntentMode;
  /** Auto-Memory Compaction settings */
  autoCompactMemory?: boolean;
  autoCompactThreshold?: number;
  autoCompactSyncBible?: boolean;
}

export interface WebSourceCitation {
  url: string;
  title?: string;
}

export interface ReplyQuoteRef {
  messageId: string;
  speaker: string;
  role?: string;
  color?: AgentColor;
  excerpt: string;
  isSelection?: boolean;
}

export type SkillCategory = 'research' | 'analysis' | 'writing' | 'engineering' | 'custom';

export interface SkillItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  promptDirective: string;
  category: SkillCategory;
  isBuiltIn?: boolean;
  /** When true, activates real Google Search Grounding on Official Gemini */
  enableGoogleSearch?: boolean;
  /** When true, instructs AI to auto-save/update key facts into Project Bible via <bible_upsert> */
  enableAutoBible?: boolean;
}

export interface SkillPreset {
  id: string;
  name: string;
  description?: string;
  skillIds: string[];
  isBuiltIn?: boolean;
}

export interface FileVersion {
  version: number;
  content: string;
  timestamp: number;
  summary: string;
  author: string;
}

export interface MultimodalAttachment {
  filename: string;
  mimeType: string;
  base64Data: string;
}

export type FileAiReadMode = 'auto' | 'full' | 'outline';

export interface ProjectFile {
  id: string;
  filename: string;
  content: string;
  versions: FileVersion[];
  updatedAt: number;
  /**
   * File scope:
   * - `string` = scoped exclusively to that ChatSession ID (ไฟล์เฉพาะแชทนั้น)
   * - `null` or `undefined` = shared team-wide file (ไฟล์กลางทีม ใช้ร่วมกันทุกแชทในทีม)
   */
  sessionId?: string | null;
  /** Per-file AI read policy: 'auto' (outline if large), 'full' (force full read), 'outline' (outline-only to save tokens) */
  aiReadMode?: FileAiReadMode;
  /** Present for binary attachments such as uploaded PNG/JPG/WEBP images and PDFs */
  mimeType?: string;
  /** Base64 Data URL persisted in IndexedDB for native preview & Multimodal AI vision */
  binaryDataUrl?: string;
  binarySize?: number;
  imageWidth?: number;
  imageHeight?: number;
  pageCount?: number;
  previewThumbnailUrl?: string;
}

export interface PatchItem {
  target: string;
  replacement: string;
}

export interface AIFileOperation {
  mode?: 'propose' | 'apply';
  action: 'create' | 'overwrite' | 'patch';
  filename: string;
  summary: string;
  content?: string;
  patches?: PatchItem[];
}

export interface DecisionVote {
  speaker: string;
  reason: string;
}

export interface DecisionOption {
  id: string;
  label: string;
  pros: string[];
  cons: string[];
  risk?: string;
  votes: DecisionVote[];
}

export interface DecisionCardData {
  id: string;
  title: string;
  summary?: string;
  options: DecisionOption[];
  chosenOptionId?: string;
}

export interface PendingFileProposal {
  id: string;
  filename: string;
  action: 'create' | 'overwrite' | 'patch';
  summary: string;
  content?: string;
  patches?: PatchItem[];
  author: string;
  status: 'pending' | 'accepted' | 'rejected';
  appliedFileId?: string;
  appliedVersion?: number;
  failures?: PatchFailure[];
}

export interface AIMessageItem {
  speaker: string;
  role: string;
  content: string;
}

export interface AIStructuredResponse {
  messages: AIMessageItem[];
  file_operations: AIFileOperation[];
  decisions: DecisionCardData[];
}

export interface PatchFailure {
  filename: string;
  summary: string;
  target: string;
  replacement: string;
  reason: string;
}

export interface AppliedFileOp {
  fileId?: string;
  filename: string;
  action: 'create' | 'overwrite' | 'patch';
  summary: string;
  version: number;
  status: 'applied' | 'partial' | 'failed';
  failures: PatchFailure[];
}

export interface SelectionSnippet {
  filename: string;
  startLine: number;
  endLine: number;
  text: string;
  /** Optional CSS selector when picked visually from Live UI Preview */
  uiSelector?: string;
}

export interface PickedElementComputedStyle {
  color: string;
  backgroundColor: string;
  fontSizePx: number;
  paddingPx: number;
  borderRadiusPx: number;
  fontWeight: string;
}

export interface PickedUIElement {
  tagName: string;
  selector: string;
  id?: string;
  className?: string;
  textPreview: string;
  outerHtml: string;
  width: number;
  height: number;
  computedStyle?: PickedElementComputedStyle;
}

export type AgentActivityKind =
  | 'read_file'
  | 'search_file'
  | 'create_file'
  | 'edit_file'
  | 'bible_update'
  | 'web_search'
  | 'handoff'
  | 'stage';

export interface AgentActivityStep {
  id: string;
  kind: AgentActivityKind;
  label: string;
  detail?: string;
  filename?: string;
  lineRange?: string;
  actor?: string;
  targetActor?: string;
  status?: 'done' | 'running' | 'failed';
}

export interface AgentSubBatchItem {
  id: string;
  title: string;
  owner?: string;
  status: 'done' | 'running' | 'pending';
  note?: string;
}

export interface AgentWorkReport {
  currentOwner?: string;
  currentTask?: string;
  nextOwner?: string;
  nextTask?: string;
  batches?: AgentSubBatchItem[];
}

export interface AIBibleUpsert {
  category: BibleCategory;
  title: string;
  content: string;
}

export interface AppliedBibleUpdate {
  id: string;
  title: string;
  category: BibleCategory;
  isUpdate: boolean;
}

export interface BibleConflictItem {
  id: string;
  existingItem: ProjectBibleItem;
  incoming: AIBibleUpsert;
  reason: string;
  severity: 'high' | 'medium';
}

export interface MessageMetrics {
  latencyMs: number;
  firstTokenMs?: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  isExact: boolean;
  presetName?: string;
  usedFallback?: boolean;
  usedDirectStream?: boolean;
  notice?: string;
  truncated?: boolean;
  finishReason?: string;
  truncationReason?: 'timeout' | 'max_tokens' | 'unknown';
}

export interface ChatAttachmentMeta {
  fileId: string;
  filename: string;
  kind: 'image' | 'pdf' | 'file';
  mimeType?: string;
  binarySize?: number;
  imageWidth?: number;
  imageHeight?: number;
  pageCount?: number;
  scope?: 'chat' | 'shared';
  source?: 'upload' | 'paste' | 'drop';
}

export interface ChatMessage {
  id: string;
  senderType: 'user' | 'agent' | 'system';
  speaker: string;
  role?: string;
  color?: AgentColor;
  content: string;
  /** Optional collapsible reasoning / thoughts streamed from thinking models */
  thoughts?: string;
  timestamp: number;
  turnGroupId?: string;
  modelUsed?: string;
  metrics?: MessageMetrics;
  snippetRef?: SelectionSnippet;
  replyTo?: ReplyQuoteRef;
  usedSkillSlugs?: string[];
  sources?: WebSourceCitation[];
  fileOps?: AppliedFileOp[];
  proposals?: PendingFileProposal[];
  decisions?: DecisionCardData[];
  bibleUpdates?: AppliedBibleUpdate[];
  /** Compact media attachment metadata referencing a Workbench ProjectFile by fileId */
  attachmentMeta?: ChatAttachmentMeta;
  /** Claude-style collapsible tool/file/handoff activity log for this turn */
  activityLog?: AgentActivityStep[];
  /** Structured owner/handoff/sub-batch progress report */
  workReport?: AgentWorkReport;
  isError?: boolean;
  isStreaming?: boolean;
}

export interface TurnVariantGroup {
  variants: ChatMessage[][];
  activeIndex: number;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  parentSessionId?: string;
  branchedFromMessageId?: string;
  branchedFromPreview?: string;
  turnVariants?: Record<string, TurnVariantGroup>;
  /** Saved per-chat active skill IDs so switching chats restores each room's exact skills */
  activeSkillIds?: string[];
  /** Per-chat active open file tab in Artifact Workbench */
  activeFileId?: string | null;
  /** Per-chat selected AI context file IDs (null/undefined = all files visible in this chat) */
  contextFileIds?: string[] | null;
  /** Rolling compacted summary of older turns to cut input tokens & latency */
  compactedMemory?: string;
  compactedUpToCount?: number;
}

export type BibleCategory = 'core' | 'decision' | 'rule' | 'character' | 'note';

export interface ProjectBibleItem {
  id: string;
  title: string;
  content: string;
  category: BibleCategory;
  sourceSpeaker?: string;
  enabled: boolean;
  createdAt: number;
}

export interface MeetingMinutesItem {
  title: string;
  detail: string;
  owner?: string;
}

export interface MeetingMinutesData {
  id: string;
  createdAt: number;
  sessionTitle: string;
  teamName: string;
  overview: string;
  consensus: MeetingMinutesItem[];
  disagreements: MeetingMinutesItem[];
  risks: MeetingMinutesItem[];
  actionItems: MeetingMinutesItem[];
}

export interface TeamWorkspace {
  teamId: string;
  sessions: ChatSession[];
  activeSessionId: string;
  files: ProjectFile[];
  activeFileId: string | null;
  /** Persistent cross-chat & cross-branch Project Bible items */
  bible: ProjectBibleItem[];
  /** Null/undefined = include all files in context; array = explicit checked file IDs */
  contextFileIds?: string[] | null;
  workshopPhase: WorkshopPhase;
}

export interface GeminiModelInfo {
  id: string;
  displayName: string;
  description?: string;
}

export type BackendProvider = 'gemini' | 'openai-compatible';
export type ReasoningEffort = 'default' | 'off' | 'low' | 'medium' | 'high';

export interface ApiPreset {
  id: string;
  name: string;
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  selectedModel: string;
  syncedModels: GeminiModelInfo[];
  /** Bypass Vercel 60s serverless timeout by streaming directly from browser (falls back to /api on CORS) */
  directBrowserStream?: boolean;
  /** Reasoning / Thinking budget control to reduce TTFT on reasoning models */
  reasoningEffort?: ReasoningEffort;
  /** Custom pricing per 1,000,000 tokens in USD (undefined = use smart default; 0 = free/local CLI) */
  costPer1MInput?: number;
  costPer1MOutput?: number;
  lastTestedAt?: number;
  lastTestStatus?: 'ok' | 'error';
  lastTestLatencyMs?: number;
  lastTestMessage?: string;
}

export interface ApiSettings {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  selectedModel: string;
  syncedModels: GeminiModelInfo[];
  directBrowserStream?: boolean;
  reasoningEffort?: ReasoningEffort;
  lastTestedAt?: number;
  lastTestStatus?: 'ok' | 'error';
  lastTestLatencyMs?: number;
  lastTestMessage?: string;
  /** Saved switchable API cartridges */
  presets?: ApiPreset[];
  activePresetId?: string;
  /** Optional fallback preset ID when primary call fails with 429/502/503/timeout */
  fallbackPresetId?: string;
}

export interface ApiUsageRecord {
  id: string;
  timestamp: number;
  presetId?: string;
  presetName: string;
  provider: BackendProvider;
  model: string;
  latencyMs: number;
  firstTokenMs?: number;
  estInputTokens: number;
  estOutputTokens: number;
  isExactTokens?: boolean;
  estimatedCostUsd?: number;
  sessionId?: string;
  teamId?: string;
  status: 'ok' | 'error';
  usedFallback?: boolean;
}

export type WorkbenchViewMode = 'code' | 'preview' | 'diff' | 'gallery';

export interface WorkspaceBackupPayload {
  schemaVersion: 2 | 3;
  exportedAt: number;
  teams: TeamPreset[];
  workspaces: Record<string, TeamWorkspace>;
  activeTeamId: string;
  skills?: SkillItem[];
  uiPrefs?: UiPreferences;
  apiSettings?: ApiSettings;
  usageRecords?: ApiUsageRecord[];
}

export interface EncryptedBackupEnvelope {
  encrypted: true;
  algorithm: 'AES-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  exportedAt: number;
}
