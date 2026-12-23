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
  Terminal,
  Wand2,
  ShieldAlert,
  BellRing,
  Brain,
} from 'lucide-react';
import { APP_VERSION } from '../data/changelog';

interface HandbookModalProps {
  isOpen: boolean;
  initialTopic?: string;
  onClose: () => void;
  onQuickAction?: (
    action: 'skills' | 'api' | 'backup' | 'bible' | 'export' | 'usage' | 'bridge'
  ) => void;
}

type TopicId =
  | 'overview'
  | 'modes'
  | 'cli-bridge'
  | 'large-files'
  | 'skills'
  | 'cookbook'
  | 'deploy';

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
    keywords:
      'workshop phase brainstorm critique blueprint production xml stream roundtable auto-intent auto-debate mention direct stream thinking effort ย่อความจำ auto-compact bible conflict ชนกัน pipeline checkpoint builder สร้างสูตร ส่งไม้ต่อ handoff activity log sub-batch playtest วางข้างแชท ต่อเนียน',
  },
  {
    id: 'cli-bridge',
    label: 'เชื่อม CLI & Bridge',
    shortLabel: 'CLI Bridge',
    icon: <Terminal className="h-3.5 w-3.5" />,
    keywords:
      'cli termux มือถือ gemini pro claude max codex antigravity agy bridge local-bridge.mjs 8901 tailscale serve cloudflare tunnel sillytavern subscriptions direct stream timeout 60s',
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
    label: 'Skills & พรีวิว UI',
    shortLabel: 'Skills',
    icon: <Sparkles className="h-3.5 w-3.5" />,
    keywords:
      'skills slash web-search google search grounding mermaid svg diagram meeting minutes reply quote ui preview html react style inspector ปรับสไตล์ cross-chat diff เทียบ diff ข้ามแชท bible-curator เซ็ตสกิล ประจำแชท',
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
    label: 'PWA, แจ้งเตือน & Vercel',
    shortLabel: 'PWA',
    icon: <Smartphone className="h-3.5 w-3.5" />,
    keywords:
      'pwa install แอป มือถือ android ios safari vercel github deploy gemini_api_key backup notification แจ้งเตือน เสียงแยกเหตุการณ์ ราคา token cost 1m usage',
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
      { label: 'ตลับ API & ตั้งค่าสตูดิโอ', desc: 'ศูนย์ตั้งค่า 6 หมวด (ธีม, AI, เสียง, ไฟล์, ระบบ) + สลับตลับ API ด่วน' },
      { label: 'Update Log v3.3.0 & Backup', desc: 'เช็กประวัติอัปเดตแยก Phase + เช็กลิสต์วิธีเทส พร้อม Backup AES-256' },
    ],
    action: { label: 'เปิดตั้งค่าตลับ API', id: 'api' },
  },
  header: {
    title: 'แถบบนแชท · โฟกัสงาน & เฟสการประชุม',
    subtitle: 'แถบหัวแชทโล่งขึ้น ย้ายตั้งค่าทั้งหมดไปศูนย์ตั้งค่า 6 หมวด เหลือเฉพาะปุ่มทำงานหลัก',
    color: 'text-violet-300',
    highlights: [
      { label: 'Focus Mode', desc: 'กดย่อแถบเสริมทั้งหมดให้เหลือพื้นที่อ่านแชทโล่งเต็มตา' },
      { label: 'Project Bible & History', desc: 'ปักหมุดกฎเหล็กข้ามแชท และสลับประวัติแชทแบบ Branch Tree' },
      { label: 'เมนู ... เพิ่มเติม', desc: 'รวม Meeting Minutes, Export, คลังสกิล, ตั้งค่าสตูดิโอ และ Update Log' },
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
    title: 'แถบพิมพ์คำสั่ง · @Mention, /Skills, Auto-Debate & ภารกิจ Auto',
    subtitle: 'Enter ขึ้นบรรทัดใหม่ได้อิสระ · Ctrl+Enter หรือกดปุ่มส่งเพื่อส่ง',
    color: 'text-amber-300',
    highlights: [
      { label: 'พิมพ์ @ชื่อ / /สกิล', desc: 'เรียกสมาชิกเฉพาะคนหรือสกิล /web-search, /red-team, /mermaid-diagram' },
      { label: 'Auto ถก 2–5 รอบ', desc: 'ปล่อยทีมถกกันเองต่อเนื่อง พร้อมกดพักหรือพิมพ์แทรกกลางวง' },
      { label: 'ภารกิจ Auto (Pipeline)', desc: 'รันทีมหลายขั้นอัตโนมัติ (ออกแบบ -> สร้าง -> จับผิด -> ปรับแก้) พร้อมจุดพักอนุมัติ' },
    ],
    action: { label: 'เปิดคลัง Skills', id: 'skills' },
  },
  workbench: {
    title: 'แถบขวา · Artifact Workbench & ไฟล์แยกตามแชท',
    subtitle: 'แยกไฟล์เฉพาะแชทกับไฟล์กลางทีมชัดเจน พร้อมเลือกจุด UI และตรวจแก้ทีละท่อน',
    color: 'text-cyan-300',
    highlights: [
      { label: 'เฉพาะแชทนี้ vs กลางทีม', desc: 'ไฟล์ที่สร้าง/อัปโหลดผูกกับแชทปัจจุบันไม่ปนกัน และกดสลับแชร์ทีมหรือดึงจากแชทอื่นได้' },
      { label: 'พรีวิว & เลือกจุด UI', desc: 'คลิกจิ้มปุ่ม/การ์ดในพรีวิวสดเพื่อสั่ง AI แก้จุดนั้นตรงๆ โดยไม่ต้องก๊อปโค้ด' },
      { label: 'Diff ทีละท่อน & ไฟล์ใหญ่', desc: 'เลือกอนุมัติ/ย้อนกลับเฉพาะท่อนที่ต้องการ พร้อม Virtualized 60fps สำหรับไฟล์ใหญ่' },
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
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
    id: 'skills' | 'api' | 'backup' | 'bible' | 'export' | 'usage' | 'bridge'
  ) => {
    if (!onQuickAction) return;
    onClose();
    onQuickAction(id);
  };

  const toggleCheck = (key: string) => {
    setCheckedSteps((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const copyCommand = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const renderCopyCmd = (key: string, label: string, cmd: string, note?: string) => (
    <div className="rounded-lg border border-slate-800 bg-[#080D1A] p-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-200">{label}</span>
        <button
          type="button"
          onClick={() => copyCommand(key, cmd)}
          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10.5px] font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300 shrink-0 transition-colors"
        >
          {copiedKey === key ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-300">คัดลอกแล้ว</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>คัดลอก</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto rounded bg-[#050914] px-2.5 py-2 text-[11px] font-mono text-sky-300 whitespace-pre-wrap break-all">
        {cmd}
      </pre>
      {note && <p className="text-[10.5px] text-slate-400 leading-snug">{note}</p>}
    </div>
  );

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
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                  Studio Command Guide
                </h2>
                <span className="font-mono text-[11px] font-semibold text-sky-300 tabular-nums shrink-0">
                  {APP_VERSION}
                </span>
              </div>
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

              {/* Phase 1 Speed & Recovery Upgrades */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-100">
                  4. ตัวช่วยทะลุ Timeout 60 วิ, Thinking Box, ต่อข้อความเนียน &amp; ย่อความจำ
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-emerald-500/30 bg-[#0B1120] p-3 space-y-1">
                    <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5" />
                      <span>Direct Browser Stream (แก้ตัดจบที่ 60 วิ)</span>
                    </div>
                    <p className="text-[11.5px] text-slate-400 leading-snug">
                      เปิดสวิตช์นี้ในหน้า <strong className="text-slate-200">ตั้งค่า API</strong> เพื่อให้เบราว์เซอร์ยิงตรงไปที่ Proxy / Gemini / Termux localhost โดยไม่ติดเพดาน 60 วินาทีของ Vercel (ถ้าติด CORS จะสลับกลับผ่านเซิร์ฟเวอร์อัตโนมัติ)
                    </p>
                  </div>
                  <div className="rounded-xl border border-violet-500/30 bg-[#0B1120] p-3 space-y-1">
                    <div className="text-xs font-semibold text-violet-300 flex items-center gap-1.5">
                      <Brain className="h-3.5 w-3.5" />
                      <span>Thinking Effort &amp; กล่องความคิดเบื้องหลัง</span>
                    </div>
                    <p className="text-[11.5px] text-slate-400 leading-snug">
                      ปรับ <strong className="text-slate-200">Think: ปิด / ต่ำ / กลาง / สูง</strong> ได้ทันทีหน้าช่องแชท ช่วยลดเวลารอคำแรก (TTFT) จาก 50 วิเหลือไม่กี่วินาที และเปิดอ่านความคิดเบื้องหลังได้ทุกบับเบิล
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-500/30 bg-[#0B1120] p-3 space-y-1">
                    <div className="text-xs font-semibold text-amber-300">
                      ต่อเนียนเข้าบับเบิลเดิม (In-Place Continue)
                    </div>
                    <p className="text-[11.5px] text-slate-400 leading-snug">
                      หากข้อความโดนตัดกลางคัน กด <strong className="text-slate-200">ต่อเนียนเข้าบับเบิลเดิม</strong> ระบบจะต่อท้ายเข้าไปในบับเบิลเดิมทันทีพร้อมตัดคำซ้ำหัวท้ายให้เนียนเป็นชิ้นเดียว
                    </p>
                  </div>
                  <div className="rounded-xl border border-sky-500/30 bg-[#0B1120] p-3 space-y-1">
                    <div className="text-xs font-semibold text-sky-300">
                      ย่อความจำแชท (Smart Memory Compaction)
                    </div>
                    <p className="text-[11.5px] text-slate-400 leading-snug">
                      เมื่อแชทยาวเกิน 12 ข้อความ กด <strong className="text-slate-200">ย่อความจำแชท</strong> เพื่อบีบอัดประวัติเก่าเป็นสรุปสั้นๆ + เก็บ 8 เทิร์นล่าสุด ประหยัด Token และลด TTFT มหาศาล
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================= TAB 2.5: CLI BRIDGE & EXTERNAL SUBSCRIPTION BRIDGE ================= */}
          {activeTab === 'cli-bridge' && (
            <div className="space-y-4">
              {/* Hero Summary */}
              <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-sky-200">
                    <Terminal className="h-4 w-4 text-sky-400" />
                    <span>ใช้แพ็กเกจ Gemini Pro / Claude Pro/Max / Codex รวมในสตูดิโอนี้ (เลือกได้ 3 วิธี)</span>
                  </div>
                  {onQuickAction && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => triggerAction('bridge')}
                        className="inline-flex items-center gap-1 rounded-md bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400"
                      >
                        <Wand2 className="h-3 w-3" />
                        <span>เปิด 1-Click Bridge</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerAction('api')}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                      >
                        <Terminal className="h-3 w-3" />
                        <span>สร้างตลับ :8901</span>
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  คุณสามารถสลับใช้ได้ทุกวิธีในแอปเดียวโดย <strong className="text-white">ไม่ต้องแยกพอร์ต</strong>: (1) <strong>1-Click Bridge</strong> ปลอดภัย 100% ไม่ต้องลงโปรแกรม, (2) <strong>Standalone CLI Bridge บน Termux มือถือเพียวๆ</strong> (ไม่ต้องลง SillyTavern!) หรือ (3) <strong>SillyTavern-Subscriptions</strong> พอร์ต <code className="text-sky-300">8901</code> เดียวกัน + API ตลับเดิมใช้ควบคู่กันได้หมด
                </p>
              </div>

              {/* Method 1: Safe 1-Click Bridge */}
              <div className="rounded-xl border border-emerald-500/35 bg-[#0B1120] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-semibold text-emerald-300 flex items-center gap-1.5">
                    <Wand2 className="h-4 w-4" />
                    <span>วิธีที่ 1 (แนะนำ · ปลอดภัย 100%): 1-Click Gemini Pro &amp; Claude Bridge</span>
                  </h3>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                    ไม่ต้องลง Termux
                  </span>
                </div>
                <ol className="space-y-1 text-xs text-slate-300 list-decimal list-inside leading-relaxed">
                  <li>กดปุ่ม <strong className="text-sky-300">Bridge (Gemini/Claude)</strong> ตรงแถบเครื่องมือเหนือช่องพิมพ์แชท</li>
                  <li>เลือกแท็บ <strong>Gemini Pro Bridge</strong> หรือ <strong>Claude Pro/Max Bridge</strong> แล้วกด <strong>คัดลอกแพ็กคำสั่งทั้งหมด</strong></li>
                  <li>กดเปิดแอป/เว็บ Gemini หรือ Claude แล้ววางส่ง (เร็วมาก ไม่ติด 60 วิ ไม่เสียค่า API เพิ่ม)</li>
                  <li>คัดลอกคำตอบทั้งหมดกลับมาวางในช่อง Step 2 แล้วกด <strong>นำเข้าคำตอบเข้าห้องแชท</strong> — ระบบจะแยกบับเบิลตัวละคร, สร้างไฟล์ Workbench และอัปเดต Bible ให้อัตโนมัติ!</li>
                </ol>
              </div>

              {/* Method 2: Standalone CLI Bridge on Android Termux (NO SillyTavern needed!) */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-semibold text-sky-300 flex items-center gap-1.5">
                    <Terminal className="h-4 w-4" />
                    <span>วิธีที่ 2 (ออโต้ในมือถือเพียวๆ): รัน Standalone CLI Bridge บน Termux (พอร์ต 8901 เดียว)</span>
                  </h3>
                  <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                    ไม่ต้องลง SillyTavern
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-400 leading-relaxed">
                  แอปนี้แถมสคริปต์ <code className="text-sky-300">scripts/local-bridge.mjs</code> มาให้ใน Repo แล้ว ทำหน้าที่เป็นสะพานพอร์ตเดียว (<code className="text-sky-300">8901</code>) แยกเส้นทางตามชื่อโมเดลอัตโนมัติ: <code className="text-amber-300">claude-*</code> → Claude CLI · <code className="text-emerald-300">gpt-*/codex-*</code> → Codex CLI · <code className="text-sky-300">gemini-*</code> → Gemini CLI / Antigravity
                </p>

                <div className="space-y-2">
                  {renderCopyCmd(
                    'termux-1',
                    'ขั้นที่ 1 · เตรียม Termux (ดาวน์โหลด Termux จาก F-Droid ไม่ใช่ Play Store)',
                    'pkg update -y && pkg upgrade -y && pkg install -y nodejs-lts git curl',
                    'รันครั้งเดียวตอนเริ่มต้นเพื่อลง Node.js 18+ และ Git บนมือถือ'
                  )}

                  {renderCopyCmd(
                    'termux-2',
                    'ขั้นที่ 2 · ติดตั้ง CLI ของค่ายที่คุณมีแพ็กเกจ (Claude / Codex / Antigravity)',
                    'npm install -g @anthropic-ai/claude-code @openai/codex',
                    'ติดตั้งเสร็จแล้วพิมพ์ claude หรือ codex เพื่อล็อกอิน 1 ครั้ง — ⚠️ หมายเหตุสำคัญสำหรับ Gemini Pro: Google ยกเลิกการล็อกอินบัญชีส่วนตัวบน @google/gemini-cli รุ่นเก่าแล้วและย้ายไปใช้ Antigravity CLI (agy) แทน (PC/Mac/Linux: curl -fsSL https://antigravity.google/cli/install.sh | bash · ส่วนบนมือถือ Android แนะนำใช้ "วิธีที่ 1: 1-Click Gemini Pro Bridge" ที่ปลอดภัยและเร็วกว่า)'
                  )}

                  {renderCopyCmd(
                    'termux-3',
                    'ขั้นที่ 3 · ดึงสคริปต์ local-bridge.mjs จาก GitHub Repo ของคุณแล้วรันพอร์ต 8901',
                    'git clone https://github.com/<USERNAME>/<YOUR-REPO>.git studio-bridge && cd studio-bridge && node scripts/local-bridge.mjs',
                    'เปลี่ยน <USERNAME>/<YOUR-REPO> เป็น Repo ของคุณ (หากเคย clone แล้วให้พิมพ์แค่ cd studio-bridge && git pull && node scripts/local-bridge.mjs)'
                  )}

                  {renderCopyCmd(
                    'termux-4a',
                    'ขั้นที่ 4A · มือถือเครื่องเดียวกัน (ง่ายสุด · ไม่ต้องลง Tailscale/Tunnel)',
                    'http://127.0.0.1:8901/v1',
                    'เปิด node scripts/local-bridge.mjs ค้างไว้ใน Termux แล้วนำ URL นี้ไปใส่ใน API Presets พร้อมเปิด Direct Browser Stream = ON (Chrome บน Android อนุญาตให้เว็บ HTTPS ยิงเข้า 127.0.0.1 ตรงๆ ได้เลย!)'
                  )}

                  {renderCopyCmd(
                    'termux-4b',
                    'ขั้นที่ 4B · ถ้าอยากได้ลิงก์ HTTPS บน Termux มือถือ (ใช้ Cloudflare Tunnel แทน Tailscale)',
                    'pkg install -y cloudflared && cloudflared tunnel --url http://127.0.0.1:8901',
                    'ปัดขอบซ้าย Termux → กด New Session แล้วรันคำสั่งนี้ (ถ้าขึ้น 429 Too Many Requests ให้รัน termux-change-repo เลือก Mirror ใหม่ เช่น grimler.se หรือ mirrors.bfsu.edu.cn ก่อน แล้วค่อยรันซ้ำ)'
                  )}

                  {renderCopyCmd(
                    'termux-4b2',
                    'ขั้นที่ 4B-ทางลัด · สร้างลิงก์ HTTPS ทันทีโดยไม่ต้องลง cloudflared (SSH Tunnel)',
                    'ssh -R 80:127.0.0.1:8901 nokey@localhost.run',
                    'ถ้ามี ssh อยู่แล้วจะได้ลิงก์ https://xxxx.lhr.life ทันที (นำมาเติม /v1 ต่อท้ายใส่ใน Proxy Base URL)'
                  )}

                  {renderCopyCmd(
                    'termux-4c',
                    'ขั้นที่ 4C · เฉพาะรันบน PC / Mac / Linux ที่มี Tailscale CLI',
                    'tailscale serve --bg http://127.0.0.1:8901',
                    'ใช้ได้เฉพาะบนคอมพิวเตอร์ที่ติดตั้ง Tailscale CLI (ไม่ได้ใช้ใน Termux มือถือ) จะได้ลิงก์ HTTPS ถาวร https://ชื่อเครื่อง.tailxxxx.ts.net/v1'
                  )}
                </div>

                <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-2.5 text-[11.5px] text-sky-100 space-y-1">
                  <div className="font-semibold">ขั้นที่ 5 · ตั้งค่าในสตูดิโอนี้ (แค่ 10 วินาที):</div>
                  <div>
                    1) เปิด <strong>API Presets &amp; Backend</strong> → กดปุ่มสีเขียว <strong className="text-emerald-300">+ CLI Bridge (:8901)</strong><br />
                    2) วาง Base URL (เช่น <code className="text-sky-300">http://127.0.0.1:8901/v1</code> หรือลิงก์ Tailscale/Cloudflare + <code className="text-sky-300">/v1</code>)<br />
                    3) ตรวจให้แน่ใจว่าติ๊กถูก <strong>Direct Browser Stream</strong> ไว้ แล้วกด <strong>Sync Models → บันทึก &amp; ใช้งาน</strong>!
                  </div>
                </div>
              </div>

              {/* Method 3: SillyTavern-Subscriptions */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <h3 className="text-xs sm:text-sm font-semibold text-violet-300">
                  วิธีที่ 3 · หากคุณใช้ SillyTavern-Subscriptions อยู่แล้ว
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  สามารถชี้ตลับ API มาที่พอร์ตเดียวกัน (<code className="text-violet-300">http://127.0.0.1:8901/v1</code> หรือผ่าน Tailscale Serve) ด้วยโหมด <strong>OpenAI-Compatible Proxy + Direct Browser Stream</strong> ได้ทันทีเช่นกัน (ควรปิด local-bridge.mjs ก่อนถ้าจะรัน SillyTavern บนพอร์ต 8901 เพื่อไม่ให้ชนกัน หรือเปลี่ยนพอร์ตด้วย <code className="text-sky-300">PORT=8902 node scripts/local-bridge.mjs</code>)
                </p>
              </div>

              {/* Honest Risk / ToS Warning */}
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1 text-[11.5px] text-amber-100/90 leading-relaxed">
                  <div className="font-semibold text-amber-200">
                    ข้อควรรู้เรื่องข้อตกลงการใช้งาน (ToS) &amp; ความปลอดภัยบัญชี
                  </div>
                  <p>
                    • <strong>วิธีที่ 1 (1-Click Bridge)</strong> และ <strong>Official API Key ปกติ</strong> ปลอดภัย 100% ตามนโยบายผู้ให้บริการทุกค่าย<br />
                    • <strong>วิธีที่ 2 &amp; 3 (CLI Bridge / Antigravity / OAuth Reverse Proxy)</strong> เป็นการดึงสิทธิ์บัญชีรายเดือนมาใช้งานผ่าน Local Bridge — ควรใช้เฉพาะส่วนตัวบนเครื่องตัวเอง (อย่าเปิด Tunnel สาธารณะทิ้งไว้) และควรตระหนักว่าผู้ให้บริการบางรายอาจจำกัดการใช้งานอัตโนมัติหนักๆ หรือปรับเงื่อนไขบัญชีได้
                  </p>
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

              {/* Preview 5: Per-Chat Saved Skill Sets & Auto-Bible Curator */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">
                    เซ็ตสกิลจำแยกตามแชท &amp; /bible-curator
                  </span>
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                </div>
                <p className="text-[11.5px] text-slate-400 leading-snug">
                  แต่ละห้องแชทจะ <strong className="text-slate-200">จำสกิลที่เปิดไว้แยกจากกันอัตโนมัติ</strong> และกดปุ่ม <strong className="text-violet-300">เซฟเซ็ตสกิล</strong> เพื่อบันทึกชุดสกิลโปรดไว้กดสลับใน 1 คลิก ส่วน <code className="text-sky-300">/bible-curator</code> ช่วยสรุปและอัปเดต Project Bible ให้อัตโนมัติ!
                </p>
              </div>

              {/* Preview 6: Live UI Preview Studio + Visual Element Picker */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">
                    พรีวิวโค้ด UI สด + เลือกจุด UI (Visual Picker)
                  </span>
                  <FileCode2 className="h-3.5 w-3.5 text-cyan-400" />
                </div>
                <p className="text-[11.5px] text-slate-400 leading-snug">
                  เปิด <strong className="text-sky-300">พรีวิว UI</strong> แล้วกดปุ่ม <strong className="text-cyan-300">เลือกจุด UI</strong> เพื่อคลิกจิ้มปุ่ม/การ์ด/หัวข้อบนจอ ระบบจะดึง Selector + เลขบรรทัดพร้อมช่องพิมพ์คำสั่ง <strong className="text-emerald-300">สั่งแก้จุดนี้</strong> ให้ทีมแก้ตรงจุดทันที
                </p>
              </div>

              {/* Preview 7: Per-Chat Scoped Files vs Shared Team Files */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">
                    แยกไฟล์เฉพาะแชท vs ไฟล์กลางทีม
                  </span>
                  <FolderTree className="h-3.5 w-3.5 text-sky-400" />
                </div>
                <p className="text-[11.5px] text-slate-400 leading-snug">
                  ใช้ทีมเดิมคุยหลายแชทได้โดยไฟล์ไม่ปนกัน! ไฟล์ใหม่จะถูกผูกเป็น <strong className="text-sky-300">เฉพาะแชทนี้</strong> แยกหมวดกับ <strong className="text-amber-300">ไฟล์กลางทีม</strong> กดสลับขอบเขตได้ใน 1 คลิก และเปิดดู/ดึงไฟล์จาก <strong className="text-slate-200">แชทอื่นในทีม</strong> ได้จากสารบัญไฟล์
                </p>
              </div>

              {/* Preview 8: Hunk-by-Hunk Diff & Autonomous Mission Pipeline */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">
                    ตรวจแก้ทีละท่อน + พรีวิว UI ก่อนรับ Patch &amp; ภารกิจ Auto
                  </span>
                  <GitBranch className="h-3.5 w-3.5 text-emerald-400" />
                </div>
                <p className="text-[11.5px] text-slate-400 leading-snug">
                  เลือก <strong className="text-emerald-300">ทีละท่อน</strong> และกด <strong className="text-emerald-300">พรีวิว UI ก่อนรับ</strong> (เทียบก่อน/หลังสด) ในการ์ดข้อเสนอแก้ไฟล์ได้ทันที พร้อมตัวจับ <strong className="text-rose-300">Runtime Error → ส่งให้ทีมแก้อัตโนมัติ</strong> ในหน้าพรีวิว
                </p>
              </div>

              {/* Preview 9: Playtest Simulator Sandbox & Voice Director Mode */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">
                    Playtest Sandbox &amp; Voice Director (สั่งด้วยเสียง / ฟัง Podcast)
                  </span>
                  <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                </div>
                <p className="text-[11.5px] text-slate-400 leading-snug">
                  กดปุ่ม <strong className="text-emerald-300">Playtest</strong> เพื่อจำลองลองเล่นการ์ด SillyTavern/กฎเกม/นิยายสด ติดแท็กจุดที่หลุดบทแล้วส่งให้ทีมแก้ทันที หรือกด <strong className="text-emerald-300">ไมค์</strong> พูดภาษาไทยสั่งงานและเปิด <strong className="text-violet-300">ฟัง Podcast</strong> ให้ทีมอ่านออกเสียงแยกโทนแต่ละตัวละคร
                </p>
              </div>

              {/* Preview 10: Activity Timeline, Handoff, Custom Pipeline, Cross-Chat Diff & Style Inspector */}
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-100">
                    Activity Timeline + ส่งไม้ต่อ, Custom Pipeline, เทียบ Diff ข้ามแชท &amp; Style Inspector
                  </span>
                  <Layers className="h-3.5 w-3.5 text-sky-400" />
                </div>
                <p className="text-[11.5px] text-slate-400 leading-snug">
                  ดูแถบ <strong className="text-sky-300">อ่าน/แก้ไฟล์ X ไฟล์ &gt;</strong> แบบพับกางได้พร้อมการ์ด <strong className="text-amber-300">ส่งไม้ต่อให้คนถัดไป</strong>, สร้างสูตร <strong className="text-violet-300">ภารกิจ Auto</strong> เองพร้อมกำหนดคนนำ/สกิลประจำขั้น, กด <strong className="text-emerald-300">เทียบ Diff</strong> จากหมวดแชทอื่นในทีม และกด <strong className="text-sky-300">ปรับสไตล์</strong> สดๆ บน Element ที่จิ้มเลือกใน UI Preview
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
                {
                  id: 'recipe-4',
                  title: 'สูตรที่ 4 · รันภารกิจ Auto + จิ้มแก้ UI สด + พรีวิว Patch ก่อนอนุมัติ',
                  steps: [
                    'กดปุ่ม "ภารกิจ Auto" เลือกสูตร UI Craft หรือ Build & Polish พร้อมเปิด "หยุดรออนุมัติทีละขั้น"',
                    'เปิด "พรีวิว UI" -> ถ้ามีบั๊กกด "ส่ง Error ให้ทีมแก้อัตโนมัติ" หรือกด "เลือกจุด UI" จิ้มส่วนที่อยากปรับ',
                    'ในการ์ด Proposal กด "พรีวิว UI ก่อนรับ" เทียบก่อน/หลัง หรือเลือก "ทีละท่อน" แล้วกด Accept เฉพาะส่วนที่ใช่',
                  ],
                },
                {
                  id: 'recipe-5',
                  title: 'สูตรที่ 5 · ทดสอบการ์ด SillyTavern / กฎเกมสดใน Playtest แล้วให้ทีมปรับจูน',
                  steps: [
                    'กดปุ่ม "Playtest" เหนือช่องแชท -> เลือกไฟล์ JSON การ์ดหรือกดดึงการ์ด JSON อัตโนมัติ + ติ๊ก Project Bible',
                    'ลองพิมพ์เล่น 2–4 เทิร์น แล้วกดติดแท็ก "หลุดบท/OOC" หรือ "กฎไม่ทำงาน" บนเทิร์นที่มีปัญหา',
                    'พิมพ์โน้ตสั้นๆ แล้วกด "ส่งผลให้ทีมแก้สด" เพื่อส่งบันทึกการเล่นกลับเข้าห้องประชุมให้ทีมปรับแก้ไฟล์ทันที',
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

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <BellRing className="h-3.5 w-3.5" />
                    <span>ตั้งค่าการแจ้งเตือนให้เด้งชัวร์บน Android Chrome / PWA</span>
                  </div>
                  <ol className="space-y-1 text-[11.5px] text-slate-300 list-decimal list-inside leading-relaxed">
                    <li>เปิด <strong>ตั้งค่าสตูดิโอ (ไอคอนสไลเดอร์) → แจ้งเตือน &amp; เสียง</strong> แล้วกด <strong>ทดสอบแจ้งเตือน + เสียง</strong></li>
                    <li>หาก Chrome ถามสิทธิ์ ให้กด <strong>อนุญาต (Allow)</strong> (ถ้าเคยเผลอกดบล็อก ให้กดไอคอนกุญแจ/ตั้งค่าข้าง URL → สิทธิ์ → การแจ้งเตือน → อนุญาต)</li>
                    <li>แนะนำติดตั้งเป็น PWA และตั้งค่าแบตเตอรี่ของ Chrome/แอปเป็น &ldquo;ไม่จำกัด&rdquo; เพื่อไม่ให้ระบบพักการทำงานตอนสลับไปแอปอื่น</li>
                  </ol>
                </div>

                {renderCopyCmd(
                  'vercel-env',
                  'Environment Variable บน Vercel (ใส่หรือไม่ใส่ก็ได้)',
                  'GEMINI_API_KEY=your_gemini_api_key_here'
                )}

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
