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
} from 'lucide-react';

interface HandbookModalProps {
  isOpen: boolean;
  initialTopic?: string;
  onClose: () => void;
}

interface HandbookSection {
  id: string;
  title: string;
  icon: React.ReactNode;
  cards: Array<{ heading: string; badge?: string; body: string }>;
}

const SECTIONS: HandbookSection[] = [
  {
    id: 'overview',
    title: 'แผนที่หน้าจอ',
    icon: <Map className="h-4 w-4 text-sky-400" />,
    cards: [
      {
        heading: '1. แถบซ้าย (Sidebar)',
        badge: 'ทีม & ระบบ',
        body: 'ใช้สลับทีมผู้เชี่ยวชาญ (Team Presets), สร้าง/แก้ไขตัวละคร, สลับตลับ API Presets แบบด่วน, ดูสถิติความเร็ว API, สำรองข้อมูลย้ายเครื่อง และกดติดตั้งเป็นแอปบนมือถือ/คอม (PWA)',
      },
      {
        heading: '2. ตรงกลาง (Group Chat Studio)',
        badge: 'ห้องประชุมทีม',
        body: 'ห้องระดมสมองของทีม AI ที่คุยโต้ตอบกันเป็น Markdown เต็มรูปแบบ มี Focus Mode ให้กดซ่อนแถบเสริมเมื่ออยากอ่านแชทโล่งๆ, ลากคลุมข้อความเพื่อ Reply อ้างอิงเฉพาะท่อนได้, พิมพ์ @ชื่อสมาชิก และ /ชื่อสกิล ได้ทันที',
      },
      {
        heading: '3. แถบขวา (Artifact Workbench)',
        badge: 'คลังไฟล์ & โค้ด',
        body: 'พื้นที่เก็บเอกสาร GDD, โค้ด, JSON, แผนภาพ .mmd พร้อม Virtual Folder Tree (docs/, src/, data/), ลากไฟล์จากคอมมาวางได้เลย, Preview สด, Diff เปรียบเทียบเวอร์ชัน, และดาวน์โหลดทั้งโปรเจคเป็น .zip',
      },
    ],
  },
  {
    id: 'modes',
    title: 'ปุ่ม & โหมด (เปิดตอนไหน?)',
    icon: <Sliders className="h-4 w-4 text-violet-400" />,
    cards: [
      {
        heading: 'Workshop Phases: คุยอิสระ / แตกไอเดีย / จับผิด / Blueprint / ลงมือทำ',
        badge: 'แถบด้านบนแชท',
        body: '• คุยอิสระ: ปรึกษาทั่วไปยืดหยุ่น\n• 1. แตกไอเดีย: ให้ทีมคิดต่างขั้วหลายแนวทางพร้อมการ์ดโหวต <decision>\n• 2. จับผิด (Critique): บังคับทีมสวมบทนักวิจารณ์หาช่องโหว่และ Edge Case\n• 3. Blueprint: สังเคราะห์ข้อสรุปเป็นโครงสร้าง ตารางสเปก และแผนภาพ Mermaid\n• 4. ลงมือทำ: โฟกัสผลิตโค้ด/เอกสารฉบับเต็มลง Workbench',
      },
      {
        heading: 'XML Stream vs Deep Roundtable',
        badge: 'เครื่องยนต์ทีม',
        body: '• XML Stream (ค่าเริ่มต้น): เร็ว ประหยัด ยิง 1 คอลแต่ทีมคุยโต้เถียงสลับไปมาได้หลายจังหวะ\n• Deep Roundtable: เรียก AI ผลัดกันคิดทีละคนจริงๆ ใช้โมเดลและค่า Temperature แยกตามตัวละครได้ (เช่น ให้ Architect ใช้ Pro และนักวิจารณ์ใช้ Flash)',
      },
      {
        heading: 'Auto คิดเอง / คุยอย่างเดียว / แก้ไฟล์ทันที',
        badge: 'File Intent Director',
        body: '• Auto คิดเอง (แนะนำ): AI ประเมินเองว่าตอนไหนควรคุยเฉยๆ ตอนไหนควรขึ้นการ์ด Proposal Diff ให้คุณกด Accept/Reject\n• คุยอย่างเดียว: ปิดการสร้างหรือเสนอไฟล์ 100% เหมาะตอนระดมสมองล้วนๆ\n• แก้ไฟล์ทันที: เขียน/Patch ลง Workbench ทันที',
      },
      {
        heading: '@Mention, เรียกตัวละครเดี่ยว และ Auto-Debate (2–5 รอบ)',
        badge: 'ควบคุมวงสนทนา',
        body: '• พิมพ์ @ชื่อสมาชิก ในช่องแชท หรือกดปุ่ม @ ข้างชื่อสมาชิกเพื่อเรียกคนนั้นออกมาวิเคราะห์เดี่ยวๆ\n• ปุ่ม Auto ถก (2–5 รอบ): ปล่อยให้ทีมถกเถียงเจาะลึกกันเองอัตโนมัติ โดยคุณกด พัก หรือพิมพ์แทรกกลางวงได้ตลอดเวลา\n• กด Enter เพื่อขึ้นบรรทัดใหม่ได้อิสระ และใช้ Ctrl+Enter หรือปุ่มส่งเพื่อส่งข้อความ',
      },
    ],
  },
  {
    id: 'large-files',
    title: 'จัดการไฟล์ใหญ่หลักล้าน',
    icon: <FileCode2 className="h-4 w-4 text-emerald-400" />,
    cards: [
      {
        heading: 'เก็บใน IndexedDB (ไม่ติดลิมิต 5MB)',
        badge: 'อัตโนมัติ',
        body: 'ไฟล์ทั้งหมดใน Workbench ถูกเก็บลงฐานข้อมูล IndexedDB ในเครื่องอัตโนมัติ ทำให้คุณอัปโหลดหรือลากไฟล์ยาวหลายแสนถึงหลักล้านตัวอักษรเข้ามาเก็บได้โดยไม่ค้างหรือพังจากโควต้า localStorage',
      },
      {
        heading: 'Smart Outline Mode + 2-Pass Agentic Read',
        badge: 'ประหยัด Token',
        body: 'เมื่อไฟล์มีขนาดใหญ่ (>28,000 ตัวอักษร หรือ >450 บรรทัด) ระบบจะไม่ยัดทั้งไฟล์ใส่ Prompt ให้เปลืองโควต้า แต่จะสกัดสารบัญโครงสร้าง (Outline) + ตัวอย่างต้นไฟล์ส่งไปก่อน หากทีม AI ต้องอ่านโค้ดช่วงไหนเพิ่ม ทีมจะส่งคำสั่ง <read_range> หรือ <search_file> เพื่อดึงเฉพาะช่วงนั้นมาอ่านอัตโนมัติ!',
      },
      {
        heading: 'Virtualized Large-File Editor & AI Handoff Pack',
        badge: 'ทำงานจริงร่วมกับ AI ภายนอก',
        body: 'ใน Workbench ไฟล์ใหญ่จะสลับเข้า Large Mode อัตโนมัติ (ค้นหาด้วย RegEx, Go-to-Line, แก้เฉพาะ Chunk, และส่งช่วง L_start–L_end เข้าแชท) จากนั้นเมื่อวางแผนเสร็จ กด Export แชท -> External AI Handoff Pack (.md) เพื่อเอาแผนแก้ไขพร้อมเลขบรรทัดเป๊ะๆ ไปวางให้ Cursor / Claude Code / Gemini App ลงมือแก้ไฟล์จริงได้เลย!',
      },
    ],
  },
  {
    id: 'skills',
    title: 'Skills, Mermaid & Minutes',
    icon: <Sparkles className="h-4 w-4 text-amber-400" />,
    cards: [
      {
        heading: 'Studio Skills (/skills) & Google Search จริง',
        badge: 'พิมพ์ / ในแชท',
        body: 'พิมพ์ / ในช่องแชทเพื่อเปิดสกิลเฉพาะทางได้ทันที เช่น /web-search (เปิด Google Search Grounding จริงบน Gemini พร้อมลิงก์แหล่งอ้างอิง), /red-team (จับผิด), /balance-math (คำนวณตัวเลข), /mermaid-diagram (บังคับวาดแผนภาพ), /handoff-plan (เขียนแผนแก้ไฟล์ใหญ่) และคุณยังสร้างสกิลส่วนตัวเพิ่มเองได้ไม่จำกัด',
      },
      {
        heading: 'แผนภาพ Mermaid สด (Live SVG)',
        badge: 'Chat & Workbench',
        body: 'ทุกครั้งที่ทีม AI ส่งบล็อก ```mermaid หรือคุณเปิดไฟล์ .mmd ใน Workbench ระบบจะเรนเดอร์เป็นภาพแผนภาพ SVG สดทันที ซูมเข้า-ออก สลับดูโค้ด และดาวน์โหลดเป็นไฟล์ .svg ได้ใน 1 คลิก',
      },
      {
        heading: 'Meeting Minutes (1 คลิกสรุปการประชุม)',
        badge: 'เมนู ... มุมขวาบน',
        body: 'เปลี่ยนวงถกเถียงยาวๆ ให้กลายเป็นรายงานสรุป 4 หมวด: ข้อตกลงร่วม / ข้อขัดแย้งที่ยังค้าง / ความเสี่ยง / Action Items พร้อมปุ่ม Pin Bible ทีละข้อเพื่อจำข้ามแชท และ Export .md',
      },
    ],
  },
  {
    id: 'cookbook',
    title: 'สูตรใช้งาน (Cookbook)',
    icon: <ChefHat className="h-4 w-4 text-rose-400" />,
    cards: [
      {
        heading: 'สูตรที่ 1: ออกแบบเกม / ฟีเจอร์ใหม่จากศูนย์จนได้ Blueprint',
        body: '1. เปิดเฟส "1. แตกไอเดีย" + โหมดไฟล์ "คุยอย่างเดียว" เพื่อให้ทีมเสนอ 2–3 แนวทางพร้อมการ์ดโหวต\n2. เลือกแนวทางที่ชอบแล้วกดปักหมุดเข้า Project Bible\n3. สลับเป็นเฟส "2. จับผิด" + เปิดสกิล /red-team + กด Auto ถก 3 รอบ\n4. ปิดท้ายด้วยกดปุ่ม "สรุป Blueprint" + สกิล /mermaid-diagram เพื่อสร้างไฟล์ GDD และ Flowchart ลง Workbench',
      },
      {
        heading: 'สูตรที่ 2: วางแผนรื้อ/แก้ไฟล์โค้ดขนาดใหญ่ (100K–1M chars)',
        body: '1. ลากไฟล์ใหญ่เข้า Workbench (เปิด Large Mode อัตโนมัติ)\n2. ใช้ Search/Outline หาจุดที่สงสัย แล้วกด "ส่งช่วงนี้เข้าแชท"\n3. เปิดสกิล /handoff-plan ให้ทีมช่วยกันวางแผนแก้แบบระบุเลขบรรทัด\n4. กดเมนู ... -> Export แชท -> กด "คัดลอก AI Handoff Pack" ไปวางใน AI Coding Tool ภายนอก',
      },
      {
        heading: 'สูตรที่ 3: สลับตลับ API + กันโควต้าเต็มด้วย Auto-Fallback',
        body: 'เข้าไปที่ API & Backend Settings ด้านซ้ายล่าง -> กด "เพิ่มตลับใหม่" เพื่อแยกตลับ (เช่น ตลับ 1: Flash Lite ฟรี, ตลับ 2: Pro, ตลับ 3: OpenAI Proxy) -> ตั้ง Auto-Fallback ให้สลับไปตลับสำรองอัตโนมัติเมื่อเจอ 429/Timeout',
      },
    ],
  },
  {
    id: 'deploy',
    title: 'ติดตั้งแอป PWA & Vercel',
    icon: <Smartphone className="h-4 w-4 text-cyan-400" />,
    cards: [
      {
        heading: 'ติดตั้งเป็นแอปบนมือถือและคอม (PWA)',
        badge: 'ใช้งานเต็มจอ Offline-Ready',
        body: '• Android / Chrome / Edge: กดปุ่ม "ติดตั้งแอป (PWA)" ที่แถบซ้าย หรือกดไอคอนติดตั้งในแถบ URL\n• iPhone / iPad (Safari): กดปุ่ม Share (กล่องมีลูกศรชี้ขึ้น) -> เลือก "เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)"',
      },
      {
        heading: 'Deploy ขึ้น Vercel ผ่าน GitHub ฟรี',
        badge: 'พร้อม Serverless API ในตัว',
        body: 'โปรเจคนี้มี /api/gemini/*.ts และ vercel.json เตรียมไว้ครบแล้ว:\n1. Push โค้ดขึ้น GitHub Repository ของคุณ\n2. เข้า vercel.com -> Add New Project -> Import Repo\n3. (ไม่บังคับ) ใส่ Environment Variable ชื่อ GEMINI_API_KEY ใน Vercel Settings หรือปล่อยว่างไว้แล้วใส่ API Key / Proxy ส่วนตัวในหน้าเว็บได้เลย\n4. กด Deploy — ใช้งานได้ทั้งคอมและมือถือทันที!',
      },
    ],
  },
];

export const HandbookModal: React.FC<HandbookModalProps> = ({
  isOpen,
  initialTopic,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState(initialTopic || 'overview');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (isOpen && initialTopic && SECTIONS.some((s) => s.id === initialTopic)) {
      setActiveTab(initialTopic);
    }
  }, [isOpen, initialTopic]);

  const filteredSections = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return SECTIONS.filter((s) => s.id === activeTab);
    return SECTIONS.map((sec) => ({
      ...sec,
      cards: sec.cards.filter(
        (c) =>
          c.heading.toLowerCase().includes(q) ||
          c.body.toLowerCase().includes(q) ||
          (c.badge && c.badge.toLowerCase().includes(q))
      ),
    })).filter((s) => s.cards.length > 0);
  }, [activeTab, search]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl max-h-[90dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 shrink-0 gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="h-5 w-5 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-100">
                สมุดคู่มือ Studio Handbook
              </h2>
              <p className="text-xs text-slate-400 truncate">
                อธิบายทุกปุ่ม ทุกโหมด วิธีจัดการไฟล์ใหญ่ และสูตรใช้งาน Multi-Agent Studio ให้เต็มประสิทธิภาพ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Tabs */}
        <div className="border-b border-slate-800 bg-[#0B1120] px-4 py-3 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาในคู่มือ เช่น ไฟล์ใหญ่, Blueprint, Mermaid, Vercel, Auto-Fallback..."
              className="w-full rounded-lg border border-slate-800 bg-[#0F172A] pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          {!search.trim() && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveTab(sec.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    activeTab === sec.id
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-500/45'
                      : 'border border-slate-800 bg-[#0F172A] text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sec.icon}
                  <span>{sec.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {filteredSections.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              ไม่พบหัวข้อที่ตรงกับ &ldquo;{search}&rdquo;
            </div>
          ) : (
            filteredSections.map((sec) => (
              <div key={sec.id} className="space-y-3">
                {search.trim() && (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                    {sec.icon}
                    <span>{sec.title}</span>
                  </div>
                )}
                {sec.cards.map((card, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-800 bg-[#0B1120]/85 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-sm font-semibold text-slate-100">{card.heading}</h3>
                      {card.badge && (
                        <span className="rounded-md bg-sky-500/15 border border-sky-500/30 px-2 py-0.5 text-[10.5px] font-medium text-sky-300">
                          {card.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-slate-300 whitespace-pre-line">
                      {card.body}
                    </p>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
