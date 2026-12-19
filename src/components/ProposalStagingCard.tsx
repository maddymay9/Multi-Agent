import React, { useMemo, useState } from 'react';
import {
  FileDiff,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  FileCode2,
  GitCompare,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { PendingFileProposal, ProjectFile } from '../types';
import { previewProposalContent } from '../utils/fileEngine';
import { computeLineDiff } from '../utils/diff';

interface ProposalStagingCardProps {
  proposals: PendingFileProposal[];
  existingFiles: ProjectFile[];
  onAcceptProposal: (proposalId: string) => void;
  onRejectProposal: (proposalId: string) => void;
  onAcceptAll: () => void;
  onOpenFile: (filename: string, openDiff?: boolean, fileId?: string) => void;
}

const SingleProposalRow: React.FC<{
  proposal: PendingFileProposal;
  existingFiles: ProjectFile[];
  onAccept: () => void;
  onReject: () => void;
  onOpenFile: (filename: string, openDiff?: boolean, fileId?: string) => void;
}> = ({ proposal, existingFiles, onAccept, onReject, onOpenFile }) => {
  const [expanded, setExpanded] = useState(proposal.status === 'pending');

  const diffData = useMemo(() => {
    if (!expanded) return null;
    const { oldContent, proposedContent, isNewFile } = previewProposalContent(
      existingFiles,
      proposal
    );
    return {
      isNewFile,
      diff: computeLineDiff(oldContent, proposedContent),
    };
  }, [expanded, existingFiles, proposal]);

  const actionLabel =
    proposal.action === 'create'
      ? 'เสนอสร้างไฟล์ใหม่'
      : proposal.action === 'overwrite'
      ? 'เสนอเขียนทับทั้งไฟล์'
      : 'เสนอแก้ไขบางจุด (Patch)';

  return (
    <div
      className={`rounded-lg border p-3 space-y-2 ${
        proposal.status === 'accepted'
          ? 'border-emerald-500/35 bg-emerald-500/8'
          : proposal.status === 'rejected'
          ? 'border-slate-800 bg-slate-900/40 opacity-65'
          : 'border-sky-500/40 bg-[#0B1120]/95'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <FileDiff className="h-4 w-4 text-sky-400 shrink-0" />
          <span className="font-mono text-xs font-semibold text-slate-100 truncate">
            {proposal.filename}
          </span>
          <span className="text-xs text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-slate-400 truncate">{actionLabel}</span>
          {diffData && proposal.status === 'pending' && (
            <span className="font-mono text-[11px] tabular-nums whitespace-nowrap">
              <span className="text-emerald-400">+{diffData.diff.addedCount}</span>{' '}
              <span className="text-rose-400">-{diffData.diff.removedCount}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {proposal.status === 'pending' ? (
            <>
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                <span>{expanded ? 'ซ่อน Diff' : 'ดู Diff'}</span>
                {expanded ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
              <button
                type="button"
                onClick={onReject}
                className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20 transition-colors whitespace-nowrap"
              >
                <X className="h-3 w-3" />
                <span>Reject</span>
              </button>
              <button
                type="button"
                onClick={onAccept}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
              >
                <Check className="h-3 w-3" />
                <span>Accept</span>
              </button>
            </>
          ) : proposal.status === 'accepted' ? (
            <>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300 mr-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  อนุมัติแล้ว{proposal.appliedVersion ? ` (v${proposal.appliedVersion})` : ''}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onOpenFile(proposal.filename, false, proposal.appliedFileId)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] text-slate-200 hover:border-sky-500/50 hover:text-sky-300 whitespace-nowrap"
              >
                <FileCode2 className="h-3 w-3" />
                <span>เปิดไฟล์</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenFile(proposal.filename, true, proposal.appliedFileId)}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
              >
                <GitCompare className="h-3 w-3" />
                <span>ดู Diff</span>
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <XCircle className="h-3.5 w-3.5 text-slate-500" />
              <span>ปฏิเสธแล้ว</span>
            </span>
          )}
        </div>
      </div>

      {proposal.summary && (
        <div className="text-xs text-slate-300 pl-6">{proposal.summary}</div>
      )}

      {expanded && proposal.status === 'pending' && diffData && (
        <div className="max-h-64 overflow-auto rounded-md border border-slate-800 bg-[#080D1A] font-mono text-[11.5px] leading-[19px]">
          {diffData.diff.lines.slice(0, 160).map((line, idx) => (
            <div
              key={idx}
              className={`flex min-w-max ${
                line.type === 'added'
                  ? 'bg-emerald-500/15 text-emerald-200'
                  : line.type === 'removed'
                  ? 'bg-rose-500/15 text-rose-200'
                  : 'text-slate-400'
              }`}
            >
              <span className="w-8 shrink-0 select-none border-r border-slate-800/70 px-1.5 text-right text-slate-600 tabular-nums">
                {line.newLineNo ?? line.oldLineNo ?? ''}
              </span>
              <span
                className={`w-5 shrink-0 select-none text-center font-semibold ${
                  line.type === 'added'
                    ? 'text-emerald-400'
                    : line.type === 'removed'
                    ? 'text-rose-400'
                    : 'text-slate-600'
                }`}
              >
                {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
              </span>
              <span className="pr-3 whitespace-pre">{line.text}</span>
            </div>
          ))}
          {diffData.diff.lines.length > 160 && (
            <div className="px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-800">
              ...แสดงตัวอย่าง 160 บรรทัดแรก (ทั้งหมด {diffData.diff.lines.length} บรรทัด)
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const ProposalStagingCard: React.FC<ProposalStagingCardProps> = ({
  proposals,
  existingFiles,
  onAcceptProposal,
  onRejectProposal,
  onAcceptAll,
  onOpenFile,
}) => {
  const pendingCount = proposals.filter((p) => p.status === 'pending').length;

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-sky-300">
          ข้อเสนอการสร้าง/แก้ไขไฟล์ ({proposals.length} รายการ) — ตรวจ Diff ก่อนอนุมัติ
        </span>
        {pendingCount > 1 && (
          <button
            type="button"
            onClick={onAcceptAll}
            className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 transition-colors whitespace-nowrap"
          >
            <Check className="h-3 w-3" />
            <span>Accept ทั้งหมด ({pendingCount})</span>
          </button>
        )}
      </div>

      {proposals.map((prop) => (
        <SingleProposalRow
          key={prop.id}
          proposal={prop}
          existingFiles={existingFiles}
          onAccept={() => onAcceptProposal(prop.id)}
          onReject={() => onRejectProposal(prop.id)}
          onOpenFile={onOpenFile}
        />
      ))}
    </div>
  );
};
