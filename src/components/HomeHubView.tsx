import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Clock,
  FileCode2,
  FileJson,
  FileText,
  Gamepad2,
  Globe,
  IdCard,
  Layers,
  MessageSquare,
  Package,
  Palette,
  Regex,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  ProjectFile,
  StudioLayoutStyle,
  StudioOrnateThemeId,
  TeamPreset,
  TeamWorkspace,
} from '../types';
import { APP_VERSION } from '../data/changelog';
import { getAgentColorInlineStyles } from '../data/presets';
import { STUDIO_ORNATE_THEMES } from '../data/themes';
import {
  ORNATE_THEME_SPECS,
  OrnateHeroFrame,
  OrnateRibbonBadge,
  OrnateSectionCard,
  OrnateThemeEmblem,
} from './OrnateSvgArt';

export type HomeStarterTemplateId =
  | 'html5-game'
  | 'novel-world'
  | 'sillytavern-card'
  | 'web-ui-bundle';

export interface HomeStarterTemplate {
  id: HomeStarterTemplateId;
  title: string;
  subtitle: string;
  deliverable: string;
  accentClass: string;
  icon: React.FC<{ className?: string }>;
}

export const HOME_STARTER_TEMPLATES: HomeStarterTemplate[] = [
  {
    id: 'html5-game',
    title: 'เกม HTML5 / Interactive',
    subtitle: 'สร้างโครงเกมพร้อม Canvas Loop และระบบคะแนน พรีวิวเล่นสดใน Workbench ทันที',
    deliverable: 'index.html · style.css · game.js',
    accentClass: 'text-emerald-400',
    icon: Gamepad2,
  },
  {
    id: 'novel-world',
    title: 'วางโครงนิยาย & ตัวละคร',
    subtitle: 'สร้างเอกสาร Bible โครงเรื่อง ปมขัดแย้ง และไฟล์บทแรกสำหรับให้ทีมช่วยปั้น',
    deliverable: 'story-outline.md · chapter-01.md',
    accentClass: 'text-violet-400',
    icon: BookOpen,
  },
  {
    id: 'sillytavern-card',
    title: 'การ์ดตัวละคร SillyTavern',
    subtitle: 'เปิด Visual Studio ปั้นการ์ด V2 + Lorebook พร้อม Export เป็นไฟล์ PNG Card จริง',
    deliverable: 'character-card.json · Export PNG',
    accentClass: 'text-amber-400',
    icon: IdCard,
  },
  {
    id: 'web-ui-bundle',
    title: 'ออกแบบ Web UI หลายไฟล์',
    subtitle: 'เริ่มโปรเจกต์ HTML + CSS + JS แยกไฟล์พร้อม Live Preview Bundler อัตโนมัติ',
    deliverable: 'index.html · styles.css · app.js',
    accentClass: 'text-sky-400',
    icon: Globe,
  },
];

interface HomeHubViewProps {
  teams: TeamPreset[];
  workspaces: Record<string, TeamWorkspace>;
  activeTeamId: string;
  layoutStyle: StudioLayoutStyle;
  ornateTheme: StudioOrnateThemeId;
  onSelectOrnateTheme: (themeId: StudioOrnateThemeId) => void;
  onToggleLayoutStyle: (style: StudioLayoutStyle) => void;
  onResumeSession: (teamId: string, sessionId: string) => void;
  onOpenFile: (teamId: string, fileId: string, sessionId?: string | null) => void;
  onLaunchTemplate: (templateId: HomeStarterTemplateId) => void;
  onOpenCardStudio: () => void;
  onOpenRegexTester: () => void;
  onOpenPlaytest: () => void;
  onOpenBundleShare: () => void;
  onOpenAppearanceSettings: () => void;
  onEnterWorkspace: () => void;
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'เมื่อสักครู่';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} นาทีที่แล้ว`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ชม. ที่แล้ว`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay} วันที่แล้ว`;
  return new Date(ts).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
}

function getFileIcon(filename: string) {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) return <FileJson className="h-4 w-4 text-amber-400 shrink-0" />;
  if (lower.endsWith('.html') || lower.endsWith('.htm'))
    return <Globe className="h-4 w-4 text-emerald-400 shrink-0" />;
  if (lower.endsWith('.md') || lower.endsWith('.txt'))
    return <FileText className="h-4 w-4 text-sky-400 shrink-0" />;
  return <FileCode2 className="h-4 w-4 text-violet-400 shrink-0" />;
}

export const HomeHubView: React.FC<HomeHubViewProps> = ({
  teams,
  workspaces,
  activeTeamId,
  layoutStyle,
  ornateTheme,
  onSelectOrnateTheme,
  onToggleLayoutStyle,
  onResumeSession,
  onOpenFile,
  onLaunchTemplate,
  onOpenCardStudio,
  onOpenRegexTester,
  onOpenPlaytest,
  onOpenBundleShare,
  onOpenAppearanceSettings,
  onEnterWorkspace,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const isOrnate = layoutStyle === 'ornate';
  const ornateSpec = ORNATE_THEME_SPECS[ornateTheme];
  const activeOrnateMeta =
    STUDIO_ORNATE_THEMES.find((t) => t.id === ornateTheme) || STUDIO_ORNATE_THEMES[0];

  const teamById = useMemo(() => {
    const map = new Map<string, TeamPreset>();
    for (const t of teams) map.set(t.id, t);
    return map;
  }, [teams]);

  const recentSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: Array<{
      teamId: string;
      teamName: string;
      teamMembers: TeamPreset['members'];
      sessionId: string;
      title: string;
      updatedAt: number;
      messageCount: number;
      preview: string;
    }> = [];

    for (const [teamId, ws] of Object.entries(workspaces)) {
      const team = teamById.get(teamId);
      if (!team || !ws?.sessions) continue;
      for (const s of ws.sessions) {
        const lastReal = [...s.messages]
          .reverse()
          .find((m) => m.senderType !== 'system' && m.content.trim().length > 0);
        const preview = lastReal
          ? `${lastReal.speaker}: ${lastReal.content.replace(/\s+/g, ' ').slice(0, 90)}`
          : 'ห้องพร้อมเริ่มงาน — ยังไม่มีข้อความสนทนา';
        if (
          q &&
          !s.title.toLowerCase().includes(q) &&
          !team.name.toLowerCase().includes(q) &&
          !preview.toLowerCase().includes(q)
        ) {
          continue;
        }
        list.push({
          teamId,
          teamName: team.name,
          teamMembers: team.members,
          sessionId: s.id,
          title: s.title,
          updatedAt: s.updatedAt || s.createdAt,
          messageCount: s.messages.filter((m) => m.senderType !== 'system').length,
          preview,
        });
      }
    }

    return list.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
  }, [workspaces, teamById, searchQuery]);

  const recentFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list: Array<{
      teamId: string;
      teamName: string;
      file: ProjectFile;
    }> = [];

    for (const [teamId, ws] of Object.entries(workspaces)) {
      const team = teamById.get(teamId);
      if (!team || !ws?.files) continue;
      for (const file of ws.files) {
        if (
          q &&
          !file.filename.toLowerCase().includes(q) &&
          !team.name.toLowerCase().includes(q)
        ) {
          continue;
        }
        list.push({ teamId, teamName: team.name, file });
      }
    }

    return list.sort((a, b) => b.file.updatedAt - a.file.updatedAt).slice(0, 5);
  }, [workspaces, teamById, searchQuery]);

  const totals = useMemo(() => {
    let sessions = 0;
    let files = 0;
    for (const ws of Object.values(workspaces)) {
      sessions += ws.sessions?.length || 0;
      files += ws.files?.length || 0;
    }
    return { teams: teams.length, sessions, files };
  }, [teams.length, workspaces]);

  const activeTeam = teamById.get(activeTeamId) || teams[0];
  const latestSession = recentSessions[0];

  /* =========================================================================
     SHARED SECTION RENDERERS (wrapped in OrnateSectionCard when Ornate!)
     ========================================================================= */

  const recentChatsBody = (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {isOrnate ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
              style={{
                borderColor: ornateSpec.borderOuter,
                color: ornateSpec.isLight ? '#3d2a12' : '#fdf4ee',
                backgroundColor: ornateSpec.isLight
                  ? 'rgba(193,135,47,0.12)'
                  : 'rgba(255,255,255,0.06)',
              }}
            >
              <MessageSquare className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span>แชทล่าสุด</span>
            </span>
          ) : (
            <h2 className="text-sm font-semibold text-slate-100">แชทล่าสุดที่ทำค้าง</h2>
          )}
        </div>
        <button
          type="button"
          onClick={onEnterWorkspace}
          className={`text-xs transition-colors ${
            isOrnate
              ? 'ornate-serif-italic text-sky-300 hover:text-sky-200'
              : 'font-medium text-sky-400 hover:text-sky-300'
          }`}
        >
          {isOrnate ? 'Continue Your Story →' : 'ไปห้องแชทปัจจุบัน'}
        </button>
      </div>

      {recentSessions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800/80 p-5 text-center text-xs text-slate-400">
          ไม่พบห้องแชทที่ตรงกับคำค้นหา
        </div>
      ) : (
        <div className="space-y-2">
          {recentSessions.map((item) => (
            <button
              key={`${item.teamId}-${item.sessionId}`}
              type="button"
              onClick={() => onResumeSession(item.teamId, item.sessionId)}
              className="group flex w-full items-start justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#0D1424]/90 p-3.5 text-left hover:border-sky-500/50 hover:bg-[#162033]/80 transition-colors"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span className="text-[13.5px] font-semibold text-slate-100 truncate group-hover:text-sky-200 transition-colors">
                    {item.title}
                  </span>
                </div>
                <p className="text-xs text-slate-400 line-clamp-1">{item.preview}</p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 tabular-nums pt-0.5">
                  <span className="text-slate-300">{item.teamName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.messageCount} ข้อความ</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatRelativeTime(item.updatedAt)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end justify-between gap-2 shrink-0">
                <div className="flex items-center -space-x-1.5">
                  {item.teamMembers.slice(0, 3).map((m) => {
                    const s = getAgentColorInlineStyles(m.color);
                    return (
                      <span
                        key={m.id}
                        style={s.avatarStyle}
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[9.5px] font-semibold border ring-1 ring-[#0D1424]"
                      >
                        {m.name.slice(0, 1).toUpperCase()}
                      </span>
                    );
                  })}
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-sky-400 group-hover:translate-x-0.5 transition-all" />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const starterTemplatesBody = (
    <div className="space-y-3">
      <div>
        <h2
          className={`text-sm font-semibold text-slate-100 ${
            isOrnate ? 'ornate-thai-serif text-[15px]' : ''
          }`}
        >
          เริ่มงานด่วนจากแม่แบบ
        </h2>
        <p className="text-xs text-slate-400 mt-0.5">
          สร้างห้องแชทใหม่พร้อมไฟล์เริ่มต้นและโครงสร้างที่เหมาะกับงานใน 1 คลิก
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {HOME_STARTER_TEMPLATES.map((tpl) => {
          const Icon = tpl.icon;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onLaunchTemplate(tpl.id)}
              className="group flex flex-col justify-between gap-2.5 rounded-xl border border-slate-800/90 bg-[#0D1424]/90 p-3.5 text-left hover:border-sky-500/50 hover:bg-[#162033]/80 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Icon className={`h-4 w-4 ${tpl.accentClass} shrink-0`} />
                  <ArrowRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-sky-400 transition-colors" />
                </div>
                <div className="text-[13px] font-semibold text-slate-100">{tpl.title}</div>
                <p className="text-[11.5px] text-slate-400 leading-relaxed">{tpl.subtitle}</p>
              </div>
              <div className="pt-1.5 border-t border-slate-800/70 font-mono text-[10.5px] text-slate-500 truncate">
                {tpl.deliverable}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  const recentFilesBody = (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2
          className={`text-sm font-semibold text-slate-100 ${
            isOrnate ? 'ornate-thai-serif text-[15px]' : ''
          }`}
        >
          ไฟล์ที่เพิ่งแก้ใน Workbench
        </h2>
        <span className="text-[11px] font-mono tabular-nums text-slate-400">
          {recentFiles.length}/{totals.files}
        </span>
      </div>

      {recentFiles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#0D1424]/60 p-5 text-center space-y-1.5">
          <FileCode2 className="h-5 w-5 text-slate-500 mx-auto" />
          <div className="text-xs font-medium text-slate-300">ยังไม่มีไฟล์ใน Workbench</div>
          <p className="text-[11.5px] text-slate-500">
            เลือกแม่แบบทางซ้าย หรือเริ่มคุยกับทีมเพื่อสร้างไฟล์แรก
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800/90 bg-[#0D1424]/90 divide-y divide-slate-800/70 overflow-hidden">
          {recentFiles.map(({ teamId, teamName, file }) => {
            const latestVer = file.versions[file.versions.length - 1]?.version || 1;
            return (
              <button
                key={`${teamId}-${file.id}`}
                type="button"
                onClick={() => onOpenFile(teamId, file.id, file.sessionId)}
                className="group flex w-full items-center justify-between gap-3 px-3.5 py-2.5 min-h-[52px] text-left hover:bg-[#162033]/75 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {getFileIcon(file.filename)}
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-medium text-slate-100 truncate group-hover:text-sky-200 transition-colors">
                      {file.filename}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10.5px] text-slate-500 tabular-nums">
                      <span className="truncate">{teamName}</span>
                      <span aria-hidden="true">·</span>
                      <span>v{latestVer}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(file.updatedAt)}</span>
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-slate-500 group-hover:text-sky-400 shrink-0 transition-colors" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const studioToolsBody = (
    <div className="space-y-3">
      <h2
        className={`text-sm font-semibold text-slate-100 ${
          isOrnate ? 'ornate-thai-serif text-[15px]' : ''
        }`}
      >
        เครื่องมือสตูดิโอ
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
        <button
          type="button"
          onClick={onOpenCardStudio}
          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#0D1424]/90 px-3.5 py-3 min-h-[54px] text-left hover:border-amber-500/50 hover:bg-[#162033]/75 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <IdCard className="h-4 w-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                SillyTavern Card Studio (PNG)
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                แก้การ์ด V2 + Lorebook & ส่งออกไฟล์ .png ฝังข้อมูลจริง
              </div>
            </div>
          </div>
          <ArrowRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenRegexTester}
          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#0D1424]/90 px-3.5 py-3 min-h-[54px] text-left hover:border-emerald-500/50 hover:bg-[#162033]/75 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Regex className="h-4 w-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                Live Regex Tester
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                ทดสอบแพตเทิร์น & Replace สด รองรับ SillyTavern Regex JSON
              </div>
            </div>
          </div>
          <ArrowRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenPlaytest}
          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#0D1424]/90 px-3.5 py-3 min-h-[54px] text-left hover:border-violet-500/50 hover:bg-[#162033]/75 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Sparkles className="h-4 w-4 text-violet-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                Playtest Simulator Sandbox
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                ลองเล่นการ์ดตัวละคร / เกมลูป และส่งผลให้ทีมแก้สด
              </div>
            </div>
          </div>
          <ArrowRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenBundleShare}
          className="flex items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#0D1424]/90 px-3.5 py-3 min-h-[54px] text-left hover:border-sky-500/50 hover:bg-[#162033]/75 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <Package className="h-4 w-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">
                แชร์ชุดทีม / Pipeline / สกิล
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                ส่งออกและนำเข้าชุดสูตรสตูดิโอในไฟล์ .json เดียว
              </div>
            </div>
          </div>
          <ArrowRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="studio-pane-main relative z-10 flex h-full flex-col bg-[#0F172A] overflow-y-auto">
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-7 py-5 sm:py-7 space-y-6 pb-16">
        {isOrnate ? (
          <>
            {/* ===============================================================
                ORNATE TOP FLOATING CAPSULE BAR
                =============================================================== */}
            <div
              className="flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 backdrop-blur-xl"
              style={{
                backgroundColor: ornateSpec.cardFill,
                borderColor: ornateSpec.borderOuter,
                boxShadow: `0 10px 30px -14px rgba(0,0,0,0.55), inset 0 1px 0 ${ornateSpec.goldSoft}`,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl border shrink-0"
                  style={{
                    borderColor: ornateSpec.borderOuter,
                    background: ornateSpec.isLight
                      ? 'rgba(193,135,47,0.12)'
                      : 'rgba(255,255,255,0.06)',
                  }}
                >
                  <OrnateThemeEmblem theme={ornateTheme} size={28} uid="topbar" />
                </div>
                <div className="min-w-0">
                  <div className="ornate-display-font text-sm sm:text-base font-bold tracking-wider text-slate-100 truncate">
                    AGENT WORKBENCH
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAppearanceSettings}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 min-h-[36px] text-xs font-medium text-slate-100 transition-colors hover:opacity-90 whitespace-nowrap"
                  style={{
                    borderColor: ornateSpec.borderOuter,
                    backgroundColor: ornateSpec.isLight
                      ? 'rgba(193,135,47,0.14)'
                      : 'rgba(255,255,255,0.07)',
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span className="truncate max-w-[110px] sm:max-w-none">
                    {activeOrnateMeta.thaiLabel}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleLayoutStyle('clean')}
                  title="สลับกลับโหมดเรียบ (Clean IDE)"
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 min-h-[36px] text-[11px] font-medium text-slate-300 hover:text-slate-100 transition-colors whitespace-nowrap"
                  style={{ borderColor: ornateSpec.borderInner }}
                >
                  <Layers className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Clean UI</span>
                </button>
              </div>
            </div>

            {/* ===============================================================
                1-TAP ORNATE THEME SWITCHER STRIP
                =============================================================== */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
              {STUDIO_ORNATE_THEMES.map((t) => {
                const active = ornateTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onSelectOrnateTheme(t.id)}
                    className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 min-h-[38px] text-xs font-medium transition-all shrink-0 backdrop-blur-md"
                    style={
                      active
                        ? {
                            background: `linear-gradient(135deg, ${t.swatches[2]}dd, ${t.swatches[3]}cc)`,
                            borderColor: t.swatches[2],
                            color: t.isLight ? '#fffdf8' : '#160a14',
                            boxShadow: `0 6px 20px -6px ${t.swatches[2]}aa`,
                            fontWeight: 600,
                          }
                        : {
                            backgroundColor: ornateSpec.cardFill,
                            borderColor: ornateSpec.borderInner,
                            color: ornateSpec.isLight ? '#3d352a' : '#e2d8e0',
                          }
                    }
                  >
                    <OrnateThemeEmblem theme={t.id} size={18} uid={`pill-${t.id}`} />
                    <span>{t.thaiLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* ===============================================================
                GRAND ORNATE HERO SANCTUARY CARD
                =============================================================== */}
            <OrnateHeroFrame theme={ornateTheme} uid="home-hero">
              <div className="flex flex-col items-center text-center max-w-xl mx-auto">
                <div
                  className="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.26em]"
                  style={{ color: ornateSpec.gold }}
                >
                  {ornateSpec.eyebrow}
                </div>

                <h1 className="ornate-display-font mt-2 text-2xl sm:text-4xl font-bold tracking-[0.06em] text-slate-100">
                  OUR STUDIO
                </h1>

                <div className="mt-3">
                  <OrnateRibbonBadge theme={ornateTheme} label={ornateSpec.ribbonDefault} />
                </div>

                <p className="ornate-thai-serif italic mt-4 text-[13.5px] sm:text-[15px] leading-relaxed text-slate-200/90 max-w-md">
                  {ornateSpec.tagline}
                </p>

                {/* Live Search Input inside Ornate Hero */}
                <div className="mt-5 w-full max-w-md relative">
                  <Search
                    className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4"
                    style={{ color: ornateSpec.gold }}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาห้องแชท ทีม หรือไฟล์ใน Workbench..."
                    className="w-full rounded-full border py-2.5 pl-11 pr-4 text-xs sm:text-[13px] text-slate-100 placeholder:text-slate-400 focus:outline-none transition-colors"
                    style={{
                      backgroundColor: ornateSpec.isLight
                        ? 'rgba(255,255,255,0.72)'
                        : 'rgba(0,0,0,0.28)',
                      borderColor: ornateSpec.borderInner,
                    }}
                  />
                </div>

                {/* Stats + Primary Continue CTA */}
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (latestSession) {
                        onResumeSession(latestSession.teamId, latestSession.sessionId);
                      } else {
                        onEnterWorkspace();
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-sky-500 px-5 py-2.5 min-h-[42px] text-xs font-semibold hover:opacity-95 transition-all shadow-lg whitespace-nowrap"
                  >
                    <span>
                      {latestSession ? 'ลุยงานต่อล่าสุด' : `เข้าห้อง ${activeTeam?.name || ''}`}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                  <div className="flex items-center gap-2 text-[11.5px] text-slate-300 tabular-nums">
                    <span>{totals.teams} ทีม</span>
                    <span aria-hidden="true">·</span>
                    <span>{totals.sessions} แชท</span>
                    <span aria-hidden="true">·</span>
                    <span>{totals.files} ไฟล์</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{APP_VERSION}</span>
                  </div>
                </div>
              </div>
            </OrnateHeroFrame>

            {/* Ornate 2-Column Dashboard Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-5">
                <OrnateSectionCard theme={ornateTheme} uid="sec-chats">
                  {recentChatsBody}
                </OrnateSectionCard>
                <OrnateSectionCard theme={ornateTheme} uid="sec-templates">
                  {starterTemplatesBody}
                </OrnateSectionCard>
              </div>
              <div className="lg:col-span-5 space-y-5">
                <OrnateSectionCard theme={ornateTheme} uid="sec-files">
                  {recentFilesBody}
                </OrnateSectionCard>
                <OrnateSectionCard theme={ornateTheme} uid="sec-tools">
                  {studioToolsBody}
                </OrnateSectionCard>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* ===============================================================
                CLEAN IDE MODE (Lightweight, Fast, Crisp)
                =============================================================== */}
            <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800/80">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Layers className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span>Agent Workbench Studio</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{APP_VERSION}</span>
                  <span aria-hidden="true">·</span>
                  <span>โหมดเรียบ</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-100">
                  พร้อมลุยงานต่อจากที่ค้างไว้
                </h1>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-400 tabular-nums">
                  <span>{totals.teams} ทีม AI</span>
                  <span aria-hidden="true">·</span>
                  <span>{totals.sessions} ห้องแชท</span>
                  <span aria-hidden="true">·</span>
                  <span>{totals.files} ไฟล์ใน Workbench</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleLayoutStyle('ornate')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/10 px-3 py-2 min-h-[40px] text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <span>โหมดตกแต่ง SVG</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAppearanceSettings}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 min-h-[40px] text-xs font-medium text-slate-300 hover:border-sky-500/40 hover:text-slate-100 transition-colors whitespace-nowrap"
                >
                  <Palette className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  <span className="hidden sm:inline">ธีม</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (latestSession) {
                      onResumeSession(latestSession.teamId, latestSession.sessionId);
                    } else {
                      onEnterWorkspace();
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap"
                >
                  <span>
                    {latestSession ? 'ทำงานต่อล่าสุด' : `เข้าห้อง ${activeTeam?.name || ''}`}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 space-y-6">
                <section>{recentChatsBody}</section>
                <section>{starterTemplatesBody}</section>
              </div>
              <div className="lg:col-span-5 space-y-6">
                <section>{recentFilesBody}</section>
                <section>{studioToolsBody}</section>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
