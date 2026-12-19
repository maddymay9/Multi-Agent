import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, RotateCcw, Pipette, Cpu, Thermometer } from 'lucide-react';
import { AgentColor, AgentMember, GeminiModelInfo, TeamPreset } from '../types';
import {
  getAgentColorInlineStyles,
  PRESET_AGENT_COLORS,
  resolveAgentHex,
} from '../data/presets';

interface TeamEditorModalProps {
  isOpen: boolean;
  editingTeam: TeamPreset | null;
  availableModels: GeminiModelInfo[];
  defaultModel: string;
  onSaveTeam: (team: TeamPreset) => void;
  onDeleteTeam?: (teamId: string) => void;
  onResetDefaults?: () => void;
  canDelete: boolean;
  onClose: () => void;
}

function createEmptyMember(index: number): AgentMember {
  return {
    id: `member-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: `Agent ${index + 1}`,
    role: 'Specialist',
    color: PRESET_AGENT_COLORS[index % PRESET_AGENT_COLORS.length].id,
    systemPrompt: 'อธิบายบทบาท วิธีคิด และสไตล์การโต้ตอบของสมาชิกคนนี้ในทีม',
    muted: false,
  };
}

export const TeamEditorModal: React.FC<TeamEditorModalProps> = ({
  isOpen,
  editingTeam,
  availableModels,
  defaultModel,
  onSaveTeam,
  onDeleteTeam,
  onResetDefaults,
  canDelete,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [members, setMembers] = useState<AgentMember[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTeam) {
      setName(editingTeam.name);
      setDescription(editingTeam.description);
      setMembers(editingTeam.members.map((m) => ({ ...m })));
    } else {
      setName('Custom Creative Squad');
      setDescription('ทีมระดมสมองที่กำหนดบทบาท โมเดล และ System Prompt เองได้');
      setMembers([
        {
          id: `m-${Date.now()}-1`,
          name: 'Nova',
          role: 'Lead Architect',
          color: 'sky',
          systemPrompt: 'วางโครงสร้างหลักและคุมทิศทางของโปรเจคให้ชัดเจนและเป็นระบบ',
          muted: false,
        },
        {
          id: `m-${Date.now()}-2`,
          name: 'Rex',
          role: 'Critical Reviewer',
          color: 'rose',
          systemPrompt: 'ตั้งคำถามเจาะลึก จับผิดจุดอ่อน และเสนอวิธีปรับปรุงให้เฉียบคมขึ้น',
          muted: false,
        },
      ]);
    }
  }, [isOpen, editingTeam]);

  if (!isOpen) return null;

  const updateMember = (id: string, patch: Partial<AgentMember>) => {
    setMembers((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const addMember = () => {
    setMembers((prev) => [...prev, createEmptyMember(prev.length)]);
  };

  const removeMember = (id: string) => {
    if (members.length <= 1) return;
    setMembers((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim() || 'Untitled Team';
    const cleanMembers = members
      .filter((m) => m.name.trim().length > 0)
      .map((m) => ({
        ...m,
        name: m.name.trim(),
        role: m.role.trim() || 'Member',
        systemPrompt: m.systemPrompt.trim(),
        modelOverride: m.modelOverride?.trim() || undefined,
        temperature:
          typeof m.temperature === 'number' && !Number.isNaN(m.temperature)
            ? m.temperature
            : undefined,
      }));

    if (cleanMembers.length === 0) return;

    const team: TeamPreset = {
      id: editingTeam ? editingTeam.id : `team-${Date.now()}`,
      name: cleanName,
      description: description.trim() || 'Custom Multi-Agent Team',
      isBuiltIn: editingTeam?.isBuiltIn ?? false,
      members: cleanMembers,
    };
    onSaveTeam(team);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-editor-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 shrink-0">
          <div>
            <h2 id="team-editor-title" className="text-base font-semibold text-slate-100">
              {editingTeam ? `แก้ไขทีม: ${editingTeam.name}` : 'สร้างทีม AI ใหม่'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              ปรับแต่งสมาชิก สีอิสระ System Prompt รวมถึงโมเดลและ Temperature แยกแต่ละตัวละคร (ใช้ในโหมด Roundtable)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างแก้ไขทีม"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">ชื่อทีม</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-700/90 bg-[#0B1120] px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-300">คำอธิบายสั้นๆ</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-700/90 bg-[#0B1120] px-3 py-2 text-sm text-slate-100 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </div>
            </div>

            {/* Members List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-300">
                  สมาชิกในทีม ({members.length} คน)
                </span>
                <button
                  type="button"
                  onClick={addMember}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>เพิ่มสมาชิก</span>
                </button>
              </div>

              <div className="space-y-3">
                {members.map((member) => {
                  const colorStyles = getAgentColorInlineStyles(member.color);
                  const currentHex = resolveAgentHex(member.color);
                  const hasTemp = typeof member.temperature === 'number';
                  return (
                    <div
                      key={member.id}
                      className="rounded-lg border border-slate-800 bg-[#0B1120]/70 p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div
                          style={colorStyles.avatarStyle}
                          className="flex h-8 w-8 items-center justify-center rounded-full border text-xs font-semibold shrink-0"
                        >
                          {(member.name.trim() || '?').slice(0, 1).toUpperCase()}
                        </div>
                        <input
                          type="text"
                          value={member.name}
                          onChange={(e) => updateMember(member.id, { name: e.target.value })}
                          placeholder="ชื่อตัวละคร"
                          required
                          className="w-32 sm:w-36 rounded-md border border-slate-700/90 bg-[#0F172A] px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-sky-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={member.role}
                          onChange={(e) => updateMember(member.id, { role: e.target.value })}
                          placeholder="ตำแหน่ง / บทบาท"
                          required
                          className="flex-1 min-w-[130px] rounded-md border border-slate-700/90 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                        />

                        <button
                          type="button"
                          onClick={() => removeMember(member.id)}
                          disabled={members.length <= 1}
                          title="ลบสมาชิก"
                          aria-label={`ลบสมาชิก ${member.name}`}
                          className="p-1.5 rounded-md text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* 16 Preset Colors + Custom Hex Color Picker */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {PRESET_AGENT_COLORS.map((c) => {
                          const isSelected =
                            member.color === c.id ||
                            currentHex.toLowerCase() === c.hex.toLowerCase();
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => updateMember(member.id, { color: c.id })}
                              title={c.label}
                              aria-label={`เลือกสี ${c.label}`}
                              style={{ backgroundColor: c.hex }}
                              className={`h-4.5 w-4.5 rounded-full transition-transform ${
                                isSelected
                                  ? 'ring-2 ring-white scale-110'
                                  : 'opacity-55 hover:opacity-100'
                              }`}
                            />
                          );
                        })}

                        <label
                          title="เลือกสีเองตามใจชอบ (Custom Hex)"
                          className="ml-1 inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0F172A] px-2 py-0.5 text-[11px] font-mono text-slate-300 hover:border-sky-500/60 cursor-pointer"
                        >
                          <Pipette className="h-3 w-3 text-slate-400" />
                          <input
                            type="color"
                            value={currentHex}
                            onChange={(e) =>
                              updateMember(member.id, {
                                color: e.target.value as AgentColor,
                              })
                            }
                            className="h-4 w-4 cursor-pointer bg-transparent border-0 p-0"
                          />
                          <span>{currentHex.toUpperCase()}</span>
                        </label>
                      </div>

                      {/* Per-Agent Model & Temperature Routing */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-md border border-slate-800/90 bg-[#0F172A]/70 p-2.5">
                        <div className="space-y-1">
                          <label className="flex items-center gap-1 text-[11px] text-slate-400">
                            <Cpu className="h-3 w-3 text-sky-400" />
                            <span>Model เฉพาะตัวละคร (โหมด Roundtable)</span>
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              list={`models-list-${member.id}`}
                              value={member.modelOverride || ''}
                              onChange={(e) =>
                                updateMember(member.id, { modelOverride: e.target.value })
                              }
                              placeholder={`ค่าเริ่มต้น (${defaultModel})`}
                              className="w-full rounded-md border border-slate-700/80 bg-[#0B1120] px-2 py-1 text-[11px] font-mono text-slate-200 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                            />
                            <datalist id={`models-list-${member.id}`}>
                              {availableModels.map((m) => (
                                <option key={m.id} value={m.id} />
                              ))}
                            </datalist>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Thermometer className="h-3 w-3 text-amber-400" />
                              <span>Temperature</span>
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-slate-200">
                                {hasTemp ? member.temperature?.toFixed(2) : 'Default'}
                              </span>
                              {hasTemp && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateMember(member.id, { temperature: undefined })
                                  }
                                  className="text-[10px] text-slate-500 hover:text-sky-300"
                                >
                                  รีเซ็ต
                                </button>
                              )}
                            </div>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={1.5}
                            step={0.05}
                            value={hasTemp ? member.temperature : 0.7}
                            onChange={(e) =>
                              updateMember(member.id, {
                                temperature: Number(e.target.value),
                              })
                            }
                            className="w-full accent-sky-500 cursor-pointer"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] text-slate-400">
                          System Prompt (นิสัย, ความเชี่ยวชาญ, สไตล์การถกเถียง)
                        </label>
                        <textarea
                          rows={2}
                          value={member.systemPrompt}
                          onChange={(e) =>
                            updateMember(member.id, { systemPrompt: e.target.value })
                          }
                          className="w-full rounded-md border border-slate-800 bg-[#0F172A] px-3 py-2 text-xs text-slate-200 leading-relaxed focus:border-sky-500 focus:outline-none resize-y"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800 px-5 py-3.5 shrink-0 bg-[#0B1120]/60">
            <div className="flex items-center gap-2">
              {editingTeam && canDelete && onDeleteTeam && (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteTeam(editingTeam.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>ลบทีมนี้</span>
                </button>
              )}
              {onResetDefaults && (
                <button
                  type="button"
                  onClick={() => {
                    onResetDefaults();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>คืนค่าทีมเริ่มต้น</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
              >
                บันทึกทีม
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
