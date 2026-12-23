import React, { useEffect, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Rocket,
  Copy,
  Save,
  ArrowRight,
  User,
  Sparkles,
} from 'lucide-react';
import {
  AgentMember,
  CustomPipelinePreset,
  PipelineStage,
  SkillItem,
  WorkshopPhase,
} from '../types';
import { getAllPipelinePresets } from '../data/pipelinePresets';

interface PipelineBuilderModalProps {
  isOpen: boolean;
  customPresets: CustomPipelinePreset[];
  teamMembers: AgentMember[];
  skills: SkillItem[];
  onSavePresets: (nextCustomPresets: CustomPipelinePreset[]) => void;
  onRunPreset?: (presetId: string, goal: string, pauseAfterEachStage: boolean) => void;
  onClose: () => void;
}

type EditableStage = Omit<PipelineStage, 'status'>;

const PHASE_OPTIONS: Array<{ value: WorkshopPhase; label: string }> = [
  { value: 'brainstorm', label: 'แตกไอเดีย (Brainstorm)' },
  { value: 'critique', label: 'จับผิด (Critique)' },
  { value: 'blueprint', label: 'วางโครง (Blueprint)' },
  { value: 'production', label: 'ลงมือสร้าง (Production)' },
  { value: 'free', label: 'คุยอิสระ (Free)' },
];

function createBlankStage(index: number): EditableStage {
  return {
    id: `stage-${Date.now()}-${index}`,
    label: `${index + 1}. ขั้นตอนใหม่`,
    shortLabel: `ขั้น ${index + 1}`,
    phase: index === 0 ? 'blueprint' : index === 1 ? 'production' : 'critique',
    directive: '',
    ownerMemberId: undefined,
    ownerName: undefined,
    skillIds: [],
  };
}

export const PipelineBuilderModal: React.FC<PipelineBuilderModalProps> = ({
  isOpen,
  customPresets,
  teamMembers,
  skills,
  onSavePresets,
  onRunPreset,
  onClose,
}) => {
  const allPresets = getAllPipelinePresets(customPresets);
  const [selectedId, setSelectedId] = useState<string>(allPresets[0]?.id || 'build-polish');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [defaultPause, setDefaultPause] = useState(true);
  const [stages, setStages] = useState<EditableStage[]>([]);
  const [isEditingBuiltIn, setIsEditingBuiltIn] = useState(false);
  const [runGoal, setRunGoal] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPresetIntoEditor = (preset: CustomPipelinePreset) => {
    setSelectedId(preset.id);
    setName(preset.name);
    setDescription(preset.description || '');
    setDefaultPause(preset.defaultPauseAfterEachStage !== false);
    setStages(preset.stages.map((s) => ({ ...s, skillIds: [...(s.skillIds || [])] })));
    setIsEditingBuiltIn(Boolean(preset.isBuiltIn));
    setFeedback(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    const initial =
      customPresets[0] || getAllPipelinePresets(customPresets)[0];
    if (initial) {
      loadPresetIntoEditor(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const activeMembers = teamMembers.filter((m) => !m.muted);

  const handleCreateNew = () => {
    const newId = `custom-pipe-${Date.now()}`;
    const firstMember = activeMembers[0];
    const secondMember = activeMembers[1] || activeMembers[0];
    const thirdMember = activeMembers[2] || activeMembers[0];

    const draft: CustomPipelinePreset = {
      id: newId,
      name: 'สูตรส่งไม้ต่อทีมของฉัน (3 ขั้น)',
      description: 'กำหนดผู้รับผิดชอบหลักแต่ละขั้น พร้อมส่งไม้ต่อและแบ่ง Sub-batch ชัดเจน',
      isBuiltIn: false,
      defaultPauseAfterEachStage: true,
      stages: [
        {
          id: `st-${Date.now()}-1`,
          label: '1. วางแผน & แตก Sub-batch',
          shortLabel: 'วางแผน',
          phase: 'blueprint',
          ownerMemberId: firstMember?.id,
          ownerName: firstMember?.name,
          directive:
            'วางโครงสร้างและแตกงานเป็น Sub-batch ชัดเจน ระบุว่าใครต้องรับช่วงต่อในขั้นถัดไป พร้อมแนบ <work_status>',
          skillIds: [],
        },
        {
          id: `st-${Date.now()}-2`,
          label: '2. ลงมือสร้าง/แก้ไฟล์จริง',
          shortLabel: 'ลงมือทำ',
          phase: 'production',
          ownerMemberId: secondMember?.id,
          ownerName: secondMember?.name,
          directive:
            'ลงมือทำโค้ด/ไฟล์ตามแผนจากขั้นที่ 1 ส่งเป็น <file_op> พร้อมรายงานคืบหน้า Sub-batch ใน <work_status>',
          skillIds: [],
        },
        {
          id: `st-${Date.now()}-3`,
          label: '3. ตรวจ QA & ส่งงาน',
          shortLabel: 'ตรวจ QA',
          phase: 'critique',
          ownerMemberId: thirdMember?.id,
          ownerName: thirdMember?.name,
          directive:
            'ตรวจสอบบั๊ก ความครบถ้วน และเสนอ Patch ปรับปรุงสุดท้ายพร้อมสรุปสถานะครบทุก Batch',
          skillIds: [],
        },
      ],
    };
    loadPresetIntoEditor(draft);
  };

  const handleDuplicateSelected = () => {
    const copyId = `custom-pipe-${Date.now()}`;
    const cloned: CustomPipelinePreset = {
      id: copyId,
      name: `${name.trim() || 'Pipeline'} (สำเนาปรับแต่ง)`,
      description,
      isBuiltIn: false,
      defaultPauseAfterEachStage: defaultPause,
      stages: stages.map((s, idx) => ({
        ...s,
        id: `st-${Date.now()}-${idx}`,
        skillIds: [...(s.skillIds || [])],
      })),
    };
    loadPresetIntoEditor(cloned);
    setFeedback('คัดลอกสูตรเป็นเวอร์ชันปรับแต่งแล้ว กด "บันทึกสูตร" เพื่อเก็บไว้ใช้งาน');
  };

  const updateStage = (idx: number, patch: Partial<EditableStage>) => {
    setStages((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const moveStage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= stages.length) return;
    setStages((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const toggleStageSkill = (idx: number, skillId: string) => {
    setStages((prev) =>
      prev.map((s, i) => {
        if (i !== idx) return s;
        const cur = s.skillIds || [];
        const exists = cur.includes(skillId);
        return {
          ...s,
          skillIds: exists ? cur.filter((id) => id !== skillId) : [...cur, skillId],
        };
      })
    );
  };

  const persistCurrentPreset = (): CustomPipelinePreset | null => {
    const cleanName = name.trim();
    if (!cleanName || stages.length === 0) {
      setFeedback('กรุณาตั้งชื่อสูตรและมีอย่างน้อย 1 ขั้นตอน');
      return null;
    }

    // If user edited a built-in preset directly, save it as a new custom copy so built-ins remain intact
    const targetId = isEditingBuiltIn ? `custom-pipe-${Date.now()}` : selectedId;
    const savedPreset: CustomPipelinePreset = {
      id: targetId,
      name: isEditingBuiltIn ? `${cleanName} (Custom)` : cleanName,
      description: description.trim() || 'สูตรภารกิจแบบกำหนดเอง',
      isBuiltIn: false,
      defaultPauseAfterEachStage: defaultPause,
      stages: stages.map((s, idx) => ({
        ...s,
        label: s.label.trim() || `${idx + 1}. ขั้นตอนที่ ${idx + 1}`,
        shortLabel: s.shortLabel.trim() || `ขั้น ${idx + 1}`,
        directive:
          s.directive.trim() ||
          `ขั้นที่ ${idx + 1}/${stages.length} (${s.shortLabel || s.label}): ดำเนินการตามเป้าหมายหลักอย่างชัดเจน`,
      })),
    };

    const exists = customPresets.some((p) => p.id === savedPreset.id);
    const nextList = exists
      ? customPresets.map((p) => (p.id === savedPreset.id ? savedPreset : p))
      : [...customPresets, savedPreset];

    onSavePresets(nextList);
    setSelectedId(savedPreset.id);
    setName(savedPreset.name);
    setIsEditingBuiltIn(false);
    setFeedback('บันทึกสูตร Pipeline เรียบร้อยแล้ว');
    return savedPreset;
  };

  const handleDeleteCurrent = () => {
    if (isEditingBuiltIn) return;
    const nextList = customPresets.filter((p) => p.id !== selectedId);
    onSavePresets(nextList);
    const fallback = getAllPipelinePresets(nextList)[0];
    if (fallback) loadPresetIntoEditor(fallback);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Pipeline Builder"
    >
      <div className="flex h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15 text-cyan-300 shrink-0">
              <Rocket className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                สร้าง & ปรับแต่งสูตรภารกิจ (Custom Pipeline Builder)
              </h2>
              <p className="text-[11.5px] text-slate-400 truncate">
                กำหนดจำนวนขั้น เลือกสมาชิกที่ถือไม้ในแต่ละขั้น และลำดับการส่งไม้ต่อแบบ Studio จริง
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง Pipeline Builder"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Left Preset List + Right Editor */}
        <div className="flex flex-1 flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left Rail */}
          <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-800 bg-[#0B1120] p-3 flex flex-col gap-2 shrink-0 max-h-44 md:max-h-none overflow-y-auto">
            <button
              type="button"
              onClick={handleCreateNew}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>สร้างสูตร Pipeline ใหม่</span>
            </button>

            <div className="space-y-1 pt-1">
              {allPresets.map((preset) => {
                const active = preset.id === selectedId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => loadPresetIntoEditor(preset)}
                    className={`w-full text-left rounded-lg border px-2.5 py-2 transition-colors ${
                      active
                        ? 'border-cyan-500/50 bg-cyan-500/12 text-slate-100'
                        : 'border-slate-800/80 bg-[#0F172A]/60 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-medium truncate">{preset.name}</span>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0 tabular-nums">
                        {preset.stages.length} ขั้น
                      </span>
                    </div>
                    <div className="text-[10.5px] text-slate-500 truncate mt-0.5">
                      {preset.isBuiltIn ? 'สูตรมาตรฐาน' : 'สูตรกำหนดเอง'}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Stage Designer */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {isEditingBuiltIn && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-sky-500/35 bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
                <span>
                  กำลังดูสูตรมาตรฐาน — หากแก้ไขแล้วกดบันทึก ระบบจะบันทึกเป็นสูตรใหม่ของคุณโดยไม่ทับสูตรเดิม
                </span>
                <button
                  type="button"
                  onClick={handleDuplicateSelected}
                  className="inline-flex items-center gap-1 rounded border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-100 hover:bg-sky-500/25 whitespace-nowrap"
                >
                  <Copy className="h-3 w-3" />
                  <span>คัดลอกมาแก้</span>
                </button>
              </div>
            )}

            {/* Meta Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">ชื่อสูตร Pipeline</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="เช่น ส่งไม้ต่อ Dev → Red Team → Polish"
                  className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">คำอธิบายสั้นๆ</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="อธิบายจุดประสงค์ของเวิร์กโฟลว์นี้"
                  className="w-full rounded-lg border border-slate-700 bg-[#080D1A] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Live Handoff Chain Preview */}
            {stages.length > 0 && (
              <div className="rounded-lg border border-slate-800 bg-[#080D1A] px-3 py-2.5 space-y-1.5">
                <div className="text-[11px] text-slate-400">แผนผังการส่งไม้ต่อ (Handoff Flow)</div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
                  {stages.map((st, idx) => (
                    <React.Fragment key={st.id}>
                      <div className="inline-flex items-center gap-1.5 rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1 whitespace-nowrap shrink-0">
                        <span className="font-mono text-[10.5px] text-cyan-400 tabular-nums">
                          {idx + 1}.
                        </span>
                        <span className="font-medium text-slate-100">{st.shortLabel}</span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className="text-[11px] text-violet-300">
                          {st.ownerName || 'ทั้งทีม'}
                        </span>
                      </div>
                      {idx < stages.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}

            {/* Stages Editor */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-200 tabular-nums">
                  รายการขั้นตอน ({stages.length} ขั้น)
                </span>
                <button
                  type="button"
                  onClick={() => setStages((prev) => [...prev, createBlankStage(prev.length)])}
                  className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/12 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
                >
                  <Plus className="h-3 w-3" />
                  <span>เพิ่มขั้นตอน</span>
                </button>
              </div>

              {stages.map((st, idx) => (
                <div
                  key={st.id}
                  className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                      <span className="font-mono text-cyan-300 tabular-nums">ขั้น {idx + 1}</span>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-violet-300">
                        ผู้ถือไม้: {st.ownerName || 'ทั้งทีมร่วมกัน'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveStage(idx, -1)}
                        title="เลื่อนขึ้น"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === stages.length - 1}
                        onClick={() => moveStage(idx, 1)}
                        title="เลื่อนลง"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      {stages.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setStages((prev) => prev.filter((_, i) => i !== idx))}
                          title="ลบขั้นตอนนี้"
                          className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-[10.5px] text-slate-400">ชื่อขั้นเต็ม</label>
                      <input
                        type="text"
                        value={st.label}
                        onChange={(e) => updateStage(idx, { label: e.target.value })}
                        className="w-full rounded-md border border-slate-700/90 bg-[#080D1A] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] text-slate-400">ชื่อสั้นบนแถบขั้น</label>
                      <input
                        type="text"
                        value={st.shortLabel}
                        onChange={(e) => updateStage(idx, { shortLabel: e.target.value })}
                        className="w-full rounded-md border border-slate-700/90 bg-[#080D1A] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] text-slate-400">เฟสการทำงาน</label>
                      <select
                        value={st.phase}
                        onChange={(e) =>
                          updateStage(idx, { phase: e.target.value as WorkshopPhase })
                        }
                        className="w-full rounded-md border border-slate-700/90 bg-[#080D1A] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      >
                        {PHASE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] text-slate-400 inline-flex items-center gap-1">
                        <User className="h-3 w-3 text-violet-400" />
                        <span>สมาชิกหลักที่ถือไม้</span>
                      </label>
                      <select
                        value={st.ownerMemberId || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          const found = activeMembers.find((m) => m.id === val);
                          updateStage(idx, {
                            ownerMemberId: found?.id || undefined,
                            ownerName: found?.name || undefined,
                          });
                        }}
                        className="w-full rounded-md border border-slate-700/90 bg-[#080D1A] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      >
                        <option value="">ทั้งทีมร่วมกัน</option>
                        {activeMembers.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.role})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10.5px] text-slate-400">
                      คำสั่งเฉพาะของขั้นตอนนี้ (Directive)
                    </label>
                    <textarea
                      rows={2}
                      value={st.directive}
                      onChange={(e) => updateStage(idx, { directive: e.target.value })}
                      placeholder="อธิบายสิ่งที่สมาชิกหลักต้องทำให้เสร็จในขั้นนี้ และสิ่งที่ต้องส่งไม้ต่อให้ขั้นถัดไป..."
                      className="w-full rounded-md border border-slate-700/90 bg-[#080D1A] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-y"
                    />
                  </div>

                  {/* Optional Skills per Stage */}
                  {skills.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10.5px] text-slate-400 inline-flex items-center gap-1">
                        <Sparkles className="h-3 w-3 text-sky-400" />
                        <span>สกิลที่เปิดเสริมเฉพาะขั้นนี้ (ไม่บังคับ)</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {skills.slice(0, 12).map((sk) => {
                          const on = (st.skillIds || []).includes(sk.id);
                          return (
                            <button
                              key={sk.id}
                              type="button"
                              onClick={() => toggleStageSkill(idx, sk.id)}
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-mono transition-colors ${
                                on
                                  ? 'border-sky-500/50 bg-sky-500/18 text-sky-200'
                                  : 'border-slate-800 bg-[#080D1A] text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              /{sk.slug}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={defaultPause}
                onChange={(e) => setDefaultPause(e.target.checked)}
                className="h-4 w-4 accent-cyan-500"
              />
              <span>พักรออนุมัติ (Checkpoint Pause) หลังจบแต่ละขั้นเป็นค่าเริ่มต้น</span>
            </label>

            {onRunPreset && (
              <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-3 space-y-2">
                <label className="text-[11px] font-medium text-slate-300 block">
                  เป้าหมายภารกิจ (ถ้าต้องการกดรันสูตรนี้ทันที)
                </label>
                <input
                  type="text"
                  value={runGoal}
                  onChange={(e) => setRunGoal(e.target.value)}
                  placeholder="พิมพ์เป้าหมายภารกิจ หรือเว้นว่างเพื่อต่อยอดจากบทสนทนาล่าสุด..."
                  className="w-full rounded-md border border-slate-700 bg-[#080D1A] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            )}

            {feedback && (
              <div className="text-xs text-emerald-300">{feedback}</div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3 shrink-0">
          <div>
            {!isEditingBuiltIn && customPresets.some((p) => p.id === selectedId) && (
              <button
                type="button"
                onClick={handleDeleteCurrent}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/12 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>ลบสูตรนี้</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
            >
              ปิด
            </button>
            <button
              type="button"
              onClick={() => {
                persistCurrentPreset();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>บันทึกสูตร</span>
            </button>
            {onRunPreset && (
              <button
                type="button"
                onClick={() => {
                  const saved = persistCurrentPreset();
                  if (!saved) return;
                  onClose();
                  onRunPreset(saved.id, runGoal.trim(), defaultPause);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
              >
                <Rocket className="h-3.5 w-3.5" />
                <span>บันทึก & เริ่มรันเลย</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
