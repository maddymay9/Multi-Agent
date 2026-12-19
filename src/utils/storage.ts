import {
  ApiSettings,
  ChatMessage,
  TeamPreset,
  TeamWorkspace,
  WorkshopPhase,
  WorkspaceBackupPayload,
} from '../types';
import { createInitialWorkspace, DEFAULT_TEAMS } from '../data/presets';
import { DEFAULT_FALLBACK_MODELS } from '../services/geminiService';

const STORAGE_KEYS = {
  API_SETTINGS: 'ma_studio_api_settings_v1',
  TEAMS: 'ma_studio_teams_v1',
  WORKSPACES: 'ma_studio_workspaces_v1',
  ACTIVE_TEAM_ID: 'ma_studio_active_team_v1',
};

const VALID_PHASES: WorkshopPhase[] = [
  'free',
  'brainstorm',
  'critique',
  'blueprint',
  'production',
];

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
      return {
        provider:
          parsed.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini',
        baseUrl: typeof parsed.baseUrl === 'string' ? parsed.baseUrl : '',
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
        selectedModel: loadedModel,
        syncedModels:
          Array.isArray(parsed.syncedModels) && parsed.syncedModels.length > 0
            ? parsed.syncedModels
            : DEFAULT_FALLBACK_MODELS,
        lastTestedAt: parsed.lastTestedAt,
        lastTestStatus: parsed.lastTestStatus,
        lastTestLatencyMs: parsed.lastTestLatencyMs,
        lastTestMessage: parsed.lastTestMessage,
      };
    }
  } catch {
    // ignore storage parse error
  }
  return {
    provider: 'gemini',
    baseUrl: '',
    apiKey: '',
    selectedModel: DEFAULT_FALLBACK_MODELS[0].id,
    syncedModels: DEFAULT_FALLBACK_MODELS,
  };
}

export function saveApiSettings(settings: ApiSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.API_SETTINGS, JSON.stringify(settings));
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

export function saveWorkspaces(workspaces: Record<string, TeamWorkspace>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.WORKSPACES, JSON.stringify(workspaces));
  } catch {
    // ignore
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

export function createWorkspaceBackup(params: {
  teams: TeamPreset[];
  workspaces: Record<string, TeamWorkspace>;
  activeTeamId: string;
}): WorkspaceBackupPayload {
  return {
    schemaVersion: 2,
    exportedAt: Date.now(),
    teams: params.teams,
    workspaces: params.workspaces,
    activeTeamId: params.activeTeamId,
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
    schemaVersion: 2,
    exportedAt: typeof parsed.exportedAt === 'number' ? parsed.exportedAt : Date.now(),
    teams,
    workspaces: normalizedWorkspaces,
    activeTeamId,
  };
}
