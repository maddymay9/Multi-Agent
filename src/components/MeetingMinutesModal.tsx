import React, { useState } from 'react';
import {
  X,
  ClipboardList,
  CheckCircle2,
  AlertTriangle,
  Scale,
  ListTodo,
  Pin,
  Check,
  Download,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { BibleCategory, MeetingMinutesData, MeetingMinutesItem } from '../types';
import { buildMeetingMinutesMarkdown, triggerTextDownload } from '../utils/exporters';

interface MeetingMinutesModalProps {
  isOpen: boolean;
  isLoading: boolean;
  error: string | null;
  minutes: MeetingMinutesData | null;
  onRegenerate: () => void;
  onPinItemToBible: (title: string, content: string, category: BibleCategory) => void;
  onClose: () => void;
}

export const MeetingMinutesModal: React.FC<MeetingMinutesModalProps> = ({
  isOpen,
  isLoading,
  error,
  minutes,
  onRegenerate,
  onPinItemToBible,
  onClose,
}) => {
  const [pinnedKeys, setPinnedKeys] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const handlePin = (key: string, item: MeetingMinutesItem, category: BibleCategory) => {
    const content = item.owner ? `${item.detail}\n(ผู้รับผิดชอบ: ${item.owner})` : item.detail;
    onPinItemToBible(item.title, content, category);
    setPinnedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const handleDownloadMd = () => {
    if (!minutes) return;
    const md = buildMeetingMinutesMarkdown(minutes);
    triggerTextDownload(
      `minutes-${minutes.sessionTitle.replace(/[^a-zA-Z0-9ก-๙_-]+/g, '-').slice(0, 32)}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
  };

  const renderSection = (
    sectionKey: string,
    title: string,
    icon: React.ReactNode,
    items: MeetingMinutesItem[],
    category: BibleCategory,
    accentClass: string
  ) => (
    <div className="space-y-2">
      <div className={`flex items-center gap-1.5 text-xs font-semibold ${accentClass}`}>
        {icon}
        <span>
          {title} ({items.length})
        </span>
      </div>
      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-800 px-3 py-2 text-xs text-slate-500">
          ไม่มีรายการในหมวดนี้
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item, idx) => {
            const k = `${sectionKey}-${idx}`;
            const isPinned = Boolean(pinnedKeys[k]);
            return (
              <div
                key={k}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-[#0B1120]/80 p-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-semibold text-slate-100">{item.title}</div>
                  {item.detail && (
                    <div className="text-xs text-slate-300 leading-relaxed">{item.detail}</div>
                  )}
                  {item.owner && (
                    <div className="text-[11px] font-mono text-sky-400">
                      Owner: {item.owner}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handlePin(k, item, category)}
                  disabled={isPinned}
                  title="ปักหมุดข้อนี้เข้า Project Bible"
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium shrink-0 transition-colors ${
                    isPinned
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                  }`}
                >
                  {isPinned ? <Check className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                  <span>{isPinned ? 'ปักแล้ว' : 'Pin Bible'}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 shrink-0 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardList className="h-5 w-5 text-violet-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-100">
                Meeting Minutes (รายงานสรุปการประชุม)
              </h2>
              <p className="text-xs text-slate-400 truncate">
                สรุปข้อตกลง ข้อขัดแย้ง ความเสี่ยง และ Action Items พร้อมปักหมุดเข้า Project Bible ทีละข้อ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {minutes && !isLoading && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadMd}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Export .md</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPinnedKeys({});
                    onRegenerate();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:text-sky-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">สรุปใหม่</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-300">
              <Loader2 className="h-7 w-7 text-violet-400 animate-spin" />
              <div className="text-sm font-medium">กำลังสังเคราะห์รายงานสรุปจากบทสนทนา...</div>
              <p className="text-xs text-slate-500">
                กำลังแยกข้อตกลงร่วม ประเด็นที่ยังค้าง ความเสี่ยง และ Action Items
              </p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200 space-y-3">
              <div>เกิดข้อผิดพลาด: {error}</div>
              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 border border-rose-500/40 px-3 py-1.5 text-xs font-medium text-rose-100 hover:bg-rose-500/30"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>ลองสรุปอีกครั้ง</span>
              </button>
            </div>
          ) : minutes ? (
            <>
              <div className="rounded-xl border border-violet-500/30 bg-violet-500/10 p-4 space-y-1.5">
                <div className="text-[11px] font-mono text-violet-300">
                  {minutes.teamName} · {minutes.sessionTitle}
                </div>
                <p className="text-sm text-slate-100 leading-relaxed">{minutes.overview}</p>
              </div>

              {renderSection(
                'consensus',
                'ข้อตกลงร่วม (Consensus)',
                <CheckCircle2 className="h-4 w-4" />,
                minutes.consensus,
                'decision',
                'text-emerald-400'
              )}

              {renderSection(
                'disagreements',
                'ข้อขัดแย้งที่ยังค้าง (Open Disagreements)',
                <Scale className="h-4 w-4" />,
                minutes.disagreements,
                'note',
                'text-amber-400'
              )}

              {renderSection(
                'risks',
                'ความเสี่ยงและจุดที่ต้องระวัง (Risks)',
                <AlertTriangle className="h-4 w-4" />,
                minutes.risks,
                'rule',
                'text-rose-400'
              )}

              {renderSection(
                'actions',
                'รายการสิ่งที่ต้องทำต่อ (Action Items)',
                <ListTodo className="h-4 w-4" />,
                minutes.actionItems,
                'core',
                'text-sky-400'
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
