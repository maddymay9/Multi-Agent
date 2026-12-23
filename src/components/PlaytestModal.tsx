import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Play,
  Send,
  RotateCcw,
  Gamepad2,
  FileCode2,
  BookMarked,
  Square,
  Flag,
  Check,
  Sparkles,
  Sliders,
  MessageSquare,
  AlertTriangle,
  Wand2,
  PanelRight,
  Maximize2,
} from 'lucide-react';
import { ApiPreset, ApiUsageRecord, ProjectBibleItem, ProjectFile } from '../types';
import { PlaytestHistoryItem, runPlaytestTurn } from '../services/geminiService';

interface PlaytestTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thoughts?: string;
  latencyMs?: number;
  tag?: 'ooc' | 'rule_bug' | 'style' | 'great';
  note?: string;
  isError?: boolean;
}

type ScenarioKind = 'roleplay' | 'game_loop' | 'story' | 'custom';

interface PlaytestModalProps {
  isOpen: boolean;
  onClose: () => void;
  teamName: string;
  sessionTitle: string;
  sessionId?: string;
  teamId?: string;
  visibleFiles: ProjectFile[];
  bibleItems: ProjectBibleItem[];
  activePreset: ApiPreset | null;
  fallbackPreset?: ApiPreset;
  onUsageRecord?: (record: ApiUsageRecord) => void;
  onSendReportToTeam: (reportPrompt: string) => void;
  /** Desktop side-by-side Split-Pane docking mode next to Chat */
  docked?: boolean;
  onToggleDock?: () => void;
}

const SCENARIO_TEMPLATES: Record<
  ScenarioKind,
  { label: string; desc: string; defaultSystem: string; defaultOpening: string }
> = {
  roleplay: {
    label: 'SillyTavern / Roleplay',
    desc: 'ทดสอบการ์ดตัวละคร, นิสัย, สำนวน และกฎ Lorebook',
    defaultSystem:
      'สวมบทบาทตัวละครตามข้อมูลที่แนบไว้ด้านล่างอย่างเคร่งครัด รักษาน้ำเสียง กฎโลก และเงื่อนไขสถานะทุกอย่าง ห้ามหลุดบทบาทหรือพูดแทนผู้เล่น',
    defaultOpening: '',
  },
  game_loop: {
    label: 'Game Loop / กฎเกม',
    desc: 'จำลองเทิร์นเกมจริง เช็กสมดุลตัวเลข สเตตัส และทางเลือก',
    defaultSystem:
      'คุณคือ Game Master จำลองการเล่นจริงตามสเปก/กฎเกมที่แนบไว้ด้านล่าง แสดงสถานะ/ทรัพยากรทุกเทิร์นอย่างแม่นยำ และเสนอทางเลือกให้ผู้เล่นตัดสินใจ',
    defaultOpening: '',
  },
  story: {
    label: 'Interactive Story',
    desc: 'ทดลองโทนเรื่อง จังหวะไดอะล็อก และการแตกฉาก',
    defaultSystem:
      'ดำเนินเรื่องโต้ตอบแบบ Interactive Fiction ตามโครงเรื่องและโทนภาษาที่กำหนด คุมจังหวะฉากและบุคลิกตัวละครให้คงเส้นคงวา',
    defaultOpening: '',
  },
  custom: {
    label: 'Prompt อิสระ',
    desc: 'วาง System Prompt หรือกฎที่ต้องการทดสอบสดเองทั้งหมด',
    defaultSystem:
      'ทำตามคำสั่งและกฎที่กำหนดใน System Prompt ด้านล่างอย่างแม่นยำ',
    defaultOpening: '',
  },
};

const ISSUE_TAGS: Array<{
  id: NonNullable<PlaytestTurn['tag']>;
  label: string;
  cls: string;
}> = [
  {
    id: 'ooc',
    label: 'หลุดบท/OOC',
    cls: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
  },
  {
    id: 'rule_bug',
    label: 'กฎไม่ทำงาน',
    cls: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
  },
  {
    id: 'style',
    label: 'สำนวนแข็ง/ซ้ำ',
    cls: 'border-violet-500/45 bg-violet-500/15 text-violet-200',
  },
  {
    id: 'great',
    label: 'ผ่าน/ดีมาก',
    cls: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
  },
];

function extractSillyTavernCardFields(rawJson: string): {
  systemPrompt?: string;
  opening?: string;
  cardName?: string;
} | null {
  try {
    const parsed = JSON.parse(rawJson);
    const data = parsed?.data && typeof parsed.data === 'object' ? parsed.data : parsed;
    if (!data || typeof data !== 'object') return null;

    const parts: string[] = [];
    if (typeof data.name === 'string' && data.name.trim()) {
      parts.push(`Character Name: ${data.name.trim()}`);
    }
    if (typeof data.system_prompt === 'string' && data.system_prompt.trim()) {
      parts.push(`System Prompt:\n${data.system_prompt.trim()}`);
    }
    if (typeof data.description === 'string' && data.description.trim()) {
      parts.push(`Description:\n${data.description.trim()}`);
    }
    if (typeof data.personality === 'string' && data.personality.trim()) {
      parts.push(`Personality:\n${data.personality.trim()}`);
    }
    if (typeof data.scenario === 'string' && data.scenario.trim()) {
      parts.push(`Scenario:\n${data.scenario.trim()}`);
    }
    if (typeof data.mes_example === 'string' && data.mes_example.trim()) {
      parts.push(`Example Dialogue:\n${data.mes_example.trim().slice(0, 1400)}`);
    }

    if (parts.length === 0) return null;
    return {
      cardName: typeof data.name === 'string' ? data.name.trim() : undefined,
      systemPrompt: parts.join('\n\n'),
      opening: typeof data.first_mes === 'string' ? data.first_mes.trim() : undefined,
    };
  } catch {
    return null;
  }
}

export const PlaytestModal: React.FC<PlaytestModalProps> = ({
  isOpen,
  onClose,
  teamName,
  sessionTitle,
  sessionId,
  teamId,
  visibleFiles,
  bibleItems,
  activePreset,
  fallbackPreset,
  onUsageRecord,
  onSendReportToTeam,
  docked = false,
  onToggleDock,
}) => {
  const [scenario, setScenario] = useState<ScenarioKind>('roleplay');
  const [systemPrompt, setSystemPrompt] = useState(SCENARIO_TEMPLATES.roleplay.defaultSystem);
  const [openingMsg, setOpeningMsg] = useState('');
  const [includeBible, setIncludeBible] = useState(true);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [temperature, setTemperature] = useState(0.8);
  const [mobileTab, setMobileTab] = useState<'setup' | 'play'>('play');

  const [turns, setTurns] = useState<PlaytestTurn[]>([]);
  const [playerInput, setPlayerInput] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [directorNote, setDirectorNote] = useState('');
  const [cardImportNotice, setCardImportNotice] = useState<string | null>(null);
  const [reportSent, setReportSent] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-select up to 2 most relevant files on first open
  useEffect(() => {
    if (!isOpen) return;
    setReportSent(false);
    setCardImportNotice(null);
    setSelectedFileIds((prev) => {
      const validPrev = prev.filter((id) => visibleFiles.some((f) => f.id === id));
      if (validPrev.length > 0) return validPrev;
      return visibleFiles.slice(0, 2).map((f) => f.id);
    });
  }, [isOpen, visibleFiles]);

  // Abort any live playtest stream when modal closes or unmounts
  useEffect(() => {
    if (!isOpen && abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      setIsRunning(false);
    }
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    };
  }, [isOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns, streamingText]);

  const jsonFiles = useMemo(
    () => visibleFiles.filter((f) => f.filename.toLowerCase().endsWith('.json')),
    [visibleFiles]
  );

  const compiledSystemPrompt = useMemo(() => {
    const sections: string[] = [systemPrompt.trim()];

    if (includeBible && bibleItems.length > 0) {
      const bibleText = bibleItems
        .slice(0, 20)
        .map((b) => `- [${b.category}] ${b.title}: ${b.content}`)
        .join('\n');
      sections.push(`=== PROJECT BIBLE RULES ===\n${bibleText}`);
    }

    const pickedFiles = visibleFiles.filter((f) => selectedFileIds.includes(f.id));
    for (const file of pickedFiles) {
      const slice =
        file.content.length > 10000
          ? `${file.content.slice(0, 10000)}\n/* ...truncated for playtest speed (${file.content.length.toLocaleString()} chars total)... */`
          : file.content;
      sections.push(`=== ATTACHED FILE: ${file.filename} ===\n${slice}`);
    }

    return sections.filter(Boolean).join('\n\n');
  }, [systemPrompt, includeBible, bibleItems, visibleFiles, selectedFileIds]);

  if (!isOpen) return null;

  const handleApplyScenario = (next: ScenarioKind) => {
    setScenario(next);
    setSystemPrompt(SCENARIO_TEMPLATES[next].defaultSystem);
  };

  const handleImportJsonCard = (file: ProjectFile) => {
    const extracted = extractSillyTavernCardFields(file.content);
    if (!extracted?.systemPrompt) {
      setCardImportNotice(`ไฟล์ ${file.filename} ไม่มีโครงสร้างการ์ดตัวละคร JSON (แนบเป็นไฟล์ปกติแทนได้)`);
      window.setTimeout(() => setCardImportNotice(null), 3500);
      return;
    }
    setScenario('roleplay');
    setSystemPrompt(extracted.systemPrompt);
    if (extracted.opening) {
      setOpeningMsg(extracted.opening);
      setTurns([
        {
          id: `pt-open-${Date.now()}`,
          role: 'assistant',
          content: extracted.opening,
        },
      ]);
    }
    setCardImportNotice(
      `ดึงข้อมูลการ์ด "${extracted.cardName || file.filename}" เข้า Playtest แล้ว`
    );
    window.setTimeout(() => setCardImportNotice(null), 3200);
  };

  const handleResetRun = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsRunning(false);
    setStreamingText('');
    if (openingMsg.trim()) {
      setTurns([
        {
          id: `pt-open-${Date.now()}`,
          role: 'assistant',
          content: openingMsg.trim(),
        },
      ]);
    } else {
      setTurns([]);
    }
  };

  const handleSendTurn = async () => {
    const text = playerInput.trim();
    if (!text || isRunning) return;
    if (!activePreset) {
      setTurns((prev) => [
        ...prev,
        {
          id: `pt-err-${Date.now()}`,
          role: 'assistant',
          content: 'ยังไม่ได้ตั้งค่า API Preset ที่ใช้งานได้ กรุณาตั้งค่าในหน้า API Presets & Backend ก่อนทดสอบ',
          isError: true,
        },
      ]);
      return;
    }

    const userTurn: PlaytestTurn = {
      id: `pt-user-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const historyForModel: PlaytestHistoryItem[] = turns
      .filter((t) => !t.isError)
      .map((t) => ({ role: t.role, content: t.content }));

    setTurns((prev) => [...prev, userTurn]);
    setPlayerInput('');
    setStreamingText('');
    setIsRunning(true);
    setMobileTab('play');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await runPlaytestTurn({
        provider: activePreset.provider,
        baseUrl: activePreset.baseUrl,
        apiKey: activePreset.apiKey,
        model: activePreset.selectedModel,
        presetName: `${activePreset.name} (Playtest)`,
        fallbackPreset,
        directBrowserStream: activePreset.directBrowserStream,
        reasoningEffort: activePreset.reasoningEffort,
        temperature,
        sessionId,
        teamId,
        systemPrompt: compiledSystemPrompt,
        history: historyForModel,
        userInput: text,
        signal: controller.signal,
        onDelta: (soFar) => {
          setStreamingText(soFar);
        },
        onUsageRecord,
      });

      setTurns((prev) => [
        ...prev,
        {
          id: `pt-ai-${Date.now()}`,
          role: 'assistant',
          content: res.text || '(โมเดลไม่ได้ส่งข้อความกลับมา)',
          thoughts: res.thoughts,
          latencyMs: res.latencyMs,
        },
      ]);
    } catch (err) {
      if (!controller.signal.aborted) {
        setTurns((prev) => [
          ...prev,
          {
            id: `pt-err-${Date.now()}`,
            role: 'assistant',
            content:
              err instanceof Error
                ? `ทดสอบไม่สำเร็จ: ${err.message}`
                : 'เกิดข้อผิดพลาดระหว่างรัน Playtest',
            isError: true,
          },
        ]);
      }
    } finally {
      setStreamingText('');
      setIsRunning(false);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  };

  const handleStopStream = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (streamingText.trim()) {
      setTurns((prev) => [
        ...prev,
        {
          id: `pt-ai-stopped-${Date.now()}`,
          role: 'assistant',
          content: `${streamingText.trim()}\n\n*(หยุดการทดสอบกลางคัน)*`,
        },
      ]);
    }
    setStreamingText('');
    setIsRunning(false);
  };

  const handleTagTurn = (turnId: string, tag: NonNullable<PlaytestTurn['tag']>) => {
    setTurns((prev) =>
      prev.map((t) => (t.id === turnId ? { ...t, tag: t.tag === tag ? undefined : tag } : t))
    );
  };

  const handleSendReportToMainChat = () => {
    if (turns.length === 0) return;
    const attachedNames = visibleFiles
      .filter((f) => selectedFileIds.includes(f.id))
      .map((f) => f.filename);

    const transcript = turns
      .slice(-14)
      .map((t, idx) => {
        const tagMeta = t.tag ? ISSUE_TAGS.find((item) => item.id === t.tag)?.label : null;
        const header = `${idx + 1}. ${t.role === 'user' ? 'Player' : 'Simulated AI'}${
          tagMeta ? ` [Tag: ${tagMeta}]` : ''
        }`;
        return `${header}\n${t.content.slice(0, 700)}`;
      })
      .join('\n\n');

    const report = [
      `[รายงานผล Playtest Sandbox · ${SCENARIO_TEMPLATES[scenario].label}]`,
      attachedNames.length > 0 ? `ไฟล์ที่ทดสอบ: ${attachedNames.join(', ')}` : '',
      directorNote.trim()
        ? `ฟีดแบ็กจากผู้กำกับ: ${directorNote.trim()}`
        : 'ช่วยวิเคราะห์จุดที่หลุดบท กฎที่ไม่ทำงาน หรือสำนวนที่ควรปรับ แล้วเสนอแก้ไฟล์/Prompt ให้คมขึ้นทันที',
      `--- บันทึกการทดสอบจริง (${turns.length} เทิร์น) ---`,
      transcript,
    ]
      .filter(Boolean)
      .join('\n\n');

    setReportSent(true);
    onSendReportToTeam(report);
    if (docked) {
      window.setTimeout(() => setReportSent(false), 2200);
    } else {
      window.setTimeout(() => {
        onClose();
      }, 280);
    }
  };

  const taggedIssueCount = turns.filter(
    (t) => t.tag && t.tag !== 'great'
  ).length;

  const panelBody = (
    <div
      className={
        docked
          ? 'flex h-full w-full flex-col overflow-hidden border-l border-slate-800 bg-[#0F172A]'
          : 'flex h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-700/90 bg-[#0F172A] shadow-2xl'
      }
    >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0B1120] px-4 py-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-300 shrink-0">
              <Gamepad2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-100 truncate">
                Playtest Simulator Sandbox
              </h2>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                <span>{teamName}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{sessionTitle}</span>
                {activePreset && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-sky-300/90 truncate">
                      {activePreset.selectedModel}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Compact / Docked Tab Switcher */}
            <div
              className={`inline-flex ${
                docked ? '' : 'lg:hidden'
              } items-center rounded-lg border border-slate-800 bg-[#0F172A] p-0.5 text-xs`}
            >
              <button
                type="button"
                onClick={() => setMobileTab('setup')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium whitespace-nowrap ${
                  mobileTab === 'setup'
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>ตั้งค่า</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('play')}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium whitespace-nowrap ${
                  mobileTab === 'play'
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>ทดสอบ</span>
              </button>
            </div>

            {onToggleDock && (
              <button
                type="button"
                onClick={onToggleDock}
                title={
                  docked
                    ? 'ขยายเป็นหน้าต่างเต็มจอ'
                    : 'ยึดไว้ข้างห้องแชทแบบ Split-Pane (เห็นแชทและทดสอบคู่กันสดๆ)'
                }
                className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/20 transition-colors whitespace-nowrap"
              >
                {docked ? (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>เต็มจอ</span>
                  </>
                ) : (
                  <>
                    <PanelRight className="h-3.5 w-3.5" />
                    <span>วางข้างแชท</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleResetRun}
              title="เริ่มรอบทดสอบใหม่"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-200 hover:border-sky-500/40 hover:text-sky-200 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">เริ่มรอบใหม่</span>
            </button>

            <button
              type="button"
              disabled={turns.length === 0 || isRunning}
              onClick={handleSendReportToMainChat}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              {reportSent ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>ส่งให้ทีมแล้ว</span>
                </>
              ) : (
                <>
                  <Wand2 className="h-3.5 w-3.5" />
                  <span>
                    ส่งผลให้ทีมแก้สด{taggedIssueCount > 0 ? ` (${taggedIssueCount} จุด)` : ''}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง Playtest"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main 2-Pane Body */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          {/* Left Pane: Scenario & Rules Setup */}
          <aside
            className={`${
              docked
                ? mobileTab === 'setup'
                  ? 'flex w-full'
                  : 'hidden'
                : mobileTab === 'setup'
                ? 'flex w-full'
                : 'hidden lg:flex lg:w-[360px] xl:w-[390px]'
            } flex-col border-r border-slate-800 bg-[#0B1120] overflow-y-auto shrink-0`}
          >
            <div className="p-4 space-y-4">
              {/* Scenario Mode */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-200">
                  โหมดการจำลอง (Scenario)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(SCENARIO_TEMPLATES) as ScenarioKind[]).map((key) => {
                    const meta = SCENARIO_TEMPLATES[key];
                    const active = scenario === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handleApplyScenario(key)}
                        className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                          active
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-100'
                            : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-[11.5px] font-semibold truncate">{meta.label}</div>
                        <div className="text-[10.5px] text-slate-400 line-clamp-2 mt-0.5 leading-snug">
                          {meta.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick JSON Card Import */}
              {jsonFiles.length > 0 && (
                <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
                  <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                    <span>ดึงการ์ดตัวละคร JSON อัตโนมัติ</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {jsonFiles.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => handleImportJsonCard(f)}
                        className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[11px] font-mono text-amber-200 hover:bg-amber-500/20 transition-colors max-w-full"
                      >
                        <FileCode2 className="h-3 w-3 shrink-0" />
                        <span className="truncate">{f.filename}</span>
                      </button>
                    ))}
                  </div>
                  {cardImportNotice && (
                    <div className="text-[11px] text-emerald-300">{cardImportNotice}</div>
                  )}
                </div>
              )}

              {/* Context Sources: Bible + Files */}
              <div className="space-y-2 border-t border-slate-800/80 pt-3">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                  <span>แหล่งข้อมูลเข้าสู่การทดสอบ</span>
                  <span className="text-[11px] font-mono font-normal text-slate-400 tabular-nums">
                    ~{Math.round(compiledSystemPrompt.length / 3.5).toLocaleString()} tok
                  </span>
                </div>

                {bibleItems.length > 0 && (
                  <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-2 text-xs text-slate-200 cursor-pointer hover:border-slate-700">
                    <input
                      type="checkbox"
                      checked={includeBible}
                      onChange={(e) => setIncludeBible(e.target.checked)}
                      className="h-3.5 w-3.5 accent-emerald-500"
                    />
                    <BookMarked className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">แนบ Project Bible ({bibleItems.length} ข้อ)</span>
                  </label>
                )}

                {visibleFiles.length > 0 ? (
                  <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
                    {visibleFiles.map((file) => {
                      const checked = selectedFileIds.includes(file.id);
                      return (
                        <label
                          key={file.id}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'border-sky-500/45 bg-sky-500/10 text-sky-100'
                              : 'border-slate-800 bg-[#0F172A] text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setSelectedFileIds((prev) =>
                                  prev.includes(file.id)
                                    ? prev.filter((id) => id !== file.id)
                                    : [...prev, file.id]
                                );
                              }}
                              className="h-3.5 w-3.5 accent-sky-500 shrink-0"
                            />
                            <span className="font-mono text-[11.5px] truncate">{file.filename}</span>
                          </span>
                          <span className="text-[10.5px] font-mono text-slate-500 shrink-0 tabular-nums">
                            {file.content.split('\n').length}L
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    ยังไม่มีไฟล์ในแชทนี้ — พิมพ์ System Prompt ด้านล่างเพื่อทดสอบได้ทันที
                  </p>
                )}
              </div>

              {/* System Prompt */}
              <div className="space-y-1.5 border-t border-slate-800/80 pt-3">
                <label className="text-xs font-semibold text-slate-200">
                  System Prompt / กฎการจำลอง
                </label>
                <textarea
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  rows={5}
                  className="w-full rounded-lg border border-slate-800 bg-[#080D1A] p-2.5 text-xs text-slate-200 leading-relaxed focus:border-emerald-500/50 focus:outline-none"
                  placeholder="ระบุบทบาท กฎเกม หรือเงื่อนไขที่ต้องการทดสอบ..."
                />
              </div>

              {/* Opening Message */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-200">
                    ข้อความเปิดฉาก (First Message · ไม่บังคับ)
                  </label>
                  {openingMsg.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setTurns([
                          {
                            id: `pt-open-${Date.now()}`,
                            role: 'assistant',
                            content: openingMsg.trim(),
                          },
                        ]);
                        setMobileTab('play');
                      }}
                      className="text-[11px] text-emerald-300 hover:text-emerald-200 whitespace-nowrap"
                    >
                      ใช้เริ่มฉากนี้
                    </button>
                  )}
                </div>
                <textarea
                  value={openingMsg}
                  onChange={(e) => setOpeningMsg(e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-slate-800 bg-[#080D1A] p-2 text-xs text-slate-200 focus:border-emerald-500/50 focus:outline-none"
                  placeholder="เช่น *ฝนเริ่มตกลงมาหน้าสถานีรถไฟ...*"
                />
              </div>

              {/* Temperature */}
              <div className="space-y-1 border-t border-slate-800/80 pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">Temperature</span>
                  <span className="font-mono text-emerald-300 tabular-nums">
                    {temperature.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={1.4}
                  step={0.1}
                  value={temperature}
                  onChange={(e) => setTemperature(parseFloat(e.target.value))}
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>
          </aside>

          {/* Right Pane: Interactive Playtest Stage */}
          <section
            className={`${
              docked
                ? mobileTab === 'play'
                  ? 'flex'
                  : 'hidden'
                : mobileTab === 'play'
                ? 'flex'
                : 'hidden lg:flex'
            } flex-1 flex-col min-w-0 min-h-0 bg-[#080D1A]`}
          >
            {/* Turn Transcript */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {turns.length === 0 && !streamingText ? (
                <div className="flex h-full flex-col items-center justify-center text-center max-w-md mx-auto space-y-3 py-8">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300">
                    <Play className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-100">
                      พร้อมทดสอบเล่นจริง (Live Playtest)
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      เลือกไฟล์ Prompt / JSON การ์ดตัวละคร / กฎเกมด้านซ้าย แล้วพิมพ์ลองเล่นด้านล่าง
                      หากเจอจุดหลุดคาแรกเตอร์หรือกฎไม่ทำงาน กดติดแท็กแล้วกด{' '}
                      <strong className="text-emerald-300">ส่งผลให้ทีมแก้สด</strong> ได้ในคลิกเดียว
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {turns.map((turn) => (
                    <div
                      key={turn.id}
                      className={`flex flex-col ${
                        turn.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[88%] rounded-xl border px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed ${
                          turn.isError
                            ? 'border-rose-500/45 bg-rose-950/40 text-rose-200'
                            : turn.role === 'user'
                            ? 'border-sky-500/40 bg-sky-500/15 text-slate-100'
                            : 'border-slate-800 bg-[#0F172A] text-slate-200'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-3 text-[11px] text-slate-400">
                          <span className="font-semibold text-slate-300">
                            {turn.role === 'user' ? 'ผู้ทดสอบ (Player)' : 'ผลจำลอง (Simulated AI)'}
                          </span>
                          {turn.latencyMs && (
                            <span className="font-mono tabular-nums text-slate-500">
                              {(turn.latencyMs / 1000).toFixed(1)}s
                            </span>
                          )}
                        </div>
                        <div className="whitespace-pre-wrap break-words">{turn.content}</div>

                        {/* Quick Diagnostic Tagging on AI responses */}
                        {turn.role === 'assistant' && !turn.isError && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2">
                            <span className="inline-flex items-center gap-1 text-[10.5px] text-slate-500 mr-1">
                              <Flag className="h-3 w-3" />
                              <span>ติดแท็กจุดตรวจ:</span>
                            </span>
                            {ISSUE_TAGS.map((tag) => {
                              const active = turn.tag === tag.id;
                              return (
                                <button
                                  key={tag.id}
                                  type="button"
                                  onClick={() => handleTagTurn(turn.id, tag.id)}
                                  className={`rounded border px-2 py-0.5 text-[10.5px] font-medium transition-colors whitespace-nowrap ${
                                    active
                                      ? tag.cls
                                      : 'border-slate-800 bg-[#080D1A] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                                  }`}
                                >
                                  {tag.label}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {streamingText && (
                    <div className="flex flex-col items-start">
                      <div className="max-w-[88%] rounded-xl border border-emerald-500/35 bg-[#0F172A] px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed text-slate-200">
                        <div className="mb-1 text-[11px] font-semibold text-emerald-300">
                          กำลังจำลองคำตอบ...
                        </div>
                        <div className="whitespace-pre-wrap break-words">{streamingText}</div>
                      </div>
                    </div>
                  )}
                  <div ref={bottomRef} />
                </>
              )}
            </div>

            {/* Bottom Controls: Director Feedback Note + Player Input */}
            <div className="border-t border-slate-800 bg-[#0B1120] p-3 space-y-2 shrink-0">
              {turns.length > 0 && (
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                  <input
                    type="text"
                    value={directorNote}
                    onChange={(e) => setDirectorNote(e.target.value)}
                    placeholder="โน้ตฟีดแบ็กสั้นๆ ก่อนกด 'ส่งผลให้ทีมแก้สด' (เช่น ตัวละครตอบยาวเกินไป / กฎค่าพลังไม่ลด)..."
                    className="flex-1 min-w-0 rounded-md border border-slate-800 bg-[#080D1A] px-2.5 py-1 text-[11.5px] text-slate-200 placeholder:text-slate-500 focus:border-amber-500/50 focus:outline-none"
                  />
                </div>
              )}

              <div className="flex items-end gap-2">
                <textarea
                  value={playerInput}
                  onChange={(e) => setPlayerInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
                      e.preventDefault();
                      handleSendTurn();
                    }
                  }}
                  rows={2}
                  disabled={isRunning}
                  placeholder="พิมพ์คำสั่ง/แอ็กชันของผู้เล่นเพื่อทดสอบสด... (Enter เพื่อส่ง, Shift+Enter ขึ้นบรรทัดใหม่)"
                  className="flex-1 min-w-0 resize-none rounded-xl border border-slate-700/90 bg-[#080D1A] px-3 py-2 text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none disabled:opacity-60"
                />
                {isRunning ? (
                  <button
                    type="button"
                    onClick={handleStopStream}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 text-xs font-semibold text-white hover:bg-rose-400 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>หยุด</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendTurn}
                    disabled={!playerInput.trim()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>ลองส่ง</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
  );

  if (docked) {
    return panelBody;
  }

  return (
    <div
      className="fixed inset-0 z-[72] flex items-center justify-center bg-slate-950/85 p-2 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Playtest Simulator Sandbox"
    >
      {panelBody}
    </div>
  );
};
