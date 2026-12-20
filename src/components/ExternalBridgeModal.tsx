import React, { useMemo, useState } from 'react';
import {
  X,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  ArrowDownToLine,
  ClipboardPaste,
  BookMarked,
  FileCode2,
  Wand2,
} from 'lucide-react';
import {
  ChatMessage,
  FileIntentMode,
  ProjectBibleItem,
  ProjectFile,
  SkillItem,
  TeamPreset,
  WorkshopPhase,
} from '../types';
import { buildExternalBridgePrompt } from '../services/geminiService';

export type ExternalBridgeTarget = 'gemini-pro' | 'claude';

interface ExternalBridgeModalProps {
  isOpen: boolean;
  team: TeamPreset;
  history: ChatMessage[];
  files: ProjectFile[];
  bible: ProjectBibleItem[];
  activeSkills: SkillItem[];
  workshopPhase: WorkshopPhase;
  fileIntentMode: FileIntentMode;
  compactedMemory?: string;
  compactedUpToCount?: number;
  initialPrompt?: string;
  onImportReply: (rawReply: string, target: ExternalBridgeTarget, userPromptUsed: string) => void;
  onClose: () => void;
}

const TARGET_INFO: Record<
  ExternalBridgeTarget,
  {
    label: string;
    shortName: string;
    appUrl: string;
    badge: string;
    accentClass: string;
    tip: string;
  }
> = {
  'gemini-pro': {
    label: 'Gemini Pro Bridge',
    shortName: 'Gemini Pro App',
    appUrl: 'https://gemini.google.com/app',
    badge: 'Google AI Pro / Ultra · ฟรีตามแพ็กเกจ',
    accentClass: 'border-sky-500/50 bg-sky-500/15 text-sky-200',
    tip: 'คัดลอกแพ็กคำสั่งนี้ไปวางในแอปหรือเว็บ Gemini Pro (ไม่เสียโควต้า API, ไม่ติด 60 วิ, ปลอดภัย 100%) แล้วก๊อปคำตอบกลับมาวางด้านล่างได้เลย',
  },
  claude: {
    label: 'Claude Pro/Max Bridge',
    shortName: 'Claude App / Web',
    appUrl: 'https://claude.ai/new',
    badge: 'Claude Pro / Max · XML แม่นยำสูงสุด',
    accentClass: 'border-amber-500/50 bg-amber-500/15 text-amber-200',
    tip: 'คัดลอกแพ็กคำสั่งนี้ไปวางในแอปหรือเว็บ Claude (เก่งแท็ก <message>, <file_op> และโค้ด UI มาก) แล้วก๊อปคำตอบกลับมาวางด้านล่างได้เลย',
  },
};

export const ExternalBridgeModal: React.FC<ExternalBridgeModalProps> = ({
  isOpen,
  team,
  history,
  files,
  bible,
  activeSkills,
  workshopPhase,
  fileIntentMode,
  compactedMemory,
  compactedUpToCount,
  initialPrompt = '',
  onImportReply,
  onClose,
}) => {
  const [target, setTarget] = useState<ExternalBridgeTarget>('gemini-pro');
  const [customPrompt, setCustomPrompt] = useState(initialPrompt);
  const [includeBible, setIncludeBible] = useState(true);
  const [includeFiles, setIncludeFiles] = useState(true);
  const [copied, setCopied] = useState(false);
  const [pastedReply, setPastedReply] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  const meta = TARGET_INFO[target];

  const promptPack = useMemo(() => {
    if (!isOpen) return '';
    return buildExternalBridgePrompt({
      target,
      team,
      history,
      files: includeFiles ? files : [],
      bible: includeBible ? bible : [],
      activeSkills,
      workshopPhase,
      fileIntentMode,
      compactedMemory,
      compactedUpToCount,
      userPrompt:
        customPrompt.trim() ||
        'ให้ทีมวิเคราะห์ประเด็นล่าสุดจากบริบทและประวัติการสนทนาด้านบน ถกเถียงและต่อยอดให้ลึกและชัดเจนที่สุด',
    });
  }, [
    isOpen,
    target,
    team,
    history,
    files,
    includeFiles,
    bible,
    includeBible,
    activeSkills,
    workshopPhase,
    fileIntentMode,
    compactedMemory,
    compactedUpToCount,
    customPrompt,
  ]);

  if (!isOpen) return null;

  const estTokens = Math.max(1, Math.round(promptPack.length / 3.2));

  const handleCopyPack = async () => {
    try {
      await navigator.clipboard.writeText(promptPack);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore
    }
  };

  const handleImport = () => {
    const clean = pastedReply.trim();
    if (!clean) {
      setImportError(`กรุณาวางคำตอบที่คัดลอกจาก ${meta.shortName} ก่อนกดนำเข้า`);
      return;
    }
    setImportError(null);
    onImportReply(clean, target, customPrompt.trim());
    setPastedReply('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="1-Click External AI Bridge"
    >
      <div className="w-full max-w-3xl max-h-[92dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/15 text-sky-300 shrink-0">
              <Wand2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                1-Click External AI Bridge (Gemini Pro &amp; Claude)
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                ใช้แพ็กเกจรายเดือนในแอป Gemini Pro / Claude ได้คุ้ม 100% ปลอดภัยไม่เสี่ยงแบน
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง Bridge"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Target Switcher Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-2.5 shrink-0">
          {(['gemini-pro', 'claude'] as ExternalBridgeTarget[]).map((id) => {
            const item = TARGET_INFO[id];
            const active = target === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTarget(id)}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? item.accentClass
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <span className="hidden md:inline-block ml-auto text-[10.5px] text-slate-400">
            {meta.badge}
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="rounded-lg border border-slate-800 bg-[#0B1120]/80 px-3.5 py-2.5 text-xs text-slate-300 leading-relaxed">
            {meta.tip}
          </div>

          {/* STEP 1: Copy Prompt Pack */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-sky-300">
                ขั้นที่ 1 — เตรียมโจทย์และคัดลอกแพ็กบริบททีม
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeBible}
                    onChange={(e) => setIncludeBible(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 text-amber-500"
                  />
                  <BookMarked className="h-3 w-3 text-amber-400" />
                  <span>Bible ({bible.filter((b) => b.enabled).length})</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeFiles}
                    onChange={(e) => setIncludeFiles(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 text-sky-500"
                  />
                  <FileCode2 className="h-3 w-3 text-sky-400" />
                  <span>ไฟล์ ({files.length})</span>
                </label>
              </div>
            </div>

            <textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              rows={2}
              placeholder="พิมพ์โจทย์หรือคำสั่งที่อยากให้ทีมคิดในรอบนี้ (เว้นว่างได้ถ้าจะให้ต่อยอดจากแชทล่าสุด)..."
              className="w-full rounded-lg border border-slate-700/90 bg-[#0F172A] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-500 focus:outline-none resize-y"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                ขนาดแพ็ก: {promptPack.length.toLocaleString()} ตัวอักษร (~
                {estTokens.toLocaleString()} tok) · ทีม {team.members.filter((m) => !m.muted).length}{' '}
                คน · สกิล {activeSkills.length}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyPack}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    copied
                      ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                      : 'border-sky-500/50 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30'
                  }`}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>
                    {copied
                      ? 'คัดลอกแพ็กแล้ว! เอาไปวางได้เลย'
                      : `คัดลอกแพ็กส่ง ${meta.shortName}`}
                  </span>
                </button>

                <a
                  href={meta.appUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white transition-colors"
                >
                  <span>เปิด {meta.shortName}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          {/* STEP 2: Paste Reply & Auto-Parse */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>ขั้นที่ 2 — วางคำตอบที่คัดลอกจาก {meta.shortName}</span>
              </div>
              {pastedReply && (
                <button
                  type="button"
                  onClick={() => setPastedReply('')}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  ล้างช่องวาง
                </button>
              )}
            </div>

            <textarea
              value={pastedReply}
              onChange={(e) => {
                setPastedReply(e.target.value);
                setImportError(null);
              }}
              rows={7}
              placeholder={`วางคำตอบทั้งหมดจาก ${meta.shortName} ที่นี่...\n\nระบบจะ:\n• แตกเป็นบับเบิลแยกตัวละครให้อัตโนมัติ\n• แปลง <file_op> เป็นไฟล์/Proposal ลง Workbench\n• แปลง <bible_upsert> อัปเดต Project Bible อัตโนมัติ\n• แปลง <decision> เป็นการ์ดโหวต`}
              className="w-full rounded-lg border border-slate-700/90 bg-[#080D1A] px-3 py-2.5 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none resize-y"
            />

            {importError && (
              <div className="text-xs text-rose-300">{importError}</div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs text-slate-300 hover:text-white transition-colors"
              >
                ปิด
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={!pastedReply.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/20 px-4 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-40 transition-colors"
              >
                <ArrowDownToLine className="h-3.5 w-3.5" />
                <span>นำเข้าเข้าห้องแชท (แตกบับเบิล + ลงไฟล์อัตโนมัติ)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
