import React, { useMemo, useState } from 'react';
import {
  X,
  Activity,
  Clock,
  Cpu,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Gauge,
  Calculator,
  DollarSign,
} from 'lucide-react';
import { ApiPreset, ApiUsageRecord } from '../types';
import {
  calculateUsageCostUsd,
  formatThbApprox,
  formatUsd,
  resolvePresetPricing,
} from '../utils/pricing';

type UsageScopeFilter = 'session' | 'today' | 'all';

interface UsageStatsModalProps {
  isOpen: boolean;
  records: ApiUsageRecord[];
  presets?: ApiPreset[];
  activeSessionId?: string;
  activeSessionTitle?: string;
  onOpenApiSettings?: () => void;
  onClear: () => void;
  onClose: () => void;
}

function formatMs(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms)}ms`;
}

export const UsageStatsModal: React.FC<UsageStatsModalProps> = ({
  isOpen,
  records,
  presets = [],
  activeSessionId,
  activeSessionTitle,
  onOpenApiSettings,
  onClear,
  onClose,
}) => {
  const [scope, setScope] = useState<UsageScopeFilter>('all');

  const presetMap = useMemo(() => {
    const byId = new Map<string, ApiPreset>();
    const byName = new Map<string, ApiPreset>();
    for (const p of presets) {
      byId.set(p.id, p);
      byName.set(p.name, p);
    }
    return { byId, byName };
  }, [presets]);

  const computeRecordCost = (r: ApiUsageRecord): number => {
    const matchedPreset =
      (r.presetId ? presetMap.byId.get(r.presetId) : undefined) ||
      presetMap.byName.get(r.presetName);
    if (matchedPreset && (typeof matchedPreset.costPer1MInput === 'number' || typeof matchedPreset.costPer1MOutput === 'number')) {
      const pricing = resolvePresetPricing(matchedPreset, r.model);
      return calculateUsageCostUsd(r.estInputTokens, r.estOutputTokens, pricing);
    }
    if (typeof r.estimatedCostUsd === 'number' && Number.isFinite(r.estimatedCostUsd)) {
      return r.estimatedCostUsd;
    }
    const pricing = resolvePresetPricing(matchedPreset, r.model);
    return calculateUsageCostUsd(r.estInputTokens, r.estOutputTokens, pricing);
  };

  const filteredRecords = useMemo(() => {
    if (scope === 'session' && activeSessionId) {
      return records.filter((r) => r.sessionId === activeSessionId);
    }
    if (scope === 'today') {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const cutoff = startOfDay.getTime();
      return records.filter((r) => r.timestamp >= cutoff);
    }
    return records;
  }, [records, scope, activeSessionId]);

  const summary = useMemo(() => {
    const total = filteredRecords.length;
    const okCount = filteredRecords.filter((r) => r.status === 'ok').length;
    const totalIn = filteredRecords.reduce((s, r) => s + r.estInputTokens, 0);
    const totalOut = filteredRecords.reduce((s, r) => s + r.estOutputTokens, 0);
    const totalCombined = totalIn + totalOut;
    const exactCount = filteredRecords.filter((r) => r.isExactTokens).length;
    const totalCostUsd = filteredRecords.reduce((s, r) => s + computeRecordCost(r), 0);
    const avgLatency =
      total > 0 ? Math.round(filteredRecords.reduce((s, r) => s + r.latencyMs, 0) / total) : 0;

    const ttftSamples = filteredRecords.filter(
      (r) => typeof r.firstTokenMs === 'number' && r.firstTokenMs > 0
    );
    const avgTtft =
      ttftSamples.length > 0
        ? Math.round(
            ttftSamples.reduce((s, r) => s + (r.firstTokenMs || 0), 0) / ttftSamples.length
          )
        : 0;

    const avgTokensPerCall = okCount > 0 ? Math.round(totalCombined / okCount) : 0;

    const grouped = new Map<
      string,
      {
        key: string;
        presetName: string;
        model: string;
        calls: number;
        okCalls: number;
        totalLatency: number;
        ttftSum: number;
        ttftCount: number;
        inTokens: number;
        outTokens: number;
        costUsd: number;
        rateLabel: string;
      }
    >();

    for (const r of filteredRecords) {
      const key = `${r.presetName}__${r.model}`;
      const matchedPreset =
        (r.presetId ? presetMap.byId.get(r.presetId) : undefined) ||
        presetMap.byName.get(r.presetName);
      const pricing = resolvePresetPricing(matchedPreset, r.model);
      const rateLabel = pricing.isFreeLocal
        ? '$0 / 1M (Free/CLI)'
        : `$${pricing.inputPer1M} / $${pricing.outputPer1M} per 1M${pricing.isCustom ? ' ★' : ''}`;

      const prev = grouped.get(key) || {
        key,
        presetName: r.presetName,
        model: r.model,
        calls: 0,
        okCalls: 0,
        totalLatency: 0,
        ttftSum: 0,
        ttftCount: 0,
        inTokens: 0,
        outTokens: 0,
        costUsd: 0,
        rateLabel,
      };
      prev.calls += 1;
      if (r.status === 'ok') prev.okCalls += 1;
      prev.totalLatency += r.latencyMs;
      if (typeof r.firstTokenMs === 'number' && r.firstTokenMs > 0) {
        prev.ttftSum += r.firstTokenMs;
        prev.ttftCount += 1;
      }
      prev.inTokens += r.estInputTokens;
      prev.outTokens += r.estOutputTokens;
      prev.costUsd += computeRecordCost(r);
      grouped.set(key, prev);
    }

    return {
      total,
      okCount,
      exactCount,
      successRate: total > 0 ? Math.round((okCount / total) * 100) : 100,
      totalIn,
      totalOut,
      totalCombined,
      totalCostUsd,
      avgLatency,
      avgTtft,
      avgTokensPerCall,
      groups: Array.from(grouped.values()).sort((a, b) => b.calls - a.calls),
    };
  }, [filteredRecords, presetMap]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="API Usage & Token Ledger"
    >
      <div className="w-full max-w-3xl max-h-[90dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Activity className="h-5 w-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                Usage, Cost & Token Ledger
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate">
                บัญชีเวลาตอบ (Total / TTFT), โทเคน Input + Output และประมาณการค่าใช้จ่ายตามเรตต่อ 1M Tokens
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenApiSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenApiSettings();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
              >
                <DollarSign className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ตั้งราคา / 1M tok</span>
              </button>
            )}
            {records.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ล้างสถิติ</span>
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

        {/* Scope Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0B1120]/70 px-4 sm:px-5 py-2 shrink-0">
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0F172A] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setScope('session')}
              disabled={!activeSessionId}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors disabled:opacity-40 ${
                scope === 'session'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              แชทปัจจุบัน
            </button>
            <button
              type="button"
              onClick={() => setScope('today')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                scope === 'today'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              วันนี้
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                scope === 'all'
                  ? 'bg-sky-500/20 text-sky-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ทั้งหมด
            </button>
          </div>

          <span className="text-[11px] text-slate-400 truncate">
            {scope === 'session' && activeSessionTitle
              ? `ห้อง: ${activeSessionTitle}`
              : summary.exactCount > 0
              ? `มีข้อมูล Token จริงจาก API ${summary.exactCount}/${summary.total} คอล`
              : 'คำนวณ Token อัตโนมัติ (ใช้ค่าจริงทันทีเมื่อ API ส่ง usage กลับมา)'}
          </span>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-emerald-500/30 bg-[#0B1120] p-3">
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <DollarSign className="h-3 w-3 text-emerald-400" />
                <span>ค่าใช้จ่ายประมาณการ</span>
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono text-emerald-300 tabular-nums">
                {formatUsd(summary.totalCostUsd)}
              </div>
              <div className="text-[10px] font-mono text-slate-400 mt-0.5 tabular-nums">
                {formatThbApprox(summary.totalCostUsd)} · {summary.total.toLocaleString()} คอล ({summary.successRate}%)
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
              <div className="text-[11px] text-slate-400">ยอดโทเคนรวม (In + Out)</div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono text-amber-300 tabular-nums">
                {summary.totalCombined.toLocaleString()}
              </div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5 tabular-nums">
                ↑{summary.totalIn.toLocaleString()} · ↓{summary.totalOut.toLocaleString()}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="h-3 w-3 text-sky-400" />
                <span>เวลาตอบเฉลี่ย</span>
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono text-sky-300 tabular-nums">
                {formatMs(summary.avgLatency)}
              </div>
              <div className="text-[10px] font-mono text-slate-500 mt-0.5 tabular-nums">
                {summary.avgTtft > 0 ? `First Token ~${formatMs(summary.avgTtft)}` : `${summary.avgLatency.toLocaleString()} ms`}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
              <div className="text-[11px] text-slate-400 flex items-center gap-1">
                <Gauge className="h-3 w-3 text-indigo-400" />
                <span>เฉลี่ยต่อคอล</span>
              </div>
              <div className="mt-1 text-lg sm:text-xl font-bold font-mono text-indigo-300 tabular-nums">
                {summary.avgTokensPerCall.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">tokens / request</div>
            </div>
          </div>

          {/* Quota Budget Estimator */}
          {summary.avgTokensPerCall > 0 && (
            <div className="rounded-xl border border-sky-500/25 bg-sky-500/8 p-3.5 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-200">
                <Calculator className="h-3.5 w-3.5 text-sky-400" />
                <span>ประมาณการโควต้าตามอัตราการใช้จริง (~{summary.avgTokensPerCall.toLocaleString()} tok/คอล)</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-slate-800/80 bg-[#0B1120]/80 px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">โควต้า 250K TPM</div>
                  <div className="text-xs font-bold font-mono text-slate-100 mt-0.5 tabular-nums">
                    ~{Math.max(1, Math.floor(250000 / summary.avgTokensPerCall))} คอล/นาที
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800/80 bg-[#0B1120]/80 px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">งบ 1M Tokens</div>
                  <div className="text-xs font-bold font-mono text-emerald-300 mt-0.5 tabular-nums">
                    ~{Math.max(1, Math.floor(1000000 / summary.avgTokensPerCall))} คอล
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800/80 bg-[#0B1120]/80 px-2 py-1.5">
                  <div className="text-[10px] text-slate-400">สัดส่วน In / Out</div>
                  <div className="text-xs font-bold font-mono text-indigo-300 mt-0.5 tabular-nums">
                    {summary.totalCombined > 0
                      ? `${Math.round((summary.totalIn / summary.totalCombined) * 100)}% / ${Math.round(
                          (summary.totalOut / summary.totalCombined) * 100
                        )}%`
                      : '-'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Breakdown by Preset & Model */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Cpu className="h-3.5 w-3.5 text-sky-400" />
                <span>เปรียบเทียบตามตลับ API และโมเดล</span>
              </div>
              <span className="text-[10.5px] text-slate-500">★ = ราคาที่ตั้งเองในตลับ API</span>
            </div>

            {summary.groups.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
                ยังไม่มีประวัติการเรียก API ในช่วงที่เลือก — ลองส่งข้อความคุยกับทีมเพื่อเริ่มบันทึก Ledger
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0B1120] text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="px-3 py-2 font-medium">ตลับ / โมเดล</th>
                      <th className="px-3 py-2 font-medium text-right">คอล</th>
                      <th className="px-3 py-2 font-medium text-right">เวลา / TTFT</th>
                      <th className="px-3 py-2 font-medium text-right">In / Out</th>
                      <th className="px-3 py-2 font-medium text-right">ค่าใช้จ่าย</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {summary.groups.map((g) => (
                      <tr key={g.key} className="hover:bg-slate-800/30">
                        <td className="px-3 py-2">
                          <div className="font-medium text-slate-200">{g.presetName}</div>
                          <div className="text-[11px] font-mono text-slate-400">{g.model}</div>
                          <div className="text-[10px] font-mono text-slate-500">{g.rateLabel}</div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                          <div>{g.calls}</div>
                          <div className="text-[10px] text-emerald-400">
                            {Math.round((g.okCalls / g.calls) * 100)}%
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-sky-300">
                          <div>{formatMs(Math.round(g.totalLatency / g.calls))}</div>
                          {g.ttftCount > 0 && (
                            <div className="text-[10px] text-slate-500">
                              TTFT {formatMs(Math.round(g.ttftSum / g.ttftCount))}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-300">
                          <div>
                            {g.inTokens.toLocaleString()} / {g.outTokens.toLocaleString()}
                          </div>
                          <div className="text-[10px] text-amber-300">
                            รวม {(g.inTokens + g.outTokens).toLocaleString()}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          <div className="font-semibold text-emerald-300">
                            {formatUsd(g.costUsd)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {formatThbApprox(g.costUsd)}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Calls Ledger */}
          {filteredRecords.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                บันทึกการเรียกล่าสุด ({Math.min(filteredRecords.length, 30)} รายการ)
              </div>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {filteredRecords.slice(0, 30).map((r) => {
                  const rowCost = computeRecordCost(r);
                  return (
                    <div
                      key={r.id}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#0B1120]/70 px-3 py-1.5 text-[11px]"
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
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] text-amber-300 shrink-0">
                            Fallback
                          </span>
                        )}
                        {r.isExactTokens && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] text-emerald-300 shrink-0">
                            exact
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0 font-mono tabular-nums text-slate-400">
                        <span className="text-emerald-300">{formatUsd(rowCost)}</span>
                        <span className="text-sky-300">
                          {formatMs(r.latencyMs)}
                          {r.firstTokenMs ? ` (${formatMs(r.firstTokenMs)})` : ''}
                        </span>
                        <span className="text-slate-300">
                          ↑{r.estInputTokens.toLocaleString()} ↓{r.estOutputTokens.toLocaleString()}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {new Date(r.timestamp).toLocaleTimeString('th-TH', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
