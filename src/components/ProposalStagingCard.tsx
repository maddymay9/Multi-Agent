import React, { useEffect, useMemo, useState } from 'react';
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
  ListChecks,
  Eye,
  Columns2,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import { PendingFileProposal, ProjectFile } from '../types';
import { previewProposalContent } from '../utils/fileEngine';
import { applySelectedHunks, computeDiffHunks } from '../utils/diff';
import {
  buildSandboxedSrcDoc,
  detectPreviewableUI,
  detectPreviewableUIByFilename,
  findLinkedHtmlEntryForAsset,
  PreviewBundleFile,
} from '../utils/uiPreviewBuilder';
import { UIPreviewFrame } from './UIPreviewFrame';
import {
  exportHtmlToPdf,
  exportHtmlToPng,
  exportMarkdownToPdf,
  exportRawFile,
  exportSvgFile,
  exportSvgToPdf,
  exportSvgToPng,
  exportToDocx,
} from '../utils/artifactExporter';

interface ProposalStagingCardProps {
  proposals: PendingFileProposal[];
  existingFiles: ProjectFile[];
  activeSessionId?: string;
  onAcceptProposal: (
    proposalId: string,
    overrideContent?: string,
    customSummary?: string
  ) => void;
  onRejectProposal: (proposalId: string) => void;
  onAcceptAll: () => void;
  onOpenFile: (filename: string, openDiff?: boolean, fileId?: string) => void;
}

const SingleProposalRow: React.FC<{
  proposal: PendingFileProposal;
  existingFiles: ProjectFile[];
  activeSessionId?: string;
  onAccept: (overrideContent?: string, customSummary?: string) => void;
  onReject: () => void;
  onOpenFile: (filename: string, openDiff?: boolean, fileId?: string) => void;
}> = ({ proposal, existingFiles, activeSessionId, onAccept, onReject, onOpenFile }) => {
  const lowerFilename = proposal.filename.toLowerCase();
  const isVisualNewFile =
    proposal.action === 'create' &&
    (lowerFilename.endsWith('.svg') || lowerFilename.endsWith('.html') || lowerFilename.endsWith('.htm'));

  const [expanded, setExpanded] = useState(proposal.status === 'pending');
  const [reviewMode, setReviewMode] = useState<'unified' | 'hunks' | 'preview'>(
    isVisualNewFile ? 'preview' : 'unified'
  );
  const [previewCompare, setPreviewCompare] = useState<'after' | 'split'>('after');
  const [selectedHunkIds, setSelectedHunkIds] = useState<Set<string>>(new Set());
  const [exportBusy, setExportBusy] = useState<'pdf' | 'png' | 'docx' | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const resolvedFileContent = useMemo(() => {
    const applied =
      proposal.appliedFileId
        ? existingFiles.find((f) => f.id === proposal.appliedFileId)
        : existingFiles.find(
            (f) => f.filename.toLowerCase() === proposal.filename.toLowerCase()
          );
    if (proposal.status === 'accepted' && applied) {
      return applied.content;
    }
    return previewProposalContent(existingFiles, proposal, activeSessionId).proposedContent;
  }, [existingFiles, proposal, activeSessionId]);

  const fileExt = lowerFilename.includes('.') ? lowerFilename.split('.').pop() || '' : '';
  const isSvgDoc = fileExt === 'svg' || /^<svg\b/i.test(resolvedFileContent.trim());
  const isHtmlDoc = fileExt === 'html' || fileExt === 'htm';
  const isMdDoc = fileExt === 'md' || fileExt === 'markdown';
  const isTextDoc = isMdDoc || fileExt === 'txt' || !fileExt;
  const canExportPdf = isTextDoc || isHtmlDoc || isSvgDoc;
  const canExportPng = isSvgDoc || isHtmlDoc;
  const titleBase =
    proposal.filename.replace(/^.*\//, '').replace(/\.[^.]+$/, '') || 'document';
  const downloadLabel = isSvgDoc
    ? 'โหลด .svg'
    : isTextDoc
    ? 'โหลด .md'
    : fileExt
    ? `โหลด .${fileExt}`
    : 'โหลดไฟล์';
  const downloadFilename = isTextDoc && !isMdDoc ? `${titleBase}.md` : proposal.filename;

  const flashToast = (msg: string) => {
    setExportToast(msg);
    window.setTimeout(() => setExportToast(null), 1800);
  };

  const handleDirectDownload = () => {
    if (!resolvedFileContent) return;
    if (isSvgDoc) {
      exportSvgFile(resolvedFileContent, proposal.filename);
    } else {
      exportRawFile(resolvedFileContent, downloadFilename);
    }
    flashToast(`${downloadLabel}แล้ว`);
  };

  const handleDirectPdf = async () => {
    if (!resolvedFileContent || exportBusy) return;
    setExportBusy('pdf');
    try {
      if (isSvgDoc) {
        await exportSvgToPdf(resolvedFileContent, `${titleBase}.pdf`, {
          title: titleBase,
          theme: 'light',
        });
      } else if (isHtmlDoc) {
        const htmlDoc = buildSandboxedSrcDoc('html', resolvedFileContent, 'light', {
          entryFilename: proposal.filename,
          projectFiles: existingFiles,
          enableBundling: true,
        });
        await exportHtmlToPdf(htmlDoc, `${titleBase}.pdf`, {
          title: titleBase,
          theme: 'light',
        });
      } else {
        await exportMarkdownToPdf(resolvedFileContent, `${titleBase}.pdf`, {
          title: titleBase,
          theme: 'light',
        });
      }
      flashToast('โหลด PDF แล้ว');
    } catch {
      flashToast('ส่งออก PDF ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const handleDirectPng = async () => {
    if (!resolvedFileContent || exportBusy) return;
    setExportBusy('png');
    try {
      if (isSvgDoc) {
        await exportSvgToPng(resolvedFileContent, `${titleBase}.png`, {
          scale: 2,
          background: 'dark',
        });
      } else if (isHtmlDoc) {
        const htmlDoc = buildSandboxedSrcDoc('html', resolvedFileContent, 'dark', {
          entryFilename: proposal.filename,
          projectFiles: existingFiles,
          enableBundling: true,
        });
        await exportHtmlToPng(htmlDoc, `${titleBase}.png`, {
          scale: 2,
          background: 'dark',
        });
      }
      flashToast('โหลด PNG แล้ว');
    } catch {
      flashToast('ส่งออก PNG ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const handleDirectWord = async () => {
    if (!resolvedFileContent || exportBusy) return;
    setExportBusy('docx');
    try {
      await exportToDocx({
        title: titleBase,
        content: resolvedFileContent,
        format: isMdDoc ? 'markdown' : isHtmlDoc ? 'html' : isSvgDoc ? 'svg' : 'text',
        filename: `${titleBase}.docx`,
      });
      flashToast('โหลด .docx แล้ว');
    } catch {
      flashToast('ส่งออก Word ไม่สำเร็จ');
    } finally {
      setExportBusy(null);
    }
  };

  const diffData = useMemo(() => {
    if (!expanded) return null;
    const { oldContent, proposedContent, isNewFile } = previewProposalContent(
      existingFiles,
      proposal,
      activeSessionId
    );
    const hunked = computeDiffHunks(oldContent, proposedContent, 3);
    const directUiKind =
      detectPreviewableUIByFilename(proposal.filename, proposedContent) ||
      detectPreviewableUI('', proposedContent);
    const linkedHtml = !directUiKind
      ? findLinkedHtmlEntryForAsset(proposal.filename, existingFiles)
      : null;
    const uiKind = directUiKind || (linkedHtml ? ('html' as const) : null);
    return {
      isNewFile,
      oldContent,
      proposedContent,
      uiKind,
      linkedHtml,
      diff: hunked.diff,
      hunks: hunked.hunks,
      hunked,
    };
  }, [expanded, existingFiles, proposal, activeSessionId]);

  const hunkSig = diffData
    ? `${proposal.id}:${diffData.hunks.length}:${diffData.diff.addedCount}:${diffData.diff.removedCount}`
    : '';

  useEffect(() => {
    if (!diffData) {
      setSelectedHunkIds(new Set());
      return;
    }
    setSelectedHunkIds(new Set(diffData.hunks.map((h) => h.id)));
  }, [hunkSig]);

  const canCherryPickHunks = Boolean(
    diffData && !diffData.isNewFile && diffData.hunks.length > 0
  );

  const previewPatchedCode = useMemo(() => {
    if (!diffData) return '';
    if (
      canCherryPickHunks &&
      selectedHunkIds.size > 0 &&
      selectedHunkIds.size < diffData.hunks.length
    ) {
      return applySelectedHunks(diffData.hunked, selectedHunkIds);
    }
    return diffData.proposedContent;
  }, [diffData, canCherryPickHunks, selectedHunkIds]);

  const afterBundleFiles = useMemo<PreviewBundleFile[]>(() => {
    const normTarget = proposal.filename.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
    let replaced = false;
    const mapped = existingFiles.map((f) => {
      const norm = f.filename.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
      if (norm === normTarget) {
        replaced = true;
        return { filename: f.filename, content: previewPatchedCode };
      }
      return { filename: f.filename, content: f.content };
    });
    if (!replaced && previewPatchedCode) {
      mapped.push({ filename: proposal.filename, content: previewPatchedCode });
    }
    return mapped;
  }, [existingFiles, proposal.filename, previewPatchedCode]);

  const actionLabel =
    proposal.action === 'create'
      ? 'เสนอสร้างไฟล์ใหม่'
      : proposal.action === 'overwrite'
      ? 'เสนอเขียนทับทั้งไฟล์'
      : 'เสนอแก้ไขบางจุด (Patch)';

  return (
    <div
      className={`rounded-xl border p-2.5 sm:p-3 space-y-2 overflow-hidden max-w-full min-w-0 ${
        proposal.status === 'accepted'
          ? 'border-emerald-500/35 bg-emerald-500/8'
          : proposal.status === 'rejected'
          ? 'border-slate-800 bg-slate-900/40 opacity-65'
          : 'border-sky-500/40 bg-[#0B1120]/95'
      }`}
    >
      {/* Header Row: filename wraps cleanly without breaking mobile viewport */}
      <div className="flex items-start gap-2 min-w-0">
        <FileDiff className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="font-mono text-xs font-semibold text-slate-100 break-all [overflow-wrap:anywhere] leading-snug">
            {proposal.filename}
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
            <span>{actionLabel}</span>
            {diffData && proposal.status === 'pending' && (
              <span className="font-mono tabular-nums whitespace-nowrap">
                <span className="text-emerald-400">+{diffData.diff.addedCount}</span>{' '}
                <span className="text-rose-400">-{diffData.diff.removedCount}</span>
              </span>
            )}
            {proposal.status === 'accepted' && (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                <span>
                  อนุมัติแล้ว{proposal.appliedVersion ? ` (v${proposal.appliedVersion})` : ''}
                </span>
              </span>
            )}
            {proposal.status === 'rejected' && (
              <span className="inline-flex items-center gap-1 text-slate-400">
                <XCircle className="h-3 w-3 text-slate-500" />
                <span>ปฏิเสธแล้ว</span>
              </span>
            )}
            {exportToast && (
              <span className="font-medium text-emerald-300">· {exportToast}</span>
            )}
          </div>
        </div>
      </div>

      {proposal.summary && (
        <div className="text-xs text-slate-300 pl-6 break-words [overflow-wrap:anywhere] leading-relaxed">
          {proposal.summary}
        </div>
      )}

      {/* Action Bar: cleanly wrapped inside card border */}
      {proposal.status !== 'rejected' && (
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/75">
          {/* Direct Download & Export Buttons (Available on Pending & Accepted Deliverables) */}
          {resolvedFileContent && (
            <>
              {canExportPdf && (
                <button
                  type="button"
                  onClick={handleDirectPdf}
                  disabled={exportBusy !== null}
                  title="ดาวน์โหลดไฟล์นี้เป็นเอกสาร PDF"
                  className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-200 hover:bg-rose-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {exportBusy === 'pdf' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <FileText className="h-3 w-3" />
                  )}
                  <span>PDF</span>
                </button>
              )}
              {canExportPng && (
                <button
                  type="button"
                  onClick={handleDirectPng}
                  disabled={exportBusy !== null}
                  title="ดาวน์โหลดภาพนี้เป็น PNG ความละเอียดสูง"
                  className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {exportBusy === 'png' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <ImageIcon className="h-3 w-3" />
                  )}
                  <span>PNG</span>
                </button>
              )}
              {isTextDoc && (
                <button
                  type="button"
                  onClick={handleDirectWord}
                  disabled={exportBusy !== null}
                  title="ดาวน์โหลดเป็นเอกสาร Word (.docx)"
                  className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
                >
                  {exportBusy === 'docx' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Download className="h-3 w-3" />
                  )}
                  <span>Word (.docx)</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDirectDownload}
                title={`ดาวน์โหลดไฟล์ต้นฉบับ (${downloadFilename})`}
                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[11px] text-slate-200 hover:border-emerald-500/40 hover:text-emerald-200 transition-colors whitespace-nowrap"
              >
                <Download className="h-3 w-3" />
                <span>{downloadLabel}</span>
              </button>
            </>
          )}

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
                onClick={() => onAccept()}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 transition-colors whitespace-nowrap"
              >
                <Check className="h-3 w-3" />
                <span>Accept</span>
              </button>
            </>
          ) : (
            <>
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
          )}
        </div>
      )}

      {expanded && proposal.status === 'pending' && diffData && (
        <div className="space-y-2">
          {/* Unified vs Hunk-by-Hunk vs Live UI Patch Preview Switcher */}
          {(canCherryPickHunks || diffData.uiKind) && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="inline-flex items-center rounded-md border border-slate-800 bg-[#080D1A] p-0.5">
                <button
                  type="button"
                  onClick={() => setReviewMode('unified')}
                  className={`rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                    reviewMode === 'unified'
                      ? 'bg-slate-800 text-slate-100'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Unified Diff
                </button>
                {canCherryPickHunks && (
                  <button
                    type="button"
                    onClick={() => setReviewMode('hunks')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap tabular-nums ${
                      reviewMode === 'hunks'
                        ? 'bg-sky-500/20 text-sky-200'
                        : 'text-slate-400 hover:text-sky-200'
                    }`}
                  >
                    <ListChecks className="h-3 w-3" />
                    <span>เลือกทีละท่อน ({diffData.hunks.length})</span>
                  </button>
                )}
                {diffData.uiKind && (
                  <button
                    type="button"
                    onClick={() => setReviewMode('preview')}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                      reviewMode === 'preview'
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'text-slate-400 hover:text-emerald-200'
                    }`}
                  >
                    <Eye className="h-3 w-3" />
                    <span>พรีวิว UI ก่อนรับ</span>
                  </button>
                )}
              </div>

              {reviewMode === 'hunks' && canCherryPickHunks && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedHunkIds(new Set(diffData.hunks.map((h) => h.id)))
                    }
                    className="text-sky-400 hover:text-sky-300 whitespace-nowrap"
                  >
                    เลือกทั้งหมด
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedHunkIds(new Set())}
                    className="text-slate-400 hover:text-rose-300 whitespace-nowrap"
                  >
                    ล้าง
                  </button>
                  <button
                    type="button"
                    disabled={selectedHunkIds.size === 0}
                    onClick={() => {
                      const merged = applySelectedHunks(diffData.hunked, selectedHunkIds);
                      onAccept(
                        merged,
                        `${proposal.summary || proposal.filename} (รับ ${selectedHunkIds.size}/${diffData.hunks.length} ท่อน)`
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-40 whitespace-nowrap tabular-nums"
                  >
                    <Check className="h-3 w-3" />
                    <span>
                      รับเฉพาะที่เลือก ({selectedHunkIds.size}/{diffData.hunks.length})
                    </span>
                  </button>
                </div>
              )}

              {reviewMode === 'preview' &&
                diffData.uiKind &&
                !diffData.isNewFile &&
                diffData.oldContent.trim().length > 0 && (
                  <div className="inline-flex items-center rounded-md border border-slate-800 bg-[#080D1A] p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewCompare('after')}
                      className={`rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                        previewCompare === 'after'
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      หลังแก้ (Patch)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewCompare('split')}
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-medium transition-colors whitespace-nowrap ${
                        previewCompare === 'split'
                          ? 'bg-sky-500/20 text-sky-200'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Columns2 className="h-3 w-3" />
                      <span>เทียบก่อน / หลัง</span>
                    </button>
                  </div>
                )}
            </div>
          )}

          {reviewMode === 'preview' && diffData.uiKind ? (
            <div className="space-y-2">
              {canCherryPickHunks &&
                selectedHunkIds.size > 0 &&
                selectedHunkIds.size < diffData.hunks.length && (
                  <div className="text-[11px] text-sky-300/90 tabular-nums">
                    กำลังพรีวิวผลลัพธ์เฉพาะ {selectedHunkIds.size}/{diffData.hunks.length} ท่อนที่ติ๊กเลือกไว้
                  </div>
                )}

              {previewCompare === 'split' &&
              !diffData.isNewFile &&
              diffData.oldContent.trim().length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="rounded-lg border border-slate-800 overflow-hidden">
                    <div className="border-b border-slate-800 bg-[#0D1424] px-2.5 py-1 text-[11px] font-medium text-slate-400">
                      ก่อนแก้ (เวอร์ชันปัจจุบัน)
                    </div>
                    <UIPreviewFrame
                      code={diffData.linkedHtml ? diffData.linkedHtml.content : diffData.oldContent}
                      kind={diffData.uiKind}
                      title={`${diffData.linkedHtml ? diffData.linkedHtml.filename : proposal.filename} · Before`}
                      sourceFilename={diffData.linkedHtml ? diffData.linkedHtml.filename : proposal.filename}
                      projectFiles={existingFiles}
                      heightClass="h-[300px]"
                      showToolbar={false}
                    />
                  </div>
                  <div className="rounded-lg border border-emerald-500/35 overflow-hidden">
                    <div className="border-b border-emerald-500/30 bg-emerald-950/30 px-2.5 py-1 text-[11px] font-medium text-emerald-200">
                      หลังแก้ (Patch เสนอใหม่)
                    </div>
                    <UIPreviewFrame
                      code={diffData.linkedHtml ? diffData.linkedHtml.content : previewPatchedCode}
                      kind={diffData.uiKind}
                      title={`${diffData.linkedHtml ? diffData.linkedHtml.filename : proposal.filename} · After`}
                      sourceFilename={diffData.linkedHtml ? diffData.linkedHtml.filename : proposal.filename}
                      projectFiles={afterBundleFiles}
                      heightClass="h-[300px]"
                      showToolbar={false}
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-emerald-500/35 overflow-hidden">
                  <UIPreviewFrame
                    code={diffData.linkedHtml ? diffData.linkedHtml.content : previewPatchedCode}
                    kind={diffData.uiKind}
                    title={`พรีวิวก่อนรับ · ${diffData.linkedHtml ? diffData.linkedHtml.filename : proposal.filename}`}
                    sourceFilename={diffData.linkedHtml ? diffData.linkedHtml.filename : proposal.filename}
                    projectFiles={afterBundleFiles}
                    bundleNote={
                      diffData.linkedHtml
                        ? `พรีวิวผลแก้ ${proposal.filename} ผ่าน ${diffData.linkedHtml.filename}`
                        : undefined
                    }
                    heightClass="h-[340px]"
                  />
                </div>
              )}
            </div>
          ) : reviewMode === 'hunks' && canCherryPickHunks ? (
            <div className="max-h-72 overflow-y-auto space-y-2 pr-0.5">
              {diffData.hunks.map((hunk) => {
                const checked = selectedHunkIds.has(hunk.id);
                return (
                  <div
                    key={hunk.id}
                    className={`rounded-md border overflow-hidden ${
                      checked
                        ? 'border-slate-800 bg-[#080D1A]'
                        : 'border-slate-800/70 bg-[#080D1A]/60 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0D1424] px-2.5 py-1 text-[11px]">
                      <label className="flex items-center gap-2 cursor-pointer font-mono tabular-nums text-slate-300 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedHunkIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(hunk.id)) next.delete(hunk.id);
                              else next.add(hunk.id);
                              return next;
                            });
                          }}
                          className="h-3.5 w-3.5 accent-emerald-500 cursor-pointer shrink-0"
                        />
                        <span className="font-semibold text-sky-300">
                          Hunk #{hunk.index + 1}
                        </span>
                        <span className="text-slate-500">
                          L{hunk.oldStartLine} → L{hunk.newStartLine}
                        </span>
                        <span className="text-emerald-400">+{hunk.addedCount}</span>
                        <span className="text-rose-400">-{hunk.removedCount}</span>
                      </label>
                      <span
                        className={`text-[10.5px] whitespace-nowrap ${
                          checked ? 'text-emerald-300' : 'text-slate-500'
                        }`}
                      >
                        {checked ? 'จะนำเข้า' : 'ข้ามท่อนนี้'}
                      </span>
                    </div>

                    <div className="overflow-x-auto font-mono text-[11.5px] leading-[19px]">
                      {hunk.lines.map((line, lIdx) => (
                        <div
                          key={lIdx}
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
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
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
      )}
    </div>
  );
};

export const ProposalStagingCard: React.FC<ProposalStagingCardProps> = ({
  proposals,
  existingFiles,
  activeSessionId,
  onAcceptProposal,
  onRejectProposal,
  onAcceptAll,
  onOpenFile,
}) => {
  const pendingCount = proposals.filter((p) => p.status === 'pending').length;

  return (
    <div className="mt-3 space-y-2 min-w-0 max-w-full">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-sky-300 break-words">
          ข้อเสนอการสร้าง/แก้ไขไฟล์ ({proposals.length} รายการ) — ตรวจ Diff หรือเลือกทีละท่อนก่อนอนุมัติ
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
          activeSessionId={activeSessionId}
          onAccept={(overrideContent, customSummary) =>
            onAcceptProposal(prop.id, overrideContent, customSummary)
          }
          onReject={() => onRejectProposal(prop.id)}
          onOpenFile={onOpenFile}
        />
      ))}
    </div>
  );
};
