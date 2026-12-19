import { SkillItem } from '../types';

export const BUILTIN_SKILLS: SkillItem[] = [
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
    id: 'skill-socratic-coach',
    slug: 'socratic-coach',
    name: 'Socratic Coach',
    description: 'ตั้งคำถามคมๆ ย้อนกลับ 3–5 ข้อ เพื่อช่วยเค้นไอเดียและค้นหาความต้องการที่แท้จริง',
    category: 'writing',
    isBuiltIn: true,
    promptDirective:
      'SKILL [SOCRATIC COACH]: แทนที่จะรีบสรุปแทนผู้ใช้ ให้ช่วยวิเคราะห์เบื้องต้นแล้วตั้งคำถามเชิงลึกที่คมและตรงจุด 3–5 ข้อ เพื่อบีบให้เห็นแก่นของปัญหา Trade-off ที่ต้องเลือก และจุดบอดที่ยังไม่ได้คิด',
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
