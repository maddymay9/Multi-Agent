import React, { useMemo } from 'react';
import { X, Activity, Clock, Cpu, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import { ApiUsageRecord } from '../types';

interface UsageStatsModalProps {
  isOpen: boolean;
  records: ApiUsageRecord[];
  onClear: () => void;
  onClose: () => void;
}

export const UsageStatsModal: React.FC<UsageStatsModalProps> = ({
  isOpen,
  records,
  onClear,
  onClose,
}) => {
  const summary = useMemo(() => {
    const total = records.length;
    const okCount = records.filter((r) => r.status === 'ok').length;
    const totalIn = records.reduce((s, r) => s + r.estInputTokens, 0);
    const totalOut = records.reduce((s, r) => s + r.estOutputTokens, 0);
    const avgLatency =
      total > 0 ? Math.round(records.reduce((s, r) => s + r.latencyMs, 0) / total) : 0;

    const grouped = new Map<
      string,
      {
        key: string;
        presetName: string;
        model: string;
        calls: number;
        okCalls: number;
        totalLatency: number;
        inTokens: number;
        outTokens: number;
      }
    >();

    for (const r of records) {
      const key = `${r.presetName}__${r.model}`;
      const prev = grouped.get(key) || {
        key,
        presetName: r.presetName,
        model: r.model,
        calls: 0,
        okCalls: 0,
        totalLatency: 0,
        inTokens: 0,
        outTokens: 0,
      };
      prev.calls += 1;
      if (r.status === 'ok') prev.okCalls += 1;
      prev.totalLatency += r.latencyMs;
      prev.inTokens += r.estInputTokens;
      prev.outTokens += r.estOutputTokens;
      grouped.set(key, prev);
    }

    return {
      total,
      okCount,
      successRate: total > 0 ? Math.round((okCount / total) * 100) : 100,
      totalIn,
      totalOut,
      avgLatency,
      groups: Array.from(grouped.values()).sort((a, b) => b.calls - a.calls),
    };
  }, [records]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                API Usage & Latency Tracker
              </h2>
              <p className="text-xs text-slate-400">
                สถิติการใช้งานจริงในเครื่อง (จำนวนคอล, เวลาตอบ ms, และ Token โดยประมาณแยกตามตลับ/โมเดล)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {records.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>ล้างสถิติ</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
              <div className="text-[11px] text-slate-400">จำนวนคอลทั้งหมด</div>
              <div className="mt-1 text-xl font-bold font-mono text-slate-100">
                {summary.total.toLocaleString()}
              </div>
              <div className="text-[10px] text-emerald-400 mt-0.5">
                สำเร็จ {summary.successRate}% ({summary.okCount}/{summary.total})
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="h-3 w-3 text-sky-400" />
                <span>เวลาตอบเฉลี่ย</span>
              </div>
              <div className="mt-1 text-xl font-bold font-mono text-sky-300">
                {(summary.avgLatency / 1000).toFixed(2)}s
              </div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                {summary.avgLatency.toLocaleString()} ms
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
              <div className="text-[11px] text-slate-400">Input Tokens (โดยประมาณ)</div>
              <div className="mt-1 text-xl font-bold font-mono text-indigo-300">
                {summary.totalIn.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">Prompt + Context</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
              <div className="text-[11px] text-slate-400">Output Tokens (โดยประมาณ)</div>
              <div className="mt-1 text-xl font-bold font-mono text-emerald-300">
                {summary.totalOut.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">คำตอบของทีม AI</div>
            </div>
          </div>

          {/* Breakdown by Preset & Model */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
              <span>เปรียบเทียบตามตลับ API และโมเดล</span>
            </div>

            {summary.groups.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
                ยังไม่มีประวัติการเรียก API — ลองส่งข้อความคุยกับทีมเพื่อเริ่มเก็บสถิติความเร็วและ Token
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0B1120] text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-3 py-2 font-medium">ตลับ / โมเดล</th>
                      <th className="px-3 py-2 font-medium text-right">คอล</th>
                      <th className="px-3 py-2 font-medium text-right">เฉลี่ย (ms)</th>
                      <th className="px-3 py-2 font-medium text-right">In / Out Tokens</th>
                      <th className="px-3 py-2 font-medium text-right">สำเร็จ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {summary.groups.map((g) => (
                      <tr key={g.key} className="hover:bg-slate-800/30">
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-200">{g.presetName}</div>
                          <div className="text-[11px] font-mono text-slate-400">{g.model}</div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-200">
                          {g.calls}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-sky-300">
                          {Math.round(g.totalLatency / g.calls).toLocaleString()} ms
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-300">
                          {g.inTokens.toLocaleString()} / {g.outTokens.toLocaleString()}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-400">
                          {Math.round((g.okCalls / g.calls) * 100)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Calls Log */}
          {records.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                รายการเรียก API ล่าสุด ({Math.min(records.length, 25)} รายการ)
              </div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {records.slice(0, 25).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#0B1120]/70 px-3 py-1.5 text-[11px]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {r.status === 'ok' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                      )}
                      <span className="font-medium text-slate-200 truncate">{r.presetName}</span>
                      <span className="font-mono text-slate-400 truncate">{r.model}</span>
                      {r.usedFallback && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] text-amber-300">
                          Fallback
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono text-slate-400">
                      <span className="text-sky-300">{r.latencyMs} ms</span>
                      <span>
                        ~{(r.estInputTokens + r.estOutputTokens).toLocaleString()} tok
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(r.timestamp).toLocaleTimeString('th-TH', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
