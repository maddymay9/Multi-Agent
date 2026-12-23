import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  GitCompare,
  CheckSquare,
  Square,
  Check,
  CopyPlus,
  FileCode2,
} from 'lucide-react';
import { ProjectFile } from '../types';
import { applySelectedHunks, computeDiffHunks } from '../utils/diff';

interface CrossChatDiffModalProps {
  isOpen: boolean;
  sourceFile: ProjectFile | null;
  sourceSessionTitle: string;
  currentChatFiles: ProjectFile[];
  activeSessionTitle: string;
  onMergeIntoTarget: (targetFileId: string, mergedContent: string, summary: string) => void;
  onCopyAsNewFile: (sourceFileId: string) => void;
  onClose: () => void;
}

export const CrossChatDiffModal: React.FC<CrossChatDiffModalProps> = ({
  isOpen,
  sourceFile,
  sourceSessionTitle,
  currentChatFiles,
  activeSessionTitle,
  onMergeIntoTarget,
  onCopyAsNewFile,
  onClose,
}) => {
  const [targetFileId, setTargetFileId] = useState<string>('');
  const [selectedHunkIds, setSelectedHunkIds] = useState<Set<string>>(new Set());

  // Auto-select matching filename in current chat when modal opens
  useEffect(() => {
    if (!isOpen || !sourceFile) return;
    const exactMatch = currentChatFiles.find(
      (f) => f.filename.toLowerCase() === sourceFile.filename.toLowerCase()
    );
    const basename = sourceFile.filename.split('/').pop()?.toLowerCase() || '';
    const baseMatch = currentChatFiles.find(
      (f) => (f.filename.split('/').pop()?.toLowerCase() || '') === basename
    );
    const chosen = exactMatch || baseMatch || currentChatFiles[0];
    setTargetFileId(chosen?.id || '');
  }, [isOpen, sourceFile, currentChatFiles]);

  const targetFile = useMemo(
    () => currentChatFiles.find((f) => f.id === targetFileId) || null,
    [currentChatFiles, targetFileId]
  );

  // Diff direction: old = current chat file, new = source file from other chat
  // So selecting a hunk pulls changes FROM the other chat INTO the current chat file.
  const diffResult = useMemo(() => {
    if (!sourceFile) return null;
    const oldText = targetFile ? targetFile.content : '';
    return computeDiffHunks(oldText, sourceFile.content, 2);
  }, [sourceFile, targetFile]);

  const stats = useMemo(() => {
    if (!diffResult) return { added: 0, removed: 0 };
    return {
      added: diffResult.diff.addedCount,
      removed: diffResult.diff.removedCount,
    };
  }, [diffResult]);

  useEffect(() => {
    if (!diffResult) {
      setSelectedHunkIds(new Set());
      return;
    }
    setSelectedHunkIds(new Set(diffResult.hunks.map((h) => h.id)));
  }, [diffResult]);

  if (!isOpen || !sourceFile) return null;

  const hunks = diffResult?.hunks || [];
  const allSelected = hunks.length > 0 && selectedHunkIds.size === hunks.length;

  const toggleHunk = (id: string) => {
    setSelectedHunkIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedHunkIds(new Set());
    } else {
      setSelectedHunkIds(new Set(hunks.map((h) => h.id)));
    }
  };

  const handleApplySelected = () => {
    if (!targetFile || !diffResult || selectedHunkIds.size === 0) return;
    const merged = applySelectedHunks(diffResult, selectedHunkIds);
    onMergeIntoTarget(
      targetFile.id,
      merged,
      `รวม ${selectedHunkIds.size}/${hunks.length} ท่อนจาก "${sourceFile.filename}" (${sourceSessionTitle})`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="เทียบ Diff ไฟล์ข้ามแชท"
    >
      <div className="flex h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/15 text-sky-300 shrink-0">
              <GitCompare className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                เทียบ Diff ข้ามแชท (Cross-Chat File Diff)
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                <span>ต้นทาง:</span>
                <span className="font-mono text-sky-300">{sourceFile.filename}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">จาก "{sourceSessionTitle}"</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเทียบ Diff ข้ามแชท"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Target Picker & Stats Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0D1424] px-4 sm:px-5 py-2.5 text-xs shrink-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
            <span className="text-slate-400 whitespace-nowrap">
              เทียบกับไฟล์ใน "{activeSessionTitle}":
            </span>
            {currentChatFiles.length > 0 ? (
              <select
                value={targetFileId}
                onChange={(e) => setTargetFileId(e.target.value)}
                className="rounded-md border border-slate-700 bg-[#080D1A] px-2.5 py-1 text-xs font-mono text-slate-100 focus:border-sky-500 focus:outline-none max-w-[260px]"
              >
                {currentChatFiles.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.filename}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-amber-300 text-[11.5px]">
                ยังไม่มีไฟล์ในแชทปัจจุบัน — สามารถคัดลอกเป็นไฟล์ใหม่ได้ทันที
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums shrink-0">
            <span className="text-emerald-400">+{stats.added}</span>
            <span className="text-rose-400">-{stats.removed}</span>
            {hunks.length > 0 && targetFile && (
              <button
                type="button"
                onClick={handleToggleAll}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#0B1120] px-2 py-0.5 text-[11px] text-slate-300 hover:text-white whitespace-nowrap"
              >
                {allSelected ? (
                  <CheckSquare className="h-3 w-3 text-sky-400" />
                ) : (
                  <Square className="h-3 w-3 text-slate-500" />
                )}
                <span>
                  {allSelected ? 'ยกเลิกทั้งหมด' : `เลือกครบ ${hunks.length} ท่อน`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Hunk Diff Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-3 bg-[#080D1A]">
          {!targetFile ? (
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <FileCode2 className="h-4 w-4 text-sky-400" />
                <span>ตัวอย่างเนื้อหาไฟล์ต้นทาง ({sourceFile.filename})</span>
              </div>
              <pre className="max-h-96 overflow-auto rounded-lg border border-slate-800 bg-[#060A14] p-3 font-mono text-[11.5px] leading-relaxed text-slate-300 whitespace-pre-wrap break-words">
                {sourceFile.content.slice(0, 6000)}
                {sourceFile.content.length > 6000 ? '\n... (ตัดแสดงตัวอย่าง 6,000 ตัวอักษรแรก)' : ''}
              </pre>
            </div>
          ) : hunks.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <Check className="h-8 w-8 text-emerald-400 mx-auto" />
              <div className="text-sm font-medium text-slate-200">
                เนื้อหาไฟล์ทั้งสองเหมือนกัน 100%
              </div>
              <div className="text-xs text-slate-500">
                ไม่พบความแตกต่างระหว่าง "{targetFile.filename}" กับ "{sourceFile.filename}"
              </div>
            </div>
          ) : (
            hunks.map((hunk, idx) => {
              const checked = selectedHunkIds.has(hunk.id);
              return (
                <div
                  key={hunk.id}
                  className={`rounded-xl border overflow-hidden ${
                    checked
                      ? 'border-sky-500/45 bg-[#0B1120]'
                      : 'border-slate-800/80 bg-[#0B1120]/60 opacity-75'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleHunk(hunk.id)}
                    className="flex w-full items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0D1528] px-3 py-2 text-left text-xs hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {checked ? (
                        <CheckSquare className="h-4 w-4 text-sky-400 shrink-0" />
                      ) : (
                        <Square className="h-4 w-4 text-slate-500 shrink-0" />
                      )}
                      <span className="font-mono font-semibold text-slate-200 tabular-nums">
                        ท่อนที่ {idx + 1} · @@ -{hunk.oldStartLine},{hunk.oldLineCount} +{hunk.newStartLine},{hunk.newLineCount} @@
                      </span>
                    </div>
                    <span className="font-mono text-[11px] tabular-nums shrink-0">
                      <span className="text-emerald-400">+{hunk.addedCount}</span>{' '}
                      <span className="text-rose-400">-{hunk.removedCount}</span>
                    </span>
                  </button>

                  <div className="overflow-x-auto font-mono text-[11.5px] leading-5">
                    {hunk.lines.map((ln, lIdx) => (
                      <div
                        key={lIdx}
                        className={`flex px-3 py-0.5 whitespace-pre ${
                          ln.type === 'added'
                            ? 'bg-emerald-500/12 text-emerald-200'
                            : ln.type === 'removed'
                            ? 'bg-rose-500/12 text-rose-200'
                            : 'text-slate-400'
                        }`}
                      >
                        <span className="w-9 shrink-0 select-none text-right pr-2 text-slate-600 tabular-nums">
                          {ln.oldLineNo ?? ''}
                        </span>
                        <span className="w-9 shrink-0 select-none text-right pr-2 text-slate-600 tabular-nums">
                          {ln.newLineNo ?? ''}
                        </span>
                        <span className="w-4 shrink-0 select-none font-bold">
                          {ln.type === 'added' ? '+' : ln.type === 'removed' ? '-' : ' '}
                        </span>
                        <span className="flex-1 break-all">{ln.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onCopyAsNewFile(sourceFile.id);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 whitespace-nowrap"
          >
            <CopyPlus className="h-3.5 w-3.5 text-sky-400" />
            <span>คัดลอกเป็นไฟล์ใหม่ในแชทนี้</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800/60 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap"
            >
              ยกเลิก
            </button>
            {targetFile && hunks.length > 0 && (
              <button
                type="button"
                disabled={selectedHunkIds.size === 0}
                onClick={handleApplySelected}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-40 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                <span>
                  รวมเฉพาะท่อนที่เลือก ({selectedHunkIds.size}/{hunks.length})
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
