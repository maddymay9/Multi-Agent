import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  Sparkles,
  Plus,
  Search,
  Globe,
  Check,
  Pencil,
  Trash2,
  Download,
  Upload,
  BookmarkPlus,
  Layers,
} from 'lucide-react';
import { SkillCategory, SkillItem, SkillPreset } from '../types';
import { triggerTextDownload } from '../utils/exporters';

interface SkillsModalProps {
  isOpen: boolean;
  skills: SkillItem[];
  activeSkillIds: string[];
  activeSessionTitle?: string;
  skillPresets: SkillPreset[];
  onToggleSkill: (skillId: string) => void;
  onApplySkillPreset: (skillIds: string[]) => void;
  onSaveSkillPreset: (preset: SkillPreset) => void;
  onDeleteSkillPreset: (presetId: string) => void;
  onSaveSkill: (skill: SkillItem) => void;
  onDeleteSkill: (skillId: string) => void;
  onImportSkills: (imported: SkillItem[]) => void;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<SkillCategory, string> = {
  research: 'ค้นหา & วิจัย',
  analysis: 'วิเคราะห์ & จับผิด',
  writing: 'โครงสร้าง & เขียน',
  engineering: 'เทคนิค & โค้ด',
  custom: 'สกิลส่วนตัว',
};

export const SkillsModal: React.FC<SkillsModalProps> = ({
  isOpen,
  skills,
  activeSkillIds,
  activeSessionTitle,
  skillPresets,
  onToggleSkill,
  onApplySkillPreset,
  onSaveSkillPreset,
  onDeleteSkillPreset,
  onSaveSkill,
  onDeleteSkill,
  onImportSkills,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | SkillCategory>('all');
  const [editingSkill, setEditingSkill] = useState<SkillItem | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [showSavePresetForm, setShowSavePresetForm] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetDesc, setNewPresetDesc] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skills.filter((s) => {
      if (selectedCategory !== 'all' && s.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [skills, query, selectedCategory]);

  if (!isOpen) return null;

  const startCreate = () => {
    setEditingSkill({
      id: `skill-custom-${Date.now()}`,
      slug: '',
      name: '',
      description: '',
      promptDirective: '',
      category: 'custom',
      isBuiltIn: false,
      enableGoogleSearch: false,
    });
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSkill) return;
    const cleanSlug = editingSkill.slug
      .trim()
      .toLowerCase()
      .replace(/^\/+/, '')
      .replace(/[^a-z0-9-_]+/g, '-');
    if (!editingSkill.name.trim() || !cleanSlug || !editingSkill.promptDirective.trim()) return;
    onSaveSkill({
      ...editingSkill,
      slug: cleanSlug,
      name: editingSkill.name.trim(),
      description: editingSkill.description.trim() || 'สกิลกำหนดเอง',
      promptDirective: editingSkill.promptDirective.trim(),
    });
    setEditingSkill(null);
  };

  const handleExportSkills = () => {
    triggerTextDownload(
      `studio-skills-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(skills, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list: SkillItem[] = Array.isArray(parsed) ? parsed : [];
      const valid = list.filter((s) => s && s.id && s.slug && s.promptDirective);
      if (valid.length === 0) throw new Error('ไม่พบสกิลที่ถูกต้องในไฟล์นี้');
      onImportSkills(valid);
      setImportMsg(`นำเข้าสกิลสำเร็จ ${valid.length} รายการ`);
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : 'นำเข้าไฟล์สกิลไม่สำเร็จ');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 shrink-0 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="h-5 w-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-100">
                Studio Skills &amp; เซ็ตสกิลประจำแชท (`/skills`)
              </h2>
              <p className="text-xs text-slate-400 truncate">
                แชทนี้จำสกิลแยกอัตโนมัติ{activeSessionTitle ? ` (${activeSessionTitle})` : ''} · เปิดอยู่ {activeSkillIds.length} สกิล
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-300 hover:text-sky-300 transition-colors"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import</span>
            </button>
            <button
              type="button"
              onClick={handleExportSkills}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-300 hover:text-sky-300 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>สร้างสกิลใหม่</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {importMsg && (
            <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-300 flex items-center justify-between">
              <span>{importMsg}</span>
              <button type="button" onClick={() => setImportMsg(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {editingSkill ? (
            <form
              onSubmit={handleSaveForm}
              className="rounded-xl border border-sky-500/40 bg-[#0B1120] p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100">
                  {skills.some((s) => s.id === editingSkill.id) ? 'แก้ไขสกิล' : 'สร้างสกิลใหม่'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingSkill(null)}
                  className="text-xs text-slate-400 hover:text-slate-200"
                >
                  กลับไปหน้ารายการ
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-300">ชื่อสกิล</label>
                  <input
                    type="text"
                    required
                    value={editingSkill.name}
                    onChange={(e) => setEditingSkill({ ...editingSkill, name: e.target.value })}
                    placeholder="เช่น Game Economy Auditor"
                    className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-300">
                    Slash Command (/slug)
                  </label>
                  <input
                    type="text"
                    required
                    value={editingSkill.slug}
                    onChange={(e) => setEditingSkill({ ...editingSkill, slug: e.target.value })}
                    placeholder="เช่น economy-audit"
                    className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs font-mono text-sky-300 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-slate-300">หมวดหมู่</label>
                  <select
                    value={editingSkill.category}
                    onChange={(e) =>
                      setEditingSkill({
                        ...editingSkill,
                        category: e.target.value as SkillCategory,
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                  >
                    {(Object.keys(CATEGORY_LABELS) as SkillCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">คำอธิบายสั้นๆ</label>
                <input
                  type="text"
                  value={editingSkill.description}
                  onChange={(e) =>
                    setEditingSkill({ ...editingSkill, description: e.target.value })
                  }
                  placeholder="อธิบายว่าสกิลนี้ช่วยทำอะไร"
                  className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-300">
                  Prompt Directive (คำสั่งเชิงลึกที่จะส่งเข้าสมองทีม AI)
                </label>
                <textarea
                  required
                  rows={5}
                  value={editingSkill.promptDirective}
                  onChange={(e) =>
                    setEditingSkill({ ...editingSkill, promptDirective: e.target.value })
                  }
                  placeholder="ระบุขั้นตอนวิเคราะห์ รูปแบบตาราง หรือมาตรฐานที่ทีมต้องปฏิบัติตามเมื่อเปิดสกิลนี้..."
                  className="w-full rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editingSkill.enableGoogleSearch)}
                  onChange={(e) =>
                    setEditingSkill({ ...editingSkill, enableGoogleSearch: e.target.checked })
                  }
                  className="rounded border-slate-600 bg-slate-900 text-sky-500"
                />
                <Globe className="h-3.5 w-3.5 text-emerald-400" />
                <span>เปิดใช้ Google Search Grounding จริงเมื่อใช้สกิลนี้ (รองรับบน Gemini API)</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingSkill(null)}
                  className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                >
                  บันทึกสกิล
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Per-Chat Skill Sets & Saved Skill Bundles */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120]/90 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                    <Layers className="h-3.5 w-3.5 text-violet-400" />
                    <span>เซ็ตสกิลสำเร็จรูป &amp; ที่บันทึกไว้ (จำแยกเฉพาะแชทอัตโนมัติ)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {activeSkillIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onApplySkillPreset([])}
                        className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] text-slate-300 hover:text-rose-300 transition-colors"
                      >
                        ล้างสกิลแชทนี้
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowSavePresetForm((prev) => !prev)}
                      disabled={activeSkillIds.length === 0}
                      title={
                        activeSkillIds.length === 0
                          ? 'เลือกเปิดอย่างน้อย 1 สกิลก่อนบันทึกเป็นเซ็ต'
                          : 'บันทึกสกิลที่เปิดอยู่ในแชทนี้เก็บไว้ใช้ซ้ำ'
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25 disabled:opacity-40 transition-colors"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      <span>บันทึกเซ็ตสกิลแชทนี้ ({activeSkillIds.length})</span>
                    </button>
                  </div>
                </div>

                {showSavePresetForm && (
                  <div className="rounded-lg border border-violet-500/35 bg-[#0F172A] p-2.5 flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      placeholder="ตั้งชื่อเซ็ต เช่น โหมดวางโครงเกม + คุมไบเบิล"
                      className="flex-1 rounded-md border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={newPresetDesc}
                      onChange={(e) => setNewPresetDesc(e.target.value)}
                      placeholder="คำอธิบายสั้นๆ (ไม่บังคับ)"
                      className="flex-1 rounded-md border border-slate-700 bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-100 focus:border-violet-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPresetName.trim() || activeSkillIds.length === 0) return;
                        onSaveSkillPreset({
                          id: `skill-preset-${Date.now()}`,
                          name: newPresetName.trim(),
                          description: newPresetDesc.trim() || `${activeSkillIds.length} สกิลที่เลือกไว้`,
                          skillIds: [...activeSkillIds],
                          isBuiltIn: false,
                        });
                        setNewPresetName('');
                        setNewPresetDesc('');
                        setShowSavePresetForm(false);
                        setImportMsg('บันทึกเซ็ตสกิลเรียบร้อยแล้ว!');
                      }}
                      className="rounded-md bg-violet-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-violet-400 whitespace-nowrap"
                    >
                      บันทึกเซ็ต
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {skillPresets.map((preset) => {
                    const isSameSet =
                      preset.skillIds.length === activeSkillIds.length &&
                      preset.skillIds.every((id) => activeSkillIds.includes(id));
                    return (
                      <div
                        key={preset.id}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                          isSameSet
                            ? 'border-violet-400/70 bg-violet-500/20 text-violet-100'
                            : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onApplySkillPreset(preset.skillIds)}
                          title={preset.description || preset.name}
                          className="inline-flex items-center gap-1.5 text-left"
                        >
                          <span className="font-medium">{preset.name}</span>
                          <span className="rounded bg-slate-800/90 px-1.5 py-0.2 text-[10px] font-mono text-slate-400">
                            {preset.skillIds.length}
                          </span>
                        </button>
                        {!preset.isBuiltIn && (
                          <button
                            type="button"
                            onClick={() => onDeleteSkillPreset(preset.id)}
                            title="ลบเซ็ตนี้"
                            className="ml-0.5 text-slate-500 hover:text-rose-400"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Filter Bar */}
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="ค้นหาสกิล หรือพิมพ์ /slug..."
                    className="w-full rounded-lg border border-slate-800 bg-[#0B1120] pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      selectedCategory === 'all'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'border border-slate-800 bg-[#0B1120] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    ทั้งหมด ({skills.length})
                  </button>
                  {(Object.keys(CATEGORY_LABELS) as SkillCategory[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        selectedCategory === cat
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          : 'border border-slate-800 bg-[#0B1120] text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Skill Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filtered.map((skill) => {
                  const isActive = activeSkillIds.includes(skill.id);
                  return (
                    <div
                      key={skill.id}
                      className={`rounded-xl border p-3.5 transition-colors flex flex-col justify-between gap-2.5 ${
                        isActive
                          ? 'border-sky-500/60 bg-sky-500/10'
                          : 'border-slate-800 bg-[#0B1120]/80 hover:border-slate-700'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-mono text-xs font-semibold text-sky-400">
                                /{skill.slug}
                              </span>
                              <span className="text-xs font-semibold text-slate-100">
                                {skill.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                                {CATEGORY_LABELS[skill.category]}
                              </span>
                              {skill.enableGoogleSearch && (
                                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 text-[10px] font-medium text-emerald-300">
                                  <Globe className="h-2.5 w-2.5" />
                                  Live Google Search
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setEditingSkill(skill)}
                              title="แก้ไขสกิล"
                              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {!skill.isBuiltIn && (
                              <button
                                type="button"
                                onClick={() => onDeleteSkill(skill.id)}
                                title="ลบสกิล"
                                className="rounded p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-xs text-slate-400 leading-relaxed">
                          {skill.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
                        <span className="text-[10px] text-slate-500">
                          {skill.isBuiltIn ? 'Starter Skill' : 'Custom Skill'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleSkill(skill.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                            isActive
                              ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                              : 'border border-slate-700 bg-slate-800 text-slate-200 hover:border-sky-500/50 hover:text-sky-300'
                          }`}
                        >
                          {isActive && <Check className="h-3.5 w-3.5" />}
                          <span>{isActive ? 'เปิดใช้งานอยู่' : 'เปิดใช้ในแชท'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
