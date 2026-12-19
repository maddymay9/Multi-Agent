import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  BookOpen,
  Search,
  Map,
  Sliders,
  FileCode2,
  Sparkles,
  ChefHat,
  Smartphone,
  ArrowRight,
  Check,
  Copy,
  Layers,
  MessageSquare,
  FolderTree,
  Globe,
  Reply,
  GitBranch,
  Zap,
  Users2,
  ClipboardList,
  HardDrive,
  Database,
  Cpu,
  Download,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Scale,
  ListTodo,
} from 'lucide-react';

interface HandbookModalProps {
  isOpen: boolean;
  initialTopic?: string;
  onClose: () => void;
  onQuickAction?: (
    action: 'skills' | 'api' | 'backup' | 'bible' | 'export' | 'usage'
  ) => void;
}

type TopicId = 'overview' | 'modes' | 'large-files' | 'skills' | 'cookbook' | 'deploy';

interface TopicMeta {
  id: TopicId;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
  keywords: string;
}

const TOPICS: TopicMeta[] = [
  {
    id: 'overview',
    label: 'แผนที่หน้าจอ',
    shortLabel: 'แผนที่',
    icon: <Map className="h-3.5 w-3.5" />,
    keywords: 'sidebar แถบซ้าย แชท workbench ไฟล์ โฟลเดอร์ focus mode zen ธีม หน้าจอ',
  },
  {
    id: 'modes',
    label: 'โหมด & ปุ่ม',
    shortLabel: 'โหมด',
    icon: <Sliders className="h-3.5 w-3.5" />,
    keywords: 'workshop phase brainstorm critique blueprint production xml stream roundtable auto-intent auto-debate mention',
  },
  {
    id: 'large-files',
    label: 'ไฟล์ใหญ่ 1M+',
    shortLabel: 'ไฟล์ใหญ่',
    icon: <FileCode2 className="h-3.5 w-3.5" />,
    keywords: 'ไฟล์ใหญ่ indexeddb outline 2-pass read_range search_file virtualized editor handoff pack โควต้า',
  },
  {
    id: 'skills',
    label: 'Skills & แผนภาพ',
    shortLabel: 'Skills',
    icon: <Sparkles className="h-3.5 w-3.5" />,
    keywords: 'skills slash web-search google search grounding mermaid svg diagram meeting minutes reply quote',
  },
  {
    id: 'cookbook',
    label: 'สูตรลัดทำงาน',
    shortLabel: 'สูตรลัด',
    icon: <ChefHat className="h-3.5 w-3.5" />,
    keywords: 'สูตร cookbook workflow ขั้นตอน ออกแบบเกม แก้โค้ด ตลับ api auto-fallback',
  },
  {
    id: 'deploy',
    label: 'PWA & Vercel',
    shortLabel: 'PWA',
    icon: <Smartphone className="h-3.5 w-3.5" />,
    keywords: 'pwa install แอป มือถือ android ios safari vercel github deploy gemini_api_key backup',
  },
];

type MapZoneId = 'sidebar' | 'header' | 'chat' | 'composer' | 'workbench';

const ZONE_DETAILS: Record<
  MapZoneId,
  {
    title: string;
    subtitle: string;
    color: string;
    highlights: Array<{ label: string; desc: string }>;
    action?: { label: string; id: 'skills' | 'api' | 'backup' | 'bible' | 'export' | 'usage' };
  }
> = {
  sidebar: {
    title: 'แถบซ้าย · ควบคุมทีม & ระบบ',
    subtitle: 'สลับทีม ตลับ API และจัดการข้อมูลทั้งหมดในเครื่อง',
    color: 'text-sky-300',
    highlights: [
      { label: 'Team Presets', desc: 'สลับทีมหรือกดดินสอเพื่อปรับตัวละคร/โมเดลรายคน' },
      { label: 'ตลับ API ด่วน', desc: 'สลับ Flash / Pro / Proxy ได้ใน 1 คลิก + ตั้ง Auto-Fallback' },
      { label: 'Backup & PWA', desc: 'สำรองข้อมูลเข้ารหัส AES-256 ย้ายเครื่อง และติดตั้งเป็นแอป' },
    ],
    action: { label: 'เปิดตั้งค่าตลับ API', id: 'api' },
  },
  header: {
    title: 'แถบบนแชท · ควบคุมบรรยากาศ & เฟสงาน',
    subtitle: 'สลับเฟส Workshop, ธีม 6 แบบ, Focus Mode และ Project Bible',
    color: 'text-violet-300',
    highlights: [
      { label: 'Focus Mode', desc: 'กดย่อแถบเสริมทั้งหมดให้เหลือพื้นที่อ่านแชทโล่งเต็มตา' },
      { label: '6 ธีม & ฟอนต์', desc: 'Midnight / Paper Light / Nord / Tokyo / Espresso / Forest' },
      { label: 'Project Bible', desc: 'ปักหมุดกฎเหล็กและข้อสรุปให้ทีมจำข้ามแชทและข้าม Branch' },
    ],
    action: { label: 'เปิด Project Bible', id: 'bible' },
  },
  chat: {
    title: 'ห้องประชุมทีม · คุยลึกเป็นโครงสร้าง',
    subtitle: 'Markdown เต็มรูปแบบ, Mermaid SVG สด, การ์ดโหวต และคลุมข้อความเพื่อ Reply',
    color: 'text-emerald-300',
    highlights: [
      { label: 'คลุมข้อความ Reply', desc: 'ลากคลุมท่อนที่สนใจแล้วกดอ้างอิงเฉพาะท่อน คลิกเด้งกลับได้' },
      { label: 'Branch & Swipe', desc: 'แตกแขนงแชทเป็นต้นไม้ หรือ Regenerate สลับเวอร์ชันคำตอบ' },
      { label: 'Meeting Minutes', desc: 'กดเมนู ... มุมขวาบนเพื่อสรุป 4 หมวด + Pin เข้า Bible' },
    ],
    action: { label: 'เปิด Export / Handoff', id: 'export' },
  },
  composer: {
    title: 'แถบพิมพ์คำสั่ง · @Mention, /Skills & Auto-Debate',
    subtitle: 'Enter ขึ้นบรรทัดใหม่ได้อิสระ · Ctrl+Enter หรือกดปุ่มส่งเพื่อส่ง',
    color: 'text-amber-300',
    highlights: [
      { label: 'พิมพ์ @ชื่อ', desc: 'เรียกสมาชิกเฉพาะคนออกมาวิเคราะห์หรือโต้แย้งทันที' },
      { label: 'พิมพ์ /สกิล', desc: 'เรียกใช้ /web-search, /red-team, /mermaid-diagram ฯลฯ' },
      { label: 'Auto ถก 2–5 รอบ', desc: 'ปล่อยทีมถกกันเองต่อเนื่อง พร้อมกดพักหรือพิมพ์แทรกกลางวง' },
    ],
    action: { label: 'เปิดคลัง Skills', id: 'skills' },
  },
  workbench: {
    title: 'แถบขวา · Artifact Workbench & ไฟล์ใหญ่',
    subtitle: 'โครงสร้างโฟลเดอร์ docs/ src/ data/ พร้อม Editor 60fps และ Export .zip',
    color: 'text-cyan-300',
    highlights: [
      { label: 'Virtual Folder + Drag & Drop', desc: 'ลากหลายไฟล์จากคอมมาปล่อยได้เลย พร้อมปุ่มโหลด .zip' },
      { label: 'Preview & Diff', desc: 'ดู Markdown/HTML/Mermaid สด และเทียบเวอร์ชันย้อนหลัง' },
      { label: 'Large-File 60fps', desc: 'ไฟล์ >450 บรรทัดเข้าโหมดค้นหา RegEx + ส่งช่วง L เข้าแชท' },
    ],
  },
};

export const HandbookModal: React.FC<HandbookModalProps> = ({
  isOpen,
  initialTopic,
  onClose,
  onQuickAction,
}) => {
  const [activeTab, setActiveTab] = useState<TopicId>(
    (initialTopic as TopicId) || 'overview'
  );
  const [search, setSearch] = useState('');
  const [selectedZone, setSelectedZone] = useState<MapZoneId>('chat');
  const [selectedPhaseIdx, setSelectedPhaseIdx] = useState(1);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [copiedEnv, setCopiedEnv] = useState(false);

  useEffect(() => {
    if (isOpen && initialTopic && TOPICS.some((t) => t.id === initialTopic)) {
      setActiveTab(initialTopic as TopicId);
    }
  }, [isOpen, initialTopic]);

  const matchedTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return TOPICS;
    return TOPICS.filter(
      (t) =>
        t.label.toLowerCase().includes(q) ||
        t.keywords.toLowerCase().includes(q)
    );
  }, [search]);

  useEffect(() => {
    if (search.trim() && matchedTopics.length > 0 && !matchedTopics.some((t) => t.id === activeTab)) {
      setActiveTab(matchedTopics[0].id);
    }
  }, [search, matchedTopics, activeTab]);

  if (!isOpen) return null;

  const triggerAction = (
    id: 'skills' | 'api' | 'backup' | 'bible' | 'export' | 'usage'
  ) => {
    if (!onQuickAction) return;
    onClose();
    onQuickAction(id);
  };

  const toggleCheck = (key: string) => {
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const copyEnvSnippet = async () => {
    try {
      await navigator.clipboard.writeText('GEMINI_API_KEY=your_gemini_api_key_here');
      setCopiedEnv(true);
      window.setTimeout(() => setCopiedEnv(false), 1800);
    } catch {
      // ignore
    }
  };

  const zoneInfo = ZONE_DETAILS[selectedZone];

  const workshopStages = [
    {
      num: '0',
      name: 'คุยอิสระ',
      tag: 'เริ่มต้น / ปรึกษาทั่วไป',
      color: 'border-slate-700 bg-slate-800/60 text-slate-200',
      activeRing: 'border-slate-400 bg-slate-800',
      when: 'ยังไม่แน่ใจทิศทาง อยากลองโยนโจทย์ถาม-ตอบแบบเป็นกันเองก่อน',
      output: 'คำตอบยืดหยุ่นตามคำถาม ไม่บังคับโครงสร้างแข็ง',
      combo: 'เปิดคู่กับโหมด "คุยอย่างเดียว" เพื่อระดมไอเดียไวๆ',
    },
    {
      num: '1',
      name: 'แตกไอเดีย',
      tag: 'Brainstorm ต่างขั้ว',
      color: 'border-sky-500/35 bg-sky-500/10 text-sky-200',
      activeRing: 'border-sky-400 bg-sky-500/20',
      when: 'อยากได้ 2–3 แนวทางที่ต่างกันจริงพร้อมข้อดี/ข้อเสียเทียบกัน',
      output: 'การ์ดโหวต Decision Card ให้สมาชิกโหวตและกดเลือกแนวทางได้',
      combo: 'กดปุ่ม "ปักหมุดเข้า Bible" หลังเลือกแนวทางที่ชนะ',
    },
    {
      num: '2',
      name: 'จับผิด',
      tag: 'Critique & Stress-Test',
      color: 'border-rose-500/35 bg-rose-500/10 text-rose-200',
      activeRing: 'border-rose-400 bg-rose-500/20',
      when: 'มีไอเดียแล้วแต่อยากหาช่องโหว่ Edge Case หรือจุดที่ผู้ใช้จะเบื่อ',
      output: 'Risk Matrix, จุดอ่อนเชิงระบบ และวิธีแก้แบบตรงไปตรงมา',
      combo: 'เปิดสกิล /red-team + กด Auto ถก 3 รอบ',
    },
    {
      num: '3',
      name: 'Blueprint',
      tag: 'วางโครงสเปก & แผนภาพ',
      color: 'border-violet-500/35 bg-violet-500/10 text-violet-200',
      activeRing: 'border-violet-400 bg-violet-500/20',
      when: 'ข้อสรุปนิ่งแล้ว ต้องการแปลงเป็นตารางสเปก Flowchart และสถาปัตยกรรม',
      output: 'เอกสารโครงสร้างละเอียด + แผนภาพ Mermaid สด + เสนอไฟล์',
      combo: 'เปิดสกิล /mermaid-diagram แล้วกดปุ่ม "สรุป Blueprint"',
    },
    {
      num: '4',
      name: 'ลงมือทำ',
      tag: 'Production ผลิตโค้ด/ไฟล์',
      color: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200',
      activeRing: 'border-emerald-400 bg-emerald-500/20',
      when: 'พร้อมเขียนโค้ด, JSON, HTML Prototype หรือ GDD ฉบับสมบูรณ์',
      output: 'ไฟล์พร้อมใช้หรือ Proposal Diff ใน Workbench ทันที',
      combo: 'เปิดโหมด "Auto คิดเอง" หรือ "แก้ไฟล์ทันที"',
    },
  ];

  const activeStage = workshopStages[selectedPhaseIdx];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="สมุดคู่มือ Studio Handbook"
    >
      <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-500/30 bg-sky-500/15 text-sky-400 shrink-0">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                Studio Command Guide
              </h2>
              <p className="text-[11.5px] text-slate-400 truncate">
                คู่มือแบบภาพกดโต้ตอบได้ · แตะส่วนที่สงสัยเพื่อดูวิธีใช้และเปิดใช้งานทันที
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดคู่มือ"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + Segmented Navigation */}
        <div className="border-b border-slate-800 bg-[#0B1120] px-3 sm:px-5 py-2.5 space-y-2 shrink-0">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาคำสำคัญ เช่น ไฟล์ใหญ่, Blueprint, Mermaid, /web-search, Vercel..."
              className="w-full rounded-lg border border-slate-800 bg-[#0F172A] pl-8 pr-8 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {matchedTopics.map((topic) => {
              const active = activeTab === topic.id;
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setActiveTab(topic.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                  }`}
                >
                  {topic.icon}
                  <span>{topic.label}</span>
                </button>
              );
            })}
            {matchedTopics.length === 0 && (
              <span className="text-xs text-slate-500 py-1 px-2">
                ไม่พบหัวข้อสำหรับ &ldquo;{search}&rdquo;
              </span>
            )}
          </div>
        </div>

        {/* Visual Interactive Canvas */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-5">
          {/* ================= TAB 1: INTERACTIVE VISUAL STUDIO MAP ================= */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-slate-100">
                  แตะเลือกโซนบนแผนผังเพื่อดูหน้าที่และปุ่มสำคัญ
                </h3>
                <span className="text-[11px] text-slate-400 font-mono">
                  Interactive Blueprint · 5 Zones
                </span>
              </div>

              {/* Miniature Interactive Studio Wireframe */}
              <div className="rounded-xl border border-slate-800 bg-[#080D1A] p-3 space-y-2.5">
                <div className="grid grid-cols-12 gap-2 min-h-[210px]">
                  {/* Zone 1: Sidebar */}
                  <button
                    type="button"
                    onClick={() => setSelectedZone('sidebar')}
                    className={`col-span-4 sm:col-span-3 rounded-lg border p-2.5 text-left flex flex-col justify-between transition-all ${
                      selectedZone === 'sidebar'
                        ? 'border-sky-400 bg-sky-500/15 ring-2 ring-sky-500/30'
                        : 'border-slate-800 bg-[#0D1424] hover:border-slate-600'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                        <Layers className="h-3 w-3 shrink-0" />
                        <span className="truncate">แถบซ้าย</span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2 w-4/5 rounded bg-slate-700/80" />
                        <div className="h-2 w-3/5 rounded bg-slate-800" />
                        <div className="h-2 w-5/6 rounded bg-slate-800" />
                      </div>
                    </div>
                    <div className="space-y-1 pt-2 border-t border-slate-800/80 text-[10px] text-slate-400">
                      <div className="truncate">ตลับ API · สถิติ</div>
                      <div className="truncate">Backup · PWA</div>
                    </div>
                  </button>

                  {/* Center Column: Header + Feed + Composer */}
                  <div className="col-span-8 sm:col-span-5 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedZone('header')}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-all ${
                        selectedZone === 'header'
                          ? 'border-violet-400 bg-violet-500/15 ring-2 ring-violet-500/30'
                          : 'border-slate-800 bg-[#0D1424] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold text-violet-300">
                        <span>แถบบนแชท</span>
                        <span className="font-mono text-[9.5px] text-slate-400">
                          Focus · ธีม · Bible
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedZone('chat')}
                      className={`flex-1 rounded-lg border p-2.5 text-left flex flex-col justify-between transition-all ${
                        selectedZone === 'chat'
                          ? 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-500/30'
                          : 'border-slate-800 bg-[#0F172A] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                        <MessageSquare className="h-3 w-3 shrink-0" />
                        <span>วงประชุมทีม AI</span>
                      </div>
                      <div className="space-y-1.5 my-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="h-3 w-3 rounded bg-sky-500/40 shrink-0" />
                          <div className="h-2.5 flex-1 rounded bg-slate-700/70" />
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="h-3 w-3 rounded bg-violet-500/40 shrink-0" />
                          <div className="h-2.5 w-3/4 rounded bg-slate-700/70" />
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        Markdown · Mermaid · Reply Quote
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedZone('composer')}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-all ${
                        selectedZone === 'composer'
                          ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-500/30'
                          : 'border-slate-800 bg-[#0D1424] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
                        <span>ช่องพิมพ์ &amp; คำสั่ง</span>
                        <span className="font-mono text-[9.5px] text-slate-400">
                          @ชื่อ · /สกิล · Auto ถก
                        </span>
                      </div>
                    </button>
                  </div>

                  {/* Zone 5: Artifact Workbench */}
                  <button
                    type="button"
                    onClick={() => setSelectedZone('workbench')}
                    className={`col-span-12 sm:col-span-4 rounded-lg border p-2.5 text-left flex flex-col justify-between transition-all ${
                      selectedZone === 'workbench'
                        ? 'border-cyan-400 bg-cyan-500/15 ring-2 ring-cyan-500/30'
                        : 'border-slate-800 bg-[#0D1424] hover:border-slate-600'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-cyan-300">
                        <span className="inline-flex items-center gap-1">
                          <FolderTree className="h-3 w-3" />
                          <span>Workbench</span>
                        </span>
                        <span className="font-mono text-[9.5px] text-slate-400">.zip</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-[10px] font-mono text-slate-400">
                        <div className="rounded bg-slate-900/90 px-1.5 py-1 truncate">
                          docs/gdd.md
                        </div>
                        <div className="rounded bg-slate-900/90 px-1.5 py-1 truncate">
                          src/loop.ts
                        </div>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-800/80 text-[10px] text-slate-400">
                      Preview สด · Diff · ไฟล์ใหญ่ 60fps
                    </div>
                  </button>
                </div>

                {/* Selected Zone Inspector Panel */}
                <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-3.5 space-y-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <div className={`text-sm font-semibold ${zoneInfo.color}`}>
                        {zoneInfo.title}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{zoneInfo.subtitle}</p>
                    </div>
                    {zoneInfo.action && onQuickAction && (
                      <button
                        type="button"
                        onClick={() => triggerAction(zoneInfo.action!.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
                      >
                        <span>{zoneInfo.action.label}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {zoneInfo.highlights.map((h) => (
                      <div
                        key={h.label}
                        className="rounded-lg border border-slate-800/90 bg-[#0B1120] p-2.5 space-y-0.5"
                      >
                        <div className="text-xs font-semibold text-slate-100">{h.label}</div>
                        <div className="text-[11.5px] text-slate-400 leading-snug">{h.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2: INTERACTIVE MODES & BUTTON MATRIX ================= */}
          {activeTab === 'modes' && (
            <div className="space-y-5">
              {/* Interactive 5-Stage Workshop Pipeline */}
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <h3 className="text-sm font-semibold text-slate-100">
                    1. เลือกเฟสการประชุม (Workshop Pipeline)
                  </h3>
                  <span className="text-[11px] text-slate-400">แตะแต่ละขั้นเพื่อดูวิธีใช้</span>
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {workshopStages.map((st, idx) => {
                    const active = selectedPhaseIdx === idx;
                    return (
                      <button
                        key={st.num}
                        type="button"
                        onClick={() => setSelectedPhaseIdx(idx)}
                        className={`rounded-lg border px-2 py-2 text-center transition-all ${
                          active ? `${st.activeRing} ring-1 ring-sky-400/50` : st.color
                        }`}
                      >
                        <div className="font-mono text-[10px] opacity-75">ขั้น {st.num}</div>
                        <div className="text-xs font-semibold truncate mt-0.5">{st.name}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <div className="text-[11px] text-slate-400">เปิดใช้ตอนไหน?</div>
                    <div className="text-xs text-slate-100 mt-1 leading-relaxed">
                      {activeStage.when}
                    </div>
                  </div>
                  <div className="sm:border-l sm:border-slate-800 sm:pl-3">
                    <div className="text-[11px] text-slate-400">สิ่งที่ทีม AI จะส่งกลับมา</div>
                    <div className="text-xs text-sky-200 mt-1 leading-relaxed">
                      {activeStage.output}
                    </div>
                  </div>
                  <div className="sm:border-l sm:border-slate-800 sm:pl-3">
                    <div className="text-[11px] text-slate-400">คอมโบแนะนำ</div>
                    <div className="text-xs text-emerald-300 mt-1 leading-relaxed">
                      {activeStage.combo}
                    </div>
                  </div>
                </div>
              </div>

              {/* Engine Comparison: XML Stream vs Deep Roundtable */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-semibold text-slate-100">
                  2. เครื่องยนต์ทีม: XML Stream vs Deep Roundtable
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-sky-500/35 bg-[#0B1120] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                        <Zap className="h-3.5 w-3.5" />
                        <span>XML Stream (ค่าเริ่มต้น)</span>
                      </span>
                      <span className="font-mono text-[11px] text-emerald-400">1 API Call</span>
                    </div>
                    <div className="space-y-1.5 text-[11.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">ความเร็ว</span>
                        <div className="flex items-center gap-1 w-28">
                          <div className="h-1.5 flex-1 rounded bg-sky-400" />
                          <div className="h-1.5 flex-1 rounded bg-sky-400" />
                          <div className="h-1.5 flex-1 rounded bg-sky-400" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">ประหยัดโควต้า</span>
                        <div className="flex items-center gap-1 w-28">
                          <div className="h-1.5 flex-1 rounded bg-emerald-400" />
                          <div className="h-1.5 flex-1 rounded bg-emerald-400" />
                          <div className="h-1.5 flex-1 rounded bg-emerald-400" />
                        </div>
                      </div>
                    </div>
                    <p className="text-[11.5px] text-slate-400 leading-snug">
                      เหมาะใช้ประจำวัน: ไหลสดเร็ว ทีมโต้เถียงสลับหลายคนในคอลเดียว
                    </p>
                  </div>

                  <div className="rounded-xl border border-amber-500/35 bg-[#0B1120] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                        <Users2 className="h-3.5 w-3.5" />
                        <span>Deep Roundtable</span>
                      </span>
                      <span className="font-mono text-[11px] text-amber-300">แยกคอลรายคน</span>
                    </div>
                    <div className="space-y-1.5 text-[11.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">ความลึก &amp; บุคลิก</span>
                        <div className="flex items-center gap-1 w-28">
                          <div className="h-1.5 flex-1 rounded bg-amber-400" />
                          <div className="h-1.5 flex-1 rounded bg-amber-400" />
                          <div className="h-1.5 flex-1 rounded bg-amber-400" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">สลับโมเดลรายตัวละคร</span>
                        <span className="font-mono text-[11px] text-emerald-300">รองรับ 100%</span>
                      </div>
                    </div>
                    <p className="text-[11.5px] text-slate-400 leading-snug">
                      เหมาะงานซับซ้อน: ให้ Architect ใช้ Pro และนักวิจารณ์ใช้ Flash คิดอิสระทีละคน
                    </p>
                  </div>
                </div>
              </div>

              {/* 3-State File Intent Visual Strip */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-100">
                  3. ตัวคุมการแตะไฟล์ (File Intent Director)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-3 space-y-1">
                    <div className="text-xs font-semibold text-emerald-300">Auto คิดเอง (แนะนำ)</div>
                    <div className="text-[11.5px] text-slate-300">
                      คุยปกติเมื่อยังระดมสมอง และขึ้นการ์ด Diff ให้กด Accept/Reject เมื่อพร้อมลงไฟล์
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-700 bg-[#0B1120] p-3 space-y-1">
                    <div className="text-xs font-semibold text-slate-200">คุยอย่างเดียว</div>
                    <div className="text-[11.5px] text-slate-400">
                      ล็อกไม่ให้ AI เสนอหรือแก้ไฟล์ใดๆ 100% เหมาะช่วงถกไอเดียล้วนๆ
                    </div>
                  </div>
                  <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 space-y-1">
                    <div className="text-xs font-semibold text-amber-300">แก้ไฟล์ทันที</div>
                    <div className="text-[11.5px] text-slate-300">
                      เขียนและ Patch ลง Workbench อัตโนมัติ (ย้อนเวอร์ชันได้เสมอ)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 3: LARGE FILE ARCHITECTURE DIAGRAM ================= */}
          {activeTab === 'large-files' && (
            <div className="space-y-4">
              {/* KPI Spec Strip */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
                  <div className="text-[11px] text-slate-400">พื้นที่เก็บในเครื่อง</div>
                  <div className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-emerald-300">
                    IndexedDB
                  </div>
                  <div className="text-[10.5px] text-slate-500">รองรับไฟล์หลักล้านตัวอักษร</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
                  <div className="text-[11px] text-slate-400">เข้า Large Mode เมื่อ</div>
                  <div className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-sky-300">
                    &gt;28K chars
                  </div>
                  <div className="text-[10.5px] text-slate-500">หรือ &gt;450 บรรทัดอัตโนมัติ</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3">
                  <div className="text-[11px] text-slate-400">ประหยัดโควต้าส่ง AI</div>
                  <div className="mt-0.5 text-base sm:text-lg font-bold font-mono tabular-nums text-amber-300">
                    ~85–95%
                  </div>
                  <div className="text-[10.5px] text-slate-500">ส่งแค่ Outline + ช่วงที่อ่าน</div>
                </div>
              </div>

              {/* 3-Step Visual Pipeline */}
              <div className="rounded-xl border border-slate-800 bg-[#080D1A] p-4 space-y-3">
                <div className="text-xs font-semibold text-slate-200">
                  เส้นทางจัดการไฟล์ยาวหลักล้านโดยไม่ค้างและไม่ติดโควต้า
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-sky-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Database className="h-3.5 w-3.5" />
                        <span>1. ลากเข้า Workbench</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">60fps</span>
                    </div>
                    <p className="text-[11.5px] text-slate-400 leading-snug">
                      บันทึกไฟล์ลง IndexedDB อัตโนมัติ และเปิด <span className="text-slate-200">Virtualized Editor</span> ค้นหา RegEx, Go-to-Line และเปิดสารบัญ Outline ได้ลื่นๆ
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-violet-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Cpu className="h-3.5 w-3.5" />
                        <span>2. ทีมอ่านแบบ 2-Pass</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">Smart Read</span>
                    </div>
                    <p className="text-[11.5px] text-slate-400 leading-snug">
                      ส่งเฉพาะสารบัญเลขบรรทัดให้ทีมก่อน ถ้าทีมต้องเจาะจุดไหนจะเรียก{' '}
                      <code className="text-sky-300">&lt;read_range&gt;</code> หรือ{' '}
                      <code className="text-sky-300">&lt;search_file&gt;</code> ดึงมาอ่านเอง
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-800 bg-[#0F172A] p-3 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                      <span className="inline-flex items-center gap-1.5">
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>3. ส่งออก AI Handoff</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">.md Pack</span>
                    </div>
                    <p className="text-[11.5px] text-slate-400 leading-snug">
                      เมื่อวางแผนเสร็จ กด Export เป็น <span className="text-slate-200">External AI Handoff Pack</span> พร้อมเลขบรรทัดเป๊ะๆ ไปวางให้ Cursor / Claude / Gemini ลงมือแก้จริง
                    </p>
                  </div>
                </div>

                {onQuickAction && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => triggerAction('export')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/25 transition-colors"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>เปิดหน้า Export &amp; AI Handoff Pack</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 4: VISUAL FEATURE PREVIEWS (SKILLS, MERMAID, REPLY, MINUTES) ================= */}
          {activeTab === 'skills' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Preview 1: Slash Skills + Live Search */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-100">
                      Skills (/slug) &amp; ค้นเว็บจริง
                    </span>
                    <Globe className="h-3.5 w-3.5 text-emerald-400" />
                  </div>
                  {/* Miniature UI Mock */}
                  <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-2.5 space-y-1.5 font-mono text-[11px]">
                    <div className="flex items-center justify-between rounded bg-sky-500/15 px-2 py-1 text-sky-200">
                      <span>/web-search</span>
                      <span className="text-[10px] text-emerald-300">Google Search จริง</span>
                    </div>
                    <div className="flex items-center justify-between px-2 py-0.5 text-slate-400">
                      <span>/red-team</span>
                      <span className="text-[10px]">จับผิดหาช่องโหว่</span>
                    </div>
                    <div className="flex items-center justify-between px-2 py-0.5 text-slate-400">
                      <span>/handoff-plan</span>
                      <span className="text-[10px]">เขียนแผนแก้ไฟล์ใหญ่</span>
                    </div>
                  </div>
                  <p className="text-[11.5px] text-slate-400 leading-snug">
                    พิมพ์ <code className="text-sky-300">/</code> ในช่องแชทเพื่อเปิดสกิล หรือสร้างสกิลส่วนตัวเพิ่มเองได้ไม่จำกัด
                  </p>
                </div>
                {onQuickAction && (
                  <button
                    type="button"
                    onClick={() => triggerAction('skills')}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-500/35 bg-sky-500/10 py-1.5 text-xs font-medium text-sky-200 hover:bg-sky-500/20 transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>เปิดคลัง Skills Library</span>
                  </button>
                )}
              </div>

              {/* Preview 2: Live Mermaid SVG */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-100">
                      แผนภาพ Mermaid สด (Live SVG)
                    </span>
                    <span className="font-mono text-[10.5px] text-sky-400">```mermaid</span>
                  </div>
                  {/* Miniature SVG Flowchart Preview */}
                  <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-3 flex items-center justify-center">
                    <svg viewBox="0 0 260 64" className="w-full max-w-[250px] h-14">
                      <rect x="4" y="18" width="66" height="28" rx="6" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
                      <text x="37" y="36" textAnchor="middle" fill="#e2e8f0" fontSize="10">ไอเดีย</text>
                      <path d="M70 32 L92 32" stroke="#64748b" strokeWidth="1.5" />
                      <polygon points="92,28 98,32 92,36" fill="#64748b" />
                      <rect x="98" y="18" width="68" height="28" rx="6" fill="#0f172a" stroke="#a78bfa" strokeWidth="1.5" />
                      <text x="132" y="36" textAnchor="middle" fill="#e2e8f0" fontSize="10">จับผิด</text>
                      <path d="M166 32 L188 32" stroke="#64748b" strokeWidth="1.5" />
                      <polygon points="188,28 194,32 188,36" fill="#64748b" />
                      <rect x="194" y="18" width="62" height="28" rx="6" fill="#0f172a" stroke="#34d399" strokeWidth="1.5" />
                      <text x="225" y="36" textAnchor="middle" fill="#e2e8f0" fontSize="10">Blueprint</text>
                    </svg>
                  </div>
                  <p className="text-[11.5px] text-slate-400 leading-snug">
                    วาด Flowchart, Sequence, ER, State Diagram สดในแชทและไฟล์ <code className="text-sky-300">.mmd</code> ซูมและโหลดเป็น SVG ได้
                  </p>
                </div>
              </div>

              {/* Preview 3: Reply & Highlight Quote */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">
                    Reply &amp; ครอบข้อความอ้างอิง
                  </span>
                  <Reply className="h-3.5 w-3.5 text-sky-400" />
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-2.5 space-y-1.5">
                  <div className="rounded bg-sky-500/15 px-2 py-1 text-[11px] text-sky-200">
                    อ้างอิง Lead Designer · &ldquo;ปรับระบบ Stamina ให้รีเจนเมื่อหลบสำเร็จ&rdquo;
                  </div>
                  <div className="text-[11px] text-slate-300 px-1">
                    ขอเจาะสูตรคำนวณท่อนนี้หน่อย ถ้าผู้เล่นหลบรัวๆ จะสมดุลไหม?
                  </div>
                </div>
                <p className="text-[11.5px] text-slate-400 leading-snug">
                  กดปุ่ม Reply ท้ายข้อความ หรือลากคลุมประโยคที่อยากโต้แย้ง แล้วคลิกที่การ์ดอ้างอิงเพื่อเด้งกลับไปดูต้นทางได้
                </p>
              </div>

              {/* Preview 4: Meeting Minutes */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">
                    Meeting Minutes (สรุปใน 1 คลิก)
                  </span>
                  <ClipboardList className="h-3.5 w-3.5 text-violet-400" />
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                  <div className="rounded bg-emerald-500/10 border border-emerald-500/25 px-2 py-1.5 text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3 shrink-0" />
                    <span>ข้อตกลงร่วม</span>
                  </div>
                  <div className="rounded bg-amber-500/10 border border-amber-500/25 px-2 py-1.5 text-amber-300 flex items-center gap-1">
                    <Scale className="h-3 w-3 shrink-0" />
                    <span>ประเด็นที่ยังค้าง</span>
                  </div>
                  <div className="rounded bg-rose-500/10 border border-rose-500/25 px-2 py-1.5 text-rose-300 flex items-center gap-1">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    <span>ความเสี่ยง</span>
                  </div>
                  <div className="rounded bg-sky-500/10 border border-sky-500/25 px-2 py-1.5 text-sky-300 flex items-center gap-1">
                    <ListTodo className="h-3 w-3 shrink-0" />
                    <span>Action Items</span>
                  </div>
                </div>
                <p className="text-[11.5px] text-slate-400 leading-snug">
                  กดปุ่ม <strong className="text-slate-200">...</strong> มุมขวาบนของห้องแชท เพื่อสรุปรายงานพร้อมปุ่ม Pin Bible ทีละข้อ
                </p>
              </div>
            </div>
          )}

          {/* ================= TAB 5: INTERACTIVE COOKBOOK CHECKLISTS ================= */}
          {activeTab === 'cookbook' && (
            <div className="space-y-3.5">
              {[
                {
                  id: 'recipe-1',
                  title: 'สูตรที่ 1 · ปั้นไอเดียเกม/แอปจากศูนย์จนได้ Blueprint ครบ',
                  steps: [
                    'เลือกเฟส "1. แตกไอเดีย" + โหมดไฟล์ "คุยอย่างเดียว" เพื่อรับ 2–3 แนวทางพร้อมการ์ดโหวต',
                    'กดเลือกแนวทางที่ชนะ แล้วปักหมุดเข้า Project Bible',
                    'สลับเป็นเฟส "2. จับผิด" + พิมพ์ /red-team + กด Auto ถก 3 รอบ',
                    'เปิด /mermaid-diagram แล้วกด "สรุป Blueprint" เพื่อได้เอกสาร GDD + Flowchart ลง Workbench',
                  ],
                },
                {
                  id: 'recipe-2',
                  title: 'สูตรที่ 2 · วางแผนรื้อ/แก้ไฟล์ใหญ่หลักล้านร่วมกับ AI Coding ภายนอก',
                  steps: [
                    'ลากไฟล์ใหญ่เข้า Workbench (เข้า Virtualized Large Mode อัตโนมัติ)',
                    'ใช้สารบัญ Outline หรือ Search หาช่วงโค้ด แล้วกด "ส่งช่วงนี้เข้าแชท"',
                    'พิมพ์ /handoff-plan ให้ทีมออกแบบแผนแก้ไขพร้อมระบุเลขบรรทัด',
                    'กดเมนู ... -> Export แชท -> คัดลอก "External AI Handoff Pack" ไปวางใน Cursor/Claude',
                  ],
                },
                {
                  id: 'recipe-3',
                  title: 'สูตรที่ 3 · สลับตลับ API + กันโควต้าเต็มอัตโนมัติ (Auto-Fallback)',
                  steps: [
                    'เปิดหน้า API Presets & Backend แล้วสร้างตลับแยก (เช่น ตลับ 1: Flash Lite, ตลับ 2: Proxy)',
                    'ตั้งตลับสำรองในช่อง Auto-Fallback เพื่อสลับอัตโนมัติเมื่อเจอ 429/503/Timeout',
                    'เช็กความเร็วและ Token เฉลี่ยแต่ละตลับในหน้า API Usage & Latency',
                  ],
                },
              ].map((recipe) => (
                <div
                  key={recipe.id}
                  className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs sm:text-sm font-semibold text-slate-100">
                      {recipe.title}
                    </h3>
                    <GitBranch className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                  </div>
                  <div className="space-y-1.5">
                    {recipe.steps.map((stepText, idx) => {
                      const key = `${recipe.id}-${idx}`;
                      const done = Boolean(checkedSteps[key]);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleCheck(key)}
                          className={`flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                            done
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200 line-through opacity-80'
                              : 'border-slate-800/80 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 items-center justify-center rounded border text-[10px] font-mono shrink-0 ${
                              done
                                ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                                : 'border-slate-600 text-slate-400'
                            }`}
                          >
                            {done ? <Check className="h-3 w-3" /> : idx + 1}
                          </span>
                          <span className="leading-relaxed">{stepText}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ================= TAB 6: PWA & VERCEL DEPLOY ================= */}
          {activeTab === 'deploy' && (
            <div className="space-y-4">
              {/* Install as PWA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-sky-300">
                    Android / Chrome / Edge (PWA)
                  </div>
                  <ol className="space-y-1.5 text-xs text-slate-300 list-decimal list-inside">
                    <li>เปิดแอปผ่านลิงก์ HTTPS (เช่นโดเมน Vercel ของคุณ)</li>
                    <li>กดปุ่ม &ldquo;ติดตั้งแอป (PWA)&rdquo; ที่แถบซ้าย หรือเมนูเบราว์เซอร์</li>
                    <li>เปิดใช้งานแบบเต็มจอเหมือนแอป Native ได้เลย</li>
                  </ol>
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-violet-300">
                    iPhone / iPad (Safari)
                  </div>
                  <ol className="space-y-1.5 text-xs text-slate-300 list-decimal list-inside">
                    <li>เปิดลิงก์เว็บด้วย Safari</li>
                    <li>แตะปุ่ม Share (กล่องมีลูกศรชี้ขึ้นด้านล่าง)</li>
                    <li>เลือก &ldquo;เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)&rdquo;</li>
                  </ol>
                </div>
              </div>

              {/* 4-Step Vercel Pipeline */}
              <div className="rounded-xl border border-slate-800 bg-[#080D1A] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-semibold text-slate-100">
                    Deploy ขึ้น GitHub + Vercel ฟรี (พร้อม Serverless API ในตัว)
                  </div>
                  <span className="font-mono text-[10.5px] text-emerald-400">
                    /api/gemini/* Ready
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {[
                    { n: '01', t: 'Push ขึ้น GitHub', d: 'อัปโหลดโค้ดโปรเจคเข้า Repo' },
                    { n: '02', t: 'Import ใน Vercel', d: 'vercel.com -> Add New Project' },
                    { n: '03', t: 'ตั้ง Env (เลือกได้)', d: 'ใส่ GEMINI_API_KEY หรือใส่เองในแอป' },
                    { n: '04', t: 'กด Deploy', d: 'ได้ลิงก์ HTTPS + ติดตั้ง PWA ทันที' },
                  ].map((s) => (
                    <div
                      key={s.n}
                      className="rounded-lg border border-slate-800 bg-[#0F172A] p-2.5 space-y-1"
                    >
                      <div className="font-mono text-[10.5px] text-sky-400">{s.n}</div>
                      <div className="font-semibold text-slate-100">{s.t}</div>
                      <div className="text-[11px] text-slate-400 leading-snug">{s.d}</div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-2">
                  <code className="text-[11px] font-mono text-sky-300 truncate">
                    GEMINI_API_KEY=your_gemini_api_key_here
                  </code>
                  <button
                    type="button"
                    onClick={copyEnvSnippet}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] text-slate-200 hover:text-sky-300 shrink-0"
                  >
                    {copiedEnv ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span>คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>คัดลอก</span>
                      </>
                    )}
                  </button>
                </div>

                {onQuickAction && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => triggerAction('backup')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                    >
                      <HardDrive className="h-3.5 w-3.5" />
                      <span>เปิด Backup ย้ายเครื่อง (AES-256)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerAction('usage')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-sky-300"
                    >
                      <span>ดูสถิติ API Usage</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
