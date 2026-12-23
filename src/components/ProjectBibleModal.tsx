import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Plus,
  Trash2,
  X,
  Check,
  Pencil,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { BibleCategory, ProjectBibleItem } from '../types';
import { estimateTextTokens, formatTokenCount } from '../utils/tokens';
import { auditExistingBibleConflicts } from '../utils/bibleConflict';

interface ProjectBibleModalProps {
  isOpen: boolean;
  teamName: string;
  items: ProjectBibleItem[];
  onAddItem: (item: Omit<ProjectBibleItem, 'id' | 'createdAt'>) => void;
  onUpdateItem: (id: string, patch: Partial<ProjectBibleItem>) => void;
  onDeleteItem: (id: string) => void;
  onClose: () => void;
}

const CATEGORY_OPTIONS: Array<{ id: BibleCategory; label: string; colorClass: string }> = [
  { id: 'core', label: 'แก่นโปรเจค (Core)', colorClass: 'text-sky-300 border-sky-500/35 bg-sky-500/10' },
  { id: 'decision', label: 'ข้อสรุป (Decision)', colorClass: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10' },
  { id: 'rule', label: 'กติกา/ข้อห้าม (Rule)', colorClass: 'text-amber-300 border-amber-500/35 bg-amber-500/10' },
  { id: 'character', label: 'ตัวละคร/โทน (Char)', colorClass: 'text-fuchsia-300 border-fuchsia-500/35 bg-fuchsia-500/10' },
  { id: 'note', label: 'บันทึก (Note)', colorClass: 'text-slate-300 border-slate-600 bg-slate-800/70' },
];

export const ProjectBibleModal: React.FC<ProjectBibleModalProps> = ({
  isOpen,
  teamName,
  items,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<BibleCategory>('core');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<BibleCategory>('core');
  const [showAuditPanel, setShowAuditPanel] = useState(false);

  const auditIssues = useMemo(() => auditExistingBibleConflicts(items), [items]);

  if (!isOpen) return null;

  const activeItems = items.filter((b) => b.enabled);
  const totalBibleTokens = estimateTextTokens(
    activeItems.map((b) => `${b.title}: ${b.content}`).join('\n')
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onAddItem({
      title: title.trim(),
      content: content.trim(),
      category,
      sourceSpeaker: 'Director',
      enabled: true,
    });
    setTitle('');
    setContent('');
  };

  const startEdit = (item: ProjectBibleItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditContent(item.content);
    setEditCategory(item.category);
  };

  const commitEdit = (id: string) => {
    if (!editTitle.trim() || !editContent.trim()) return;
    onUpdateItem(id, {
      title: editTitle.trim(),
      content: editContent.trim(),
      category: editCategory,
    });
    setEditingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bible-modal-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-300 shrink-0">
              <BookMarked className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 id="bible-modal-title" className="text-base font-semibold text-slate-100 truncate">
                Project Bible · {teamName}
              </h2>
              <p className="text-xs text-slate-400">
                ความจำหลักที่ส่งให้ทีม AI อ่านทุกห้องแชทและทุก Branch ({activeItems.length}/{items.length}{' '}
                รายการใช้งาน · ~{formatTokenCount(totalBibleTokens)} tokens)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowAuditPanel((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                auditIssues.length > 0
                  ? 'border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                  : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {auditIssues.length > 0 ? (
                <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              )}
              <span>
                {auditIssues.length > 0
                  ? `กฎชนกัน (${auditIssues.length})`
                  : 'ตรวจกฎชนกัน'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง Project Bible"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Conflict Audit Panel */}
          {showAuditPanel && (
            <div
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                auditIssues.length > 0
                  ? 'border-amber-500/40 bg-amber-500/8'
                  : 'border-emerald-500/30 bg-emerald-500/8'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  {auditIssues.length > 0 ? (
                    <ShieldAlert className="h-4 w-4 text-amber-400" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  )}
                  <span>
                    {auditIssues.length > 0
                      ? `ตรวจพบกฎที่อาจขัดแย้งหรือซ้ำซ้อน ${auditIssues.length} คู่`
                      : 'ตรวจแล้วไม่พบกฎที่ขัดแย้งกันใน Project Bible'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAuditPanel(false)}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  ซ่อน
                </button>
              </div>
              {auditIssues.length > 0 && (
                <div className="space-y-2">
                  {auditIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="rounded-lg border border-slate-800 bg-[#0B1120] p-3 space-y-2 text-xs"
                    >
                      <div className="text-[11px] font-medium text-amber-300">
                        {issue.reason}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="rounded-md border border-slate-800 bg-slate-900/60 p-2 space-y-1">
                          <div className="font-semibold text-slate-200 truncate">
                            {issue.itemA.title}
                          </div>
                          <p className="text-[11px] text-slate-400 line-clamp-3">
                            {issue.itemA.content}
                          </p>
                          <div className="flex gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateItem(issue.itemA.id, { enabled: false })
                              }
                              className="rounded border border-slate-700 px-2 py-0.5 text-[10.5px] text-slate-300 hover:bg-slate-800"
                            >
                              ปิดข้อนี้
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(issue.itemA)}
                              className="rounded border border-sky-500/40 px-2 py-0.5 text-[10.5px] text-sky-300 hover:bg-sky-500/15"
                            >
                              แก้ไข
                            </button>
                          </div>
                        </div>
                        <div className="rounded-md border border-slate-800 bg-slate-900/60 p-2 space-y-1">
                          <div className="font-semibold text-slate-200 truncate">
                            {issue.itemB.title}
                          </div>
                          <p className="text-[11px] text-slate-400 line-clamp-3">
                            {issue.itemB.content}
                          </p>
                          <div className="flex gap-1.5 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateItem(issue.itemB.id, { enabled: false })
                              }
                              className="rounded border border-slate-700 px-2 py-0.5 text-[10.5px] text-slate-300 hover:bg-slate-800"
                            >
                              ปิดข้อนี้
                            </button>
                            <button
                              type="button"
                              onClick={() => startEdit(issue.itemB)}
                              className="rounded border border-sky-500/40 px-2 py-0.5 text-[10.5px] text-sky-300 hover:bg-sky-500/15"
                            >
                              แก้ไข
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Quick Add Form */}
          <form
            onSubmit={handleAdd}
            className="rounded-xl border border-slate-800 bg-[#0B1120]/80 p-3.5 space-y-2.5"
          >
            <div className="text-xs font-semibold text-slate-200">
              เพิ่มความจำ / กติกา / ข้อสรุปใหม่เข้า Project Bible
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="หัวข้อ เช่น กติกาหลักระบบต่อสู้"
                className="sm:col-span-2 rounded-lg border border-slate-700/90 bg-[#0F172A] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BibleCategory)}
                className="rounded-lg border border-slate-700/90 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-200 focus:border-amber-500 focus:outline-none"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.id} value={c.id} className="bg-[#0F172A]">
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              rows={2}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="รายละเอียดที่อยากให้ทีม AI จำได้เสมอในทุกแชทและทุก Branch..."
              className="w-full rounded-lg border border-slate-700/90 bg-[#0F172A] px-3 py-2 text-xs text-slate-200 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none resize-y"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!title.trim() || !content.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-40 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>ปักหมุดลง Bible</span>
              </button>
            </div>
          </form>

          {/* Items List */}
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center">
              <BookMarked className="mx-auto h-8 w-8 text-slate-600 mb-2" />
              <p className="text-sm font-medium text-slate-300">ยังไม่มีรายการใน Project Bible</p>
              <p className="mt-1 text-xs text-slate-500">
                กดปุ่มรูปหมุด (Pin) บนข้อความเด็ดในแชท หรือเพิ่มกติกาหลักด้านบนเพื่อให้ทีมจำข้ามแชทได้
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((item) => {
                const catMeta =
                  CATEGORY_OPTIONS.find((c) => c.id === item.category) || CATEGORY_OPTIONS[4];
                const isEditing = editingId === item.id;

                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      item.enabled
                        ? 'border-slate-800 bg-[#0B1120]/90'
                        : 'border-slate-800/60 bg-slate-900/40 opacity-60'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="sm:col-span-2 rounded-md border border-slate-700 bg-[#0F172A] px-2.5 py-1 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                          />
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value as BibleCategory)}
                            className="rounded-md border border-slate-700 bg-[#0F172A] px-2 py-1 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                          >
                            {CATEGORY_OPTIONS.map((c) => (
                              <option key={c.id} value={c.id} className="bg-[#0F172A]">
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <textarea
                          rows={3}
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="w-full rounded-md border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:text-slate-200"
                          >
                            ยกเลิก
                          </button>
                          <button
                            type="button"
                            onClick={() => commitEdit(item.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                          >
                            <Check className="h-3 w-3" />
                            <span>บันทึก</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center flex-wrap gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={item.enabled}
                              onChange={(e) =>
                                onUpdateItem(item.id, { enabled: e.target.checked })
                              }
                              title="เปิด/ปิดการส่งรายการนี้เข้าบริบท AI"
                              className="h-3.5 w-3.5 accent-amber-500 cursor-pointer"
                            />
                            <span className="text-xs font-semibold text-slate-100">
                              {item.title}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${catMeta.colorClass}`}
                            >
                              {catMeta.label}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              title="แก้ไขรายการ"
                              className="p-1 rounded text-slate-500 hover:bg-slate-800 hover:text-slate-200 transition-colors"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              title="ลบออกจาก Bible"
                              className="p-1 rounded text-slate-500 hover:bg-rose-500/15 hover:text-rose-400 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="mt-2 pl-5.5 text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                          {item.content}
                        </p>
                        {item.sourceSpeaker && (
                          <div className="mt-1.5 pl-5.5 text-[11px] text-slate-500">
                            แหล่งที่มา: {item.sourceSpeaker}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
