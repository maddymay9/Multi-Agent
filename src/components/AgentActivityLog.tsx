import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  FileCode2,
  FilePlus2,
  FileSearch,
  BookOpen,
  BookMarked,
  Globe,
  ArrowRight,
  CheckCircle2,
  Circle,
  Loader2,
  GitCommitHorizontal,
  UserCheck,
  Send,
} from 'lucide-react';
import { AgentActivityStep, AgentMember, AgentWorkReport } from '../types';
import { getAgentColorInlineStyles } from '../data/presets';

interface AgentActivityLogProps {
  steps?: AgentActivityStep[];
  workReport?: AgentWorkReport;
  teamMembers?: AgentMember[];
  isLive?: boolean;
  placement?: 'top' | 'bottom';
  onOpenFileByName?: (filename: string) => void;
  onTriggerHandoff?: (nextOwner: string, nextTask?: string) => void;
  isBusy?: boolean;
}

/**
 * Builds a concise Claude-style summary string, e.g.:
 * "อ่านไฟล์ 1 ไฟล์, แก้ไขไฟล์ 2 ไฟล์, ส่งไม้ต่อ 1 ขั้น"
 */
function buildActivitySummary(steps: AgentActivityStep[]): string {
  const runningStep = steps.find((s) => s.status === 'running');
  if (runningStep) {
    const actorPrefix = runningStep.actor ? `${runningStep.actor} กำลัง` : 'กำลัง';
    return `${actorPrefix}${runningStep.label}${runningStep.detail ? ` · ${runningStep.detail}` : ''}...`;
  }

  let reads = 0;
  let searches = 0;
  let edits = 0;
  let creates = 0;
  let bible = 0;
  let web = 0;
  let handoffs = 0;
  let stages = 0;

  for (const s of steps) {
    switch (s.kind) {
      case 'read_file':
        reads++;
        break;
      case 'search_file':
        searches++;
        break;
      case 'edit_file':
        edits++;
        break;
      case 'create_file':
        creates++;
        break;
      case 'bible_update':
        bible++;
        break;
      case 'web_search':
        web++;
        break;
      case 'handoff':
        handoffs++;
        break;
      case 'stage':
        stages++;
        break;
    }
  }

  const parts: string[] = [];
  if (searches > 0) parts.push(`ค้นหา ${searches} จุด`);
  if (reads > 0) parts.push(`อ่านไฟล์ ${reads} ช่วง`);
  if (creates > 0) parts.push(`สร้างไฟล์ ${creates} ไฟล์`);
  if (edits > 0) parts.push(`แก้ไขไฟล์ ${edits} ไฟล์`);
  if (bible > 0) parts.push(`อัปเดต Bible ${bible} ข้อ`);
  if (web > 0) parts.push(`ค้นเว็บ ${web} แหล่ง`);
  if (handoffs > 0) parts.push(`ส่งไม้ต่อ ${handoffs} ขั้น`);
  if (stages > 0 && parts.length === 0) parts.push(`ดำเนินภารกิจ ${stages} ขั้น`);

  return parts.length > 0 ? parts.join(', ') : `กิจกรรมทำงาน ${steps.length} รายการ`;
}

function getStepIcon(kind: AgentActivityStep['kind'], status?: AgentActivityStep['status']) {
  if (status === 'running') {
    return <Loader2 className="h-3.5 w-3.5 text-cyan-400 animate-spin shrink-0" />;
  }
  switch (kind) {
    case 'read_file':
      return <BookOpen className="h-3.5 w-3.5 text-sky-400 shrink-0" />;
    case 'search_file':
      return <FileSearch className="h-3.5 w-3.5 text-cyan-400 shrink-0" />;
    case 'create_file':
      return <FilePlus2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
    case 'edit_file':
      return <FileCode2 className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
    case 'bible_update':
      return <BookMarked className="h-3.5 w-3.5 text-amber-300 shrink-0" />;
    case 'web_search':
      return <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
    case 'handoff':
      return <ArrowRight className="h-3.5 w-3.5 text-violet-400 shrink-0" />;
    default:
      return <GitCommitHorizontal className="h-3.5 w-3.5 text-slate-400 shrink-0" />;
  }
}

export const AgentActivityLog: React.FC<AgentActivityLogProps> = ({
  steps,
  workReport,
  teamMembers,
  isLive = false,
  placement = 'bottom',
  onOpenFileByName,
  onTriggerHandoff,
  isBusy,
}) => {
  const hasRunningStep = Boolean(steps?.some((s) => s.status === 'running'));
  const [activityExpanded, setActivityExpanded] = useState(Boolean(isLive || hasRunningStep));
  const [batchesExpanded, setBatchesExpanded] = useState(true);

  useEffect(() => {
    if (isLive || hasRunningStep) {
      setActivityExpanded(true);
    }
  }, [isLive, hasRunningStep]);

  const hasSteps = Boolean(steps && steps.length > 0);
  const hasReport = Boolean(
    workReport &&
      (workReport.currentOwner ||
        workReport.currentTask ||
        workReport.nextOwner ||
        workReport.nextTask ||
        (workReport.batches && workReport.batches.length > 0))
  );

  const summaryText = useMemo(
    () => (steps && steps.length > 0 ? buildActivitySummary(steps) : ''),
    [steps]
  );

  const resolveActorColor = (actorName?: string) => {
    if (!actorName || !teamMembers || teamMembers.length === 0) return undefined;
    const matched = teamMembers.find(
      (m) => m.name.toLowerCase() === actorName.trim().toLowerCase()
    );
    return matched ? getAgentColorInlineStyles(matched.color).nameStyle : undefined;
  };

  if (!hasSteps && !hasReport) return null;

  const doneBatchCount =
    workReport?.batches?.filter((b) => b.status === 'done').length ?? 0;
  const totalBatchCount = workReport?.batches?.length ?? 0;

  return (
    <div
      className={`${
        placement === 'top' ? 'mb-2.5' : 'mt-2.5'
      } space-y-2 min-w-0 max-w-full overflow-hidden`}
    >
      {/* 1. Claude-Style Collapsible Activity Strip */}
      {hasSteps && steps && (
        <div
          className={`rounded-lg border overflow-hidden max-w-full ${
            isLive || hasRunningStep
              ? 'border-cyan-500/35 bg-cyan-950/20'
              : 'border-slate-800/90 bg-[#0A101E]'
          }`}
        >
          <button
            type="button"
            onClick={() => setActivityExpanded((prev) => !prev)}
            aria-expanded={activityExpanded}
            className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-[11.5px] text-slate-400 hover:text-slate-200 transition-colors"
          >
            <span className="inline-flex items-center gap-1.5 min-w-0">
              {hasRunningStep ? (
                <Loader2 className="h-3.5 w-3.5 text-cyan-400 animate-spin shrink-0" />
              ) : (
                <GitCommitHorizontal className="h-3.5 w-3.5 text-sky-400/80 shrink-0" />
              )}
              <span
                className={`truncate font-medium ${
                  hasRunningStep ? 'text-cyan-200' : 'text-slate-300'
                }`}
              >
                {summaryText}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500 whitespace-nowrap shrink-0">
              <span>{activityExpanded ? 'ย่อ' : `ดู ${steps.length} ขั้นตอน`}</span>
              {activityExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 text-sky-400" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
            </span>
          </button>

          {activityExpanded && (
            <div className="border-t border-slate-800/80 divide-y divide-slate-800/60">
              {steps.map((step) => {
                const actorStyle = resolveActorColor(step.actor);
                return (
                  <div
                    key={step.id}
                    className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 px-3 py-2 text-[11.5px] min-w-0"
                  >
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <span className="mt-0.5 shrink-0">
                        {getStepIcon(step.kind, step.status)}
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-200 min-w-0">
                          {step.actor && !step.targetActor && (
                            <span
                              style={actorStyle}
                              className="font-semibold text-sky-300 shrink-0"
                            >
                              {step.actor}
                            </span>
                          )}
                          {step.actor && !step.targetActor && (
                            <span className="text-slate-600">·</span>
                          )}
                          <span className="font-medium break-all [overflow-wrap:anywhere] leading-snug">
                            {step.label}
                          </span>
                          {step.lineRange && (
                            <span className="font-mono text-[10.5px] text-sky-300 tabular-nums shrink-0">
                              ({step.lineRange})
                            </span>
                          )}
                          {step.actor && step.targetActor && (
                            <span className="text-[11px] text-violet-300 break-words">
                              {step.actor} → {step.targetActor}
                            </span>
                          )}
                        </div>
                        {step.detail && (
                          <div className="text-[11px] text-slate-400 leading-snug break-words [overflow-wrap:anywhere]">
                            {step.detail}
                          </div>
                        )}
                      </div>
                    </div>

                    {step.filename && onOpenFileByName && (
                      <button
                        type="button"
                        onClick={() => onOpenFileByName(step.filename!)}
                        className="rounded border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 text-[10.5px] text-sky-300 hover:border-sky-500/40 hover:text-sky-200 transition-colors whitespace-nowrap shrink-0"
                      >
                        เปิดไฟล์
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. Handoff & Sub-Batch Progress Report Card */}
      {hasReport && workReport && (
        <div className="rounded-lg border border-slate-800 bg-[#0B1222] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#0D1528] border-b border-slate-800/80">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] min-w-0">
              <UserCheck className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              {workReport.currentOwner && (
                <span className="text-slate-200">
                  ผู้รับผิดชอบ:{' '}
                  <strong className="font-semibold text-cyan-200">
                    {workReport.currentOwner}
                  </strong>
                </span>
              )}
              {workReport.nextOwner && (
                <>
                  <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
                  <span className="text-slate-300">
                    ส่งไม้ต่อ:{' '}
                    <strong className="font-semibold text-violet-300">
                      {workReport.nextOwner}
                    </strong>
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {totalBatchCount > 0 && (
                <button
                  type="button"
                  onClick={() => setBatchesExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-slate-200 tabular-nums whitespace-nowrap"
                >
                  <span>
                    Batch {doneBatchCount}/{totalBatchCount}
                  </span>
                  {batchesExpanded ? (
                    <ChevronDown className="h-3 w-3" />
                  ) : (
                    <ChevronRight className="h-3 w-3" />
                  )}
                </button>
              )}
              {workReport.nextOwner && onTriggerHandoff && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    onTriggerHandoff(workReport.nextOwner!, workReport.nextTask)
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[11px] font-medium text-violet-200 hover:bg-violet-500/25 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  <Send className="h-2.5 w-2.5" />
                  <span>ส่งไม้ต่อให้ {workReport.nextOwner}</span>
                </button>
              )}
            </div>
          </div>

          <div className="px-3 py-2 space-y-2 text-[11.5px]">
            {(workReport.currentTask || workReport.nextTask) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                {workReport.currentTask && (
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-slate-500">งานที่ทำในรอบนี้</div>
                    <div className="text-slate-200 leading-snug break-words [overflow-wrap:anywhere]">
                      {workReport.currentTask}
                    </div>
                  </div>
                )}
                {workReport.nextTask && (
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-slate-500">สิ่งที่จะทำต่อ</div>
                    <div className="text-slate-300 leading-snug break-words [overflow-wrap:anywhere]">
                      {workReport.nextTask}
                    </div>
                  </div>
                )}
              </div>
            )}

            {workReport.batches && workReport.batches.length > 0 && batchesExpanded && (
              <div className="divide-y divide-slate-800/60 border-t border-slate-800/70 pt-1.5">
                {workReport.batches.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-start justify-between gap-2 py-1.5 text-[11.5px]"
                  >
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      {b.status === 'done' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : b.status === 'running' ? (
                        <Loader2 className="h-3.5 w-3.5 text-cyan-400 animate-spin shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 text-slate-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <span
                          className={
                            b.status === 'done'
                              ? 'text-slate-400 line-through'
                              : b.status === 'running'
                              ? 'text-cyan-100 font-medium'
                              : 'text-slate-300'
                          }
                        >
                          {b.title}
                        </span>
                        {b.note && (
                          <span className="ml-1.5 text-[10.5px] text-slate-500">
                            · {b.note}
                          </span>
                        )}
                      </div>
                    </div>
                    {b.owner && (
                      <span className="text-[10.5px] text-slate-400 whitespace-nowrap shrink-0">
                        {b.owner}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
