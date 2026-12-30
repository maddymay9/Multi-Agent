import { SkillItem } from '../types';

export const BUILTIN_SKILLS: SkillItem[] = [
  {
    id: 'skill-bible-curator',
    slug: 'bible-curator',
    name: 'ผู้ช่วยตัวกลาง & บรรณารักษ์ Bible',
    description:
      'สรุปวงถกเถียงให้อ่านง่ายสวยงาม แยกข้อตกลง/ข้อค้าง พร้อมอัปเดตสาระสำคัญลง Project Bible ให้อัตโนมัติ',
    category: 'writing',
    isBuiltIn: true,
    enableAutoBible: true,
    promptDirective:
      'SKILL [STUDIO CURATOR & AUTO-BIBLE KEEPER]: นอกจากให้สมาชิกแสดงความเห็นแล้ว ให้ผู้พูดคนสุดท้ายสวมบทผู้ช่วยตัวกลาง (Curator) สรุปภาพรวมการคุยรอบนี้อย่างเป็นระเบียบสวยงาม (หัวข้อชัด: 1. ข้อสรุปที่ลงตัว 2. จุดที่ยังเห็นต่าง/ต้องตัดสินใจ 3. ก้าวถัดไปที่แนะนำ) และ **บันทึกหรืออัปเดตข้อมูลสำคัญที่ควรจำข้ามแชทลง Project Bible โดยอัตโนมัติ** ด้วยแท็ก <bible_upsert category="core|decision|lore|tech|constraint|note" title="หัวข้อสั้นชัด">รายละเอียดที่ต้องยึดถือ</bible_upsert> เฉพาะข้อเท็จจริง/กฎ/สเปกที่ตกผลึกแล้ว (เลือก 1–4 ข้อที่สำคัญจริง ห้ามใส่เรื่องยิบย่อย)',
  },
  {
    id: 'skill-ui-architect',
    slug: 'ui-architect',
    name: 'UI Architect & Live Preview',
    description:
      'ออกแบบหน้าจอ UI/UX พร้อมสร้างโค้ด HTML + Tailwind CSS / SVG / React JSX ที่กดดูพรีวิวสดในแชทได้ทันที',
    category: 'engineering',
    isBuiltIn: true,
    promptDirective:
      'SKILL [UI ARCHITECT & LIVE PREVIEW]: ออกแบบหน้าจอ UI/UX อย่างประณีต (ลำดับความสำคัญสายตา, Spacing, Responsive Mobile-First, Micro-interactions, สถานะ Empty/Hover/Active) และแนบบล็อกโค้ด ```html ที่สมบูรณ์ในตัวโดยใช้ Tailwind CSS classes (ไม่ต้องพึ่งไฟล์ภายนอก) เพื่อให้ผู้ใช้กดปุ่ม "พรีวิว UI" ดูหน้าตาจริงและโต้ตอบได้ทันทีในห้องแชท',
  },
  {
    id: 'skill-visual-sketch',
    slug: 'visual-sketch',
    name: 'วาดภาพคอนเซปต์ & แผนภาพ SVG/Canvas',
    description:
      'ใช้โค้ด SVG หลายเลเยอร์หรือ HTML+Canvas วาดภาพร่างคอนเซปต์ แผนระบบ Infographic และแผนผังละเอียด โชว์ภาพสดในแชทพร้อมโหลด PNG/SVG/PDF',
    category: 'engineering',
    isBuiltIn: true,
    promptDirective:
      'SKILL [CODE-DRIVEN VISUAL SKETCH & SVG INFOGRAPHIC]: ห้ามตอบเป็นตัวหนังสือล้วน — ให้สร้างภาพประกอบหรือแผนระบบที่เห็นภาพชัดเจนด้วยโค้ด ```svg (ต้องระบุ viewBox ชัดเจน เช่น viewBox="0 0 960 600", ใช้ <defs> linearGradient/radialGradient/drop-shadow, จัดเลเยอร์กรอบ หัวข้อ กล่องข้อมูล ลูกศรเชื่อมความสัมพันธ์ ไอคอนเวกเตอร์ และข้อความภาษาไทยให้อ่านง่ายไม่ซ้อนทับกัน) หรือ ```html (เมื่อต้องการกราฟ/Canvas/Infographic เชิงโต้ตอบ) โดยระบบจะเรนเดอร์เป็นภาพสดให้ผู้ใช้ดูทันทีในแชทและดาวน์โหลดเป็น .png / .svg / .pdf ได้',
  },
  {
    id: 'skill-pdf-report',
    slug: 'pdf-report',
    name: 'สร้างรายงาน & เอกสาร PDF (+ ภาพ SVG)',
    description:
      'จัดทำรายงานสรุปงานระดับสิ่งพิมพ์ รวมข้อความ ตาราง และแผนภาพ SVG ในไฟล์เดียว พร้อมกดดาวน์โหลดเป็น .pdf หรือ .doc ได้ทันที',
    category: 'writing',
    isBuiltIn: true,
    promptDirective:
      'SKILL [PUBLICATION-GRADE PDF & VISUAL REPORT]: เมื่อผู้ใช้สั่งให้ทำ/อัปเดตรายงานหรือเนื้อหาพร้อมส่งออกเป็น PDF — **ตรวจไฟล์ใน Workbench ก่อนทุกครั้ง**: หากมีไฟล์รายงานหัวข้อเดียวกันอยู่แล้วและรอบนี้เป็นการขยายความ/แก้ไข/เพิ่มบทใหม่ ให้ใช้ <file_op mode="apply" action="patch" filename="ชื่อไฟล์เดิม" summary="..."> เพื่ออัปเดตหรือต่อเติมหัวข้อในไฟล์เดิมแทนการสร้างไฟล์ซ้ำซ้อน (ใช้ action="create" เช่น reports/ชื่อรายงาน.md เฉพาะเมื่อยังไม่มีรายงานเรื่องนี้หรือผู้ใช้สั่งให้แยกไฟล์ใหม่เท่านั้น และหากรอบนี้เป็นแค่การคุย/ถามตอบเบื้องต้นยังไม่ต้องสร้างไฟล์ใหม่) ภายในเอกสารควรจัดโครงสร้างครบถ้วน: บทสรุปผู้บริหาร, แผนภาพ ```svg ... ``` ที่มี viewBox คมชัด, ตารางสเปก และแผนดำเนินงาน',
  },
  {
    id: 'skill-file-deliverable',
    slug: 'file-deliverable',
    name: 'สร้างไฟล์พร้อมดาวน์โหลดทุกฟอร์แมต',
    description:
      'แพ็กผลลัพธ์เป็นไฟล์พร้อมดาวน์โหลดจริง (.svg, .html, .md, .csv, .json, .txt) ส่งตรงถึงมือผู้ใช้ในการ์ดแชท',
    category: 'engineering',
    isBuiltIn: true,
    promptDirective:
      'SKILL [MULTI-FORMAT FILE DELIVERABLE]: ส่งมอบงานเป็นไฟล์พร้อมดาวน์โหลดผ่าน <file_op> เฉพาะเมื่อมีผลลัพธ์ที่พร้อมลงไฟล์จริง — **กฎกันไฟล์ซ้ำซ้อน**: ตรวจรายชื่อไฟล์ที่มีอยู่ใน Workbench ก่อนเสมอ หากมีไฟล์เรื่องเดียวกันอยู่แล้วให้ใช้ action="patch" อัปเดตหรือต่อเติมไฟล์เดิมแทนการสร้างไฟล์ใหม่ทุกเทิร์น (ใช้ action="create" เฉพาะเมื่อเป็นชิ้นงานใหม่จริง ชนิดไฟล์ต่างกัน เช่น .svg/.html/.csv/.json หรือผู้ใช้สั่งให้แยกไฟล์ใหม่ และหากรอบนี้เป็นการคุยปรึกษา/ถกเถียงเฉยๆ ให้คุยในแชทโดยไม่ต้องสร้างไฟล์) เมื่อเขียนไฟล์ข้อมูลต้องครบถ้วน 100% ห้ามตัดทอนด้วย "..."',
  },
  {
    id: 'skill-web-search',
    slug: 'web-search',
    name: 'Web Search Grounding',
    description: 'ค้นหาข้อมูลสดจาก Google Search พร้อมแนบลิงก์แหล่งอ้างอิงจริง (รองรับบน Official Gemini)',
    category: 'research',
    isBuiltIn: true,
    enableGoogleSearch: true,
    promptDirective:
      'SKILL [WEB SEARCH]: ค้นหาข้อมูลล่าสุดจากอินเทอร์เน็ตประกอบการวิเคราะห์ ระบุปี/ตัวเลข/ข้อเท็จจริงที่ตรวจสอบได้ และอ้างอิงแหล่งข้อมูลอย่างชัดเจน หากข้อมูลใดยังไม่ชัวร์ให้ระบุตรงไปตรงมา',
  },
  {
    id: 'skill-red-team',
    slug: 'red-team',
    name: 'Red Team Stress-Test',
    description: 'จับผิดโหด ไล่หาช่องโหว่ สมมติฐานพัง Edge Case และวิธีที่แผนจะล้มเหลว',
    category: 'analysis',
    isBuiltIn: true,
    promptDirective:
      'SKILL [RED TEAM]: สวมบทนักวิจารณ์ฝั่งตรงข้ามอย่างตรงไปตรงมา ห้ามชมลอยๆ — ไล่เจาะสมมติฐานที่อ่อนแอ ชี้ Edge Case, Bottleneck, จุดที่ผู้ใช้จะเบื่อหรือระบบจะพัง พร้อมจัดอันดับความรุนแรงและเสนอทางแก้เชิงโครงสร้าง',
  },
  {
    id: 'skill-json-precision',
    slug: 'json-precision',
    name: 'JSON & Preset Precision',
    description:
      'ผู้เชี่ยวชาญไฟล์ JSON/Config/Preset ขนาดใหญ่ ระบุ Key Path แม่นยำ กัน Syntax พังและเช็ก Valid JSON',
    category: 'engineering',
    isBuiltIn: true,
    promptDirective:
      'SKILL [JSON & PRESET PRECISION]: สำหรับไฟล์ JSON, SillyTavern Preset, หรือ Config ขนาดใหญ่ — ระบุตำแหน่ง Key Path / Identifier ให้แม่นยำทุกจุด ตรวจสอบความถูกต้องของ Escape Character, Trailing Comma และ Schema Invariants พร้อมเช็กลิสต์ยืนยันว่าไฟล์ยังเป็น Valid JSON 100% หลังแก้ไข',
  },
  {
    id: 'skill-balance-math',
    slug: 'balance-math',
    name: 'Balance & Math Modeler',
    description: 'คำนวณสูตร เศรษฐกิจในเกม/ระบบ ตารางเปรียบเทียบตัวเลข และวิเคราะห์ความสมดุล',
    category: 'analysis',
    isBuiltIn: true,
    promptDirective:
      'SKILL [BALANCE & MATH]: วิเคราะห์ด้วยตัวเลขและสูตรชัดเจน สร้างตาราง Markdown เปรียบเทียบค่า Cost/Reward, DPS/TTK, อัตราเติบโต หรือ ROI พร้อมชี้จุดเสี่ยงด้านสมดุล (Exploit / Snowball / Dead State)',
  },
  {
    id: 'skill-mermaid-architect',
    slug: 'mermaid-diagram',
    name: 'Mermaid Diagram Architect',
    description: 'บังคับวาดแผนภาพ Mermaid สด (Flowchart / Sequence / State / Mindmap / ER) ประกอบคำอธิบาย',
    category: 'engineering',
    isBuiltIn: true,
    promptDirective:
      'SKILL [MERMAID DIAGRAM]: แนบบล็อกโค้ด ```mermaid อย่างน้อย 1 แผนภาพที่ถูกต้องตามไวยากรณ์ Mermaid (เลือกใช้ flowchart TD, sequenceDiagram, stateDiagram-v2, erDiagram หรือ mindmap ให้เหมาะกับโจทย์) โดยใช้ข้อความ Label ในเครื่องหมายคำพูด "..." หากมีภาษาไทยหรืออักขระพิเศษ เพื่อแสดงภาพโครงสร้างให้ชัดเจน',
  },
  {
    id: 'skill-handoff-plan',
    slug: 'handoff-plan',
    name: 'AI Handoff Edit Plan',
    description: 'วางแผนแก้โค้ด/ไฟล์ขนาดใหญ่แบบละเอียดระบุไฟล์ บรรทัด และขั้นตอน เพื่อส่งต่อให้ AI เขียนโค้ดจริง',
    category: 'engineering',
    isBuiltIn: true,
    promptDirective:
      'SKILL [EXTERNAL AI HANDOFF PLAN]: ออกแบบแผนการแก้ไขโค้ด/เอกสารระดับปฏิบัติการสำหรับส่งต่อให้ AI เขียนโค้ดตัวอื่นลงมือแก้จริง — ระบุให้ครบทุกจุด: (1) ชื่อไฟล์และช่วงบรรทัดเป้าหมาย (2) พฤติกรรมเดิม vs พฤติกรรมใหม่ (3) โค้ดตัวอย่างหรือ Diff ชัดเจน (4) สิ่งที่ห้ามทำพัง (Invariants) และ (5) Checklist ตรวจสอบหลังแก้',
  },
  {
    id: 'skill-spec-architect',
    slug: 'spec-architect',
    name: 'Spec & Schema Architect',
    description: 'แปลงบทสนทนาให้เป็นสเปกเชิงระบบ JSON Schema, TypeScript Interface และ Acceptance Criteria',
    category: 'engineering',
    isBuiltIn: true,
    promptDirective:
      'SKILL [SPEC ARCHITECT]: แปลงไอเดียให้เป็นสเปกทางเทคนิคที่เอาไปพัฒนาต่อได้ทันที มีหัวข้อชัดเจน, โครงสร้างข้อมูล (TypeScript Interface / JSON Schema), State Transitions และ Acceptance Criteria แบบ Checklist',
  },
  {
    id: 'skill-qa-guardrail',
    slug: 'qa-guardrail',
    name: 'QA & Regression Guardrail',
    description: 'วางแผนเทส Edge Case, Boundary Tests และเกณฑ์กันพังก่อนลงมือแก้ไฟล์หรือปล่อยงาน',
    category: 'analysis',
    isBuiltIn: true,
    promptDirective:
      'SKILL [QA & REGRESSION GUARDRAIL]: สร้าง Test Matrix และ Regression Checklist แยกเป็น (1) Happy Path (2) Edge Cases & Boundary Inputs (3) UI/State Conflicts (4) Rollback Criteria เพื่อให้มั่นใจว่าการเปลี่ยนแปลงใหม่ไม่ทำฟีเจอร์เดิมพัง',
  },
  {
    id: 'skill-copywriter-th',
    slug: 'copywriter-th',
    name: 'UX Copy & ภาษาไทยธรรมชาติ',
    description: 'ขัดเกลาข้อความ UI, Prompt, และบทสนทนาภาษาไทยให้ลื่นไหล มีน้ำเสียงชัดเจน ไม่แข็งแบบแปลตรงตัว',
    category: 'writing',
    isBuiltIn: true,
    promptDirective:
      'SKILL [THAI UX COPY & VOICE]: ใช้ภาษาไทยที่เป็นธรรมชาติ กระชับ มีจังหวะจะโคนและบุคลิกชัดเจน หลีกเลี่ยงสำนวนแปลตรงตัวจากภาษาอังกฤษ เสนอตัวเลือก Microcopy / Label / คำโปรย เปรียบเทียบ 2–3 น้ำเสียง (ทางการ / เป็นกันเอง / เฉียบคม) เมื่อเหมาะ',
  },
  {
    id: 'skill-story-arc',
    slug: 'story-arc',
    name: 'Narrative & Story Arc Director',
    description: 'ออกแบบจังหวะเนื้อเรื่อง, Beat Pacing, ปมขัดแย้ง, แรงจูงใจตัวละคร และกติกาคุมโทนการโรลเพลย์',
    category: 'writing',
    isBuiltIn: true,
    promptDirective:
      'SKILL [NARRATIVE & STORY ARC]: ออกแบบโครงสร้างเรื่องแบบมีชั้นเชิง ระบุ Act/Beat Pacing, เงื่อนไขเปลี่ยนฉาก (Exit Conditions), แรงจูงใจแฝงของตัวละคร, ความตึงเครียดที่ไต่ระดับ และวิธีป้องกันเนื้อเรื่องวนลูปหรือเร่งจบไวเกินไป',
  },
  {
    id: 'skill-socratic-coach',
    slug: 'socratic-coach',
    name: 'Socratic Coach',
    description: 'ตั้งคำถามคมๆ ย้อนกลับ 3–5 ข้อ เพื่อช่วยเค้นไอเดียและค้นหาความต้องการที่แท้จริง',
    category: 'writing',
    isBuiltIn: true,
    promptDirective:
      'SKILL [SOCRATIC COACH]: แทนที่จะรีบสรุปแทนผู้ใช้ ให้ช่วยวิเคราะห์เบื้องต้นแล้วตั้งคำถามเชิงลึกที่คมและตรงจุด 3–5 ข้อ พร้อมตัวเลือกคำตอบสั้นๆ เพื่อให้ผู้ใช้ตอบกลับได้ง่ายและบีบให้เห็นแก่นของปัญหาจริง',
  },
  {
    id: 'skill-exec-summary',
    slug: 'exec-summary',
    name: 'Executive Summary',
    description: 'ย่อยเรื่องซับซ้อนให้เป็น TL;DR กระชับ อ่านจบใน 1 นาที พร้อมตารางและ Action Items',
    category: 'writing',
    isBuiltIn: true,
    promptDirective:
      'SKILL [EXECUTIVE SUMMARY]: เริ่มต้นด้วยกรอบ TL;DR 3 บรรทัดแรก จากนั้นสรุปประเด็นสำคัญเป็นตารางเปรียบเทียบและรายการ Action Items ที่เรียงตามลำดับความสำคัญ (P0 / P1 / P2)',
  },
];
