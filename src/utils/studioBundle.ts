import {
  AgentColor,
  AgentMember,
  CustomPipelinePreset,
  PipelineStage,
  SkillCategory,
  SkillItem,
  SkillPreset,
  TeamPreset,
  WorkshopPhase,
} from '../types';
import { APP_VERSION } from '../data/changelog';

export interface StudioPresetBundleMeta {
  name: string;
  description?: string;
  author?: string;
}

export interface StudioPresetBundle {
  format: 'multi-agent-studio-bundle';
  bundleVersion: 1;
  appVersion: string;
  exportedAt: number;
  meta: StudioPresetBundleMeta;
  teams: TeamPreset[];
  pipelines: CustomPipelinePreset[];
  skills: SkillItem[];
  skillPresets: SkillPreset[];
}

export type BundleImportConflictMode = 'keep-both' | 'replace-matching';

export interface BundleSelection {
  teamIds: Set<string>;
  pipelineIds: Set<string>;
  skillIds: Set<string>;
  skillPresetIds: Set<string>;
}

export interface MergeBundleResult {
  nextTeams: TeamPreset[];
  nextCustomPipelines: CustomPipelinePreset[];
  nextSkills: SkillItem[];
  nextSkillPresets: SkillPreset[];
  firstImportedTeamId: string | null;
  counts: {
    teamsAdded: number;
    teamsUpdated: number;
    pipelinesAdded: number;
    pipelinesUpdated: number;
    skillsAdded: number;
    skillsUpdated: number;
    skillPresetsAdded: number;
    skillPresetsUpdated: number;
  };
}

const VALID_PHASES: WorkshopPhase[] = [
  'free',
  'brainstorm',
  'critique',
  'blueprint',
  'production',
];
const VALID_CATEGORIES: SkillCategory[] = [
  'research',
  'analysis',
  'writing',
  'engineering',
  'custom',
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function normalizeName(v: string): string {
  return v.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildStudioBundle(params: {
  meta: StudioPresetBundleMeta;
  teams: TeamPreset[];
  pipelines: CustomPipelinePreset[];
  skills: SkillItem[];
  skillPresets: SkillPreset[];
  includeModelOverrides?: boolean;
}): StudioPresetBundle {
  const includeModels = Boolean(params.includeModelOverrides);

  const sanitizedTeams: TeamPreset[] = params.teams.map((t) => ({
    id: t.id,
    name: t.name.trim(),
    description: t.description.trim(),
    isBuiltIn: false,
    members: t.members.map((m) => ({
      id: m.id,
      name: m.name.trim(),
      role: m.role.trim(),
      color: m.color,
      systemPrompt: m.systemPrompt,
      muted: Boolean(m.muted),
      ...(includeModels && m.modelOverride ? { modelOverride: m.modelOverride } : {}),
      ...(typeof m.temperature === 'number' ? { temperature: m.temperature } : {}),
    })),
  }));

  const sanitizedPipelines: CustomPipelinePreset[] = params.pipelines.map((p) => ({
    id: p.id,
    name: p.name.trim(),
    description: p.description.trim(),
    isBuiltIn: false,
    defaultPauseAfterEachStage: p.defaultPauseAfterEachStage !== false,
    stages: p.stages.map((s) => ({
      id: s.id,
      label: s.label,
      shortLabel: s.shortLabel,
      phase: s.phase,
      directive: s.directive,
      ...(s.ownerMemberId ? { ownerMemberId: s.ownerMemberId } : {}),
      ...(s.ownerName ? { ownerName: s.ownerName } : {}),
      ...(s.skillIds && s.skillIds.length > 0 ? { skillIds: [...s.skillIds] } : {}),
    })),
  }));

  const sanitizedSkills: SkillItem[] = params.skills.map((sk) => ({
    id: sk.id,
    slug: sk.slug,
    name: sk.name.trim(),
    description: sk.description.trim(),
    promptDirective: sk.promptDirective,
    category: sk.category,
    isBuiltIn: false,
    ...(sk.enableGoogleSearch ? { enableGoogleSearch: true } : {}),
    ...(sk.enableAutoBible ? { enableAutoBible: true } : {}),
  }));

  const sanitizedSkillPresets: SkillPreset[] = params.skillPresets.map((sp) => ({
    id: sp.id,
    name: sp.name.trim(),
    ...(sp.description ? { description: sp.description.trim() } : {}),
    skillIds: [...sp.skillIds],
    isBuiltIn: false,
  }));

  return {
    format: 'multi-agent-studio-bundle',
    bundleVersion: 1,
    appVersion: APP_VERSION,
    exportedAt: Date.now(),
    meta: {
      name: params.meta.name.trim() || 'Studio Preset Bundle',
      description: params.meta.description?.trim() || undefined,
      author: params.meta.author?.trim() || undefined,
    },
    teams: sanitizedTeams,
    pipelines: sanitizedPipelines,
    skills: sanitizedSkills,
    skillPresets: sanitizedSkillPresets,
  };
}

export function parseStudioBundle(
  rawText: string
): { ok: true; bundle: StudioPresetBundle } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'กรุณาอัปโหลดไฟล์ .json หรือวางข้อความ JSON ก่อน' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error: `รูปแบบ JSON ไม่ถูกต้อง: ${err instanceof Error ? err.message : 'Syntax Error'}`,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'โครงสร้างไฟล์ไม่ถูกต้อง (ต้องเป็น JSON Object)' };
  }

  const obj = parsed as Record<string, unknown>;

  if (obj.encrypted === true || obj.schemaVersion === 2 || obj.schemaVersion === 3) {
    return {
      ok: false,
      error:
        'ไฟล์นี้เป็นไฟล์ Full Backup ของสตูดิโอ — กรุณานำเข้าผ่านเมนู "Backup" แทนครับ',
    };
  }

  if (obj.format !== 'multi-agent-studio-bundle') {
    return {
      ok: false,
      error:
        'ไฟล์นี้ไม่ใช่ Studio Preset Bundle (format ต้องเป็น "multi-agent-studio-bundle")',
    };
  }

  const rawTeams = Array.isArray(obj.teams) ? obj.teams : [];
  const rawPipelines = Array.isArray(obj.pipelines) ? obj.pipelines : [];
  const rawSkills = Array.isArray(obj.skills) ? obj.skills : [];
  const rawSkillPresets = Array.isArray(obj.skillPresets) ? obj.skillPresets : [];

  const teams: TeamPreset[] = rawTeams
    .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object'))
    .map((t, idx): TeamPreset => {
      const membersRaw = Array.isArray(t.members) ? t.members : [];
      const members: AgentMember[] = membersRaw
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .map((m, mIdx) => ({
          id: typeof m.id === 'string' && m.id.trim() ? m.id.trim() : makeId(`mem-${mIdx}`),
          name: typeof m.name === 'string' && m.name.trim() ? m.name.trim() : `Agent ${mIdx + 1}`,
          role: typeof m.role === 'string' ? m.role.trim() : 'Specialist',
          color: (typeof m.color === 'string' && m.color.trim()
            ? m.color.trim()
            : 'sky') as AgentColor,
          systemPrompt: typeof m.systemPrompt === 'string' ? m.systemPrompt : '',
          muted: Boolean(m.muted),
          ...(typeof m.modelOverride === 'string' && m.modelOverride.trim()
            ? { modelOverride: m.modelOverride.trim() }
            : {}),
          ...(typeof m.temperature === 'number' && Number.isFinite(m.temperature)
            ? { temperature: Math.max(0, Math.min(2, m.temperature)) }
            : {}),
        }));

      return {
        id: typeof t.id === 'string' && t.id.trim() ? t.id.trim() : makeId(`team-${idx}`),
        name: typeof t.name === 'string' && t.name.trim() ? t.name.trim() : `Imported Team ${idx + 1}`,
        description: typeof t.description === 'string' ? t.description.trim() : '',
        isBuiltIn: false,
        members,
      };
    })
    .filter((t) => t.members.length > 0);

  const pipelines: CustomPipelinePreset[] = rawPipelines
    .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
    .map((p, idx): CustomPipelinePreset => {
      const stagesRaw = Array.isArray(p.stages) ? p.stages : [];
      const stages: Array<Omit<PipelineStage, 'status'>> = stagesRaw
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s, sIdx) => {
          const rawPhase = typeof s.phase === 'string' ? (s.phase as WorkshopPhase) : 'free';
          const phase = VALID_PHASES.includes(rawPhase) ? rawPhase : 'free';
          return {
            id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : makeId(`stg-${sIdx}`),
            label:
              typeof s.label === 'string' && s.label.trim()
                ? s.label.trim()
                : `ขั้นที่ ${sIdx + 1}`,
            shortLabel:
              typeof s.shortLabel === 'string' && s.shortLabel.trim()
                ? s.shortLabel.trim()
                : `ขั้น ${sIdx + 1}`,
            phase,
            directive: typeof s.directive === 'string' ? s.directive : '',
            ...(typeof s.ownerMemberId === 'string' && s.ownerMemberId.trim()
              ? { ownerMemberId: s.ownerMemberId.trim() }
              : {}),
            ...(typeof s.ownerName === 'string' && s.ownerName.trim()
              ? { ownerName: s.ownerName.trim() }
              : {}),
            ...(Array.isArray(s.skillIds)
              ? {
                  skillIds: s.skillIds.filter(
                    (id): id is string => typeof id === 'string' && id.trim().length > 0
                  ),
                }
              : {}),
          };
        });

      return {
        id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : makeId(`pipe-${idx}`),
        name:
          typeof p.name === 'string' && p.name.trim()
            ? p.name.trim()
            : `Imported Pipeline ${idx + 1}`,
        description: typeof p.description === 'string' ? p.description.trim() : '',
        isBuiltIn: false,
        defaultPauseAfterEachStage: p.defaultPauseAfterEachStage !== false,
        stages,
      };
    })
    .filter((p) => p.stages.length > 0);

  const skills: SkillItem[] = rawSkills
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
    .map((s, idx): SkillItem => {
      const rawCat = typeof s.category === 'string' ? (s.category as SkillCategory) : 'custom';
      const category = VALID_CATEGORIES.includes(rawCat) ? rawCat : 'custom';
      const name =
        typeof s.name === 'string' && s.name.trim() ? s.name.trim() : `Skill ${idx + 1}`;
      const rawSlug =
        typeof s.slug === 'string' && s.slug.trim()
          ? s.slug.trim().toLowerCase().replace(/[^a-z0-9-_]/g, '-')
          : `skill-${idx + 1}`;
      return {
        id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : makeId(`sk-${idx}`),
        slug: rawSlug,
        name,
        description: typeof s.description === 'string' ? s.description.trim() : '',
        promptDirective: typeof s.promptDirective === 'string' ? s.promptDirective : '',
        category,
        isBuiltIn: false,
        ...(s.enableGoogleSearch === true ? { enableGoogleSearch: true } : {}),
        ...(s.enableAutoBible === true ? { enableAutoBible: true } : {}),
      };
    })
    .filter((s) => s.promptDirective.trim().length > 0 || s.description.length > 0);

  const skillPresets: SkillPreset[] = rawSkillPresets
    .filter((sp): sp is Record<string, unknown> => Boolean(sp && typeof sp === 'object'))
    .map((sp, idx): SkillPreset => ({
      id: typeof sp.id === 'string' && sp.id.trim() ? sp.id.trim() : makeId(`sp-${idx}`),
      name:
        typeof sp.name === 'string' && sp.name.trim()
          ? sp.name.trim()
          : `Skill Preset ${idx + 1}`,
      description: typeof sp.description === 'string' ? sp.description.trim() : undefined,
      skillIds: Array.isArray(sp.skillIds)
        ? sp.skillIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        : [],
      isBuiltIn: false,
    }))
    .filter((sp) => sp.skillIds.length > 0);

  if (
    teams.length === 0 &&
    pipelines.length === 0 &&
    skills.length === 0 &&
    skillPresets.length === 0
  ) {
    return {
      ok: false,
      error: 'ไม่พบข้อมูลทีม, Pipeline หรือสกิลที่ใช้งานได้ภายในไฟล์ Bundle นี้',
    };
  }

  const rawMeta =
    obj.meta && typeof obj.meta === 'object' ? (obj.meta as Record<string, unknown>) : {};

  return {
    ok: true,
    bundle: {
      format: 'multi-agent-studio-bundle',
      bundleVersion: 1,
      appVersion: typeof obj.appVersion === 'string' ? obj.appVersion : 'unknown',
      exportedAt: typeof obj.exportedAt === 'number' ? obj.exportedAt : Date.now(),
      meta: {
        name:
          typeof rawMeta.name === 'string' && rawMeta.name.trim()
            ? rawMeta.name.trim()
            : 'Studio Preset Bundle',
        description:
          typeof rawMeta.description === 'string' && rawMeta.description.trim()
            ? rawMeta.description.trim()
            : undefined,
        author:
          typeof rawMeta.author === 'string' && rawMeta.author.trim()
            ? rawMeta.author.trim()
            : undefined,
      },
      teams,
      pipelines,
      skills,
      skillPresets,
    },
  };
}

/**
 * Merges selected items from a StudioPresetBundle into existing workspace state,
 * automatically remapping member IDs and skill IDs so Pipeline stages & Skill Presets
 * stay wired even when new unique IDs are minted.
 */
export function mergeStudioBundle(params: {
  bundle: StudioPresetBundle;
  selection: BundleSelection;
  conflictMode: BundleImportConflictMode;
  existingTeams: TeamPreset[];
  existingCustomPipelines: CustomPipelinePreset[];
  existingSkills: SkillItem[];
  existingSkillPresets: SkillPreset[];
}): MergeBundleResult {
  const {
    bundle,
    selection,
    conflictMode,
    existingTeams,
    existingCustomPipelines,
    existingSkills,
    existingSkillPresets,
  } = params;

  const counts = {
    teamsAdded: 0,
    teamsUpdated: 0,
    pipelinesAdded: 0,
    pipelinesUpdated: 0,
    skillsAdded: 0,
    skillsUpdated: 0,
    skillPresetsAdded: 0,
    skillPresetsUpdated: 0,
  };

  // Maps from incoming ID -> final persisted ID
  const memberIdMap = new Map<string, string>();
  const skillIdMap = new Map<string, string>();

  // 1. Merge Skills first (so Pipelines & SkillPresets can remap skillIds)
  const nextSkills = [...existingSkills];
  const selectedSkills = bundle.skills.filter((s) => selection.skillIds.has(s.id));
  for (const incoming of selectedSkills) {
    const matchIdx = nextSkills.findIndex(
      (s) =>
        s.slug.toLowerCase() === incoming.slug.toLowerCase() ||
        normalizeName(s.name) === normalizeName(incoming.name)
    );

    if (conflictMode === 'replace-matching' && matchIdx >= 0 && !nextSkills[matchIdx].isBuiltIn) {
      const keptId = nextSkills[matchIdx].id;
      nextSkills[matchIdx] = {
        ...incoming,
        id: keptId,
        isBuiltIn: false,
      };
      skillIdMap.set(incoming.id, keptId);
      counts.skillsUpdated += 1;
    } else if (matchIdx >= 0 && conflictMode === 'replace-matching' && nextSkills[matchIdx].isBuiltIn) {
      // Built-in skill exists: map to existing built-in ID rather than overwriting core skill
      skillIdMap.set(incoming.id, nextSkills[matchIdx].id);
    } else {
      const newId = makeId('skill-imp');
      const slugExists = nextSkills.some((s) => s.slug.toLowerCase() === incoming.slug.toLowerCase());
      const finalSlug = slugExists
        ? `${incoming.slug}-${Math.random().toString(36).slice(2, 5)}`
        : incoming.slug;
      nextSkills.push({
        ...incoming,
        id: newId,
        slug: finalSlug,
        isBuiltIn: false,
      });
      skillIdMap.set(incoming.id, newId);
      counts.skillsAdded += 1;
    }
  }

  // 2. Merge Teams (and track old memberId -> new memberId)
  const nextTeams = [...existingTeams];
  let firstImportedTeamId: string | null = null;
  const selectedTeams = bundle.teams.filter((t) => selection.teamIds.has(t.id));

  for (const incoming of selectedTeams) {
    const matchIdx = nextTeams.findIndex(
      (t) => normalizeName(t.name) === normalizeName(incoming.name)
    );

    if (conflictMode === 'replace-matching' && matchIdx >= 0) {
      const existingTeam = nextTeams[matchIdx];
      const remappedMembers = incoming.members.map((m) => {
        const existingMember = existingTeam.members.find(
          (em) => normalizeName(em.name) === normalizeName(m.name)
        );
        const finalMid = existingMember ? existingMember.id : makeId('mem-imp');
        memberIdMap.set(m.id, finalMid);
        return { ...m, id: finalMid };
      });
      nextTeams[matchIdx] = {
        ...incoming,
        id: existingTeam.id,
        isBuiltIn: existingTeam.isBuiltIn,
        members: remappedMembers,
      };
      if (!firstImportedTeamId) firstImportedTeamId = existingTeam.id;
      counts.teamsUpdated += 1;
    } else {
      const newTeamId = makeId('team-imp');
      const nameCollision = nextTeams.some(
        (t) => normalizeName(t.name) === normalizeName(incoming.name)
      );
      const remappedMembers = incoming.members.map((m) => {
        const finalMid = makeId('mem-imp');
        memberIdMap.set(m.id, finalMid);
        return { ...m, id: finalMid };
      });
      nextTeams.push({
        ...incoming,
        id: newTeamId,
        name: nameCollision ? `${incoming.name} (Imported)` : incoming.name,
        isBuiltIn: false,
        members: remappedMembers,
      });
      if (!firstImportedTeamId) firstImportedTeamId = newTeamId;
      counts.teamsAdded += 1;
    }
  }

  // 3. Merge Pipelines (remapping stage ownerMemberId & skillIds)
  const nextCustomPipelines = [...existingCustomPipelines];
  const selectedPipelines = bundle.pipelines.filter((p) => selection.pipelineIds.has(p.id));
  for (const incoming of selectedPipelines) {
    const remappedStages = incoming.stages.map((st) => ({
      ...st,
      id: makeId('stg-imp'),
      ...(st.ownerMemberId
        ? { ownerMemberId: memberIdMap.get(st.ownerMemberId) || st.ownerMemberId }
        : {}),
      ...(st.skillIds
        ? {
            skillIds: st.skillIds.map((sid) => skillIdMap.get(sid) || sid),
          }
        : {}),
    }));

    const matchIdx = nextCustomPipelines.findIndex(
      (p) => normalizeName(p.name) === normalizeName(incoming.name)
    );

    if (conflictMode === 'replace-matching' && matchIdx >= 0) {
      nextCustomPipelines[matchIdx] = {
        ...incoming,
        id: nextCustomPipelines[matchIdx].id,
        isBuiltIn: false,
        stages: remappedStages,
      };
      counts.pipelinesUpdated += 1;
    } else {
      const nameCollision = nextCustomPipelines.some(
        (p) => normalizeName(p.name) === normalizeName(incoming.name)
      );
      nextCustomPipelines.push({
        ...incoming,
        id: makeId('pipe-imp'),
        name: nameCollision ? `${incoming.name} (Imported)` : incoming.name,
        isBuiltIn: false,
        stages: remappedStages,
      });
      counts.pipelinesAdded += 1;
    }
  }

  // 4. Merge Skill Presets (remapping skillIds)
  const nextSkillPresets = [...existingSkillPresets];
  const selectedSkillPresets = bundle.skillPresets.filter((sp) =>
    selection.skillPresetIds.has(sp.id)
  );
  for (const incoming of selectedSkillPresets) {
    const remappedSkillIds = incoming.skillIds.map((sid) => skillIdMap.get(sid) || sid);
    const matchIdx = nextSkillPresets.findIndex(
      (sp) => normalizeName(sp.name) === normalizeName(incoming.name) && !sp.isBuiltIn
    );

    if (conflictMode === 'replace-matching' && matchIdx >= 0) {
      nextSkillPresets[matchIdx] = {
        ...incoming,
        id: nextSkillPresets[matchIdx].id,
        skillIds: remappedSkillIds,
        isBuiltIn: false,
      };
      counts.skillPresetsUpdated += 1;
    } else {
      const nameCollision = nextSkillPresets.some(
        (sp) => normalizeName(sp.name) === normalizeName(incoming.name)
      );
      nextSkillPresets.push({
        ...incoming,
        id: makeId('sp-imp'),
        name: nameCollision ? `${incoming.name} (Imported)` : incoming.name,
        skillIds: remappedSkillIds,
        isBuiltIn: false,
      });
      counts.skillPresetsAdded += 1;
    }
  }

  return {
    nextTeams,
    nextCustomPipelines,
    nextSkills,
    nextSkillPresets,
    firstImportedTeamId,
    counts,
  };
}

export function suggestBundleFilename(bundleName: string): string {
  const slug = bundleName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9ก-๙_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const dateStr = new Date().toISOString().slice(0, 10);
  return `${slug || 'studio-bundle'}-${dateStr}.studio-bundle.json`;
}
