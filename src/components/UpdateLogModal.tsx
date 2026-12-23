import React, { useMemo, useState } from 'react';
import {
  X,
  History,
  CheckCircle2,
  Circle,
  ArrowUpRight,
  Compass,
  Sparkles,
  Check,
  RotateCcw,
  ClipboardCheck,
  Search,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
} from 'lucide-react';
import {
  APP_UPDATED_AT,
  APP_VERSION,
  PLANNED_NEXT_PHASES,
  RELEASE_CHANGELOG,
  UpdateLogDeepLinkAction,
} from '../data/changelog';

interface UpdateLogModalProps {
  isOpen: boolean;
  testedQaIds: string[];
  onToggleQaItem: (id: string) => void;
  onResetQaProgress: () => void;
  onNavigateAction: (action: UpdateLogDeepLinkAction) => void;
  onClose: () => void;
}

export const UpdateLogModal: React.FC<UpdateLogModalProps> = ({
  isOpen,
  testedQaIds,
  onToggleQaItem,
  onResetQaProgress,
  onNavigateAction,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'releases' | 'roadmap'>('releases');
  const [selectedPhase, setSelectedPhase] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');

  // Release-level collapse: only the latest release is expanded by default
  const [expandedReleases, setExpandedReleases] = useState<Record<string, boolean>>(() => ({
    [APP_VERSION]: true,
  }));

  // Inner section collapse per release (key: `${version}:changes` | `${version}:tests`)
  // Defaults to true (open) when a release card is opened, user can collapse individually
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  // Individual QA item detail expand/collapse override (key: item.id)
  const [qaItemExpandedOverride, setQaItemExpandedOverride] = useState<Record<string, boolean>>({});

  // Roadmap phase card collapse (first planned phase expanded by default)
  const [expandedRoadmapPhases, setExpandedRoadmapPhases] = useState<Record<number, boolean>>(() =>
    PLANNED_NEXT_PHASES[0] ? { [PLANNED_NEXT_PHASES[0].phaseNumber]: true } : {}
  );

  const testedSet = useMemo(() => new Set(testedQaIds), [testedQaIds]);

  const filteredReleases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return RELEASE_CHANGELOG.filter((entry) => {
      if (selectedPhase !== 'all' && entry.phaseNumber !== selectedPhase) return false;
      if (!q) return true;
      return (
        entry.version.toLowerCase().includes(q) ||
        entry.phaseLabel.toLowerCase().includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.changes.some((c) => c.toLowerCase().includes(q)) ||
        entry.testChecklist.some(
          (t) => t.where.toLowerCase().includes(q) || t.howToTest.toLowerCase().includes(q)
        )
      );
    });
  }, [selectedPhase, search]);

  const totalQaItems = useMemo(
    () => RELEASE_CHANGELOG.reduce((sum, r) => sum + r.testChecklist.length, 0),
    []
  );
  const completedQaItems = useMemo(
    () =>
      RELEASE_CHANGELOG.reduce(
        (sum, r) => sum + r.testChecklist.filter((t) => testedSet.has(t.id)).length,
        0
      ),
    [testedSet]
  );

  const isForceExpanded = search.trim().length > 0 || selectedPhase !== 'all';

  const isReleaseOpen = (version: string) => {
    if (isForceExpanded) return true;
    return !!expandedReleases[version];
  };

  const toggleRelease = (version: string) => {
    setExpandedReleases((prev) => ({
      ...prev,
      [version]: !prev[version],
    }));
  };

  const allVisibleExpanded =
    filteredReleases.length > 0 && filteredReleases.every((entry) => isReleaseOpen(entry.version));

  const handleToggleAllReleases = () => {
    const nextOpen = !allVisibleExpanded;
    const nextMap: Record<string, boolean> = { ...expandedReleases };
    filteredReleases.forEach((entry) => {
      nextMap[entry.version] = nextOpen;
    });
    setExpandedReleases(nextMap);
    if (nextOpen) {
      setCollapsedSections({});
    }
  };

  const toggleSection = (key: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const isQaDetailOpen = (itemId: string, isLatest: boolean, checked: boolean) => {
    if (search.trim().length > 0) return true;
    if (itemId in qaItemExpandedOverride) return qaItemExpandedOverride[itemId];
    // By default: latest version unchecked items start expanded; checked or older items start compact
    return isLatest && !checked;
  };

  const toggleQaDetail = (itemId: string, currentlyOpen: boolean) => {
    setQaItemExpandedOverride((prev) => ({
      ...prev,
      [itemId]: !currentlyOpen,
    }));
  };

  const latestPhaseLabel = RELEASE_CHANGELOG[0]?.phaseLabel || 'Phase 7';

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ประวัติอัปเดตและจุดทดสอบแอป"
    >
      <div className="flex h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/15 text-sky-300 shrink-0">
              <History className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                  ประวัติอัปเดต & จุดทดสอบ (Update Log)
                </h2>
                <span className="font-mono text-xs font-semibold text-emerald-300 tabular-nums">
                  {APP_VERSION}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-400">
                <span className="font-mono tabular-nums">อัปเดตล่าสุด {APP_UPDATED_AT}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  ครบแล้ว {RELEASE_CHANGELOG.length} Phase · เทสแล้ว {completedQaItems}/{totalQaItems} จุด
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#0F172A] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('releases')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'releases'
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                <span>อัปเดต & วิธีเทส</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('roadmap')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'roadmap'
                    ? 'bg-violet-500/20 text-violet-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Roadmap เฟสถัดไป</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง Update Log"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {activeTab === 'releases' ? (
          <>
            {/* Filter, Search & Collapse All Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0D1424] px-4 sm:px-5 py-2.5 shrink-0">
              <div className="flex items-center gap-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setSelectedPhase('all')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    selectedPhase === 'all'
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  ทั้งหมด ({RELEASE_CHANGELOG.length} Phase)
                </button>
                {RELEASE_CHANGELOG.map((rel) => (
                  <button
                    key={rel.version}
                    type="button"
                    onClick={() => setSelectedPhase(rel.phaseNumber)}
                    className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap font-mono tabular-nums ${
                      selectedPhase === rel.phaseNumber
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    P{rel.phaseNumber} · {rel.version}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-48">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="ค้นหาฟีเจอร์หรือจุดเทส..."
                    className="w-full rounded-md border border-slate-800 bg-[#080D1A] pl-8 pr-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-500/50 focus:outline-none"
                  />
                </div>
                {!isForceExpanded && filteredReleases.length > 1 && (
                  <button
                    type="button"
                    onClick={handleToggleAllReleases}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#0B1120] px-2 py-1 text-[11px] text-slate-300 hover:border-slate-700 hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
                  >
                    <ChevronsUpDown className="h-3 w-3 text-slate-400" />
                    <span>{allVisibleExpanded ? 'ย่อทั้งหมด' : 'ขยายทั้งหมด'}</span>
                  </button>
                )}
                {completedQaItems > 0 && (
                  <button
                    type="button"
                    onClick={onResetQaProgress}
                    title="ล้างเครื่องหมายติ๊กเทสทั้งหมด"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#0B1120] px-2 py-1 text-[11px] text-slate-400 hover:text-rose-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span className="hidden sm:inline">รีเซ็ตติ๊กเทส</span>
                  </button>
                )}
              </div>
            </div>

            {/* Collapsible Releases List */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-2.5">
              {filteredReleases.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  ไม่พบรายการอัปเดตที่ตรงกับคำค้นหา "{search}"
                </div>
              ) : (
                filteredReleases.map((entry, idx) => {
                  const isLatest = entry.version === APP_VERSION;
                  const open = isReleaseOpen(entry.version);
                  const entryTestedCount = entry.testChecklist.filter((t) =>
                    testedSet.has(t.id)
                  ).length;
                  const changesKey = `${entry.version}:changes`;
                  const testsKey = `${entry.version}:tests`;
                  const changesOpen = !collapsedSections[changesKey];
                  const testsOpen = !collapsedSections[testsKey];

                  return (
                    <article
                      key={entry.version}
                      className={`rounded-xl border transition-colors ${
                        isLatest
                          ? 'border-sky-500/45 bg-[#0D1628]'
                          : 'border-slate-800 bg-[#0B1120]'
                      }`}
                    >
                      {/* Clickable Accordion Header */}
                      <button
                        type="button"
                        onClick={() => !isForceExpanded && toggleRelease(entry.version)}
                        aria-expanded={open}
                        className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                          !isForceExpanded ? 'hover:bg-slate-800/30 cursor-pointer' : 'cursor-default'
                        } ${open ? 'rounded-t-xl' : 'rounded-xl'}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className="mt-0.5 text-slate-400 shrink-0">
                            {open ? (
                              <ChevronDown className="h-4 w-4 text-sky-400" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </span>
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                              <span className="font-mono font-semibold text-sky-300 tabular-nums">
                                {entry.version}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-slate-200">
                                {entry.phaseLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{entry.date}</span>
                              {isLatest && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-emerald-300">
                                    เวอร์ชันล่าสุด
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                              {entry.title}
                            </h3>
                            {!open && (
                              <p className="text-[11.5px] text-slate-400 line-clamp-1">
                                {entry.summary}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-0.5 text-[11px] font-mono text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                          <span
                            className={
                              entryTestedCount === entry.testChecklist.length
                                ? 'text-emerald-300'
                                : 'text-slate-400'
                            }
                          >
                            เทสแล้ว {entryTestedCount}/{entry.testChecklist.length}
                          </span>
                          <span className="text-[10.5px] text-slate-500">
                            {entry.changes.length} อัปเดต
                          </span>
                        </div>
                      </button>

                      {/* Expanded Body */}
                      {open && (
                        <div className="border-t border-slate-800/80 px-4 pb-4 pt-3 space-y-3">
                          <p className="text-xs text-slate-400 leading-relaxed">{entry.summary}</p>

                          {/* Collapsible Section 1: What Changed */}
                          <div className="rounded-lg border border-slate-800/80 bg-[#080D1A]/70 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => toggleSection(changesKey)}
                              aria-expanded={changesOpen}
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-800/35 transition-colors"
                            >
                              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-200">
                                {changesOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5 text-sky-400" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                                )}
                                <span>สิ่งที่อัปเดตจริงในเวอร์ชันนี้</span>
                                <span className="font-mono text-[11px] font-normal text-slate-500 tabular-nums">
                                  ({entry.changes.length})
                                </span>
                              </div>
                              <span className="text-[10.5px] text-slate-500">
                                {changesOpen ? 'ย่อ' : 'ขยาย'}
                              </span>
                            </button>

                            {changesOpen && (
                              <ul className="space-y-1.5 border-t border-slate-800/70 px-3 py-2.5 text-xs text-slate-300 leading-relaxed">
                                {entry.changes.map((chg, cIdx) => (
                                  <li key={cIdx} className="flex items-start gap-2">
                                    <span
                                      aria-hidden="true"
                                      className="mt-1.5 h-1.5 w-1.5 rounded-full bg-sky-400/80 shrink-0"
                                    />
                                    <span>{chg}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>

                          {/* Collapsible Section 2: Where & How to Test Checklist */}
                          <div className="rounded-lg border border-slate-800/80 bg-[#080D1A] overflow-hidden">
                            <button
                              type="button"
                              onClick={() => toggleSection(testsKey)}
                              aria-expanded={testsOpen}
                              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-800/35 transition-colors"
                            >
                              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-emerald-300">
                                {testsOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                                )}
                                <span>ควรเทสจากตรงไหน & วิธีเทส</span>
                                <span className="font-mono text-[11px] font-normal text-slate-400 tabular-nums">
                                  ({entryTestedCount}/{entry.testChecklist.length})
                                </span>
                              </div>
                              <span className="text-[10.5px] text-slate-500">
                                {testsOpen
                                  ? idx === 0
                                    ? 'กดที่หัวข้อเพื่อย่อ/ขยายวิธีเทส'
                                    : 'ย่อ'
                                  : 'ขยาย'}
                              </span>
                            </button>

                            {testsOpen && (
                              <div className="divide-y divide-slate-800/70 border-t border-slate-800/70">
                                {entry.testChecklist.map((item) => {
                                  const checked = testedSet.has(item.id);
                                  const detailOpen = isQaDetailOpen(item.id, isLatest, checked);

                                  return (
                                    <div key={item.id} className="p-2.5 sm:p-3 space-y-1.5">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-2 min-w-0 flex-1">
                                          <button
                                            type="button"
                                            onClick={() => onToggleQaItem(item.id)}
                                            aria-label={
                                              checked
                                                ? 'ยกเลิกติ๊กผ่านข้อทดสอบนี้'
                                                : 'ติ๊กผ่านข้อทดสอบนี้'
                                            }
                                            className="mt-0.5 shrink-0 text-slate-500 hover:text-sky-400 transition-colors"
                                          >
                                            {checked ? (
                                              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                                            ) : (
                                              <Circle className="h-4 w-4" />
                                            )}
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() => toggleQaDetail(item.id, detailOpen)}
                                            aria-expanded={detailOpen}
                                            className="flex items-start gap-1.5 text-left min-w-0 flex-1 group"
                                          >
                                            <span className="mt-0.5 text-slate-500 group-hover:text-slate-300 shrink-0">
                                              {detailOpen ? (
                                                <ChevronDown className="h-3.5 w-3.5" />
                                              ) : (
                                                <ChevronRight className="h-3.5 w-3.5" />
                                              )}
                                            </span>
                                            <span
                                              className={`text-xs font-medium leading-snug ${
                                                checked
                                                  ? 'text-emerald-300/85 line-through'
                                                  : 'text-slate-100 group-hover:text-sky-200'
                                              }`}
                                            >
                                              จุดเข้า: {item.where}
                                            </span>
                                          </button>
                                        </div>

                                        {item.action && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              onClose();
                                              onNavigateAction(item.action!);
                                            }}
                                            className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/12 px-2 py-0.5 text-[11px] font-medium text-sky-200 hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0"
                                          >
                                            <span>{item.actionLabel || 'เปิดหน้านี้'}</span>
                                            <ArrowUpRight className="h-3 w-3" />
                                          </button>
                                        )}
                                      </div>

                                      {detailOpen && (
                                        <div className="pl-11 pr-2 text-[11.5px] text-slate-400 leading-relaxed">
                                          {item.howToTest}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </>
        ) : (
          /* Roadmap Tab: Collapsible Ordered Next Phases */
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                <Sparkles className="h-4 w-4 text-violet-400" />
                <span>
                  แผนพัฒนาเฟสถัดไป (เรียงลำดับต่อจาก {latestPhaseLabel} · {APP_VERSION})
                </span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                สรุปแยกเฉพาะงานที่ยังไม่ได้ทำเป็นเฟสถัดไปอย่างเป็นระบบ เพื่อไม่ให้ปนกับของที่ทำเสร็จแล้วใน Phase 1–{RELEASE_CHANGELOG.length} (ซิงก์ตรงกับไฟล์ PROJECT_STATUS.md)
              </p>
            </div>

            {PLANNED_NEXT_PHASES.map((phase) => {
              const phaseOpen = !!expandedRoadmapPhases[phase.phaseNumber];
              return (
                <section
                  key={phase.phaseNumber}
                  className="rounded-xl border border-slate-800 bg-[#0B1120] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedRoadmapPhases((prev) => ({
                        ...prev,
                        [phase.phaseNumber]: !prev[phase.phaseNumber],
                      }))
                    }
                    aria-expanded={phaseOpen}
                    className="flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5 text-slate-400 shrink-0">
                        {phaseOpen ? (
                          <ChevronDown className="h-4 w-4 text-violet-400" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                          <span className="font-semibold text-violet-300">
                            Phase {phase.phaseNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-300 tabular-nums">
                            เป้าหมาย {phase.targetVersion}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>รอเริ่มพัฒนา</span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-100">{phase.title}</h3>
                      </div>
                    </div>

                    <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                      {phase.items.length} งาน
                    </span>
                  </button>

                  {phaseOpen && (
                    <div className="border-t border-slate-800/80 px-4 pb-4 pt-3 space-y-2.5">
                      <p className="text-xs text-slate-400">{phase.goal}</p>
                      <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                        {phase.items.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span
                              aria-hidden="true"
                              className="mt-1.5 h-1.5 w-1.5 rounded-full bg-violet-400/80 shrink-0"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              );
            })}

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 text-xs text-emerald-200/90 flex items-center gap-2.5">
              <Check className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>
                Phase 1 ถึง {latestPhaseLabel} ({APP_VERSION}) ถูกตรวจยืนยันกับโค้ดจริงครบทุกระบบแล้ว สามารถกดสลับไปแท็บ "อัปเดต & วิธีเทส" เพื่อไล่ทดสอบทีละข้อได้ทันที
              </span>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3 shrink-0">
          <span className="text-[11px] text-slate-500 truncate">
            Multi-Agent AI Studio · {APP_VERSION} ({APP_UPDATED_AT})
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-sky-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
