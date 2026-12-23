import React from 'react';
import {
  AlertTriangle,
  BookMarked,
  Check,
  GitMerge,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BibleConflictItem } from '../types';

export type BibleConflictResolution = 'keep-old' | 'replace' | 'merge';

interface BibleConflictModalProps {
  isOpen: boolean;
  conflicts: BibleConflictItem[];
  onResolveOne: (conflictId: string, resolution: BibleConflictResolution) => void;
  onResolveAll: (resolution: BibleConflictResolution) => void;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  core: 'Core',
  decision: 'Decision',
  rule: 'Rule',
  character: 'Character',
  note: 'Note',
};

export const BibleConflictModal: React.FC<BibleConflictModalProps> = ({
  isOpen,
  conflicts,
  onResolveOne,
  onResolveAll,
  onClose,
}) => {
  if (!isOpen || conflicts.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bible-conflict-title"
    >
      <div className="flex max-h-[90dvh] w-full max-w-3xl flex-col rounded-xl border border-amber-500/40 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/15 text-amber-300 shrink-0">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="bible-conflict-title"
                className="text-sm sm:text-base font-semibold text-slate-100 truncate"
              >
                ตรวจพบกฎ Project Bible ชนกัน ({conflicts.length} รายการ)
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400">
                ทีม AI เสนออัปเดตที่อาจทับหรือขัดกับกฎเดิม — เลือกได้ว่าจะเก็บเดิม แทนที่ หรือรวมทั้งสองข้อ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตรวจกฎชนกัน"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Batch action bar */}
        {conflicts.length > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0B1120]/80 px-4 sm:px-5 py-2 text-xs shrink-0">
            <span className="text-slate-400">
              จัดการทั้งหมดในคราวเดียว ({conflicts.length} ข้อ):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onResolveAll('keep-old')}
                className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700 whitespace-nowrap"
              >
                เก็บกฎเดิมทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => onResolveAll('merge')}
                className="rounded-md border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
              >
                รวมทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => onResolveAll('replace')}
                className="rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
              >
                แทนที่ด้วยกฎใหม่ทั้งหมด
              </button>
            </div>
          </div>
        )}

        {/* Conflict list */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {conflicts.map((conflict, idx) => (
            <div
              key={conflict.id}
              className="rounded-xl border border-slate-800 bg-[#0B1120]/80 overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 px-3.5 py-2.5 bg-slate-900/60">
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle
                    className={`h-3.5 w-3.5 shrink-0 ${
                      conflict.severity === 'high' ? 'text-amber-400' : 'text-sky-400'
                    }`}
                  />
                  <span className="text-xs font-semibold text-slate-200 truncate">
                    #{idx + 1} · {conflict.reason}
                  </span>
                </div>
                <span className="font-mono text-[10.5px] text-slate-400 whitespace-nowrap">
                  {conflict.severity === 'high' ? 'ความเสี่ยงสูง' : 'เนื้อหาซ้ำซ้อน'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-800">
                {/* Existing rule */}
                <div className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                      <BookMarked className="h-3 w-3 text-slate-400" />
                      <span>กฎเดิมใน Bible</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {CATEGORY_LABELS[conflict.existingItem.category] ||
                        conflict.existingItem.category}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-100">
                    {conflict.existingItem.title}
                  </div>
                  <p className="text-xs text-slate-300/90 leading-relaxed whitespace-pre-wrap">
                    {conflict.existingItem.content}
                  </p>
                </div>

                {/* Incoming rule */}
                <div className="p-3.5 space-y-1.5 bg-amber-500/[0.03]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                      <ShieldAlert className="h-3 w-3 text-amber-400" />
                      <span>กฎใหม่ที่ทีม AI เสนอ</span>
                    </span>
                    <span className="font-mono text-[10px] text-amber-400/80">
                      {CATEGORY_LABELS[conflict.incoming.category] || conflict.incoming.category}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-amber-100">
                    {conflict.incoming.title}
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {conflict.incoming.content}
                  </p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-800/90 px-3.5 py-2.5 bg-[#0B1120]">
                <button
                  type="button"
                  onClick={() => onResolveOne(conflict.id, 'keep-old')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-slate-400" />
                  <span>เก็บกฎเดิม</span>
                </button>
                <button
                  type="button"
                  onClick={() => onResolveOne(conflict.id, 'merge')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25 transition-colors whitespace-nowrap"
                >
                  <GitMerge className="h-3.5 w-3.5 text-sky-400" />
                  <span>รวมทั้งสองข้อ</span>
                </button>
                <button
                  type="button"
                  onClick={() => onResolveOne(conflict.id, 'replace')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 transition-colors whitespace-nowrap"
                >
                  <Check className="h-3.5 w-3.5 text-amber-300" />
                  <span>แทนที่ด้วยกฎใหม่</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
