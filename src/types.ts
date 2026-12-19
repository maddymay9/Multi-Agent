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

export interface FileVersion {
  version: number;
  content: string;
  timestamp: number;
  summary: string;
  author: string;
}

export interface ProjectFile {
  id: string;
  filename: string;
  content: string;
  versions: FileVersion[];
  updatedAt: number;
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
}

export interface ChatMessage {
  id: string;
  senderType: 'user' | 'agent' | 'system';
  speaker: string;
  role?: string;
  color?: AgentColor;
  content: string;
  timestamp: number;
  turnGroupId?: string;
  modelUsed?: string;
  snippetRef?: SelectionSnippet;
  fileOps?: AppliedFileOp[];
  proposals?: PendingFileProposal[];
  decisions?: DecisionCardData[];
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

export interface ApiSettings {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  selectedModel: string;
  syncedModels: GeminiModelInfo[];
  lastTestedAt?: number;
  lastTestStatus?: 'ok' | 'error';
  lastTestLatencyMs?: number;
  lastTestMessage?: string;
}

export type WorkbenchViewMode = 'code' | 'preview' | 'diff';

export interface WorkspaceBackupPayload {
  schemaVersion: 2;
  exportedAt: number;
  teams: TeamPreset[];
  workspaces: Record<string, TeamWorkspace>;
  activeTeamId: string;
}
