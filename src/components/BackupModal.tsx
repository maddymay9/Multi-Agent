import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  Lock,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  HardDrive,
} from 'lucide-react';
import {
  ApiSettings,
  ApiUsageRecord,
  SkillItem,
  TeamPreset,
  TeamWorkspace,
  UiPreferences,
  WorkspaceBackupPayload,
} from '../types';
import {
  BackupSelectionOptions,
  createWorkspaceBackup,
  parseWorkspaceBackup,
} from '../utils/storage';
import {
  decryptBackupEnvelope,
  encryptBackupString,
  isEncryptedBackupEnvelope,
} from '../utils/crypto';
import { triggerTextDownload } from '../utils/exporters';

interface BackupModalProps {
  isOpen: boolean;
  teams: TeamPreset[];
  workspaces: Record<string, TeamWorkspace>;
  activeTeamId: string;
  skills: SkillItem[];
  uiPrefs: UiPreferences;
  apiSettings: ApiSettings;
  usageRecords: ApiUsageRecord[];
  onApplyImport: (payload: WorkspaceBackupPayload, mode: 'replace' | 'merge') => void;
  onClose: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  isOpen,
  teams,
  workspaces,
  activeTeamId,
  skills,
  uiPrefs,
  apiSettings,
  usageRecords,
  onApplyImport,
  onClose,
}) => {
  const [tab, setTab] = useState<'export' | 'import'>('export');
  const [options, setOptions] = useState<BackupSelectionOptions>({
    includeChatsAndTeams: true,
    includeBible: true,
    includeFiles: true,
    includeSkillsAndUi: true,
    includeApiSettings: false,
  });
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [rawImportText, setRawImportText] = useState<string | null>(null);
  const [importFilename, setImportFilename] = useState('');
  const [needsPassword, setNeedsPassword] = useState(false);
  const [importPassphrase, setImportPassphrase] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleExport = async () => {
    setStatus(null);
    if (options.includeApiSettings && exportPassphrase.trim().length < 4) {
      setStatus({
        type: 'error',
        text: 'เมื่อแนบตลับ API / API Key กรุณาตั้งรหัสผ่านเข้ารหัสอย่างน้อย 4 ตัวอักษรเพื่อความปลอดภัย',
      });
      return;
    }

    try {
      const payload = createWorkspaceBackup({
        teams,
        workspaces,
        activeTeamId,
        skills,
        uiPrefs,
        apiSettings,
        usageRecords,
        options,
      });
      const rawJson = JSON.stringify(payload, null, 2);
      const stamp = new Date().toISOString().slice(0, 10);

      if (exportPassphrase.trim().length > 0) {
        const envelope = await encryptBackupString(rawJson, exportPassphrase.trim());
        triggerTextDownload(
          `agent-studio-encrypted-${stamp}.json`,
          JSON.stringify(envelope, null, 2),
          'application/json;charset=utf-8'
        );
        setStatus({
          type: 'ok',
          text: 'ส่งออกไฟล์สำรองแบบเข้ารหัส AES-256 สำเร็จแล้ว พร้อมย้ายไปเปิดเครื่องใหม่',
        });
      } else {
        triggerTextDownload(
          `agent-studio-backup-${stamp}.json`,
          rawJson,
          'application/json;charset=utf-8'
        );
        setStatus({
          type: 'ok',
          text: 'ดาวน์โหลดไฟล์สำรองข้อมูล .json เรียบร้อยแล้ว',
        });
      }
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์สำรองได้',
      });
    }
  };

  const handlePickImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatus(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      setRawImportText(text);
      setImportFilename(file.name);
      if (isEncryptedBackupEnvelope(parsed)) {
        setNeedsPassword(true);
      } else {
        setNeedsPassword(false);
      }
    } catch {
      setStatus({ type: 'error', text: 'ไฟล์ที่เลือกไม่ใช่ JSON ที่ถูกต้อง' });
    }
  };

  const handleConfirmImport = async () => {
    if (!rawImportText) return;
    setStatus(null);
    try {
      let jsonStr = rawImportText;
      if (needsPassword) {
        if (!importPassphrase.trim()) {
          setStatus({ type: 'error', text: 'กรุณาใส่รหัสผ่านเพื่อถอดรหัสไฟล์สำรองนี้' });
          return;
        }
        const parsedEnv = JSON.parse(rawImportText);
        jsonStr = await decryptBackupEnvelope(parsedEnv, importPassphrase.trim());
      }
      const payload = parseWorkspaceBackup(jsonStr);
      onApplyImport(payload, importMode);
      setStatus({
        type: 'ok',
        text: `นำเข้าข้อมูลสำเร็จ (${payload.teams.length} ทีม · โหมด ${
          importMode === 'merge' ? 'ผสานรวมกับของเดิม' : 'เขียนทับทั้งหมด'
        })`,
      });
      setRawImportText(null);
      setImportFilename('');
      setImportPassphrase('');
      setNeedsPassword(false);
    } catch (err) {
      setStatus({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'รหัสผ่านไม่ถูกต้องหรือไฟล์สำรองเสียหาย',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl max-h-[90dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <HardDrive className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Backup & ย้ายเครื่อง (Migration)
              </h2>
              <p className="text-xs text-slate-400">
                สำรองทีม แชท Bible ไฟล์โปรเจค สกิล ธีม และตลับ API (เข้ารหัส AES-GCM ได้)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-slate-800 bg-[#0B1120] p-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setTab('export');
              setStatus(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              tab === 'export'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>ส่งออก (Export)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('import');
              setStatus(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              tab === 'import'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>นำเข้า (Import)</span>
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {status && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
                status.type === 'ok'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
              }`}
            >
              {status.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          {tab === 'export' ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2.5">
                <div className="text-xs font-semibold text-slate-200">เลือกข้อมูลที่จะสำรอง</div>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.includeChatsAndTeams}
                    onChange={(e) =>
                      setOptions({ ...options, includeChatsAndTeams: e.target.checked })
                    }
                    className="rounded border-slate-600 bg-slate-900 text-sky-500"
                  />
                  <span>ทีมสมาชิก & ประวัติแชททุก Branch ({teams.length} ทีม)</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.includeBible}
                    onChange={(e) => setOptions({ ...options, includeBible: e.target.checked })}
                    className="rounded border-slate-600 bg-slate-900 text-sky-500"
                  />
                  <span>Project Bible (ความจำหลักข้ามแชททั้งหมด)</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.includeFiles}
                    onChange={(e) => setOptions({ ...options, includeFiles: e.target.checked })}
                    className="rounded border-slate-600 bg-slate-900 text-sky-500"
                  />
                  <span>ไฟล์โปรเจคใน Workbench ทั้งหมด (รวมไฟล์ใหญ่ใน IndexedDB)</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.includeSkillsAndUi}
                    onChange={(e) =>
                      setOptions({ ...options, includeSkillsAndUi: e.target.checked })
                    }
                    className="rounded border-slate-600 bg-slate-900 text-sky-500"
                  />
                  <span>Studio Skills ({skills.length} สกิล), ธีม, และสถิติ Usage</span>
                </label>

                <div className="pt-2 border-t border-slate-800">
                  <label className="flex items-center gap-2 text-xs text-amber-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={options.includeApiSettings}
                      onChange={(e) =>
                        setOptions({ ...options, includeApiSettings: e.target.checked })
                      }
                      className="rounded border-slate-600 bg-slate-900 text-amber-500"
                    />
                    <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                    <span>แนบตลับ API Presets & API Keys ด้วย (บังคับตั้งรหัสผ่านเข้ารหัส)</span>
                  </label>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Lock className="h-3.5 w-3.5 text-sky-400" />
                  <span>
                    รหัสผ่านเข้ารหัส AES-256{' '}
                    {options.includeApiSettings ? '(จำเป็น)' : '(ไม่บังคับ — เว้นว่างได้)'}
                  </span>
                </label>
                <input
                  type="password"
                  value={exportPassphrase}
                  onChange={(e) => setExportPassphrase(e.target.value)}
                  placeholder="ตั้งรหัสผ่านสำหรับล็อกไฟล์สำรอง..."
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleExport}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 py-2.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>
                  {exportPassphrase.trim()
                    ? 'ดาวน์โหลดไฟล์สำรองแบบเข้ารหัส (.json)'
                    : 'ดาวน์โหลดไฟล์สำรองทั้งหมด (.json)'}
                </span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handlePickImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-700 bg-[#0B1120] p-6 text-center hover:border-sky-500/60 transition-colors"
              >
                <Upload className="h-6 w-6 text-sky-400" />
                <div className="text-xs font-medium text-slate-200">
                  {importFilename ? `ไฟล์ที่เลือก: ${importFilename}` : 'คลิกเพื่อเลือกไฟล์สำรอง .json'}
                </div>
                <div className="text-[11px] text-slate-500">
                  รองรับทั้งไฟล์สำรองปกติและไฟล์สำรองที่เข้ารหัส AES-256
                </div>
              </button>

              {needsPassword && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                    <ShieldCheck className="h-4 w-4 text-amber-400" />
                    <span>ไฟล์นี้ถูกเข้ารหัสไว้ กรุณาใส่รหัสผ่านเพื่อปลดล็อก</span>
                  </div>
                  <input
                    type="password"
                    value={importPassphrase}
                    onChange={(e) => setImportPassphrase(e.target.value)}
                    placeholder="ใส่รหัสผ่านที่ตั้งไว้ตอน Export..."
                    className="w-full rounded-lg border border-amber-500/40 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 focus:outline-none"
                  />
                </div>
              )}

              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="text-xs font-semibold text-slate-200">รูปแบบการนำเข้าข้อมูล</div>
                <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                    className="mt-0.5 text-sky-500"
                  />
                  <span>
                    <strong>ผสานรวม (Merge — แนะนำ):</strong> เก็บข้อมูลเดิมในเครื่องนี้ไว้ แล้วเติมทีม แชท ไฟล์ และสกิลที่ยังไม่มีเข้ามาเพิ่ม
                  </span>
                </label>
                <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="mt-0.5 text-rose-500"
                  />
                  <span>
                    <strong>เขียนทับทั้งหมด (Replace All):</strong> แทนที่ข้อมูลทั้งหมดในเครื่องนี้ด้วยไฟล์สำรอง (เหมาะตอนย้ายมาเครื่องใหม่แกะกล่อง)
                  </span>
                </label>
              </div>

              <button
                type="button"
                disabled={!rawImportText}
                onClick={handleConfirmImport}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-2.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors"
              >
                <Upload className="h-4 w-4" />
                <span>ยืนยันการนำเข้าข้อมูล</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
