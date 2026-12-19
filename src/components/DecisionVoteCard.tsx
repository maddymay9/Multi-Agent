import React from 'react';
import {
  Scale,
  CheckCircle2,
  ThumbsUp,
  ThumbsDown,
  AlertTriangle,
  BookMarked,
  ArrowRight,
} from 'lucide-react';
import { DecisionCardData, DecisionOption, TeamPreset } from '../types';
import { getAgentColorInlineStyles } from '../data/presets';

interface DecisionVoteCardProps {
  decision: DecisionCardData;
  team: TeamPreset;
  onSelectOption: (decisionId: string, option: DecisionOption, followUp: boolean) => void;
  onPinDecision: (decision: DecisionCardData, option: DecisionOption) => void;
}

export const DecisionVoteCard: React.FC<DecisionVoteCardProps> = ({
  decision,
  team,
  onSelectOption,
  onPinDecision,
}) => {
  return (
    <div className="mt-3 rounded-xl border border-violet-500/35 bg-[#0B1120]/95 p-3.5 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <Scale className="h-4 w-4 text-violet-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-violet-200">{decision.title}</div>
            {decision.summary && (
              <p className="mt-0.5 text-xs text-slate-400 leading-relaxed">{decision.summary}</p>
            )}
          </div>
        </div>
        <span className="text-[11px] font-mono text-violet-300/80 whitespace-nowrap shrink-0">
          {decision.options.length} ทางเลือก
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5">
        {decision.options.map((opt) => {
          const isChosen = decision.chosenOptionId === opt.id;
          return (
            <div
              key={opt.id}
              className={`rounded-lg border p-3 transition-colors space-y-2.5 ${
                isChosen
                  ? 'border-emerald-500/60 bg-emerald-500/10'
                  : 'border-slate-800 bg-[#111A2E]/90'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded bg-violet-500/20 border border-violet-500/40 px-1.5 text-[11px] font-mono font-bold text-violet-200">
                    {opt.id}
                  </span>
                  <span className="text-xs font-semibold text-slate-100">{opt.label}</span>
                  {isChosen && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>แนวทางที่เลือก</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPinDecision(decision, opt)}
                    title="บันทึกแนวทางนี้เข้า Project Bible"
                    className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-200 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
                  >
                    <BookMarked className="h-3 w-3" />
                    <span>เก็บลง Bible</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectOption(decision.id, opt, true)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      isChosen
                        ? 'border border-emerald-500/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                        : 'bg-violet-500 text-slate-950 hover:bg-violet-400'
                    }`}
                  >
                    <span>{isChosen ? 'เดินหน้าต่อทางนี้' : 'เลือก & เดินหน้า'}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Pros & Cons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {opt.pros.length > 0 && (
                  <div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-2 space-y-1">
                    <div className="flex items-center gap-1 text-[11px] font-medium text-emerald-300">
                      <ThumbsUp className="h-3 w-3" />
                      <span>ข้อดี</span>
                    </div>
                    <ul className="space-y-1 text-slate-300 pl-3.5 list-disc">
                      {opt.pros.map((p, idx) => (
                        <li key={idx} className="leading-snug">
                          {p}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {opt.cons.length > 0 && (
                  <div className="rounded-md border border-rose-500/20 bg-rose-500/5 p-2 space-y-1">
                    <div className="flex items-center gap-1 text-[11px] font-medium text-rose-300">
                      <ThumbsDown className="h-3 w-3" />
                      <span>ข้อเสีย / ข้อจำกัด</span>
                    </div>
                    <ul className="space-y-1 text-slate-300 pl-3.5 list-disc">
                      {opt.cons.map((c, idx) => (
                        <li key={idx} className="leading-snug">
                          {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {opt.risk && (
                <div className="flex items-start gap-1.5 text-[11px] text-amber-300/90">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>ความเสี่ยง: {opt.risk}</span>
                </div>
              )}

              {/* Team Votes */}
              {opt.votes.length > 0 && (
                <div className="pt-1.5 border-t border-slate-800/80 space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-400">
                    คะแนนโหวตจากทีม ({opt.votes.length}):
                  </div>
                  <div className="space-y-1">
                    {opt.votes.map((v, vIdx) => {
                      const member = team.members.find(
                        (m) => m.name.toLowerCase() === v.speaker.toLowerCase()
                      );
                      const styles = getAgentColorInlineStyles(member?.color);
                      return (
                        <div key={vIdx} className="flex items-start gap-2 text-xs">
                          <span
                            style={styles.avatarStyle}
                            className="inline-flex h-4.5 px-1.5 items-center rounded border text-[10px] font-semibold shrink-0 mt-0.5"
                          >
                            {member?.name || v.speaker}
                          </span>
                          <span className="text-slate-300 leading-snug">{v.reason}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
