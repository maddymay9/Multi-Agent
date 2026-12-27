import React from 'react';
import {
  Layers,
  Plus,
  Settings,
  Users,
  Pencil,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  HardDrive,
  Activity,
  Sparkles,
  BookOpen,
  Sliders,
  History,
  Package,
  Home,
  IdCard,
  Regex,
  FolderGit2,
} from 'lucide-react';
import { ApiSettings, TeamPreset } from '../types';
import { getAgentColorInlineStyles } from '../data/presets';
import { APP_VERSION } from '../data/changelog';
import { PWAInstallButton } from './PWAInstallButton';
import { StudioSettingsTabInput } from './StudioSettingsModal';

interface SidebarProps {
  teams: TeamPreset[];
  activeTeamId: string;
  apiSettings: ApiSettings;
  serverKeyConfigured: boolean;
  activeSkillsCount: number;
  usageCallsCount: number;
  hasUnreadUpdate: boolean;
  isHomeHubOpen: boolean;
  onOpenHomeHub: () => void;
  onSelectTeam: (teamId: string) => void;
  onCreateTeam: () => void;
  onEditTeam: (team: TeamPreset) => void;
  onOpenApiSettings: () => void;
  onSelectApiPreset: (presetId: string) => void;
  onOpenBackupModal: () => void;
  onOpenUsageStats: () => void;
  onOpenSkillsModal: () => void;
  onOpenBundleShare: () => void;
  onOpenCardStudio: () => void;
  onOpenRegexTester: () => void;
  onOpenGitHubStudio: () => void;
  onOpenStudioSettings: (tab?: StudioSettingsTabInput) => void;
  onOpenUpdateLog: () => void;
  onOpenHandbook: (topic?: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  teams,
  activeTeamId,
  apiSettings,
  serverKeyConfigured,
  activeSkillsCount,
  usageCallsCount,
  hasUnreadUpdate,
  isHomeHubOpen,
  onOpenHomeHub,
  onSelectTeam,
  onCreateTeam,
  onEditTeam,
  onOpenApiSettings,
  onSelectApiPreset,
  onOpenBackupModal,
  onOpenUsageStats,
  onOpenSkillsModal,
  onOpenBundleShare,
  onOpenCardStudio,
  onOpenRegexTester,
  onOpenGitHubStudio,
  onOpenStudioSettings,
  onOpenUpdateLog,
  onOpenHandbook,
}) => {
  const isReady =
    apiSettings.provider === 'openai-compatible'
      ? apiSettings.baseUrl.trim().length > 0
      : apiSettings.apiKey.trim().length > 0 ||
        apiSettings.baseUrl.trim().length > 0 ||
        serverKeyConfigured;

  const presets = apiSettings.presets || [];

  return (
    <aside className="studio-pane-side flex h-full flex-col bg-[#0D1424] lg:border-r border-slate-800/90 select-none overflow-hidden">
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-2 px-4 h-12 border-b border-slate-800/80 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500/15 text-sky-400 border border-sky-500/25 shrink-0">
            <Layers className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-100 truncate">
            Agent Workbench
          </span>
        </div>
        <button
          type="button"
          onClick={onOpenUpdateLog}
          title={`ดูประวัติการอัปเดต ${APP_VERSION} และเช็กลิสต์วิธีเทส`}
          className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 font-mono text-[11px] tabular-nums text-slate-400 hover:bg-slate-800/80 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
        >
          {hasUnreadUpdate && (
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-sky-400" />
          )}
          <span>{APP_VERSION}</span>
        </button>
      </div>

      {/* Team Presets Section */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3.5">
        <button
          type="button"
          onClick={onOpenHomeHub}
          className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
            isHomeHubOpen
              ? 'border-sky-500/40 bg-sky-500/15 text-sky-100'
              : 'border-transparent text-slate-300 hover:bg-slate-800/55 hover:text-slate-100'
          }`}
        >
          <Home className={`h-3.5 w-3.5 shrink-0 ${isHomeHubOpen ? 'text-sky-400' : 'text-slate-400'}`} />
          <span>หน้าหลัก (Home Hub)</span>
        </button>

        <div className="flex items-center justify-between px-1.5">
          <span className="text-xs font-medium text-slate-400">ทีม AI</span>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {teams.length}
          </span>
        </div>

        <div className="space-y-1">
          {teams.map((team) => {
            const isActive = team.id === activeTeamId;
            const activeCount = team.members.filter((m) => !m.muted).length;
            return (
              <div
                key={team.id}
                className={`group relative rounded-lg border transition-colors duration-150 ${
                  isActive
                    ? 'bg-slate-800/75 border-slate-700/80 text-slate-100'
                    : 'bg-transparent border-transparent hover:bg-slate-800/40 text-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTeam(team.id)}
                  className="w-full text-left px-3 py-2 pr-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 rounded-lg"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Users
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-sky-400' : 'text-slate-500'
                      }`}
                    />
                    <span className="text-[13.5px] font-medium truncate">{team.name}</span>
                  </div>

                  <p className="mt-1 text-[11.5px] text-slate-400 line-clamp-2 leading-relaxed">
                    {team.description}
                  </p>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex items-center -space-x-1.5">
                      {team.members.slice(0, 6).map((member) => {
                        const style = getAgentColorInlineStyles(member.color);
                        return (
                          <span
                            key={member.id}
                            title={`${member.name} (${member.role})`}
                            style={member.muted ? undefined : style.avatarStyle}
                            className={`inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold border ring-1 ring-[#0D1424] ${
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
                    <span className="text-[11px] text-slate-500 font-mono tabular-nums whitespace-nowrap">
                      {activeCount}/{team.members.length}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditTeam(team);
                  }}
                  title="แก้ไขทีมนี้"
                  aria-label={`แก้ไขทีม ${team.name}`}
                  className="absolute right-2 top-2 p-1.5 rounded-md text-slate-400 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 hover:text-slate-100 hover:bg-slate-700/70 transition-all duration-150"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Create / Edit Team Action */}
        <button
          type="button"
          onClick={onCreateTeam}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-700/80 bg-transparent px-3 py-2 text-xs font-medium text-slate-300 hover:border-sky-500/50 hover:bg-slate-800/40 hover:text-sky-300 transition-colors duration-150 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5 shrink-0" />
          <span>สร้าง / แก้ไขทีม</span>
        </button>

        {/* Studio Quick Access Links */}
        <div className="pt-2.5 border-t border-slate-800/80 space-y-0.5">
          <button
            type="button"
            onClick={onOpenSkillsModal}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800/55 hover:text-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              <span>Skills Library</span>
            </span>
            {activeSkillsCount > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-emerald-400">
                {activeSkillsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenCardStudio}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800/55 hover:text-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <IdCard className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="truncate">SillyTavern Card Studio</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenRegexTester}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800/55 hover:text-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Regex className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">Live Regex Tester</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenGitHubStudio}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800/55 hover:text-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <FolderGit2 className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span className="truncate">GitHub Repo Studio</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenBundleShare}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800/55 hover:text-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Package className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span className="truncate">แชร์ชุดทีม / Pipeline</span>
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenUsageStats}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800/55 hover:text-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-sky-400" />
              <span>API Usage & Latency</span>
            </span>
            {usageCallsCount > 0 && (
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {usageCallsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenUpdateLog}
            className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800/55 hover:text-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <History className="h-3.5 w-3.5 text-sky-400" />
              <span>อัปเดต & วิธีเทส</span>
            </span>
            {hasUnreadUpdate && (
              <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-sky-400">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                <span>ใหม่</span>
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenHandbook('overview')}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-300 hover:bg-slate-800/55 hover:text-slate-100 transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5 text-violet-400" />
            <span>คู่มือ Studio Handbook</span>
          </button>
        </div>
      </div>

      {/* Compact Unified Footer */}
      <div className="border-t border-slate-800/80 p-2.5 shrink-0 bg-[#0B1120]/85 space-y-1.5">
        <PWAInstallButton />

        {/* Unified API Preset & Backend Card */}
        <div className="rounded-lg border border-slate-800/90 bg-slate-900/60 overflow-hidden">
          <button
            type="button"
            onClick={onOpenApiSettings}
            className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left hover:bg-slate-800/70 transition-colors focus-visible:outline-none"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Settings className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[11.5px] font-medium text-slate-200 truncate">
                  API & Backend
                </div>
                <div className="flex items-center gap-1 text-[10.5px] text-slate-400 truncate">
                  {!isReady ? (
                    <>
                      <KeyRound className="h-2.5 w-2.5 text-amber-400 shrink-0" />
                      <span className="text-amber-300 truncate">ตั้งค่า API Key</span>
                    </>
                  ) : apiSettings.lastTestStatus === 'ok' ? (
                    <>
                      <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400 shrink-0" />
                      <span className="truncate font-mono">{apiSettings.selectedModel}</span>
                    </>
                  ) : apiSettings.lastTestStatus === 'error' ? (
                    <>
                      <AlertCircle className="h-2.5 w-2.5 text-rose-400 shrink-0" />
                      <span className="text-rose-300 truncate">เชื่อมต่อไม่สำเร็จ</span>
                    </>
                  ) : (
                    <span className="truncate font-mono">{apiSettings.selectedModel}</span>
                  )}
                </div>
              </div>
            </div>
          </button>

          {presets.length > 1 && (
            <div className="border-t border-slate-800/80 px-2.5 py-1.5 bg-slate-950/35">
              <select
                aria-label="เลือกตลับ API ที่ใช้งาน"
                value={apiSettings.activePresetId || presets[0].id}
                onChange={(e) => onSelectApiPreset(e.target.value)}
                className="w-full bg-transparent text-[11px] font-medium text-sky-300 focus:outline-none cursor-pointer"
              >
                {presets.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0F172A] text-slate-100">
                    ตลับ: {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onOpenStudioSettings('appearance')}
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-medium text-slate-300 hover:bg-slate-800/80 hover:text-sky-300 transition-colors whitespace-nowrap"
          >
            <Sliders className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span>ตั้งค่า</span>
          </button>
          <button
            type="button"
            onClick={onOpenBackupModal}
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11.5px] font-medium text-slate-300 hover:bg-slate-800/80 hover:text-slate-100 transition-colors whitespace-nowrap"
          >
            <HardDrive className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>Backup</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
