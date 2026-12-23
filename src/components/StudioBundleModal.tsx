import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Package,
  Download,
  Upload,
  Copy,
  Check,
  Users,
  Workflow,
  Sparkles,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  ArrowRight,
} from 'lucide-react';
import {
  CustomPipelinePreset,
  SkillItem,
  SkillPreset,
  TeamPreset,
} from '../types';
import {
  buildStudioBundle,
  BundleImportConflictMode,
  BundleSelection,
  mergeStudioBundle,
  MergeBundleResult,
  parseStudioBundle,
  StudioPresetBundle,
  suggestBundleFilename,
} from '../utils/studioBundle';

interface StudioBundleModalProps {
  isOpen: boolean;
  initialTab?: 'export' | 'import';
  teams: TeamPreset[];
  activeTeamId: string;
  allPipelines: CustomPipelinePreset[];
  customPipelines: CustomPipelinePreset[];
  skills: SkillItem[];
  skillPresets: SkillPreset[];
  onApplyImportedBundle: (result: MergeBundleResult, switchToImportedTeam: boolean) => void;
  onClose: () => void;
}

export const StudioBundleModal: React.FC<StudioBundleModalProps> = ({
  isOpen,
  initialTab = 'export',
  teams,
  activeTeamId,
  allPipelines,
  customPipelines,
  skills,
  skillPresets,
  onApplyImportedBundle,
  onClose,
}) => {
  const [tab, setTab] = useState<'export' | 'import'>(initialTab);

  // Export State
  const activeTeam = useMemo(
    () => teams.find((t) => t.id === activeTeamId) || teams[0],
    [teams, activeTeamId]
  );
  const [bundleName, setBundleName] = useState('');
  const [bundleDesc, setBundleDesc] = useState('');
  const [bundleAuthor, setBundleAuthor] = useState('');
  const [includeModelOverrides, setIncludeModelOverrides] = useState(false);

  const [selectedTeamIds, setSelectedTeamIds] = useState<Set<string>>(new Set());
  const [selectedPipelineIds, setSelectedPipelineIds] = useState<Set<string>>(new Set());
  const [selectedSkillIds, setSelectedSkillIds] = useState<Set<string>>(new Set());
  const [selectedSkillPresetIds, setSelectedSkillPresetIds] = useState<Set<string>>(new Set());
  const [copiedJson, setCopiedJson] = useState(false);
  const [exportSuccessMsg, setExportSuccessMsg] = useState<string | null>(null);

  // Import State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importRawText, setImportRawText] = useState('');
  const [parsedBundle, setParsedBundle] = useState<StudioPresetBundle | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importSelection, setImportSelection] = useState<BundleSelection>({
    teamIds: new Set(),
    pipelineIds: new Set(),
    skillIds: new Set(),
    skillPresetIds: new Set(),
  });
  const [conflictMode, setConflictMode] = useState<BundleImportConflictMode>('keep-both');
  const [switchToTeamAfterImport, setSwitchToTeamAfterImport] = useState(true);
  const [importDoneSummary, setImportDoneSummary] = useState<string | null>(null);

  const customSkills = useMemo(() => skills.filter((s) => !s.isBuiltIn), [skills]);
  const customSkillPresets = useMemo(
    () => skillPresets.filter((sp) => !sp.isBuiltIn),
    [skillPresets]
  );

  // Initialize defaults when opening
  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setExportSuccessMsg(null);
    setImportDoneSummary(null);
    setParseError(null);
    setParsedBundle(null);
    setImportRawText('');
    setCopiedJson(false);

    setBundleName(activeTeam ? `${activeTeam.name} Pack` : 'My Studio Pack');
    setBundleDesc('');
    setSelectedTeamIds(new Set(activeTeam ? [activeTeam.id] : []));
    setSelectedPipelineIds(new Set(customPipelines.map((p) => p.id)));
    setSelectedSkillIds(new Set(customSkills.map((s) => s.id)));
    setSelectedSkillPresetIds(new Set(customSkillPresets.map((sp) => sp.id)));
  }, [isOpen, initialTab, activeTeam, customPipelines, customSkills, customSkillPresets]);

  if (!isOpen) return null;

  const toggleInSet = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const totalExportItems =
    selectedTeamIds.size +
    selectedPipelineIds.size +
    selectedSkillIds.size +
    selectedSkillPresetIds.size;

  const buildCurrentBundle = (): StudioPresetBundle =>
    buildStudioBundle({
      meta: {
        name: bundleName || 'Studio Preset Bundle',
        description: bundleDesc,
        author: bundleAuthor,
      },
      teams: teams.filter((t) => selectedTeamIds.has(t.id)),
      pipelines: allPipelines.filter((p) => selectedPipelineIds.has(p.id)),
      skills: skills.filter((s) => selectedSkillIds.has(s.id)),
      skillPresets: skillPresets.filter((sp) => selectedSkillPresetIds.has(sp.id)),
      includeModelOverrides,
    });

  const handleDownloadBundle = () => {
    if (totalExportItems === 0) return;
    const bundle = buildCurrentBundle();
    const json = JSON.stringify(bundle, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = suggestBundleFilename(bundle.meta.name);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setExportSuccessMsg(`ดาวน์โหลด ${suggestBundleFilename(bundle.meta.name)} แล้ว`);
    window.setTimeout(() => setExportSuccessMsg(null), 3200);
  };

  const handleCopyBundleJson = async () => {
    if (totalExportItems === 0) return;
    try {
      const bundle = buildCurrentBundle();
      await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const loadRawBundleText = (text: string) => {
    setImportRawText(text);
    setImportDoneSummary(null);
    if (!text.trim()) {
      setParsedBundle(null);
      setParseError(null);
      return;
    }
    const res = parseStudioBundle(text);
    if (!res.ok) {
      setParsedBundle(null);
      setParseError(res.error);
      return;
    }
    setParseError(null);
    setParsedBundle(res.bundle);
    setImportSelection({
      teamIds: new Set(res.bundle.teams.map((t) => t.id)),
      pipelineIds: new Set(res.bundle.pipelines.map((p) => p.id)),
      skillIds: new Set(res.bundle.skills.map((s) => s.id)),
      skillPresetIds: new Set(res.bundle.skillPresets.map((sp) => sp.id)),
    });
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const txt = await file.text();
      loadRawBundleText(txt);
    } catch {
      setParseError('ไม่สามารถอ่านไฟล์นี้ได้ กรุณาลองใหม่อีกครั้ง');
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) loadRawBundleText(txt);
    } catch {
      setParseError('เบราว์เซอร์ไม่อนุญาตให้อ่านคลิปบอร์ดอัตโนมัติ — กรุณาวาง JSON ลงในช่องด้านล่างแทน');
    }
  };

  const toggleImportItem = (
    group: keyof BundleSelection,
    id: string
  ) => {
    setImportSelection((prev) => {
      const nextSet = new Set(prev[group]);
      if (nextSet.has(id)) nextSet.delete(id);
      else nextSet.add(id);
      return { ...prev, [group]: nextSet };
    });
  };

  const totalImportSelected =
    importSelection.teamIds.size +
    importSelection.pipelineIds.size +
    importSelection.skillIds.size +
    importSelection.skillPresetIds.size;

  const handleConfirmImport = () => {
    if (!parsedBundle || totalImportSelected === 0) return;
    const merged = mergeStudioBundle({
      bundle: parsedBundle,
      selection: importSelection,
      conflictMode,
      existingTeams: teams,
      existingCustomPipelines: customPipelines,
      existingSkills: skills,
      existingSkillPresets: skillPresets,
    });
    onApplyImportedBundle(merged, switchToTeamAfterImport && merged.firstImportedTeamId !== null);

    const parts: string[] = [];
    const totalTeams = merged.counts.teamsAdded + merged.counts.teamsUpdated;
    const totalPipes = merged.counts.pipelinesAdded + merged.counts.pipelinesUpdated;
    const totalSkills = merged.counts.skillsAdded + merged.counts.skillsUpdated;
    const totalPresets = merged.counts.skillPresetsAdded + merged.counts.skillPresetsUpdated;
    if (totalTeams > 0) parts.push(`${totalTeams} ทีม`);
    if (totalPipes > 0) parts.push(`${totalPipes} Pipeline`);
    if (totalSkills > 0) parts.push(`${totalSkills} สกิล`);
    if (totalPresets > 0) parts.push(`${totalPresets} ชุดสกิล`);
    setImportDoneSummary(`นำเข้าเรียบร้อย: ${parts.join(' · ')}`);
  };

  return (
    <div
      className="fixed inset-0 z-[72] flex items-end sm:items-center justify-center bg-slate-950/80 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="แชร์ชุดทีม Pipeline และสกิล"
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border border-slate-700/90 bg-[#0F172A] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1120] px-4 py-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400 shrink-0">
              <Package className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-100 truncate">
                แชร์ชุดทีม · Pipeline · สกิล (.json)
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                ส่งออกหรือนำเข้าสูตรทำงานครบชุดในไฟล์เดียว ไม่รวม API Key หรือแชทส่วนตัว
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างแชร์ชุดสตูดิโอ"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Segmented Switcher */}
        <div className="border-b border-slate-800/80 bg-[#0D1424] px-4 py-2.5 shrink-0">
          <div className="grid grid-cols-2 rounded-xl border border-slate-800 bg-[#080D1A] p-1 text-xs">
            <button
              type="button"
              onClick={() => setTab('export')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors whitespace-nowrap ${
                tab === 'export'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>ส่งออกชุด (.json)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('import')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors whitespace-nowrap ${
                tab === 'import'
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>นำเข้าชุด (.json)</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {tab === 'export' ? (
            <>
              {/* Bundle Metadata */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      ชื่อชุด Bundle
                    </label>
                    <input
                      type="text"
                      value={bundleName}
                      onChange={(e) => setBundleName(e.target.value)}
                      placeholder="เช่น SillyTavern Card Forge Pack"
                      className="w-full rounded-lg border border-slate-700/90 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      ผู้จัดทำ / แท็ก (ไม่บังคับ)
                    </label>
                    <input
                      type="text"
                      value={bundleAuthor}
                      onChange={(e) => setBundleAuthor(e.target.value)}
                      placeholder="เช่น @studio-team"
                      className="w-full rounded-lg border border-slate-700/90 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    คำอธิบายสั้นๆ (ไม่บังคับ)
                  </label>
                  <input
                    type="text"
                    value={bundleDesc}
                    onChange={(e) => setBundleDesc(e.target.value)}
                    placeholder="เช่น ทีมออกแบบเกมพร้อม Pipeline 4 ขั้นและสกิลรีวิว UX"
                    className="w-full rounded-lg border border-slate-700/90 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Section 1: Teams */}
              <div className="space-y-2 pt-3 border-t border-slate-800/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <Users className="h-3.5 w-3.5 text-sky-400" />
                    <span>ทีม AI</span>
                    <span className="font-mono text-[11px] font-normal text-slate-500 tabular-nums">
                      {selectedTeamIds.size}/{teams.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSelectedTeamIds(new Set(teams.map((t) => t.id)))}
                      className="text-sky-400 hover:text-sky-300"
                    >
                      เลือกทั้งหมด
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTeamIds(new Set())}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      ล้าง
                    </button>
                  </div>
                </div>
                <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800/90 bg-[#0B1120]">
                  {teams.map((team) => {
                    const checked = selectedTeamIds.has(team.id);
                    return (
                      <label
                        key={team.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleInSet(setSelectedTeamIds, team.id)}
                            className="h-4 w-4 accent-sky-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-100 truncate">
                              {team.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {team.members.map((m) => m.name).join(' · ')}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                          {team.members.length} คน
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Pipelines */}
              <div className="space-y-2 pt-3 border-t border-slate-800/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <Workflow className="h-3.5 w-3.5 text-violet-400" />
                    <span>สูตรภารกิจ Auto (Pipelines)</span>
                    <span className="font-mono text-[11px] font-normal text-slate-500 tabular-nums">
                      {selectedPipelineIds.size}/{allPipelines.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setSelectedPipelineIds(new Set(allPipelines.map((p) => p.id)))}
                      className="text-sky-400 hover:text-sky-300"
                    >
                      เลือกทั้งหมด
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedPipelineIds(new Set())}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      ล้าง
                    </button>
                  </div>
                </div>
                <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800/90 bg-[#0B1120]">
                  {allPipelines.map((pipe) => {
                    const checked = selectedPipelineIds.has(pipe.id);
                    return (
                      <label
                        key={pipe.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleInSet(setSelectedPipelineIds, pipe.id)}
                            className="h-4 w-4 accent-violet-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-100 truncate">
                              {pipe.name}
                              {!pipe.isBuiltIn && (
                                <span className="ml-1.5 text-[10.5px] font-normal text-violet-300">
                                  · สูตรของคุณ
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {pipe.stages.map((s) => s.shortLabel).join(' → ')}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                          {pipe.stages.length} ขั้น
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Section 3: Skills & Skill Presets */}
              <div className="space-y-2 pt-3 border-t border-slate-800/80">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    <span>สกิล & ชุดสกิล</span>
                    <span className="font-mono text-[11px] font-normal text-slate-500 tabular-nums">
                      {selectedSkillIds.size + selectedSkillPresetIds.size} รายการ
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSkillIds(new Set(customSkills.map((s) => s.id)));
                        setSelectedSkillPresetIds(new Set(customSkillPresets.map((sp) => sp.id)));
                      }}
                      className="text-sky-400 hover:text-sky-300"
                    >
                      เฉพาะที่สร้างเอง
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSkillIds(new Set());
                        setSelectedSkillPresetIds(new Set());
                      }}
                      className="text-slate-400 hover:text-slate-200"
                    >
                      ล้าง
                    </button>
                  </div>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-slate-800/70 rounded-xl border border-slate-800/90 bg-[#0B1120]">
                  {skills.map((sk) => {
                    const checked = selectedSkillIds.has(sk.id);
                    return (
                      <label
                        key={sk.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 cursor-pointer hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleInSet(setSelectedSkillIds, sk.id)}
                            className="h-4 w-4 accent-emerald-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-200 truncate">
                              {sk.name}
                              <span className="ml-1.5 font-mono text-[10.5px] text-slate-500">
                                /{sk.slug}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="text-[10.5px] text-slate-500 shrink-0">
                          {sk.isBuiltIn ? 'มาตรฐาน' : 'สร้างเอง'}
                        </span>
                      </label>
                    );
                  })}
                  {skillPresets.map((sp) => {
                    const checked = selectedSkillPresetIds.has(sp.id);
                    return (
                      <label
                        key={sp.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 cursor-pointer hover:bg-slate-800/40 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleInSet(setSelectedSkillPresetIds, sp.id)}
                            className="h-4 w-4 accent-emerald-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-emerald-200 truncate">
                              ชุดสกิล: {sp.name}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[10.5px] text-slate-500 tabular-nums shrink-0">
                          {sp.skillIds.length} สกิล
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Privacy & Model Override Option */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11.5px] text-slate-400">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={includeModelOverrides}
                    onChange={(e) => setIncludeModelOverrides(e.target.checked)}
                    className="h-3.5 w-3.5 accent-sky-500"
                  />
                  <span>แนบชื่อโมเดลเฉพาะตัวของสมาชิก (Model Override) ไปด้วย</span>
                </label>
                <span className="inline-flex items-center gap-1.5 text-emerald-400/90">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>ไม่แนบ API Key และแชทส่วนตัว</span>
                </span>
              </div>
            </>
          ) : (
            <>
              {/* Import File Picker / Paste Area */}
              <div className="space-y-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleUploadFile}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>เลือกไฟล์ .json</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>วางจากคลิปบอร์ด</span>
                  </button>
                  {importRawText && (
                    <button
                      type="button"
                      onClick={() => loadRawBundleText('')}
                      className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1"
                    >
                      ล้าง
                    </button>
                  )}
                </div>

                <textarea
                  rows={4}
                  value={importRawText}
                  onChange={(e) => loadRawBundleText(e.target.value)}
                  placeholder='หรือวางข้อความ JSON ของไฟล์ .studio-bundle.json ลงตรงนี้โดยตรง...'
                  spellCheck={false}
                  className="w-full rounded-xl border border-slate-800 bg-[#080D1A] p-3 font-mono text-[11.5px] text-slate-200 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
                />
              </div>

              {parseError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}

              {importDoneSummary && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{importDoneSummary}</span>
                </div>
              )}

              {/* Validated Bundle Preview & Cherry-Pick */}
              {parsedBundle && (
                <div className="space-y-4 pt-2 border-t border-slate-800/80">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-slate-100">
                        {parsedBundle.meta.name}
                      </h3>
                      <span className="font-mono text-[11px] text-slate-500">
                        {parsedBundle.meta.author ? `${parsedBundle.meta.author} · ` : ''}
                        {parsedBundle.appVersion}
                      </span>
                    </div>
                    {parsedBundle.meta.description && (
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {parsedBundle.meta.description}
                      </p>
                    )}
                  </div>

                  {/* Cherry-Pick List */}
                  <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800 bg-[#0B1120]">
                    {parsedBundle.teams.map((t) => (
                      <label
                        key={t.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={importSelection.teamIds.has(t.id)}
                            onChange={() => toggleImportItem('teamIds', t.id)}
                            className="h-4 w-4 accent-sky-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-100 truncate">
                              ทีม: {t.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {t.members.map((m) => m.name).join(' · ')}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-sky-400 shrink-0 tabular-nums">
                          {t.members.length} คน
                        </span>
                      </label>
                    ))}

                    {parsedBundle.pipelines.map((p) => (
                      <label
                        key={p.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={importSelection.pipelineIds.has(p.id)}
                            onChange={() => toggleImportItem('pipelineIds', p.id)}
                            className="h-4 w-4 accent-violet-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-100 truncate">
                              Pipeline: {p.name}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {p.stages.map((s) => s.shortLabel).join(' → ')}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-violet-400 shrink-0 tabular-nums">
                          {p.stages.length} ขั้น
                        </span>
                      </label>
                    ))}

                    {parsedBundle.skills.map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 cursor-pointer hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={importSelection.skillIds.has(s.id)}
                            onChange={() => toggleImportItem('skillIds', s.id)}
                            className="h-4 w-4 accent-emerald-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-200 truncate">
                              สกิล: {s.name}{' '}
                              <span className="font-mono text-[10.5px] text-slate-500">
                                /{s.slug}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span className="text-[10.5px] text-emerald-400 shrink-0">Skill</span>
                      </label>
                    ))}

                    {parsedBundle.skillPresets.map((sp) => (
                      <label
                        key={sp.id}
                        className="flex items-center justify-between gap-3 px-3 py-2 cursor-pointer hover:bg-slate-800/40"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={importSelection.skillPresetIds.has(sp.id)}
                            onChange={() => toggleImportItem('skillPresetIds', sp.id)}
                            className="h-4 w-4 accent-emerald-500 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-200 truncate">
                              ชุดสกิล: {sp.name}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[10.5px] text-slate-400 shrink-0 tabular-nums">
                          {sp.skillIds.length} สกิล
                        </span>
                      </label>
                    ))}
                  </div>

                  {/* Conflict & Switch Options */}
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-[#080D1A] p-1 text-xs">
                      <button
                        type="button"
                        onClick={() => setConflictMode('keep-both')}
                        className={`rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                          conflictMode === 'keep-both'
                            ? 'bg-slate-800 text-slate-100'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        เพิ่มเป็นรายการใหม่ (ไม่ทับเดิม)
                      </button>
                      <button
                        type="button"
                        onClick={() => setConflictMode('replace-matching')}
                        className={`rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                          conflictMode === 'replace-matching'
                            ? 'bg-amber-500/20 text-amber-200'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        อัปเดตทับรายการชื่อซ้ำ
                      </button>
                    </div>

                    {importSelection.teamIds.size > 0 && (
                      <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={switchToTeamAfterImport}
                          onChange={(e) => setSwitchToTeamAfterImport(e.target.checked)}
                          className="h-3.5 w-3.5 accent-emerald-500"
                        />
                        <span>สลับไปใช้งานทีมที่นำเข้าทันที</span>
                      </label>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0B1120] px-4 py-3 shrink-0">
          {tab === 'export' ? (
            <>
              <div className="text-xs text-slate-400 tabular-nums">
                {exportSuccessMsg ? (
                  <span className="text-emerald-300 font-medium">{exportSuccessMsg}</span>
                ) : (
                  <span>
                    เลือกแล้ว {selectedTeamIds.size} ทีม · {selectedPipelineIds.size} Pipeline ·{' '}
                    {selectedSkillIds.size + selectedSkillPresetIds.size} สกิล
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={totalExportItems === 0}
                  onClick={handleCopyBundleJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  {copiedJson ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>คัดลอก JSON แล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>คัดลอก JSON</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={totalExportItems === 0}
                  onClick={handleDownloadBundle}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>ดาวน์โหลด .json</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-slate-400 tabular-nums">
                {parsedBundle
                  ? `พร้อมนำเข้า ${totalImportSelected} รายการ`
                  : 'รองรับไฟล์ .studio-bundle.json'}
              </div>
              <button
                type="button"
                disabled={!parsedBundle || totalImportSelected === 0}
                onClick={handleConfirmImport}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <span>นำเข้าสู่สตูดิโอ</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
