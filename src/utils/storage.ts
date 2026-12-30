import {
  ApiPreset,
  ApiSettings,
  ApiUsageRecord,
  ChatMessage,
  CustomPipelinePreset,
  NotificationToneId,
  ReasoningEffort,
  SkillItem,
  SkillPreset,
  SplashMode,
  StudioLayoutStyle,
  StudioOrnateThemeId,
  StudioThemeId,
  TeamPreset,
  TeamWorkspace,
  UiPreferences,
  WorkshopPhase,
  WorkspaceBackupPayload,
} from '../types';
import { createInitialWorkspace, DEFAULT_TEAMS } from '../data/presets';
import { DEFAULT_FALLBACK_MODELS } from '../services/geminiService';
import { BUILTIN_SKILLS } from '../data/skills';

const STORAGE_KEYS = {
  API_SETTINGS: 'ma_studio_api_settings_v1',
  TEAMS: 'ma_studio_teams_v1',
  WORKSPACES: 'ma_studio_workspaces_v1',
  ACTIVE_TEAM_ID: 'ma_studio_active_team_v1',
  SKILLS: 'ma_studio_skills_v1',
  SKILL_PRESETS: 'ma_studio_skill_presets_v1',
  UI_PREFS: 'ma_studio_ui_prefs_v1',
  USAGE_RECORDS: 'ma_studio_usage_records_v1',
  CUSTOM_PIPELINES: 'ma_studio_custom_pipelines_v1',
};

export const BUILTIN_SKILL_PRESETS: SkillPreset[] = [
  {
    id: 'preset-ui-sprint',
    name: 'UI Sprint Pack',
    description: 'ออกแบบหน้าตา + พรีวิวสด + จดข้อสรุปลง Bible',
    skillIds: ['skill-ui-architect', 'skill-qa-guardrail', 'skill-bible-curator'],
    isBuiltIn: true,
  },
  {
    id: 'preset-deep-spec',
    name: 'Deep Spec & Bible',
    description: 'จับผิดระบบ + แผนภาพ Mermaid + อัปเดต Bible อัตโนมัติ',
    skillIds: ['skill-red-team', 'skill-mermaid-diagram', 'skill-bible-curator'],
    isBuiltIn: true,
  },
  {
    id: 'preset-json-craft',
    name: 'JSON / Card Architect',
    description: 'คุม JSON ไม่ให้พัง + แผนส่งต่องานละเอียด',
    skillIds: ['skill-json-precision', 'skill-handoff-plan', 'skill-bible-curator'],
    isBuiltIn: true,
  },
  {
    id: 'preset-fast-chat',
    name: 'Fast Clean Chat (0 สกิล)',
    description: 'ปิดสกิลทั้งหมดเพื่อลด Token และเร่งความเร็วตอบสุดขีด',
    skillIds: [],
    isBuiltIn: true,
  },
];

const VALID_REASONING: ReasoningEffort[] = ['default', 'off', 'low', 'medium', 'high'];

const VALID_PHASES: WorkshopPhase[] = [
  'free',
  'brainstorm',
  'critique',
  'blueprint',
  'production',
];

const VALID_THEMES: StudioThemeId[] = [
  'midnight',
  'paper',
  'nord',
  'tokyo',
  'espresso',
  'forest',
];

const VALID_LAYOUT_STYLES: StudioLayoutStyle[] = ['clean', 'ornate'];

const VALID_ORNATE_THEMES: StudioOrnateThemeId[] = [
  'celestial-atelier',
  'botanical-noir',
  'kyoto-sakura',
  'porcelain-gilded',
];

const VALID_SPLASH_MODES: SplashMode[] = ['full', 'fast', 'off'];

const VALID_TONES = [
  'soft-chime',
  'studio-bell',
  'crystal-chord',
  'arcade-ping',
  'zen-gong',
] as const;

export const DEFAULT_UI_PREFS: UiPreferences = {
  theme: 'midnight',
  layoutStyle: 'clean',
  ornateTheme: 'celestial-atelier',
  splashMode: 'full',
  showHomeOnLaunch: true,
  fontSize: 'md',
  density: 'cozy',
  zenMode: false,
  foldLongMessages: false,
  showMessageLedger: true,
  notifyOnComplete: true,
  notifySound: true,
  notifyTone: 'soft-chime',
  notifyVolume: 75,
  notifySoundWhenFocused: true,
  notifyBannerWhenFocused: true,
  notifyEvents: {
    teamReply: true,
    fileUpdate: true,
    autoDebateDone: true,
    meetingMinutes: true,
  },
};

function ensureDefaultPresets(settings: ApiSettings): ApiSettings {
  const existing = Array.isArray(settings.presets) ? settings.presets : [];
  if (existing.length > 0) {
    const activeId =
      settings.activePresetId && existing.some((p) => p.id === settings.activePresetId)
        ? settings.activePresetId
        : existing[0].id;
    const fallbackId =
      settings.fallbackPresetId && existing.some((p) => p.id === settings.fallbackPresetId)
        ? settings.fallbackPresetId
        : undefined;
    return {
      ...settings,
      presets: existing,
      activePresetId: activeId,
      fallbackPresetId: fallbackId,
    };
  }

  const defaultPreset: ApiPreset = {
    id: 'preset-default-main',
    name:
      settings.provider === 'openai-compatible'
        ? 'Proxy หลัก'
        : `Gemini (${settings.selectedModel})`,
    provider: settings.provider,
    baseUrl: settings.baseUrl,
    apiKey: settings.apiKey,
    selectedModel: settings.selectedModel,
    syncedModels: settings.syncedModels,
    directBrowserStream:
      settings.directBrowserStream ??
      (settings.provider === 'openai-compatible' || Boolean(settings.baseUrl)),
    reasoningEffort: settings.reasoningEffort ?? 'default',
    lastTestedAt: settings.lastTestedAt,
    lastTestStatus: settings.lastTestStatus,
    lastTestLatencyMs: settings.lastTestLatencyMs,
    lastTestMessage: settings.lastTestMessage,
  };

  return {
    ...settings,
    presets: [defaultPreset],
    activePresetId: defaultPreset.id,
  };
}

export function loadApiSettings(): ApiSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.API_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ApiSettings>;
      const loadedModel =
        typeof parsed.selectedModel === 'string' &&
        parsed.selectedModel &&
        parsed.selectedModel !== 'gemini-2.5-flash'
          ? parsed.selectedModel
          : DEFAULT_FALLBACK_MODELS[0].id;
      const provider =
        parsed.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini';
      const baseUrl = typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '';
      const reasoningEffort = VALID_REASONING.includes(parsed.reasoningEffort as ReasoningEffort)
        ? (parsed.reasoningEffort as ReasoningEffort)
        : 'default';
      const directBrowserStream =
        typeof parsed.directBrowserStream === 'boolean'
          ? parsed.directBrowserStream
          : provider === 'openai-compatible' || Boolean(baseUrl);
      const base: ApiSettings = {
        provider,
        baseUrl,
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
        selectedModel: loadedModel,
        syncedModels:
          Array.isArray(parsed.syncedModels) && parsed.syncedModels.length > 0
            ? parsed.syncedModels
            : DEFAULT_FALLBACK_MODELS,
        directBrowserStream,
        reasoningEffort,
        lastTestedAt: parsed.lastTestedAt,
        lastTestStatus: parsed.lastTestStatus,
        lastTestLatencyMs: parsed.lastTestLatencyMs,
        lastTestMessage: parsed.lastTestMessage,
        presets: Array.isArray(parsed.presets) ? parsed.presets : undefined,
        activePresetId:
          typeof parsed.activePresetId === 'string' ? parsed.activePresetId : undefined,
        fallbackPresetId:
          typeof parsed.fallbackPresetId === 'string' ? parsed.fallbackPresetId : undefined,
      };
      return ensureDefaultPresets(base);
    }
  } catch {
    // ignore storage parse error
  }
  return ensureDefaultPresets({
    provider: 'gemini',
    baseUrl: '',
    apiKey: '',
    selectedModel: DEFAULT_FALLBACK_MODELS[0].id,
    syncedModels: DEFAULT_FALLBACK_MODELS,
    directBrowserStream: false,
    reasoningEffort: 'default',
  });
}

export function saveApiSettings(settings: ApiSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.API_SETTINGS, JSON.stringify(ensureDefaultPresets(settings)));
  } catch {
    // ignore quota error
  }
}

export function loadTeams(): TeamPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.TEAMS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_TEAMS;
}

export function saveTeams(teams: TeamPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify(teams));
  } catch {
    // ignore
  }
}

interface LegacyWorkspace {
  teamId?: string;
  messages?: ChatMessage[];
  sessions?: TeamWorkspace['sessions'];
  activeSessionId?: string;
  files?: TeamWorkspace['files'];
  activeFileId?: string | null;
  bible?: TeamWorkspace['bible'];
  contextFileIds?: string[] | null;
  workshopPhase?: WorkshopPhase;
}

export function normalizeWorkspace(teamId: string, raw: LegacyWorkspace): TeamWorkspace {
  const now = Date.now();
  const files = Array.isArray(raw.files) ? raw.files : [];
  const activeFileId =
    raw.activeFileId && files.some((f) => f.id === raw.activeFileId)
      ? raw.activeFileId
      : files[0]?.id ?? null;

  const bible = Array.isArray(raw.bible) ? raw.bible : [];
  const contextFileIds =
    Array.isArray(raw.contextFileIds)
      ? raw.contextFileIds.filter((id) => files.some((f) => f.id === id))
      : null;
  const workshopPhase: WorkshopPhase =
    raw.workshopPhase && VALID_PHASES.includes(raw.workshopPhase)
      ? raw.workshopPhase
      : 'free';

  if (Array.isArray(raw.sessions) && raw.sessions.length > 0) {
    const activeSessionId = raw.sessions.some((s) => s.id === raw.activeSessionId)
      ? (raw.activeSessionId as string)
      : raw.sessions[0].id;
    return {
      teamId,
      sessions: raw.sessions,
      activeSessionId,
      files,
      activeFileId,
      bible,
      contextFileIds,
      workshopPhase,
    };
  }

  const migratedMessages = Array.isArray(raw.messages) ? raw.messages : [];
  const firstUserMsg = migratedMessages.find((m) => m.senderType === 'user');
  const sessionId = `session-migrated-${teamId}`;
  return {
    teamId,
    sessions: [
      {
        id: sessionId,
        title: firstUserMsg ? firstUserMsg.content.slice(0, 32) : 'แชทเดิม',
        createdAt: migratedMessages[0]?.timestamp || now,
        updatedAt: migratedMessages[migratedMessages.length - 1]?.timestamp || now,
        messages: migratedMessages,
      },
    ],
    activeSessionId: sessionId,
    files,
    activeFileId,
    bible,
    contextFileIds,
    workshopPhase,
  };
}

export function loadWorkspaces(teams: TeamPreset[]): Record<string, TeamWorkspace> {
  const result: Record<string, TeamWorkspace> = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WORKSPACES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [teamId, ws] of Object.entries(parsed)) {
          if (ws && typeof ws === 'object') {
            result[teamId] = normalizeWorkspace(teamId, ws as LegacyWorkspace);
          }
        }
      }
    }
  } catch {
    // ignore
  }
  for (const team of teams) {
    if (!result[team.id]) {
      result[team.id] = createInitialWorkspace(team.id);
    }
  }
  return result;
}

/**
 * Quota-safe localStorage writer.
 * Full multi-MB Workbench files are always persisted in IndexedDB (idbStorage.ts),
 * so if localStorage hits quota we automatically store lightweight metadata stubs for huge files.
 */
export function saveWorkspaces(workspaces: Record<string, TeamWorkspace>): void {
  const lightMirror: Record<string, TeamWorkspace> = {};
  for (const [teamId, ws] of Object.entries(workspaces)) {
    lightMirror[teamId] = {
      ...ws,
      files: ws.files.map((f) => {
        if (!f.binaryDataUrl && !f.previewThumbnailUrl) return f;
        const { binaryDataUrl: _b, previewThumbnailUrl: _p, ...rest } = f;
        return rest;
      }),
    };
  }

  try {
    localStorage.setItem(STORAGE_KEYS.WORKSPACES, JSON.stringify(lightMirror));
    return;
  } catch {
    // Fallback: strip large file payloads (> 28KB) from localStorage mirror; IndexedDB holds full files
  }

  try {
    const slim: Record<string, TeamWorkspace> = {};
    for (const [teamId, ws] of Object.entries(lightMirror)) {
      slim[teamId] = {
        ...ws,
        files: ws.files.map((f) => {
          if (f.content.length <= 28000) return f;
          return {
            ...f,
            content: f.content.slice(0, 2000),
            versions: f.versions.slice(-1).map((v) => ({
              ...v,
              content: v.content.slice(0, 2000),
            })),
          };
        }),
      };
    }
    localStorage.setItem(STORAGE_KEYS.WORKSPACES, JSON.stringify(slim));
  } catch {
    // ignore if even slim exceeds storage
  }
}

export function loadActiveTeamId(teams: TeamPreset[]): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.ACTIVE_TEAM_ID);
    if (saved && teams.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return teams[0]?.id || DEFAULT_TEAMS[0].id;
}

export function saveActiveTeamId(teamId: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_TEAM_ID, teamId);
  } catch {
    // ignore
  }
}

export function loadSkills(): SkillItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SKILLS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const byId = new Map<string, SkillItem>();
        for (const b of BUILTIN_SKILLS) {
          byId.set(b.id, b);
        }
        for (const item of parsed as SkillItem[]) {
          if (item && typeof item.id === 'string' && typeof item.slug === 'string') {
            byId.set(item.id, item);
          }
        }
        return Array.from(byId.values());
      }
    }
  } catch {
    // ignore
  }
  return BUILTIN_SKILLS;
}

export function saveSkills(skills: SkillItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SKILLS, JSON.stringify(skills));
  } catch {
    // ignore
  }
}

export function loadUiPrefs(): UiPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.UI_PREFS);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UiPreferences>;
      return {
        theme:
          parsed.theme && VALID_THEMES.includes(parsed.theme)
            ? parsed.theme
            : DEFAULT_UI_PREFS.theme,
        fontSize:
          parsed.fontSize === 'sm' || parsed.fontSize === 'md' || parsed.fontSize === 'lg'
            ? parsed.fontSize
            : DEFAULT_UI_PREFS.fontSize,
        density:
          parsed.density === 'compact' || parsed.density === 'cozy'
            ? parsed.density
            : DEFAULT_UI_PREFS.density,
        zenMode: Boolean(parsed.zenMode),
        foldLongMessages: Boolean(parsed.foldLongMessages),
        showMessageLedger:
          parsed.showMessageLedger === undefined ? true : Boolean(parsed.showMessageLedger),
        notifyOnComplete: Boolean(parsed.notifyOnComplete),
        notifySound: parsed.notifySound === undefined ? true : Boolean(parsed.notifySound),
        notifyTone:
          parsed.notifyTone && (VALID_TONES as readonly string[]).includes(parsed.notifyTone)
            ? parsed.notifyTone
            : 'soft-chime',
        notifyVolume:
          typeof parsed.notifyVolume === 'number' && !Number.isNaN(parsed.notifyVolume)
            ? Math.min(Math.max(Math.round(parsed.notifyVolume), 0), 100)
            : 70,
        notifySoundWhenFocused: Boolean(parsed.notifySoundWhenFocused),
        notifyBannerWhenFocused:
          parsed.notifyBannerWhenFocused === undefined
            ? true
            : Boolean(parsed.notifyBannerWhenFocused),
        notifyEvents: {
          teamReply:
            parsed.notifyEvents?.teamReply === undefined
              ? true
              : Boolean(parsed.notifyEvents.teamReply),
          fileUpdate:
            parsed.notifyEvents?.fileUpdate === undefined
              ? true
              : Boolean(parsed.notifyEvents.fileUpdate),
          autoDebateDone:
            parsed.notifyEvents?.autoDebateDone === undefined
              ? true
              : Boolean(parsed.notifyEvents.autoDebateDone),
          meetingMinutes:
            parsed.notifyEvents?.meetingMinutes === undefined
              ? true
              : Boolean(parsed.notifyEvents.meetingMinutes),
        },
        notifyEventTones:
          parsed.notifyEventTones && typeof parsed.notifyEventTones === 'object'
            ? Object.fromEntries(
                Object.entries(parsed.notifyEventTones).filter(
                  ([, v]) =>
                    typeof v === 'string' && (VALID_TONES as readonly string[]).includes(v)
                )
              ) as Partial<Record<'teamReply' | 'fileUpdate' | 'autoDebateDone' | 'meetingMinutes', NotificationToneId>>
            : undefined,
        defaultVoiceLang:
          parsed.defaultVoiceLang === 'en-US' || parsed.defaultVoiceLang === 'th-TH'
            ? parsed.defaultVoiceLang
            : undefined,
        defaultPodcastSpeed:
          typeof parsed.defaultPodcastSpeed === 'number' && !Number.isNaN(parsed.defaultPodcastSpeed)
            ? parsed.defaultPodcastSpeed
            : undefined,
        defaultPodcastAutoRead:
          parsed.defaultPodcastAutoRead === undefined
            ? undefined
            : Boolean(parsed.defaultPodcastAutoRead),
        defaultFileScope:
          parsed.defaultFileScope === 'chat' || parsed.defaultFileScope === 'shared'
            ? parsed.defaultFileScope
            : undefined,
        defaultEngineMode:
          parsed.defaultEngineMode === 'xml-stream' || parsed.defaultEngineMode === 'roundtable'
            ? parsed.defaultEngineMode
            : undefined,
        defaultFileIntentMode:
          parsed.defaultFileIntentMode === 'auto' ||
          parsed.defaultFileIntentMode === 'chat-only' ||
          parsed.defaultFileIntentMode === 'auto-apply'
            ? parsed.defaultFileIntentMode
            : undefined,
        autoCompactMemory:
          parsed.autoCompactMemory === undefined ? undefined : Boolean(parsed.autoCompactMemory),
        autoCompactThreshold:
          typeof parsed.autoCompactThreshold === 'number' && parsed.autoCompactThreshold >= 10
            ? parsed.autoCompactThreshold
            : undefined,
        autoCompactSyncBible:
          parsed.autoCompactSyncBible === undefined
            ? undefined
            : Boolean(parsed.autoCompactSyncBible),
        layoutStyle: VALID_LAYOUT_STYLES.includes(parsed.layoutStyle as StudioLayoutStyle)
          ? (parsed.layoutStyle as StudioLayoutStyle)
          : 'clean',
        ornateTheme: VALID_ORNATE_THEMES.includes(parsed.ornateTheme as StudioOrnateThemeId)
          ? (parsed.ornateTheme as StudioOrnateThemeId)
          : 'celestial-atelier',
        splashMode: VALID_SPLASH_MODES.includes(parsed.splashMode as SplashMode)
          ? (parsed.splashMode as SplashMode)
          : 'full',
        showHomeOnLaunch:
          parsed.showHomeOnLaunch === undefined ? true : Boolean(parsed.showHomeOnLaunch),
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_UI_PREFS;
}

export function saveUiPrefs(prefs: UiPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEYS.UI_PREFS, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function loadUsageRecords(): ApiUsageRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.USAGE_RECORDS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.slice(0, 300);
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveUsageRecords(records: ApiUsageRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.USAGE_RECORDS, JSON.stringify(records.slice(0, 300)));
  } catch {
    // ignore
  }
}

export function loadSkillPresets(): SkillPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SKILL_PRESETS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const byId = new Map<string, SkillPreset>();
        for (const item of BUILTIN_SKILL_PRESETS) byId.set(item.id, item);
        for (const item of parsed as SkillPreset[]) {
          if (item && item.id && item.name && Array.isArray(item.skillIds)) {
            byId.set(item.id, item);
          }
        }
        return Array.from(byId.values());
      }
    }
  } catch {
    // ignore
  }
  return BUILTIN_SKILL_PRESETS;
}

export function saveSkillPresets(presets: SkillPreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SKILL_PRESETS, JSON.stringify(presets));
  } catch {
    // ignore
  }
}

export interface BackupSelectionOptions {
  includeChatsAndTeams: boolean;
  includeBible: boolean;
  includeFiles: boolean;
  includeSkillsAndUi: boolean;
  includeApiSettings: boolean;
}

export function createWorkspaceBackup(params: {
  teams: TeamPreset[];
  workspaces: Record<string, TeamWorkspace>;
  activeTeamId: string;
  skills?: SkillItem[];
  uiPrefs?: UiPreferences;
  apiSettings?: ApiSettings;
  usageRecords?: ApiUsageRecord[];
  options?: BackupSelectionOptions;
}): WorkspaceBackupPayload {
  const opts: BackupSelectionOptions = params.options ?? {
    includeChatsAndTeams: true,
    includeBible: true,
    includeFiles: true,
    includeSkillsAndUi: true,
    includeApiSettings: false,
  };

  const filteredWorkspaces: Record<string, TeamWorkspace> = {};
  for (const [teamId, ws] of Object.entries(params.workspaces)) {
    filteredWorkspaces[teamId] = {
      ...ws,
      sessions: opts.includeChatsAndTeams ? ws.sessions : [ws.sessions[0]].filter(Boolean),
      bible: opts.includeBible ? ws.bible : [],
      files: opts.includeFiles ? ws.files : [],
      activeFileId: opts.includeFiles ? ws.activeFileId : null,
    };
  }

  return {
    schemaVersion: 3,
    exportedAt: Date.now(),
    teams: params.teams,
    workspaces: filteredWorkspaces,
    activeTeamId: params.activeTeamId,
    skills: opts.includeSkillsAndUi ? params.skills : undefined,
    uiPrefs: opts.includeSkillsAndUi ? params.uiPrefs : undefined,
    apiSettings: opts.includeApiSettings ? params.apiSettings : undefined,
    usageRecords: opts.includeSkillsAndUi ? params.usageRecords : undefined,
  };
}

export function parseWorkspaceBackup(rawJson: string): WorkspaceBackupPayload {
  const parsed = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('ไฟล์สำรองไม่ถูกต้อง (ต้องเป็น JSON Object)');
  }
  if (!Array.isArray(parsed.teams) || parsed.teams.length === 0) {
    throw new Error('ไม่พบข้อมูลทีม (teams) ในไฟล์สำรองนี้');
  }
  if (!parsed.workspaces || typeof parsed.workspaces !== 'object') {
    throw new Error('ไม่พบข้อมูลโปรเจค (workspaces) ในไฟล์สำรองนี้');
  }

  const teams = parsed.teams as TeamPreset[];
  const normalizedWorkspaces: Record<string, TeamWorkspace> = {};
  for (const [teamId, ws] of Object.entries(parsed.workspaces)) {
    if (ws && typeof ws === 'object') {
      normalizedWorkspaces[teamId] = normalizeWorkspace(teamId, ws as LegacyWorkspace);
    }
  }
  for (const t of teams) {
    if (!normalizedWorkspaces[t.id]) {
      normalizedWorkspaces[t.id] = createInitialWorkspace(t.id);
    }
  }

  const activeTeamId =
    typeof parsed.activeTeamId === 'string' && teams.some((t) => t.id === parsed.activeTeamId)
      ? parsed.activeTeamId
      : teams[0].id;

  return {
    schemaVersion: parsed.schemaVersion === 3 ? 3 : 2,
    exportedAt: typeof parsed.exportedAt === 'number' ? parsed.exportedAt : Date.now(),
    teams,
    workspaces: normalizedWorkspaces,
    activeTeamId,
    skills: Array.isArray(parsed.skills) ? (parsed.skills as SkillItem[]) : undefined,
    uiPrefs:
      parsed.uiPrefs && typeof parsed.uiPrefs === 'object'
        ? (parsed.uiPrefs as UiPreferences)
        : undefined,
    apiSettings:
      parsed.apiSettings && typeof parsed.apiSettings === 'object'
        ? ensureDefaultPresets(parsed.apiSettings as ApiSettings)
        : undefined,
    usageRecords: Array.isArray(parsed.usageRecords)
      ? (parsed.usageRecords as ApiUsageRecord[])
      : undefined,
  };
}

export function mergeBackupIntoCurrent(
  current: {
    teams: TeamPreset[];
    workspaces: Record<string, TeamWorkspace>;
    skills: SkillItem[];
  },
  incoming: WorkspaceBackupPayload
): {
  teams: TeamPreset[];
  workspaces: Record<string, TeamWorkspace>;
  skills: SkillItem[];
} {
  // Merge teams by ID
  const teamMap = new Map<string, TeamPreset>();
  for (const t of current.teams) teamMap.set(t.id, t);
  for (const t of incoming.teams) {
    if (!teamMap.has(t.id)) teamMap.set(t.id, t);
  }
  const mergedTeams = Array.from(teamMap.values());

  // Merge workspaces (append non-duplicate sessions, files, bible items)
  const mergedWorkspaces: Record<string, TeamWorkspace> = { ...current.workspaces };
  for (const [teamId, incWs] of Object.entries(incoming.workspaces)) {
    const curWs = mergedWorkspaces[teamId];
    if (!curWs) {
      mergedWorkspaces[teamId] = incWs;
      continue;
    }

    const existingSessionIds = new Set(curWs.sessions.map((s) => s.id));
    const addedSessions = incWs.sessions.filter((s) => !existingSessionIds.has(s.id));

    const existingFileNames = new Set(curWs.files.map((f) => f.filename.toLowerCase()));
    const addedFiles = incWs.files.filter(
      (f) => !existingFileNames.has(f.filename.toLowerCase())
    );

    const existingBibleIds = new Set(curWs.bible.map((b) => b.id));
    const addedBible = incWs.bible.filter((b) => !existingBibleIds.has(b.id));

    mergedWorkspaces[teamId] = {
      ...curWs,
      sessions: [...curWs.sessions, ...addedSessions],
      files: [...curWs.files, ...addedFiles],
      bible: [...curWs.bible, ...addedBible],
    };
  }

  // Merge skills by ID
  const skillMap = new Map<string, SkillItem>();
  for (const s of current.skills) skillMap.set(s.id, s);
  for (const s of incoming.skills || []) {
    if (!skillMap.has(s.id)) skillMap.set(s.id, s);
  }

  return {
    teams: mergedTeams,
    workspaces: mergedWorkspaces,
    skills: Array.from(skillMap.values()),
  };
}

const UPDATE_LOG_SEEN_KEY = 'ma_studio_last_seen_version_v1';
const UPDATE_LOG_QA_KEY = 'ma_studio_tested_qa_ids_v1';

export function loadLastSeenAppVersion(): string | null {
  try {
    return localStorage.getItem(UPDATE_LOG_SEEN_KEY);
  } catch {
    return null;
  }
}

export function saveLastSeenAppVersion(version: string): void {
  try {
    localStorage.setItem(UPDATE_LOG_SEEN_KEY, version);
  } catch {
    // ignore
  }
}

export function loadTestedQaIds(): string[] {
  try {
    const raw = localStorage.getItem(UPDATE_LOG_QA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveTestedQaIds(ids: string[]): void {
  try {
    localStorage.setItem(UPDATE_LOG_QA_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function loadCustomPipelines(): CustomPipelinePreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_PIPELINES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is CustomPipelinePreset =>
        Boolean(p && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.stages) && p.stages.length > 0)
    );
  } catch {
    return [];
  }
}

export function saveCustomPipelines(presets: CustomPipelinePreset[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_PIPELINES, JSON.stringify(presets));
  } catch {
    // ignore
  }
}

