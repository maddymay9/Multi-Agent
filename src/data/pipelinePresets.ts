import { CustomPipelinePreset, PipelinePresetId, PipelineStage } from '../types';

export type PipelinePresetTemplate = CustomPipelinePreset;

export const PIPELINE_PRESETS: CustomPipelinePreset[] = [
  {
    id: 'build-polish',
    name: 'สร้างและขัดเกลา (3 ขั้น)',
    description: 'วางแผน Blueprint → ลงมือเขียนไฟล์/โค้ด → ตรวจจับจุดบกพร่องและปรับแก้',
    isBuiltIn: true,
    defaultPauseAfterEachStage: true,
    stages: [
      {
        id: 'bp-plan',
        label: '1. วางแผน & Blueprint',
        shortLabel: 'วางแผน',
        phase: 'blueprint',
        directive:
          'ขั้นที่ 1/3 (วางแผน & Blueprint): สรุปโครงสร้างระบบ ไฟล์ที่ต้องสร้าง/แก้ไข แบ่ง Sub-batch งานย่อย และเกณฑ์ความสำเร็จให้ชัดกระชับก่อนลงมือทำ',
      },
      {
        id: 'bp-build',
        label: '2. ลงมือสร้าง/แก้ไฟล์',
        shortLabel: 'ลงมือสร้าง',
        phase: 'production',
        directive:
          'ขั้นที่ 2/3 (ลงมือผลิตชิ้นงาน): ลงมือเขียนโค้ด/เนื้อหาฉบับสมบูรณ์ตามแผนในขั้นที่ 1 ส่งเป็นไฟล์ผ่าน file_operations หรือโค้ดเต็มพร้อมใช้งานจริง',
      },
      {
        id: 'bp-review',
        label: '3. ตรวจรีวิว & ขัดเกลา',
        shortLabel: 'ตรวจขัดเกลา',
        phase: 'critique',
        directive:
          'ขั้นที่ 3/3 (ตรวจรีวิว & ขัดเกลา): ตรวจสอบบั๊ก UX ช่องโหว่ และความสมบูรณ์ของชิ้นงานจากขั้นที่ 2 แล้วส่ง Patch/ข้อสรุปการปรับปรุงที่คมชัดที่สุด',
      },
    ],
  },
  {
    id: 'full-workshop',
    name: 'Workshop เต็มระบบ (4 ขั้น)',
    description: 'แตกไอเดีย → จับผิด Stress-Test → ล็อก Blueprint → ลงมือผลิต',
    isBuiltIn: true,
    defaultPauseAfterEachStage: true,
    stages: [
      {
        id: 'fw-brainstorm',
        label: '1. แตกไอเดียหลายมุมมอง',
        shortLabel: 'แตกไอเดีย',
        phase: 'brainstorm',
        directive:
          'ขั้นที่ 1/4 (แตกไอเดีย): เสนอทางเลือก 2–3 แนวทางที่ต่างกันชัดเจน พร้อมจุดแข็งของแต่ละแนวทาง',
      },
      {
        id: 'fw-critique',
        label: '2. จับผิด Stress-Test',
        shortLabel: 'จับผิด',
        phase: 'critique',
        directive:
          'ขั้นที่ 2/4 (Stress-Test): วิพากษ์จุดอ่อน ความเสี่ยง และข้อจำกัดของแนวทางจากขั้นที่ 1 แล้วคัดเลือกแนวทางที่แกร่งที่สุด',
      },
      {
        id: 'fw-blueprint',
        label: '3. ล็อกโครงสร้าง Blueprint',
        shortLabel: 'Blueprint',
        phase: 'blueprint',
        directive:
          'ขั้นที่ 3/4 (Blueprint): แปลงแนวทางที่คัดแล้วเป็นโครงสร้าง spec / architecture / รายการไฟล์และแบ่ง Sub-batch ให้ชัดเจน',
      },
      {
        id: 'fw-produce',
        label: '4. ผลิตชิ้นงานพร้อมใช้',
        shortLabel: 'ผลิตชิ้นงาน',
        phase: 'production',
        directive:
          'ขั้นที่ 4/4 (Production): ลงมือสร้างหรืออัปเดตไฟล์จริงให้ครบตาม Blueprint พร้อมสรุปสิ่งที่พร้อมใช้งานแล้ว',
      },
    ],
  },
  {
    id: 'ui-craft',
    name: 'ออกแบบ UI & รีวิว (3 ขั้น)',
    description: 'ออกแบบ Layout & Hierarchy → สร้าง HTML/React Prototype → ตรวจความสวยงาม',
    isBuiltIn: true,
    defaultPauseAfterEachStage: true,
    stages: [
      {
        id: 'ui-arch',
        label: '1. วางโครง UI & UX Flow',
        shortLabel: 'โครง UI',
        phase: 'blueprint',
        directive:
          'ขั้นที่ 1/3 (UI Architecture): กำหนด Layout, Visual Hierarchy, คู่สี และ UX Flow ที่สะอาดและใช้งานได้จริงทั้งมือถือและเดสก์ท็อป',
      },
      {
        id: 'ui-proto',
        label: '2. สร้าง Prototype พรีวิวสดได้',
        shortLabel: 'Prototype',
        phase: 'production',
        directive:
          'ขั้นที่ 2/3 (Interactive Prototype): สร้างไฟล์ HTML/Tailwind หรือ React JSX ที่พรีวิวสดใน Workbench ได้ทันที เน้นรายละเอียดงานคราฟต์และความคมชัด',
      },
      {
        id: 'ui-polish',
        label: '3. รีวิวความสวยงาม & ขัดรายละเอียด',
        shortLabel: 'ขัด UI',
        phase: 'critique',
        directive:
          'ขั้นที่ 3/3 (Visual Polish Review): ตรวจ spacing, contrast, responsive, states และปรับแก้จุดที่ยังไม่เฉียบให้สมบูรณ์แบบ',
      },
    ],
  },
];

export function getAllPipelinePresets(customPresets: CustomPipelinePreset[] = []): CustomPipelinePreset[] {
  const byId = new Map<string, CustomPipelinePreset>();
  for (const p of PIPELINE_PRESETS) byId.set(p.id, p);
  for (const c of customPresets) {
    if (c && c.id && c.name && Array.isArray(c.stages) && c.stages.length > 0) {
      byId.set(c.id, c);
    }
  }
  return Array.from(byId.values());
}

export function buildPipelineStages(
  presetId: PipelinePresetId,
  customPresets: CustomPipelinePreset[] = []
): PipelineStage[] {
  const all = getAllPipelinePresets(customPresets);
  const preset = all.find((p) => p.id === presetId) || PIPELINE_PRESETS[0];
  return preset.stages.map((s) => ({ ...s, status: 'pending' }));
}
