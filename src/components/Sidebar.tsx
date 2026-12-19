import React, { useRef, useState } from 'react';
import {
  Layers,
  Plus,
  Settings,
  Users,
  Pencil,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Download,
  Upload,
} from 'lucide-react';
import { ApiSettings, TeamPreset } from '../types';
import { getAgentColorInlineStyles } from '../data/presets';

interface SidebarProps {
  teams: TeamPreset[];
  activeTeamId: string;
  apiSettings: ApiSettings;
  serverKeyConfigured: boolean;
  onSelectTeam: (teamId: string) => void;
  onCreateTeam: () => void;
  onEditTeam: (team: TeamPreset) => void;
  onOpenApiSettings: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => { ok: boolean; message: string };
}

export const Sidebar: React.FC<SidebarProps> = ({
  teams,
  activeTeamId,
  apiSettings,
  serverKeyConfigured,
  onSelectTeam,
  onCreateTeam,
  onEditTeam,
  onOpenApiSettings,
  onExportBackup,
  onImportBackup,
}) => {
  const importInputRef = useRef<HTMLInputElement>(null);
  const [backupNotice, setBackupNotice] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  const isReady =
    apiSettings.provider === 'openai-compatible'
      ? apiSettings.baseUrl.trim().length > 0
      : apiSettings.apiKey.trim().length > 0 ||
        apiSettings.baseUrl.trim().length > 0 ||
        serverKeyConfigured;

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportBackup(text);
      setBackupNotice({
        type: result.ok ? 'ok' : 'error',
        text: result.message,
      });
      window.setTimeout(() => setBackupNotice(null), 4000);
    };
    reader.readAsText(file);
  };

  return (
    <aside className="flex h-full flex-col bg-[#0D1424] lg:border-r border-slate-800/90 select-none overflow-hidden">
      {/* Brand Header */}
      <div className="flex items-center gap-2.5 px-4 h-13 border-b border-slate-800/80 shrink-0">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sky-500/15 text-sky-400 border border-sky-500/25 shrink-0">
          <Layers className="h-4 w-4" />
        </div>
        <span className="text-sm font-semibold tracking-tight text-slate-100 truncate">
          Agent Workbench
        </span>
      </div>

      {/* Team Presets Section */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-medium text-slate-400">Team Presets</span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {teams.length}
          </span>
        </div>

        <div className="space-y-1.5">
          {teams.map((team) => {
            const isActive = team.id === activeTeamId;
            const activeCount = team.members.filter((m) => !m.muted).length;
            return (
              <div
                key={team.id}
                className={`group relative rounded-lg border transition-colors duration-150 ${
                  isActive
                    ? 'bg-slate-800/75 border-slate-700/90 text-slate-100'
                    : 'bg-transparent border-transparent hover:bg-slate-800/40 text-slate-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTeam(team.id)}
                  className="w-full text-left px-3 py-2.5 pr-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 rounded-lg"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Users
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isActive ? 'text-sky-400' : 'text-slate-500'
                      }`}
                    />
                    <span className="text-sm font-medium truncate">{team.name}</span>
                  </div>

                  <p className="mt-1 text-xs text-slate-400 line-clamp-2 leading-relaxed">
                    {team.description}
                  </p>

                  {/* Member Avatar Stack + Quiet Metadata */}
                  <div className="mt-2.5 flex items-center justify-between gap-2">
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
                      {activeCount}/{team.members.length} active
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
                  className="absolute right-2 top-2.5 p-1.5 rounded-md text-slate-400 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 hover:text-slate-100 hover:bg-slate-700/70 transition-all duration-150"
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
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700/90 bg-slate-900/40 px-3 py-2.5 text-xs font-medium text-slate-300 hover:border-sky-500/50 hover:bg-slate-800/60 hover:text-sky-300 transition-colors duration-150 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5 shrink-0" />
          <span>สร้าง/แก้ไขทีม</span>
        </button>
      </div>

      {/* Bottom Backup & API Settings Footer */}
      <div className="border-t border-slate-800/90 p-3 shrink-0 bg-[#0B1120]/80 space-y-2">
        {backupNotice && (
          <div
            className={`rounded-md border px-2.5 py-1.5 text-[11px] ${
              backupNotice.type === 'ok'
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
            }`}
          >
            {backupNotice.text}
          </div>
        )}

        {/* Export / Import Workspace Backup */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              onExportBackup();
              setBackupNotice({ type: 'ok', text: 'ดาวน์โหลดไฟล์สำรอง .json แล้ว' });
              window.setTimeout(() => setBackupNotice(null), 3000);
            }}
            title="สำรองข้อมูลทีม แชททุก Branch Bible และไฟล์ทั้งหมด (.json)"
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:border-slate-700 hover:text-sky-300 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Export</span>
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            title="นำเข้าไฟล์สำรอง Workspace (.json)"
            className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-800 bg-slate-900/70 px-2 py-1.5 text-[11px] font-medium text-slate-300 hover:border-slate-700 hover:text-emerald-300 transition-colors whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span>Import</span>
          </button>
        </div>

        {/* API & Backend Settings Trigger */}
        <button
          type="button"
          onClick={onOpenApiSettings}
          className="flex w-full items-center justify-between gap-2.5 rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-2.5 text-left hover:border-slate-700 hover:bg-slate-800/80 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Settings className="h-4 w-4 text-slate-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-200 truncate">
                API & Backend Settings
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                {!isReady ? (
                  <>
                    <KeyRound className="h-3 w-3 text-amber-400 shrink-0" />
                    <span className="text-amber-300 truncate">ตั้งค่า Backend / API Key</span>
                  </>
                ) : apiSettings.lastTestStatus === 'ok' ? (
                  <>
                    <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                    <span className="truncate font-mono">{apiSettings.selectedModel}</span>
                  </>
                ) : apiSettings.lastTestStatus === 'error' ? (
                  <>
                    <AlertCircle className="h-3 w-3 text-rose-400 shrink-0" />
                    <span className="text-rose-300 truncate">เชื่อมต่อไม่สำเร็จ</span>
                  </>
                ) : (
                  <span className="truncate font-mono">{apiSettings.selectedModel}</span>
                )}
              </div>
            </div>
          </div>
        </button>
      </div>
    </aside>
  );
};
