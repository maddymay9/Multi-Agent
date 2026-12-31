export type UpdateLogDeepLinkAction =
  | 'settings-appearance'
  | 'settings-ai'
  | 'settings-voice'
  | 'settings-workspace'
  | 'api'
  | 'playtest'
  | 'pipeline-builder'
  | 'bridge'
  | 'skills'
  | 'bible'
  | 'usage'
  | 'backup'
  | 'bundle-share'
  | 'home-hub'
  | 'card-studio'
  | 'regex-tester'
  | 'github-studio'
  | 'workbench'
  | 'handbook';

export interface ReleaseTestItem {
  id: string;
  where: string;
  howToTest: string;
  action?: UpdateLogDeepLinkAction;
  actionLabel?: string;
}

export interface ReleaseEntry {
  version: string;
  phaseNumber: number;
  phaseLabel: string;
  date: string;
  title: string;
  summary: string;
  changes: string[];
  testChecklist: ReleaseTestItem[];
}

export interface PlannedPhaseItem {
  phaseNumber: number;
  targetVersion: string;
  title: string;
  goal: string;
  items: string[];
}

export const APP_VERSION = 'v3.10.6';
export const APP_UPDATED_AT = '2026-12-31';

export const RELEASE_CHANGELOG: ReleaseEntry[] = [
  {
    version: 'v3.10.6',
    phaseNumber: 13,
    phaseLabel: 'Phase 13 · Bulletproof Image Vision + Dual-Engine Image-to-Notes & Local OCR',
    date: '2026-12-31',
    title: 'แก้ Error 400 INVALID_ARGUMENT เวลาส่งภาพผ่าน CLI/Bridge + ระบบ Image-to-Notes & สแกน OCR ในเครื่อง (ไทย+อังกฤษ) พร้อมปุ่มสลับอัตโนมัติเมื่อโมเดลอ่านภาพไม่ได้',
    summary:
      'แก้ต้นเหตุของ AGY_ERROR INVALID_ARGUMENT (code 400: media data is empty, corrupted, or malformed) ที่เกิดจากนามสกุลไฟล์กับชนิดข้อมูลไบต์จริงของภาพไม่ตรงกัน (เช่น ไฟล์ชื่อ .png แต่ข้อมูลข้างในเป็น JPEG) พร้อมเปิดตัว Image-to-Notes & OCR Studio แบบ 2 เอนจิน (AI Vision ทยอยสรุปทีละชุด + Local Browser OCR ไทย+อังกฤษด้วย tesseract.js) ที่แปลงภาพทั้งชุดเป็นไฟล์ .md ครั้งเดียวแล้วซ่อนไฟล์ภาพต้นฉบับจาก AI Context อัตโนมัติ และขึ้นปุ่ม "เปลี่ยนเป็นการสแกน OCR → .md" ให้ทันทีเมื่อโมเดลหรือ CLI อ่านภาพไม่สำเร็จ',
    changes: [
      'แก้ Error 400 INVALID_ARGUMENT ด้วยการตรวจ Magic Bytes จริงของภาพ (scripts/local-bridge.mjs, geminiService.ts, lib/aiProxy.ts): ตรวจหัวไบต์จริง (PNG/JPEG/WebP/GIF/BMP/PDF) ทุกไฟล์ บังคับนามสกุลไฟล์ที่เซฟลงดิสก์ให้ตรงกับชนิดข้อมูลจริงเสมอ ตัดช่องว่าง Base64 และข้ามไฟล์ภาพว่าง/เสียหายอัตโนมัติ พร้อมแสดงขนาดและชนิดไฟล์จริงใน Termux Log + เพิ่ม vision: true ใน GET /health',
      'Image-to-Notes & OCR Studio แบบ 2 เอนจิน (ImageToNotesModal.tsx + imageOcrEngine.ts): เลือกสลับได้อิสระระหว่าง (1) AI Vision สรุปภาพแบบทยอยส่งทีละ 2–4 รูปเพื่อกัน Error/เกินเพดาน และ (2) Local Browser OCR (tesseract.js ไทย+อังกฤษ) ที่รันตรงบนเบราว์เซอร์ 100% ฟรี ปรับภาพโหมดมืดเป็นพื้นขาวตัวดำอัตโนมัติ ใช้งานได้แม้โมเดลไม่รองรับภาพ',
      'ซ่อนภาพต้นฉบับอัตโนมัติ & อ้างอิงโน้ต .md ระยะยาว: หลังสร้างและบันทึกไฟล์โน้ต .md ลง Workbench ระบบจะซ่อนไฟล์ภาพต้นฉบับจาก AI Context ให้ทันที (ไม่ลบไฟล์ภาพ) เพื่อให้ทุกเทิร์นถัดไปทีม AI อ่านข้อความจาก .md ได้เร็ว ประหยัด และไม่ติด Error ภาพอีก',
      'ปุ่มกู้คืนอัตโนมัติเมื่อโมเดลอ่านภาพไม่สำเร็จ (ChatPane.tsx): หาก AI หรือ CLI ตอบ error 400 INVALID_ARGUMENT, โมเดลไม่รองรับภาพ, หรือตอบว่าเห็นแค่ชื่อไฟล์/Metadata จะมีแถบปุ่ม "เปลี่ยนเป็นการสแกน OCR → .md" และ "AI Vision ทยอยสรุปทีละชุด" ขึ้นใต้ข้อความทันที พร้อมตัวเลือกให้ทีมตอบคำถามเดิมใหม่หลังบันทึก .md อัตโนมัติ',
    ],
    testChecklist: [
      {
        id: 'qa-3106-ocr-studio',
        where: 'ห้องแชท -> ปุ่ม + (เครื่องมือ) -> สแกน OCR / สรุปภาพเป็นโน้ต .md (หรือหน้า Workbench ตอนเปิดดูภาพ)',
        howToTest:
          'ลองเลือกภาพสกรีนช็อตในแชท แล้วกดสแกนด้วยโหมด "สแกน OCR ในเครื่อง (ไทย+อังกฤษ)" หรือ "AI Vision สรุปภาพ (ทีละ 3 รูป)" จากนั้นกดบันทึก .md และเช็กว่าไฟล์ภาพต้นฉบับถูกซ่อนจาก AI Context อัตโนมัติในขณะที่ไฟล์ .md ถูกเปิดใช้งานแทน',
        action: 'workbench',
        actionLabel: 'เปิดหน้าไฟล์',
      },
      {
        id: 'qa-3106-bridge-magic-bytes',
        where: 'Termux -> cd studio-bridge && git pull && node scripts/local-bridge.mjs',
        howToTest:
          'อัปเดต local-bridge.mjs แล้วลองส่งสกรีนช็อต สังเกตหน้าจอ Termux จะขึ้น log ชนิดไฟล์จริง (เช่น "media #1: 01_Screenshot_...jpg (142KB, image/jpeg)") และไม่ติด Error 400 นามสกุลไม่ตรงไบต์อีก',
        action: 'api',
        actionLabel: 'ตั้งค่า API / Bridge',
      },
    ],
  },
  {
    version: 'v3.10.5',
    phaseNumber: 13,
    phaseLabel: 'Phase 13 · Multimodal Vision Fix (Local CLI & Batch Images)',
    date: '2026-12-31',
    title: 'แก้ AI มองไม่เห็นภาพผ่าน Local CLI Bridge (Termux/PC) + ขยายเพดานส่งภาพเป็น 16 ภาพ/รอบ พร้อมติดป้ายชื่อไฟล์ทุกภาพ',
    summary:
      'แก้สาเหตุหลักที่ส่งภาพหลายรูป (เช่น 12 สกรีนช็อต) แล้ว AI ตอบว่าเห็นแค่ชื่อไฟล์/Metadata ไม่เห็นเนื้อภาพจริง: อัปเกรด scripts/local-bridge.mjs ให้บันทึกภาพแนบจาก Base64 ลงโฟลเดอร์ชั่วคราวบนเครื่องและส่งสิทธิ์ --add-dir ให้ CLI (agy / claude / gemini) เปิดอ่านภาพจริงได้ครบทุกภาพ พร้อมขยายเพดานส่งภาพพร้อมกันจาก 5 ภาพ (10MB) เป็น 16 ภาพ (28MB) และติดป้าย [ภาพแนบที่ N: ชื่อไฟล์] กำกับทุกภาพทั้ง Direct Stream และ Server Proxy',
    changes: [
      'Local CLI Bridge Image Vision (scripts/local-bridge.mjs): แทนที่ flattenMessages() เดิมที่ตัดข้อมูล image_url ทิ้งด้วย extractMessagesAndMedia() ที่ถอดรหัสภาพ Base64 ทั้งหมดลงโฟลเดอร์ชั่วคราว (os.tmpdir()/studio-bridge-media-*), แนบรายการพาธไฟล์ภาพพร้อมคำสั่งให้ CLI เปิดดูภาพจริงทุกไฟล์, ส่ง --add-dir <mediaDir> ให้ agy และ claude อัตโนมัติ, แสดงจำนวน images=N ใน Log ของ Termux และลบโฟลเดอร์ชั่วคราวทิ้งหลังตอบเสร็จ',
      'ขยายเพดานส่งภาพแบบกลุ่ม (Batch Vision): เพิ่มขีดจำกัดจาก 5 ภาพ / 10–12MB เป็น 16 ภาพ / 28MB ทั้งใน src/services/geminiService.ts และ lib/aiProxy.ts และขยายเพดาน JSON ของ Express (server.ts) เป็น 36MB ทำให้แนบสกรีนช็อต 10–16 รูปในรอบเดียวได้ครบไม่โดนตัดทิ้งกลางทาง',
      'ติดป้ายชื่อไฟล์กำกับทุกภาพ ([ภาพแนบที่ N: filename]): แทรกป้ายชื่อไฟล์หน้าทุกพาร์ตภาพ (ทั้ง inlineData ของ Gemini และ image_url ของ OpenAI/Proxy/Bridge) เพื่อให้โมเดลรู้ชัดเจนว่าภาพไหนตรงกับไฟล์ไหนใน Workbench',
    ],
    testChecklist: [
      {
        id: 'qa-3105-local-bridge-vision',
        where: 'Termux / PC (scripts/local-bridge.mjs) → git pull แล้วรันใหม่ → ส่งภาพแนบในแชท',
        howToTest:
          'อัปเดต scripts/local-bridge.mjs บน Termux แล้วลองแนบภาพสกรีนช็อต 1–12 รูปและถามรายละเอียดในภาพ สังเกตหน้าจอ Termux จะขึ้น log "| images=N" และ AI จะอ่านข้อความ/รายละเอียดจริงในภาพได้แทนที่จะเห็นแค่ Metadata',
        action: 'api',
        actionLabel: 'ตั้งค่า API / Bridge',
      },
      {
        id: 'qa-3105-batch-images',
        where: 'ห้องแชท → แนบภาพมากกว่า 5 รูปพร้อมกัน (สูงสุด 16 รูป)',
        howToTest:
          'แนบภาพ 6–12 รูปพร้อมกันแล้วส่งข้อความถามเจาะจงภาพที่ 1 และภาพท้ายๆ ตรวจสอบว่า AI อ้างอิงชื่อไฟล์และเนื้อหาจริงของภาพท้ายๆ ได้ครบไม่ถูกตัดที่ภาพที่ 5',
      },
    ],
  },
  {
    version: 'v3.10.4',
    phaseNumber: 13,
    phaseLabel: 'Phase 13 · Roundtable Multi-Hop, Live Trace & Polish',
    date: '2026-12-30',
    title: 'Roundtable ค้นหาไฟล์ใหญ่แบบ Multi-Hop + เลือกโหมดอ่านรายไฟล์ & ปิดไฟล์ชั่วคราว + แก้ภาพดำ/SVG ว่าง + สี @Mention + แสดงขั้นตอนการทำงานสดแบบ Claude',
    summary:
      'ยกเครื่องทั้งฝั่ง AI และ UX ตามฟีดแบ็กการใช้งานจริงบนมือถือ: สมาชิกในโหมด Roundtable ค้นหาและเจาะอ่านไฟล์ใหญ่ได้เองทีละคน, เลือกโหมดส่งไฟล์ให้ AI รายไฟล์ (อัตโนมัติ/อ่านเต็ม/เฉพาะสารบัญ) และกดปิดชั่วคราวจากแถบไฟล์ได้ในแตะเดียว, แก้บั๊กภาพแคปหน้าจอบน Android กลายเป็นภาพดำและพรีวิว SVG ว่างเปล่า, ไฮไลต์ @ชื่อสมาชิก เป็นสีประจำตัวในข้อความ AI, เพิ่มกฎรวม/แก้ไฟล์เดิมก่อนสร้างไฟล์ซ้ำซ้อน และย้ายแถบขั้นตอนการทำงานแบบ Claude ขึ้นบนข้อความพร้อมอัปเดตสดระหว่างทำงานและระบุชื่อคนทำทุกขั้น',
    changes: [
      'Roundtable Multi-Hop Search & Read: สมาชิกแต่ละคนในโหมด Roundtable สามารถส่ง <search_file> และ <read_range> ค้นหาแล้วเจาะอ่านไฟล์ใหญ่ได้เองสูงสุด 2 รอบเหมือนโหมด xml-stream พร้อมบันทึกชื่อผู้ค้นหา/ผู้อ่านรายบุคคล',
      'Per-File AI Read Mode + ปิดไฟล์ชั่วคราว 1 แตะ: เพิ่มปุ่มเลือกโหมดส่งไฟล์รายไฟล์ (อัตโนมัติ | อ่านเต็ม | เฉพาะสารบัญ) ในเมนู Context ของ Workbench พร้อมคำนวณ Token ตามจริง และเพิ่มปุ่มรูปตา (Eye / EyeOff) บนทุกแถวไฟล์ใน Explorer ให้ซ่อนจาก AI ชั่วคราวได้โดยไม่ต้องลบไฟล์',
      'แก้บั๊กภาพดำบน Android: ยกเลิกการย่อภาพด้วย Canvas ที่ไม่จำเป็นสำหรับภาพแคปหน้าจอมือถือ (รองรับต้นฉบับคมชัดสูงสุด 2560px / 3.5MB) และเพิ่มระบบ createImageBitmap + ตรวจพิกเซลกันภาพดำอัตโนมัติ (fallback กลับภาพต้นฉบับทันทีหาก Canvas มีปัญหา)',
      'แก้บั๊กพรีวิว SVG ว่างเปล่า (Live Stage · svg): แปลงและเติม width/height จาก viewBox อัตโนมัติพร้อมแก้ CSS flex-collapse ทำให้ภาพ SVG ที่ไม่มี width/height หรือใช้ width="100%" แสดงเต็มตาคมชัดเหมือนตอนโหลด PNG',
      'ไฮไลต์สี @Mention ในข้อความ AI: ทุก @ชื่อสมาชิก ที่ AI แท็กเรียกกันในบทสนทนา (ทั้งย่อหน้า รายการ ตาราง และตัวหนา) จะแสดงสีประจำตัวของสมาชิกคนนั้นๆ อัตโนมัติ',
      'กฎกันสร้างไฟล์ซ้ำซ้อน (Consolidate & Patch-First): ปรับคำสั่งหลักและสกิล /pdf-report, /file-deliverable ให้ตรวจไฟล์เดิมใน Workbench ก่อนเสมอ และใช้ action="patch" ต่อเติมหรืออัปเดตไฟล์เดิมแทนการสร้างไฟล์ใหม่ชื่อคล้ายๆ กันทุกเทิร์น',
      'Claude-Style Live & Attributed Activity Steps: แสดงกล่องขั้นตอนการทำงานสดด้านบนเนื้อหาข้อความทั้งระหว่างที่ AI กำลังค้นหา/อ่านไฟล์ (พร้อมไอคอนหมุนและขยายดูอัตโนมัติ) และหลังตอบเสร็จ โดยระบุชื่อสมาชิกที่ลงมือทำในทุกขั้น (เช่น Aris · ค้นหาใน ..., Dev · แก้ไขไฟล์ ...)',
    ],
    testChecklist: [
      {
        id: 'qa-3104-roundtable-trace',
        where: 'ห้องแชท → เปลี่ยนเป็นโหมด Roundtable (หรือ XML) แล้วถามเจาะข้อมูลในไฟล์ยาว',
        howToTest:
          'ลองถามเรื่องเฉพาะเจาะจงที่อยู่ในไฟล์ใหญ่ สังเกตด้านบนการ์ดข้อความของสมาชิกจะขึ้นแถบสีฟ้าสดแสดงขั้นตอนค้นหา/อ่านไฟล์พร้อมชื่อสมาชิกทันทีระหว่างทำ และพับเก็บ/กดขยายดูได้หลังตอบเสร็จ',
        action: 'workbench',
        actionLabel: 'เปิดดูไฟล์',
      },
      {
        id: 'qa-3104-readmode-hide',
        where: 'หน้าไฟล์ (Workbench) → แถบ Explorer (ไอคอนรูปตา) และปุ่ม Context (เช่น 2/2)',
        howToTest:
          'กดไอคอนรูปตาข้างชื่อไฟล์ใน Explorer เพื่อปิด/เปิดชั่วคราวโดยไม่ลบไฟล์ และเปิดเมนู Context เพื่อสลับโหมด "อัตโนมัติ / อ่านเต็ม / เฉพาะสารบัญ" แล้วสังเกตตัวเลข Token รวมเปลี่ยนตามจริง',
        action: 'workbench',
        actionLabel: 'เปิด Workbench',
      },
      {
        id: 'qa-3104-svg-image-mention',
        where: 'ห้องแชท → แนบภาพแคปหน้าจอมือถือ, ดูพรีวิว SVG, และดู @ชื่อสมาชิก ในข้อความ AI',
        howToTest:
          'ลองแนบภาพแคปหน้าจอมือถือใหม่ (ภาพต้องคมชัดไม่ดำมืด), เปิดพรีวิว SVG ในแชท/Workbench (ภาพต้องขึ้นเต็มกรอบไม่ว่างเปล่า), และสังเกต @ชื่อสมาชิก ที่ AI แท็กกันจะติดสีประจำตัวสวยงาม',
      },
    ],
  },
  {
    version: 'v3.10.3',
    phaseNumber: 13,
    phaseLabel: 'Phase 13 · Smart Large-File & UX Fix',
    date: '2026-12-30',
    title: 'จำค่าเปิด/ปิด โหมดไฟล์ใหญ่ (Virtual) ถาวร + อัปเกรดระบบ AI ค้นหา/อ่านเฉพาะส่วนแบบ Claude Code',
    summary:
      'แก้บั๊กที่กดปิด "โหมดไฟล์ใหญ่ (Virtual)" แล้วสลับไปหน้าแชทกลับมาเปิดใหม่อัตโนมัติ พร้อมแยกเกณฑ์ UI Editor (เริ่ม Virtual ที่ 1,500 บรรทัด / 85K ตัวอักษร) ออกจากระบบประหยัด Token ของ AI และอัปเกรดระบบ AI ค้นหา/อ่านไฟล์ใหญ่ให้ฉลาดขึ้นระดับ Claude (ค้นหาแบบดึงทั้งหัวข้อ Markdown อัตโนมัติ + รองรับค้นหาแล้วเจาะอ่านต่อได้สูงสุด 2 รอบ)',
    changes: [
      'แก้บั๊กจำค่าโหมดไฟล์ใหญ่ (Virtual Editor): บันทึกค่าเปิด/ปิดลง `localStorage` (`ma_studio_virtual_editor_mode_v1`) เมื่อกดปิดแล้วสลับไปหน้าแชทหรือรีเฟรชจะไม่เด้งกลับมาเปิดเองอีก และขยับเกณฑ์ Auto-Virtual ของตัวแก้ไขโค้ดเป็น `1,500 บรรทัด / 85,000 ตัวอักษร` ทำให้ไฟล์สรุป 500–1,000 บรรทัดเปิดด้วย Editor ปกติได้ลื่นๆ',
      'แยก UI Editor ออกจาก AI Smart Outline: แม้ปิดโหมด Virtual บนหน้าจอแก้ไขไฟล์ ระบบเบื้องหลังก็ยังส่งเฉพาะสารบัญ + ตัวอย่างต้นไฟล์ให้ AI เพื่อประหยัด Token และให้ AI ค้นหาอ่านเองเท่าที่จำเป็น',
      'อัปเกรดระบบ Agentic Search & Read สไตล์ Claude (`largeFileEngine.ts` + `geminiService.ts`): รองรับการอ่านแท็ก `<search_file>` / `<read_range>` แบบไม่จำกัดลำดับแอตทริบิวต์, ข้ามบรรทัดสารบัญเพื่อดึงเนื้อหาจริงสูงสุด 3 จุด, ดึงทั้งหัวข้อ Markdown (`#`–`####`) อัตโนมัติเมื่อค้นเจอหัวข้อ, และวนค้นหา→เจาะอ่านเพิ่มได้สูงสุด 2 รอบพร้อมแสดงสถานะสดระหว่างค้นหา',
    ],
    testChecklist: [
      {
        id: 'v3-10-3-virtual-pref-persist',
        where: 'Workbench -> เมนู ... -> โหมดไฟล์ใหญ่ (Virtual)',
        howToTest:
          'เปิดไฟล์ยาว ~500 บรรทัด แล้วลองกดปิด "โหมดไฟล์ใหญ่ (Virtual)" จากนั้นสลับไปหน้าแชทแล้วกลับมาหน้าไฟล์ — ตัวแก้ไขต้องยังคงเป็นโหมดปกติ (ไม่เด้งกลับไปเปิด Virtual เอง)',
        action: 'workbench',
        actionLabel: 'เปิดหน้าไฟล์ Workbench',
      },
      {
        id: 'v3-10-3-claude-style-search',
        where: 'หน้าแชท เมื่อมีไฟล์ขนาดใหญ่ (>450 บรรทัด หรือ >28,000 ตัวอักษร) เปิดใน Context',
        howToTest:
          'ถามคำถามเจาะลึกถึงหัวข้อกลางไฟล์โดยไม่ต้องก๊อปข้อความมาวาง — ทีม AI จะใช้สารบัญแล้วรันค้นหา/ดึงเฉพาะหัวข้อนั้นมาอ่านเอง (ดูรายการค้นหา/อ่านย้อนหลังได้ในแถบ Activity ของข้อความ)',
      },
    ],
  },
  {
    version: 'v3.10.2',
    phaseNumber: 13,
    phaseLabel: 'Phase 13 · Multimodal UX',
    date: '2026-12-30',
    title: 'วางภาพจากคลิปบอร์ดตรงเข้าแชท (Ctrl+V) + Thumbnail พรีวิวภาพ/PDF พร้อมขยายเต็มจอในแชท',
    summary:
      'เพิ่มความเร็วในการแนบภาพแคปหน้าจอและเอกสารให้ลื่นระดับแอปแชทมืออาชีพ: วางภาพจากคลิปบอร์ด (Ctrl+V / Paste) หรือลากไฟล์มาวางลงช่องพิมพ์แชทได้ทันที พร้อมแสดงการ์ดรูปย่อ (Thumbnail) ของภาพและหน้าปก PDF บนฟองข้อความแชทและคลิกขยายดูภาพ/เปิดอ่านหน้า PDF เต็มจอได้ทันทีโดยไม่ต้องออกจากห้องแชท',
    changes: [
      'วางภาพจากคลิปบอร์ดตรงเข้าช่องแชท (`Ctrl+V` / Paste Image & Composer Drop): กดวางภาพแคปหน้าจอหรือไฟล์ในช่องพิมพ์แชทได้ทันที (ตั้งชื่อไฟล์พร้อมเวลาอัตโนมัติ เช่น `pasted-image-YYYYMMDD-HHMMSS.png`) รองรับวางหลายภาพพร้อมกัน, ลากวางไฟล์ลงกล่องพิมพ์ และเลือกหลายไฟล์พร้อมกันจากปุ่มคลิปหนีบกระดาษ',
      'การ์ด Thumbnail พรีวิวภาพ/PDF ในฟองข้อความแชท (`ChatAttachmentMeta`): แสดงรูปย่อขนาดกะทัดรัดของภาพจริงและหน้าปก PDF พร้อมข้อมูลขนาด/จำนวนหน้า/ที่มา (`วางจากคลิปบอร์ด` / `ลากวาง`) โดยอ้างอิงผ่าน `fileId` ใน IndexedDB เพื่อไม่ให้เปลืองพื้นที่ `localStorage`',
      'Lightbox ขยายดูภาพ & PDF เต็มจอในแชท: แตะรูปย่อหรือปุ่ม `ขยายดู` เพื่อเปิดดูภาพซูมได้ หรือเลื่อนอ่านหน้า PDF จริง + สลับดูข้อความที่สกัดได้ทันทีโดยไม่ต้องสลับออกจากหน้าแชท (กด `Esc` เพื่อปิด หรือกด `เปิดใน Workbench` เพื่อไปจัดการต่อ)',
    ],
    testChecklist: [
      {
        id: 'v3-10-2-paste-image',
        where: 'ช่องพิมพ์ข้อความในหน้าแชท (Chat Composer)',
        howToTest:
          'แคปหน้าจอหรือคัดลอกภาพลงคลิปบอร์ด แล้วกดวาง (Ctrl+V / แตะค้างเลือกวาง) ในช่องพิมพ์แชท — ระบบจะแนบภาพให้อัตโนมัติพร้อมขึ้นแถบยืนยันและการ์ดรูปย่อในห้องแชททันที',
      },
      {
        id: 'v3-10-2-chat-thumbnail-lightbox',
        where: 'การ์ดแจ้งแนบภาพ/PDF ในห้องแชท',
        howToTest:
          'แตะที่รูปย่อ Thumbnail หรือปุ่ม "ขยายดู" บนการ์ดในแชท — หน้าต่าง Lightbox เต็มจอจะเปิดขึ้นมาแสดงภาพจริง (ซูม/ดาวน์โหลดได้) หรือหน้าเอกสาร PDF จริงพร้อมปุ่มเลื่อนหน้าและสลับอ่านข้อความ',
      },
    ],
  },
  {
    version: 'v3.10.1',
    phaseNumber: 13,
    phaseLabel: 'Phase 13 · Multimodal Hotfix',
    date: '2026-12-30',
    title: 'แนบภาพ (PNG/JPG/WEBP) และ PDF จริง · พรีวิวหน้า PDF + ส่งให้ AI มองเห็นแบบ Multimodal Vision',
    summary:
      'แก้ปัญหาการอัปโหลดไฟล์ภาพ (.png/.jpg/.webp) และเอกสาร .pdf ที่เดิมถูกอ่านเป็นรหัสไบนารีอ่านไม่ออก ให้ระบบแปลงเป็นภาพจริง/หน้า PDF จริง พร้อมสกัดข้อความภาษาไทย-อังกฤษจาก PDF อัตโนมัติ, แสดงพรีวิวภาพและหน้า PDF บน `<canvas>` (รองรับ Android Chrome/PWA เต็มรูปแบบ), แสดงรูปย่อในแกลเลอรี และส่งภาพ/PDF จริงแบบ Multimodal ให้ทีม AI มองเห็นและอ่านได้ทันที',
    changes: [
      'ตัวประมวลผลไฟล์ไบนารีแบบเนทีฟ (`binaryFileProcessor.ts` + `pdfjs-dist`): อัปโหลดภาพ (.png/.jpg/.jpeg/.webp/.gif/.bmp/.avif) จะเก็บเป็นภาพจริงพร้อมปรับขนาดอัตโนมัติ (ไม่ล้น localStorage โดยเก็บตัวไฟล์เต็มใน IndexedDB) และอัปโหลด .pdf จะสกัดข้อความทีละหน้าพร้อมเรนเดอร์ภาพปกหน้าแรก',
      'Multimodal AI Transport (`lib/aiProxy.ts` & `geminiService.ts`): ส่งไฟล์ภาพและ PDF จริงเป็น `inlineData` (Gemini REST) และ `image_url` (OpenAI-compatible) พร้อมแนบข้อความที่สกัดจาก PDF ให้โมเดลทุกตัว (รวมถึง Termux CLI Bridge) อ่านเนื้อหาได้ครบถ้วน',
      'หน้าพรีวิวภาพ & PDF จริงใน Workbench (`BinaryMediaPreview.tsx`): ดูภาพจริงพร้อมปุ่มซูม `พอดีจอ / ขนาดจริง` + ดาวน์โหลดภาพต้นฉบับ, ดูเอกสาร PDF ทีละหน้าบน `<canvas>` พร้อมปุ่มเปลี่ยนหน้า/ซูม/ดาวน์โหลด PDF จริง และสลับแท็บไปอ่านหรือคลุมข้อความที่สกัดได้เพื่อส่งต่อให้ทีม AI',
      'Visual Gallery & Legacy Recovery: แสดงภาพจริงและภาพปกหน้าแรกของ PDF ในหน้า แกลเลอรี และตรวจจับไฟล์ภาพ/PDF เก่าที่เคยอัปโหลดก่อนอัปเดตพร้อมปุ่ม 1-Click อัปโหลดใหม่',
    ],
    testChecklist: [
      {
        id: 'v3-10-1-upload-image',
        where: 'ปุ่มคลิปหนีบกระดาษในช่องแชท หรือเมนูอัปโหลดใน Workbench',
        howToTest:
          'ลองแนบไฟล์ภาพ .png หรือ .jpg — ระบบจะเปิดแท็บ Preview แสดงภาพจริงทันที พร้อมระบุว่า "ทีม AI มองเห็นภาพนี้ได้" และเมื่อพิมพ์ถามเกี่ยวกับภาพ ทีม AI จะอธิบายรายละเอียดในภาพได้จริง',
        action: 'workbench',
        actionLabel: 'เปิดหน้าไฟล์ Workbench',
      },
      {
        id: 'v3-10-1-upload-pdf',
        where: 'ปุ่มคลิปหนีบกระดาษในช่องแชท -> เลือกไฟล์ .pdf',
        howToTest:
          'แนบเอกสาร .pdf แล้วตรวจสอบหน้า Preview: ควรเห็นหน้าเอกสาร PDF จริงพร้อมปุ่มเลื่อนหน้า/ซูม และกดสลับแท็บ "ข้อความที่สกัดได้" เพื่ออ่านข้อความภาษาไทยที่สกัดออกมาได้ชัดเจน',
        action: 'workbench',
        actionLabel: 'เปิดดูพรีวิว PDF',
      },
    ],
  },
  {
    version: 'v3.10.0',
    phaseNumber: 13,
    phaseLabel: 'Phase 13',
    date: '2026-12-26',
    title: 'GitHub Repo Studio (เชื่อมได้ทั้ง Personal Token & GitHub OAuth · Pull / Push / เปิด PR / CI Actions)',
    summary:
      'เชื่อมต่อแอปเข้ากับ GitHub Repository จริงได้ 2 แนวทางให้เลือกอิสระ (Personal Access Token ใช้งานทันทีทุกแพลตฟอร์ม หรือ GitHub OAuth 2.0 Login แบบเก็บ Token บนเซิร์ฟเวอร์) รองรับสร้าง Repo ใหม่, ดึงโค้ดจาก Repo เข้า Workbench, ส่งหลายไฟล์พร้อมกันใน Commit เดียว หรือแตก Branch + เปิด Pull Request อัตโนมัติ และส่งผล GitHub Actions CI ที่พังให้ทีม AI ช่วยแก้ในคลิกเดียว',
    changes: [
      'รองรับการเชื่อมต่อ GitHub 2 แนวทางในหน้าเดียว (เลือกสลับได้ตลอด): โหมด Personal Access Token (PAT) ใช้ได้ทันทีบน AI Studio / Vercel / มือถือ PWA พร้อมคู่มือสิทธิ์แบบย่อในตัว และโหมด GitHub OAuth 2.0 ("Sign in with GitHub") ที่แลก Token และส่งคำขอผ่าน Express Proxy ฝั่งเซิร์ฟเวอร์โดยไม่ส่ง Token ลงเบราว์เซอร์',
      'เลือก & สร้าง GitHub Repository ใหม่จากในแอป: ค้นหา Repo เดิม เปลี่ยน Branch ที่ใช้งาน จดจำ Repo ประจำแต่ละทีม หรือสร้าง Repo ใหม่ (Public/Private + Auto README) ได้ทันที',
      'ดึงไฟล์จาก GitHub เข้า Workbench (Selective Pull): เปิดดูโครงสร้างไฟล์ทั้งหมดของ Repo พร้อมตัวกรองซ่อน Binary / node_modules, ปุ่มเลือกไฟล์โค้ดหลักอัตโนมัติ, เลือกเก็บเป็นไฟล์เฉพาะแชทหรือไฟล์กลางทีม และปุ่มส่งรายชื่อไฟล์ให้ทีม AI วิเคราะห์ต่อทันที',
      'ส่งไฟล์ขึ้น GitHub แบบ Atomic Multi-File Commit & Safe Pull Request: รวมหลายไฟล์ใน Workbench เป็น Commit เดียวผ่าน Git Data API (รองรับทั้ง Repo ว่างที่ยังไม่มี Commit แรก), เลือก Push ตรงเข้า Branch หรือแตก Branch ใหม่ + เปิด Pull Request ให้รีวิว Diff ก่อน Merge',
      'เช็กสถานะ GitHub Actions (CI / Build) & 1-Click ส่งให้ทีม AI ช่วยแก้: ดูรายการ Workflow Run ล่าสุดพร้อมสถานะผ่าน/พัง และกดส่งสรุป Job/Step ที่พังเข้าห้องแชทให้ทีม AI ช่วยวิเคราะห์และแก้โค้ดได้ทันที',
    ],
    testChecklist: [
      {
        id: 'v310-connect-github',
        where: 'แถบซ้าย -> GitHub Repo Studio หรือ Workbench -> เมนู "..." -> GitHub Repo Studio',
        howToTest:
          'ลองสลับแท็บ Personal Token (PAT) และ GitHub OAuth Login จากนั้นเชื่อมด้วย PAT (หรือ OAuth หลังตั้งค่า Secrets) แล้วเช็กว่าชื่อบัญชีและรายการ Repo โหลดขึ้นมาครบ',
        action: 'github-studio',
        actionLabel: 'เปิด GitHub Repo Studio',
      },
      {
        id: 'v310-pull-push-pr',
        where: 'GitHub Repo Studio -> แท็บ "ดึงไฟล์ (Pull)" และ "ส่งขึ้น GitHub (Push/PR)"',
        howToTest:
          'เลือก Repo -> ดึงไฟล์บางส่วนเข้า Workbench -> ให้ทีม AI แก้โค้ด -> เปิดแท็บส่งขึ้น GitHub เลือกโหมด "แตก Branch ใหม่ + เปิด Pull Request" แล้วกดส่งเพื่อเช็กลิงก์ Commit และ PR บน GitHub',
        action: 'github-studio',
        actionLabel: 'ทดสอบ Pull / Push / PR',
      },
    ],
  },
  {
    version: 'v3.9.0',
    phaseNumber: 12,
    phaseLabel: 'Phase 12',
    date: '2026-12-25',
    title: 'รวมเล่มหลายไฟล์พร้อมสารบัญอัตโนมัติ (PDF / DOCX / HTML / MD) & Visual Gallery คลังภาพใน Workbench',
    summary:
      'เลือกหลายไฟล์ใน Workbench เช่น GDD + แผนภาพ SVG + หน้าเว็บ HTML มารวมเล่มเป็นเอกสารเดียวพร้อมหน้าปกและสารบัญคำนวณเลขหน้าจริง (รองรับทั้ง PDF, Word .docx, Interactive HTML E-Book และ Markdown) พร้อมเพิ่มแท็บ Visual Gallery / Media Shelf ดูรูปย่อภาพร่างและรายงานทั้งหมดที่ทีมเคยสร้างได้ในหน้าเดียว',
    changes: [
      'Multi-File Combined PDF Book Export พร้อมสารบัญคำนวณเลขหน้าจริง: เลือกและเรียงลำดับบทได้อิสระ ปรับชื่อหนังสือ คำโปรย ผู้จัดทำ โทนกระดาษขาว/มืด แนวตั้ง/แนวนอน A4 โดยระบบจัดหน้าทีละบทเพื่อไม่ให้ค้างบนมือถือ และคำนวณเลขหน้าเริ่มต้นของทุกบทใส่ในสารบัญอัตโนมัติอย่างแม่นยำ',
      'รองรับส่งออกรวมเล่มครบ 4 ฟอร์แมต: นอกจาก PDF Book (.pdf) ยังส่งออกเป็น Word Book (.docx เปิดได้จริงใน Google Docs/Word พร้อมแบ่งหน้าและฝังภาพแผนภาพ SVG), Interactive HTML E-Book (.html ไฟล์เดียวมีแถบสารบัญคลิกข้ามบท + ภาพ SVG ซูมไม่แตก + สั่งพิมพ์ Vector PDF) และ Markdown Bundle (.md)',
      'Visual Gallery / Media Shelf ใน Workbench: เพิ่มแท็บ "แกลเลอรี" ข้าง Code / Preview / Diff แสดงการ์ดพรีวิวรูปย่อจริงทั้งภาพ SVG, หน้าเว็บ HTML/Canvas และปกรายงาน Markdown (พร้อมหัวข้อย่อยและรูปย่อ SVG ที่ฝังด้านใน)',
      'กรอง ค้นหา และติ๊กเลือกรวมเล่มจากแกลเลอรีได้ทันที: มีตัวกรองแยกหมวด (ภาพ & รายงาน / ภาพ SVG / HTML / รายงาน .md / ทุกไฟล์) ช่องค้นหา ปุ่มโหลดเร็วรายใบ (PDF / PNG / DOCX / .md / .svg) และช่องติ๊กเลือกหลายการ์ดเพื่อส่งเข้าหน้ารวมเล่มได้ในคลิกเดียว',
    ],
    testChecklist: [
      {
        id: 'v390-visual-gallery',
        where: 'Workbench -> แท็บ "แกลเลอรี" (ข้าง Code / Preview / Diff)',
        howToTest:
          'สลับไปที่แท็บ "แกลเลอรี" ลองกดกรองตามประเภทไฟล์ (ภาพ SVG / HTML / รายงาน .md) ดูรูปย่อพรีวิวของแต่ละไฟล์ กดเปิดดูหรือกดโหลดเร็วบนการ์ด และลองติ๊กเลือกหลายไฟล์',
        action: 'workbench',
        actionLabel: 'เปิด Workbench & แกลเลอรี',
      },
      {
        id: 'v390-book-export',
        where: 'Workbench -> ปุ่ม "รวมเล่ม" บนแถบเครื่องมือ หรือปุ่ม "รวมเล่ม PDF / DOCX" ในแกลเลอรี',
        howToTest:
          'เลือกไฟล์รายงาน .md และภาพ .svg อย่างน้อย 2 ไฟล์ ลองกดเลื่อนขึ้น-ลงจัดลำดับบท ตั้งชื่อหนังสือ แล้วกดสร้าง PDF Book (.pdf), Word Book (.docx) หรือ Interactive HTML (.html) เพื่อตรวจดูหน้าปกและสารบัญอัตโนมัติ',
        action: 'workbench',
        actionLabel: 'เปิดหน้าต่างรวมเล่ม',
      },
    ],
  },
  {
    version: 'v3.8.1',
    phaseNumber: 11,
    phaseLabel: 'Phase 11.1',
    date: '2026-12-25',
    title: 'แก้บั๊ก PDF หน้าขาว, PNG ค้าง, สร้างไฟล์ Word (.docx) แท้, ปุ่มโหลด .md และแก้ UI ล้นบนมือถือ',
    summary:
      'ยกเครื่องเอนจินส่งออกไฟล์ให้ทำงานจริง 100% บน Android Chrome: แก้ PDF ไม่ให้เป็นหน้าขาวว่าง, แก้ PNG ไม่ให้หมุนค้าง, เปลี่ยน Word เป็นไฟล์ .docx มาตรฐานเปิดได้ใน Google Docs/Word พร้อมภาพ SVG, เพิ่มปุ่มโหลด .md ชัดเจน, แก้ชื่อไฟล์/ปุ่มล้นกรอบบนมือถือ และเอาแถบชิปสกิลรกหน้าแชทออก',
    changes: [
      'แก้บั๊ก PDF หน้าขาวว่าง: เปลี่ยนจากการแคปข้าม iframe มาเรนเดอร์บน Offscreen Stage ภายในเอกสารเดียวกัน (opacity: 1) พร้อมแปลงแผนภาพ <svg> ด้านในเป็นภาพคมชัดล่วงหน้าก่อนประกอบหน้า A4 PDF',
      'แก้บั๊กโหลด PNG หมุนวนค้าง: เพิ่มตัวทำความสะอาดสัญลักษณ์ XML (& -> &amp;) ในโค้ด SVG ที่ AI เขียน พร้อมกำหนด Timeout ชัดเจนและระบบ Fallback ไปแคปผ่าน DOM/Canvas อัตโนมัติ',
      'ไฟล์ Word (.docx) มาตรฐานเปิดได้จริง: แทนที่ไฟล์ .doc แบบเดิมด้วยตัวสร้างไฟล์ .docx (Office Open XML ZIP via JSZip) เต็มรูปแบบ รองรับหัวข้อ ตาราง โค้ด และฝังภาพแผนภาพ SVG ลงในไฟล์ Word เปิดได้ทันทีใน Google Docs / Microsoft Word / WPS',
      'โหลดเอกสารเป็น .md ได้โดยตรง: ปุ่มดาวน์โหลดบนการ์ดไฟล์ในแชท, พรีวิว Markdown ใน Workbench, เมนู "..." และบล็อกข้อความ เปลี่ยนเป็นปุ่มระบุสกุลชัดเจน เช่น "โหลด .md" / "โหลด .svg"',
      'แก้ UI ล้นกรอบบนมือถือ + หน้าแชทคลีนขึ้น: ปรับ AgentActivityLog, FileOpsBlock และ ProposalStagingCard ให้ตัดบรรทัดชื่อไฟล์ยาวอัตโนมัติ (break-all) และแยกแถวปุ่ม Action ให้อยู่ในกรอบสวยพอดี พร้อมนำแถบชิปสกิลที่รกเหนือช่องพิมพ์แชทออก (จัดการได้จากปุ่มสกิล ✨ เหมือนเดิม)',
    ],
    testChecklist: [
      {
        id: 'v381-pdf-docx-md',
        where: 'การ์ดไฟล์รายงานในแชท หรือ แท็บ Preview ใน Workbench',
        howToTest:
          'ลองกดปุ่ม "PDF", "Word (.docx)" และ "โหลด .md" จากรายงานที่มีแผนภาพ SVG ตรวจดูว่า PDF มีเนื้อหาภาษาไทยและแผนภาพครบไม่ขาวว่าง และไฟล์ .docx เปิดอ่านใน Google Docs / Word บนมือถือได้ปกติ',
        action: 'workbench',
        actionLabel: 'เปิด Workbench ทดสอบส่งออก',
      },
      {
        id: 'v381-png-mobile-ui',
        where: 'บล็อกภาพ SVG ในแชท และหน้าแชทบนจอมือถือ',
        howToTest:
          'ลองกดปุ่ม "PNG" บนภาพ SVG ดูว่าดาวน์โหลดภาพได้จริงไม่หมุนค้าง ตรวจว่าชื่อไฟล์ยาวๆ และแถวปุ่มในการ์ดไฟล์ไม่ล้นขอบซ้าย-ขวา และไม่มีแถบชิปสกิลรกเหนือช่องพิมพ์แชทแล้ว',
      },
    ],
  },
  {
    version: 'v3.8.0',
    phaseNumber: 11,
    phaseLabel: 'Phase 11',
    date: '2026-12-25',
    title: 'สร้างภาพ/แผนภาพด้วยโค้ด SVG & Canvas + ส่งออกรายงาน PDF (พร้อมภาพ SVG) และไฟล์ทุกฟอร์แมต',
    summary:
      'สั่งให้ทีม AI ร่างภาพคอนเซปต์ แผนระบบ Infographic ด้วยโค้ด SVG / HTML+Canvas แล้วแสดงเป็นภาพสดทันทีในห้องแชท พร้อมระบบสร้างและดาวน์โหลดไฟล์จริงทั้ง PDF (รองรับภาษาไทย + ตาราง + แผนภาพ SVG ในตัว), PNG ความละเอียดสูง, SVG, Word (.doc) และไฟล์ต้นฉบับทุกฟอร์แมตจากทั้งในแชทและ Workbench',
    changes: [
      'Auto-Rendered Inline Visual Artifacts (Claude-style): บล็อก ```svg และ Infographic/Canvas ```html ในห้องแชทจะเรนเดอร์เป็นภาพสดอัตโนมัติทันทีที่พิมพ์เสร็จ พร้อมปุ่มโหลด PNG, PDF, SVG/โหลดไฟล์ และขยายเต็มจอได้ทันที',
      'Real Thai-Safe PDF (+ Embedded SVG) & Multi-Format Export Engine: เครื่องมือส่งออกฝั่งไคลเอนต์ (jspdf + html2canvas-pro) รองรับแปลงรายงาน Markdown ที่ฝังแผนภาพ ```svg ด้านใน รวมถึงไฟล์ HTML/SVG เป็นเอกสาร A4 PDF หลายหน้าภาษาไทยคมชัด, ภาพ HD PNG, เอกสาร Word (.doc), พิมพ์ Vector PDF และดาวน์โหลดไฟล์ต้นฉบับ (.csv, .json, .html, .svg, .md, .txt)',
      'Direct Download บนการ์ดไฟล์ในแชท: ทั้งการ์ดข้อเสนอไฟล์ (ProposalStagingCard) และการ์ดไฟล์ที่สร้างอัตโนมัติ (FileOpsBlock) มีปุ่มกดโหลด PDF / PNG / Word / โหลดไฟล์ต้นฉบับ ได้ทันทีจากห้องแชทโดยไม่ต้องเข้า Workbench',
      '3 Built-In Studio Skills & ทางลัดในเมนู "+": เพิ่มสกิล /visual-sketch (วาดภาพคอนเซปต์ & แผนภาพ SVG/Canvas), /pdf-report (สร้างรายงาน PDF + ภาพ SVG) และ /file-deliverable (สร้างไฟล์พร้อมดาวน์โหลดทุกฟอร์แมต) พร้อมปุ่มลัด "วาดภาพ SVG" และ "สร้างไฟล์ PDF" ในเมนูเครื่องมือ "+"',
      'Export Studio ใน Workbench & Fullscreen Preview: เพิ่มเมนูส่งออกครบชุด (PNG มืด/ขาว, PDF กระดาษขาว/ธีมมืด, SVG, HTML, Word, Vector Print) ในหน้าต่าง UIPreviewModal, เมนู "..." ของ Workbench, หัวพรีวิว Markdown และปุ่ม PNG/PDF บนแผนภาพ Mermaid',
    ],
    testChecklist: [
      {
        id: 'v380-visual-svg',
        where: 'ช่องพิมพ์แชท -> ปุ่ม "+" -> "วาดภาพ SVG" (หรือพิมพ์สั่งตรงๆ)',
        howToTest:
          'สั่งทีมให้วาดแผนภาพระบบหรือร่างภาพคอนเซปต์ด้วย SVG ดูว่าบล็อก SVG โชว์เป็นภาพสดในแชททันทีที่พิมพ์จบ แล้วลองกดปุ่ม "PNG" และ "PDF" บนหัวการ์ดเพื่อดาวน์โหลดลงเครื่อง',
        action: 'skills',
        actionLabel: 'เปิดดู Skills วาดภาพ & PDF',
      },
      {
        id: 'v380-pdf-report',
        where: 'ช่องพิมพ์แชท -> ปุ่ม "+" -> "สร้างไฟล์ PDF" หรือแท็บพรีวิว Markdown ใน Workbench',
        howToTest:
          'สั่งทีมให้สรุปงานเป็นไฟล์รายงานพร้อมแผนภาพ SVG แล้วกดปุ่ม "PDF" หรือ "Word" บนการ์ดไฟล์ในแชท (หรือในแท็บ Preview ของ Workbench) เพื่อตรวจดูเอกสาร PDF ภาษาไทยที่มีแผนภาพ SVG ฝังอยู่จริง',
        action: 'workbench',
        actionLabel: 'เปิด Workbench',
      },
    ],
  },
  {
    version: 'v3.7.0',
    phaseNumber: 10,
    phaseLabel: 'Phase 10',
    date: '2026-12-24',
    title: 'Animated Splash Screen, Home Hub, ธีม SVG แบบตกแต่ง, Agent Live Status, SillyTavern PNG Card Studio & Live Regex Tester',
    summary:
      'ยกระดับประสบการณ์เปิดแอปให้เหมือน Native Studio ด้วยหน้า Boot Splash แบบมีแอนิเมชัน หน้าหลัก Home Hub รวมงานที่ทำค้างและแม่แบบเริ่มงานด่วน ระบบสลับ Layout Style แบบเรียบ vs แบบตกแต่ง SVG 4 ธีมใหม่ สถานะทีม AI มีชีวิตตามบทบาท พร้อมเครื่องมือสายสร้างสรรค์เต็มรูปแบบ: SillyTavern Card Studio (ส่งออก PNG Card จริง) และ Live Regex Tester',
    changes: [
      'Animated Studio Boot Splash Screen: หน้าเปิดแอปสไตล์ Native พร้อมโลโก้ SVG วงโคจรเรืองแสงและแถบสถานะโหลดทีม/ไฟล์จาก IndexedDB จริง ตั้งค่าได้ในศูนย์ตั้งค่า (เต็มรูปแบบ ~1 วิ / โหมดเร็ว ~0.4 วิ / ปิด) พร้อมปุ่มแตะข้ามและปุ่มลองเล่นซ้ำ',
      'Dual Layout Style (แบบเรียบ vs แบบตกแต่ง SVG 4 ธีมใหม่): แยกโหมด "แบบเรียบ (Clean IDE · 6 ธีม)" กับ "แบบตกแต่ง (Ornate · SVG)" ที่มีฉากหลังลายเส้น SVG และพื้นผิวกระจกฝ้า 4 ธีมเฉพาะตัว — Celestial Observatory (หอดูดาวทองคำ), Botanical Conservatory (เรือนกระจกมรกต), Kyoto Lantern (เกียวโตยามค่ำ) และ Gilded Ivory Atelier (พอร์ซเลนทองโหมดสว่าง)',
      'Home Hub / Continue Working Dashboard: หน้าหลักรวม "แชทล่าสุดที่ทำค้าง", "ไฟล์ที่เพิ่งแก้ใน Workbench", แม่แบบเริ่มงานด่วน 4 ชุด (เกม HTML5 / นิยาย / การ์ด SillyTavern / Web UI หลายไฟล์) และทางลัดเครื่องมือสตูดิโอ ตั้งเปิดอัตโนมัติตอนเข้าแอปหรือกดกลับจาก Sidebar ได้ทุกเมื่อ',
      'Agent Live Status & Typing Personality: แถบสถานะตอน AI กำลังตอบเปลี่ยนเป็นข้อความมีชีวิตตามบทบาทและเครื่องมือที่กำลังทำงานจริง (เช่น "Red Team กำลังจับผิดและหาช่องโหว่...", "Dev กำลังเขียนและเตรียม Patch ลง Workbench...") พร้อมแอนิเมชันคลื่นเสียงสีประจำตัวของสมาชิกแต่ละคน',
      'SillyTavern Character Card Visual Studio (PNG Card จริง): ฟอร์มแก้การ์ด V2 ครบทุกฟิลด์ (รูปปก, Description, Personality, Scenario, First Message, Alternate Greetings, System/Post-History, Embedded Lorebook + ตัวนับ Token) รองรับนำเข้า .png/.json/ไฟล์ Workbench และฝัง chara tEXt chunk + CRC32 ส่งออกเป็นไฟล์ .png ใช้ลากเข้า SillyTavern ได้จริงทันที',
      'Live Regex Tester & SillyTavern Script Builder: ทดสอบ Regex พร้อม Flag (g/i/m/s/u) ไฮไลต์จุดจับคู่ ตาราง Capture Groups ($1, $2...) เห็นผล Replace สด มีสูตรลัดสาย SillyTavern (เช่น ซ่อน <think>, จับ Status Block) ดึงข้อความจากไฟล์ Workbench และนำเข้า/ส่งออก SillyTavern Regex JSON ได้ทันที',
    ],
    testChecklist: [
      {
        id: 'v370-ornate-themes',
        where: 'ศูนย์ตั้งค่า -> หน้าตา & การแสดงผล -> รูปแบบเลย์เอาต์ (Clean vs Ornate · SVG)',
        howToTest:
          'ลองสลับเป็น "แบบตกแต่ง (Ornate · SVG)" แล้วไล่กดเปลี่ยนทั้ง 4 ธีม (Celestial, Botanical, Kyoto, Gilded Ivory) เพื่อดูฉากหลัง SVG และโทนสีที่เปลี่ยนทันที รวมถึงลองกดปุ่ม "ลองเล่น Splash" เพื่อดูหน้าโหลดตอนเปิดแอป',
        action: 'settings-appearance',
        actionLabel: 'เปิดตั้งค่าธีม & Splash',
      },
      {
        id: 'v370-home-hub',
        where: 'แถบซ้ายบน -> "หน้าหลัก (Home Hub)"',
        howToTest:
          'เปิด Home Hub ตรวจดูรายการแชทล่าสุดที่ทำค้าง ไฟล์ที่เพิ่งแก้ และลองกดเริ่มงานด่วนจากแม่แบบ (เช่น เกม HTML5 หรือ Web UI หลายไฟล์) เพื่อดูระบบสร้างห้องและไฟล์เริ่มต้นอัตโนมัติ',
        action: 'home-hub',
        actionLabel: 'เปิดหน้าหลัก Home Hub',
      },
      {
        id: 'v370-card-studio',
        where: 'แถบซ้าย -> "SillyTavern Card Studio" หรือเมนู "..." ใน Workbench',
        howToTest:
          'กรอกชื่อตัวละคร บทเปิด เพิ่ม Alternate Greeting และ Lorebook ลองอัปโหลดรูปปก (หรือปล่อยว่างให้สร้างการ์ดอัตโนมัติ) แล้วกด "Export .png Card" จากนั้นลองกด "นำเข้า PNG / JSON" ด้วยไฟล์ .png ที่เพิ่งโหลดเพื่อยืนยันว่าข้อมูลการ์ดถูกฝังอยู่ใน PNG จริง 100%',
        action: 'card-studio',
        actionLabel: 'เปิด Card Studio',
      },
      {
        id: 'v370-regex-tester',
        where: 'Workbench -> ปุ่ม "..." -> "Live Regex Tester" หรือแถบซ้าย',
        howToTest:
          'เปิด Live Regex Tester ลองกดสูตรลัด "ซ่อน <think>" หรือ "จับ Status Block" ตรวจไฮไลต์จุดจับคู่ ตาราง Capture Groups และผล Replace สด จากนั้นลองกด Export ST Regex .json หรือบันทึกเข้า Workbench',
        action: 'regex-tester',
        actionLabel: 'เปิด Live Regex Tester',
      },
    ],
  },
  {
    version: 'v3.6.0',
    phaseNumber: 9,
    phaseLabel: 'Phase 9',
    date: '2026-12-22',
    title: 'Multi-File Live Preview Bundle & แชร์ชุดทีม + Pipeline + สกิลในไฟล์เดียว (.json)',
    summary:
      'รันพรีวิว UI ที่แยกไฟล์ HTML / CSS / JS / React JSX หลายไฟล์เข้าด้วยกันอัตโนมัติทั้งใน Workbench และก่อนกดรับ Patch พร้อมระบบส่งออกและนำเข้าชุดทีม AI + สูตร Pipeline + Skills Library ในไฟล์ .json ชุดเดียว (ไม่ติด API Key หรือแชทส่วนตัว)',
    changes: [
      'Multi-File Live Preview Bundler: โหลดและรวมไฟล์ CSS (<link> + @import), Script (<script src>) และ Local Module Import ของ React JSX/TSX (./Component.tsx, ./styles.css, ./data.json) เข้าหน้าพรีวิว UI อัตโนมัติ พร้อมแถบ Bundle Status และปุ่มสลับดูไฟล์เดี่ยว/รวมไฟล์ 1 คลิก',
      'Smart Asset Preview สำหรับไฟล์ CSS/JS: เมื่อกดดูโหมดพรีวิวที่ไฟล์ .css หรือ .js ใน Workbench หรือในการ์ดข้อเสนอแก้ไฟล์ (Proposal) ระบบจะจับคู่กับไฟล์ .html หลักที่เรียกใช้ให้อัตโนมัติ พร้อมพรีวิวเทียบก่อน/หลังแก้ CSS/JS สดๆ และส่งออกเป็นไฟล์ .html เดี่ยวที่รวม CSS/JS ครบพร้อมเปิดนอกแอป',
      'Studio Bundle Share (.studio-bundle.json): ส่งออกและนำเข้า ชุดทีม AI + สูตรภารกิจ Auto (Pipeline) + สกิล + เซ็ตสกิล ในไฟล์เดียว ตัดข้อมูลละเอียดอ่อน (API Key / แชทส่วนตัว / ไฟล์โปรเจกต์) ออกอัตโนมัติ เหมาะสำหรับแชร์สูตรเวิร์กโฟลว์หรือย้ายข้ามโปรเจกต์',
      'Cherry-Pick & Smart ID Remapping: เลือกติ๊กเฉพาะทีม/Pipeline/สกิลที่ต้องการส่งออก รองรับทั้งอัปโหลดไฟล์และวาง JSON จากคลิปบอร์ด เลือกโหมดนำเข้า "เก็บทั้งคู่" หรือ "ทับรายการชื่อ/ID เดียวกัน" พร้อมเชื่อมโยงรหัสสมาชิกนำ (ownerMemberId) และสกิลประจำขั้น (skillIds) ใน Pipeline ให้อัตโนมัติไม่หลุด',
    ],
    testChecklist: [
      {
        id: 'v360-multifile-preview',
        where: 'Workbench -> สร้างหรือเปิด index.html + styles.css + app.js ในแชทเดียวกัน -> แท็บ "พรีวิว"',
        howToTest:
          'สร้างไฟล์ index.html ที่อ้าง <link rel="stylesheet" href="styles.css"> และ <script src="app.js"></script> พร้อมไฟล์ styles.css และ app.js จากนั้นกดแท็บพรีวิว ดูแถบ "รวมไฟล์แล้ว (2)" ลองกดปุ่ม "ดูไฟล์เดี่ยว" เทียบผล และลองสลับไปคลิกไฟล์ styles.css แล้วกดแท็บพรีวิวเพื่อดูระบบจับคู่ index.html ให้อัตโนมัติ',
        action: 'workbench',
        actionLabel: 'เปิด Workbench',
      },
      {
        id: 'v360-proposal-css-preview',
        where: 'การ์ดข้อเสนอแก้ไฟล์ (Proposal) ในแชท เมื่อ AI เสนอแก้ไฟล์ .css หรือ .js ที่เชื่อมกับ .html',
        howToTest:
          'ให้ทีม AI เสนอแก้ไฟล์ styles.css หรือ index.html แล้วกดแท็บ "พรีวิว UI ก่อนรับ" และสลับ "เทียบก่อน / หลัง" เพื่อดูผลลัพธ์ของไฟล์ที่รวม CSS/JS แล้วก่อนกด Accept',
      },
      {
        id: 'v360-bundle-export',
        where: 'แถบทีมซ้าย -> "แชร์ชุดทีม / Pipeline" หรือ ศูนย์ตั้งค่า -> ไฟล์ & พื้นที่จัดเก็บ -> "แชร์ชุดทีม / Pipeline / สกิล (.json)"',
        howToTest:
          'เปิดหน้าต่างแชร์ชุด ลองติ๊กเลือกทีม + สูตร Pipeline + สกิล ตั้งชื่อชุด แล้วกด "ดาวน์โหลด .json" หรือ "คัดลอก JSON" เพื่อเช็คว่าไฟล์สะอาด ไม่มี API Key ติดมาด้วย',
        action: 'bundle-share',
        actionLabel: 'เปิดหน้าแชร์ชุด',
      },
      {
        id: 'v360-bundle-import',
        where: 'หน้าต่างแชร์ชุด -> แท็บ "นำเข้าชุด (.json)"',
        howToTest:
          'วาง JSON ที่เพิ่งคัดลอกหรืออัปโหลดไฟล์ .studio-bundle.json ตรวจการ์ดพรีวิวจำนวนทีม/Pipeline/สกิล ลองโหมด "เก็บทั้งคู่" + ติ๊ก "สลับไปใช้งานทีมที่นำเข้าทันที" แล้วกดนำเข้า จากนั้นเช็กใน Pipeline Builder ว่ารหัสสมาชิกนำและสกิลประจำขั้นยังเชื่อมตรงครบ',
        action: 'bundle-share',
        actionLabel: 'ทดสอบนำเข้าชุด',
      },
    ],
  },
  {
    version: 'v3.5.1',
    phaseNumber: 8,
    phaseLabel: 'Phase 8 · UI Polish',
    date: '2026-12-22',
    title: 'ยกเครื่อง UI/UX ทั้งแอปให้คลีนและโปร่งแบบ Claude (Mobile-First Declutter)',
    summary:
      'แก้ปัญหาแถบเครื่องมือล้นจอและปุ่มซ้อนหลายชั้นทั่วทั้งแอป ยุบแถบหัวแชท 3 ชั้นและปุ่มเหนือกล่องพิมพ์ 4 แถวให้เหลือแค่หัวแชท 1 แถว + กล่องพิมพ์สไตล์ Claude พร้อมปุ่ม "+" เปิดแผ่นเครื่องมือสตูดิโอแบบจัดหมวดหมู่ รวมถึงจัดระเบียบ Workbench, Sidebar และแถบเมนูด้านล่างบนมือถือใหม่ทั้งหมด โดยเก็บฟีเจอร์เดิมครบ 100%',
    changes: [
      'Chat Header 1 แถวโปร่งโล่ง: ยุบแถบรายชื่อสมาชิกและแถบเฟสการทำงาน (Workshop Phase) เข้าไปในแผงพับได้เมื่อแตะชื่อทีม + สถานะสมาชิก ทำให้พื้นที่อ่านแชทบนมือถือเพิ่มขึ้นกว่าเท่าตัว',
      'กล่องพิมพ์แชทสไตล์ Claude + Studio Tools Sheet: รวมปุ่ม 11 ปุ่มที่เคยวางซ้อน 4 แถวไว้ในปุ่ม "+" (Bottom Sheet บนมือถือ / Popover บนเดสก์ท็อป) แบ่งเป็น 3 หมวดชัดเจน (สั่งทีม & ภารกิจ Auto / เครื่องมือ & ห้องทดสอบ / โหมดการทำงาน) พร้อมแถบสรุปโหมดสั้นๆ ที่แตะแก้ได้ทันที',
      'หน้าต้อนรับแชทใหม่แบบเรียบหรู: เปลี่ยนกล่องข้อความเริ่มต้นให้เป็นหน้าต้อนรับกลางจอพร้อมอวตารทีมและ 3 ปุ่มลัดเริ่มงานทันที',
      'Artifact Workbench 2 แถวเดี่ยวไม่ตัดบรรทัดซ้อน: ยุบแถบกรองขอบเขตและปุ่มจัดการไฟล์ 5 ปุ่มเข้าไปในเมนู "..." (Overflow Menu), ทำให้แถบ Code/Preview/Diff เรียงบรรทัดเดียวเสมอ และให้แถบ Folder Tree บนมือถือเปิดแบบ Drawer ลอยทับแทนการบีบโค้ด',
      'Sidebar & แถบเมนูล่างมือถือคลีนขึ้น: เอาปุ่มคู่มือซ้ำซ้อนและวงเล็บตัวเลขรกๆ เช่น ไฟล์ (0) ออก เปลี่ยนเป็นตัวเลขและจุดแจ้งเตือนแบบเรียบสะอาดตาพร้อมเส้นขีดบอกแท็บที่เลือก',
    ],
    testChecklist: [
      {
        id: 'v351-chat-declutter',
        where: 'หน้าห้องแชทหลัก (ทั้งบนมือถือและเดสก์ท็อป)',
        howToTest:
          'เช็คหัวแชทว่าเหลือแถวเดียว ลองแตะที่ชื่อทีมเพื่อกาง/พับรายชื่อสมาชิกและเฟสงาน จากนั้นแตะปุ่ม "+" ในกล่องพิมพ์แชทเพื่อเปิด Studio Tools Sheet และทดสอบเข้าถึง ภารกิจ Auto, Auto ถก, Bridge, Playtest และ Podcast',
      },
      {
        id: 'v351-workbench-clean',
        where: 'แท็บไฟล์ / Artifact Workbench -> ปุ่ม "..." มุมขวาบน และแถบ Code / Preview / Diff',
        howToTest:
          'เปิด Workbench บนหน้าจอมือถือ เช็คว่าแถบด้านบนและแถบ Code/Preview/Diff ไม่ตัดบรรทัดซ้อนกัน ลองกด "..." เพื่อกรองขอบเขตไฟล์ ย้ายไฟล์ หรือดาวน์โหลด .zip และลองเปิด Folder Tree ดูแบบ Drawer',
        action: 'workbench',
        actionLabel: 'เปิด Workbench',
      },
      {
        id: 'v351-sidebar-nav',
        where: 'แถบทีม (Sidebar) และแถบนำทางด้านล่างบนมือถือ',
        howToTest:
          'เช็คแถบทีมว่าไม่มีปุ่มซ้ำซ้อนและการ์ด API + ตั้งค่าด้านล่างดูเป็นระเบียบ และเช็คแถบเมนูด้านล่างบนมือถือ (ทีม / แชท / ไฟล์ / ตั้งค่า) ว่าอ่านง่าย ไม่มีวงเล็บ (0) รกตา',
      },
    ],
  },
  {
    version: 'v3.5.0',
    phaseNumber: 8,
    phaseLabel: 'Phase 8',
    date: '2026-12-22',
    title: 'Activity Timeline แบบพับได้ + การ์ดส่งไม้ต่อ, Custom Pipeline Builder, เทียบ Diff ข้ามแชท & Style Inspector',
    summary:
      'ยกเครื่องการติดตามงานแบบโปร่งใสเหมือน Claude Code ด้วยแถบ "อ่าน/แก้ไฟล์ X ไฟล์ >" พับดูขั้นตอนได้ การ์ดรายงานใครทำอะไรอยู่/ส่งไม้ต่อให้ใคร พร้อม Phase 8 ครบชุด: สร้างสูตรภารกิจ Auto เอง กำหนดคนนำแต่ละขั้น เทียบ Diff ไฟล์ข้ามแชท และปรับสี/ระยะห่างสดบนตัวเลือกจุด UI',
    changes: [
      'Claude-Style Collapsible Activity Timeline: แถบสรุปขั้นตอนใต้หัวข้อความ AI (เช่น "อ่านไฟล์ 1 ไฟล์, แก้ไขไฟล์ 2 ไฟล์, ส่งไม้ต่อ 1 ขั้น >") พับเก็บอัตโนมัติ กดกางเพื่อดูไทม์ไลน์ทีละขั้นพร้อมเลขบรรทัด คำค้น และปุ่ม "เปิดไฟล์" ทันที',
      'Structured Agent Handoff & Sub-Batch Progress Card: รองรับแท็ก <work_status> และ <batch> แสดงชัดเจนว่าใครกำลังทำอะไรอยู่ (Owner / Current), ความคืบหน้าแต่ละ Sub-batch (เสร็จแล้ว/กำลังทำ/รอคิว) และปุ่ม 1-Click "ส่งไม้ต่อให้ [คนถัดไป]"',
      'Custom Pipeline Builder (สร้างสูตรภารกิจ Auto เอง): สร้าง คัดลอก แก้ไข ลำดับขั้น และลบสูตร Pipeline ของตัวเอง กำหนด "สมาชิกนำ (Lead Owner)" เฟสการทำงาน สกิลประจำขั้น และคำสั่งต่อขั้น พร้อมพรีวิวสายพานส่งไม้ต่อ (A → B → C) และปุ่ม "บันทึก & เริ่มรันเลย"',
      'Cross-Chat File Diff ใน Workbench: เพิ่มปุ่ม "เทียบ Diff" ในหมวด "แชทอื่นในทีม" เพื่อเทียบโค้ดทีละท่อน (Hunk-by-Hunk) กับไฟล์ในแชทปัจจุบัน เลือกติ๊กเฉพาะท่อนที่ต้องการมารวมหรือคัดลอกเป็นไฟล์ใหม่ได้ทันที',
      'Visual Style Inspector ในตัวเลือกจุด UI: อ่านสไตล์จริง (สีพื้นหลัง, สีตัวอักษร, ขนาดฟอนต์, Padding, มุมโค้ง) ของ Element ที่จิ้มเลือก ปรับลองดูผลสดในพรีวิวได้ทันที และส่งคำสั่งแก้ CSS/Tailwind อัตโนมัติเข้าแชท',
      'ซ่อมการจำค่าตั้งค่า v3.3–v3.4 ข้ามรีโหลดใน storage.ts ให้ครบทุกฟิลด์ (เสียงแยกเหตุการณ์, Auto-Compact, Voice Director, ขอบเขตไฟล์เริ่มต้น)',
    ],
    testChecklist: [
      {
        id: 'v350-activity-handoff',
        where: 'ข้อความตอบกลับจากทีม AI ในห้องแชท (หลังสั่งแก้ไฟล์หรือรันภารกิจ Auto)',
        howToTest:
          'ลองสั่งทีมอ่าน/แก้ไฟล์หรือรันภารกิจ Auto 1 รอบ แล้วสังเกตแถบ "อ่าน/แก้ไฟล์ X ไฟล์ >" กดกางดูไทม์ไลน์ กด "เปิดไฟล์" และตรวจการ์ดรายงานสถานะ + ปุ่ม "ส่งไม้ต่อให้ ..."',
      },
      {
        id: 'v350-pipeline-builder',
        where: 'ปุ่ม "ภารกิจ Auto" เหนือช่องพิมพ์แชท -> "+ สร้าง/แก้สูตร"',
        howToTest:
          'เปิด Pipeline Builder กดสร้างสูตรใหม่หรือคัดลอกจากสูตรเดิม ลองกำหนด "สมาชิกนำ" และ "สกิลประจำขั้น" ให้แต่ละขั้น ดูสายพานส่งไม้ต่อ (A → B → C) แล้วกด "บันทึก & เริ่มรันเลย"',
        action: 'pipeline-builder',
        actionLabel: 'เปิด Pipeline Builder',
      },
      {
        id: 'v350-cross-chat-diff',
        where: 'Workbench -> แท็บไฟล์ -> ส่วน "แชทอื่นในทีม" -> ปุ่ม "เทียบ Diff"',
        howToTest:
          'มีไฟล์ในแชทอื่นอย่างน้อย 1 ไฟล์ จากนั้นเปิดแชทปัจจุบันแล้วกด "เทียบ Diff" ที่ไฟล์จากแชทอื่น เลือกไฟล์เป้าหมายเพื่อดู Diff ทีละท่อน แล้วลองติ๊กเลือกท่อนและกด "รวมเฉพาะท่อนที่เลือก"',
        action: 'workbench',
        actionLabel: 'เปิด Workbench',
      },
      {
        id: 'v350-style-inspector',
        where: 'Workbench -> โหมดพรีวิว UI -> เปิด "เลือกจุด UI" -> จิ้ม Element -> กด "ปรับสไตล์"',
        howToTest:
          'เปิดไฟล์ HTML/React ในโหมดพรีวิว กดเลือกจุด UI จิ้มปุ่มหรือการ์ดใดก็ได้ กดปุ่ม "ปรับสไตล์" ลองเปลี่ยนสีพื้นหลัง/ขนาดฟอนต์/มุมโค้งดูผลสดในพรีวิว แล้วกดส่งคำสั่งเข้าแชท',
        action: 'workbench',
        actionLabel: 'ไปที่ UI Preview',
      },
    ],
  },
  {
    version: 'v3.4.0',
    phaseNumber: 7,
    phaseLabel: 'Phase 7',
    date: '2026-12-21',
    title: 'Bible Auto-Conflict, ต้นทุน Token รายตลับ, เสียงแจ้งเตือนแยกเหตุการณ์, Auto-Compact & Playtest วางข้างแชท',
    summary:
      'ครบชุด Phase 7 และเก็บงานจูนที่ค้างทั้งหมด: ป้องกันกฎ Project Bible ขัดแย้งกันอัตโนมัติ คำนวณค่าใช้จ่ายรายตลับ API ตั้งโทนเสียงแจ้งเตือนแยกเหตุการณ์ ย่อความจำแชทอัตโนมัติพร้อมดูดกฎเข้า Bible สั่งปรับทิศทางกลาง Pipeline วาง Playtest ข้างแชทบนเดสก์ท็อป และหน้า Update Log แบบย่อขยายได้',
    changes: [
      'Project Bible Auto-Conflict Check & Audit: ตรวจจับอัตโนมัติเมื่อ AI ส่ง <bible_upsert> ที่ขัดแย้งหรือทับกฎเดิม พร้อมหน้าต่างเทียบซ้าย/ขวาให้เลือกเก็บกฎเดิม ผสาน หรือแทนที่ และปุ่ม "ตรวจกฎชนกัน" ภายใน Project Bible',
      'Custom Cost per 1M Tokens & Cost Ledger: กำหนดราคา Input/Output USD ต่อ 1M Token แยกรายตลับ API (พร้อมสูตรสำเร็จรูปและค่า $0 สำหรับ Local CLI Bridge) และคำนวณยอด USD + ประมาณการเงินบาท (THB) ในหน้า API Usage',
      'Per-Event Custom Notification Tone: ตั้งโทนเสียงแจ้งเตือนแยกคนละเสียงสำหรับ 4 เหตุการณ์ (ทีมตอบจบ / เสนอแก้ไฟล์ / Auto-Debate จบ / สรุปรายงานประชุม) พร้อมปุ่มทดลองฟังสดทีละเหตุการณ์',
      'Auto-Memory Compaction & Auto-Bible Sync: ตั้งเกณฑ์ย่อความจำแชทอัตโนมัติ (16 / 24 / 36 / 50 ข้อความ) พร้อมตัวเลือกสกัดกฎสำคัญเข้า Project Bible อัตโนมัติระหว่างย่อความจำ',
      'Pipeline Checkpoint Steering & Desktop Docked Playtest: ช่องพิมพ์โน้ตปรับทิศทางก่อนอนุมัติขั้นถัดไปในโหมดภารกิจ Auto และปุ่มวางหน้าต่าง Playtest ข้างแชท (Split-Pane) บนเดสก์ท็อปโดยไม่ปิดจอตอนส่งผลให้ทีมแก้',
      'Collapsible Update Log: หน้าต่างประวัติอัปเดตย่อ/ขยายได้ทั้งระดับเวอร์ชัน ระดับหัวข้อ และระดับข้อทดสอบ พร้อมปุ่มขยาย/ย่อทั้งหมดเพื่อความสะอาดอ่านง่าย',
    ],
    testChecklist: [
      {
        id: 'v340-bible-conflict',
        where: 'Project Bible -> ปุ่ม "ตรวจกฎชนกัน" หรือเมื่อ AI ส่ง <bible_upsert> ทับกฎเดิม',
        howToTest:
          'เปิด Project Bible ลองสร้างกฎ 2 ข้อที่ขัดแย้งกันแล้วกด "ตรวจกฎชนกัน" หรือใช้ /bible-curator ให้ AI เสนอกฎทับกฎเดิมเพื่อดูหน้าต่างเทียบซ้าย/ขวา (เก็บกฎเดิม / ผสาน / แทนที่)',
        action: 'bible',
        actionLabel: 'เปิด Project Bible',
      },
      {
        id: 'v340-token-cost',
        where: 'ศูนย์ตั้งค่า -> API Presets (หัวข้อราคาต่อ 1M Token)',
        howToTest:
          'เปิดหน้า API Presets เลือกตลับ API แล้วลองกดสูตรราคาสำเร็จรูปหรือใส่ราคา Input/Output USD เอง (ตลับ Local CLI Bridge จะตั้งเป็น $0 อัตโนมัติ)',
        action: 'api',
        actionLabel: 'ตั้งราคา API',
      },
      {
        id: 'v340-usage-ledger',
        where: 'แถบซ้าย -> API Usage & Latency',
        howToTest:
          'ส่งข้อความในแชท 1 รอบแล้วเปิด API Usage เพื่อดูการ์ดต้นทุนรวม (USD + ประมาณการ THB), คอลัมน์ต้นทุนรายตลับ และค่าใช้จ่ายต่อการเรียกแต่ละครั้ง',
        action: 'usage',
        actionLabel: 'ดูค่าใช้จ่าย',
      },
      {
        id: 'v340-event-tones',
        where: 'ศูนย์ตั้งค่า -> หมวด "เสียงพูด & แจ้งเตือน"',
        howToTest:
          'เลือกโทนเสียงแจ้งเตือนแยกสำหรับแต่ละเหตุการณ์ (ตอบแชท / แก้ไฟล์ / Auto-Debate / สรุปประชุม) แล้วกดปุ่ม Play ข้างช่องเพื่อฟังเสียงแยกทีละเหตุการณ์',
        action: 'settings-voice',
        actionLabel: 'ตั้งค่าเสียงแจ้งเตือน',
      },
      {
        id: 'v340-auto-compact',
        where: 'ศูนย์ตั้งค่า -> หมวด "AI & ห้องแชท" -> ย่อความจำแชทอัตโนมัติ',
        howToTest:
          'ลองเปิดสวิตช์ Auto-Memory Compaction เลือกเกณฑ์จำนวนข้อความ (16/24/36/50) และสวิตช์ Auto-Bible Sync จากนั้นรีเฟรชเพื่อยืนยันว่าค่าถูกจำไว้',
        action: 'settings-ai',
        actionLabel: 'ตั้งค่า Auto-Compact',
      },
      {
        id: 'v340-pipeline-playtest',
        where: 'ปุ่ม "ภารกิจ Auto" (ตอนติด Checkpoint Pause) และปุ่ม "Playtest" -> "วางข้างแชท"',
        howToTest:
          'รันภารกิจ Auto แบบเปิด Checkpoint Pause เพื่อลองพิมพ์โน้ตปรับทิศทางก่อนอนุมัติขั้นถัดไป และบนจอคอมลองเปิด Playtest แล้วกด "วางข้างแชท" เพื่อลองส่งรายงานแก้โดยไม่ปิดหน้า Playtest',
        action: 'playtest',
        actionLabel: 'เปิด Playtest',
      },
    ],
  },
  {
    version: 'v3.3.0',
    phaseNumber: 6,
    phaseLabel: 'Phase 6',
    date: '2026-12-21',
    title: 'ศูนย์ตั้งค่าสตูดิโอจริงจัง (Settings Control Center) & ระบบ Update Log + คู่มือเทสในแอป',
    summary:
      'รวบรวมการตั้งค่าทั้งหมดออกจากหัวแชทมาอยู่ในศูนย์ตั้งค่า 6 หมวดจริงจัง พร้อมหน้าต่าง Update Log ที่มีเช็กลิสต์ "ควรเทสจากตรงไหน" และปุ่มพาไปเปิดฟีเจอร์นั้นทันที',
    changes: [
      'สร้างระบบ Update Log ในแอป แสดงเวอร์ชัน วันที่อัปเดต ประวัติแยก Phase 1–6 แบบตรงตามโค้ดจริง พร้อมเช็กลิสต์สำหรับกดติ๊กติดตามการเทสและปุ่มพาไปเปิดหน้านั้นทันที',
      'อัปเกรด Studio Settings เป็นศูนย์ตั้งค่า 6 หมวดเต็มรูปแบบ (หน้าตา, AI & ห้องแชท, เสียงพูด & แจ้งเตือน, ไฟล์ & พื้นที่จัดเก็บ, การเชื่อมต่อ & เครื่องมือ, เวอร์ชัน & อัปเดต)',
      'ตั้งค่าเริ่มต้นใหม่ที่จำข้ามรีโหลดได้จริง: ภาษาไมค์ (TH/EN), ความเร็ว Podcast TTS, โหมดอ่าน Podcast อัตโนมัติ, ขอบเขตไฟล์เริ่มต้น (เฉพาะแชทนี้/กลางทีม), โหมด Engine และโหมดไฟล์เริ่มต้น',
      'ย้ายจุดเข้าตั้งค่าให้ชัดเจนที่แถบซ้ายและปุ่ม "ตั้งค่า" บนแถบล่างมือถือ พร้อมปุ่มดู Update Log และจุดแจ้งเตือนเมื่อมีเวอร์ชันใหม่',
      'จัดระเบียบ Phase 1–6 ทั้งหมดจากโค้ดจริง และวางลำดับ Phase 7–8 ถัดไปลงใน PROJECT_STATUS.md และในหน้า Update Log',
    ],
    testChecklist: [
      {
        id: 'v330-settings-hub',
        where: 'แถบซ้ายล่าง "ตั้งค่าสตูดิโอ" หรือแถบล่างมือถือปุ่ม "ตั้งค่า"',
        howToTest:
          'กดเปิดศูนย์ตั้งค่าแล้วลองสลับดูทั้ง 6 หมวด (หน้าตา, AI, เสียงพูด/แจ้งเตือน, ไฟล์/พื้นที่, การเชื่อมต่อ, เวอร์ชัน) ลองเปลี่ยนความเร็ว Podcast หรือขอบเขตไฟล์เริ่มต้นแล้วรีเฟรชหน้าเพื่อตรวจว่าค่าถูกจำไว้',
        action: 'settings-ai',
        actionLabel: 'เปิดศูนย์ตั้งค่า',
      },
      {
        id: 'v330-storage-meter',
        where: 'ศูนย์ตั้งค่า -> หมวด "ไฟล์ & พื้นที่จัดเก็บ"',
        howToTest:
          'ตรวจดูจำนวนทีม แชท ข้อความ ไฟล์เฉพาะแชท ไฟล์กลางทีม และขนาดข้อมูลจริงในเครื่อง พร้อมลองเปลี่ยนค่าเริ่มต้นการสร้างไฟล์ใหม่',
        action: 'settings-workspace',
        actionLabel: 'ดูพื้นที่จัดเก็บ',
      },
      {
        id: 'v330-update-log',
        where: 'แถบซ้ายปุ่ม "อัปเดต v3.3.0" หรือศูนย์ตั้งค่า -> หมวด "เวอร์ชัน & อัปเดต"',
        howToTest:
          'ลองกดติ๊กเช็กลิสต์เทสในหน้านี้และสลับไปดูแท็บ "Roadmap เฟสถัดไป" เพื่อตรวจสอบลำดับ Phase 7–8',
      },
    ],
  },
  {
    version: 'v3.2.0',
    phaseNumber: 5,
    phaseLabel: 'Phase 5',
    date: '2026-12-21',
    title: 'Self-Healing UI Preview, พรีวิว Patch ก่อนรับ, Playtest Sandbox & Voice Director',
    summary:
      'ปิดลูปการสร้าง UI และทดสอบเกม/การ์ด SillyTavern ครบวงจร พร้อมโหมดสั่งงานด้วยเสียงภาษาไทยและฟังทีม AI ถกแบบ Podcast',
    changes: [
      'Live Error Catcher & 1-Click Auto-Fix ใน UI Preview: ดัก Runtime/Promise/Console/Babel Error สดจากพรีวิว พร้อมปุ่ม "ส่ง Error ให้ทีมแก้อัตโนมัติ"',
      'พรีวิว UI ก่อนกดรับ Patch ในการ์ด Proposal: กดสลับแท็บ "พรีวิว UI ก่อนรับ" ดูแบบหลังแก้หรือเทียบก่อน/หลังสด (รองรับการพรีวิวเฉพาะท่อน Hunk ที่ติ๊กไว้ด้วย)',
      'Playtest Simulator Sandbox: ห้องจำลองลองเล่นจริง (SillyTavern / Game Loop / Interactive Story / Prompt อิสระ) ดึงการ์ด JSON + Project Bible ได้อัตโนมัติ ติดแท็กจุดหลุดบทแล้วกด "ส่งผลให้ทีมแก้สด" กลับเข้าแชท',
      'Voice Director Mode: ปุ่มไมค์สั่งงานด้วยเสียง (ไทย/อังกฤษ) ข้างช่องส่ง + โหมด Podcast TTS อ่านคำตอบทีม AI แยกโทนตามตัวละครพร้อมปุ่มลำโพงทุกข้อความและแถบควบคุม Play/Pause/Skip/ความเร็ว',
    ],
    testChecklist: [
      {
        id: 'v320-playtest',
        where: 'แถบเครื่องมือเหนือช่องพิมพ์แชท -> ปุ่ม "Playtest"',
        howToTest:
          'เปิด Playtest เลือกโหมด Roleplay หรือ Game Loop ติ๊กแนบ Project Bible/ไฟล์ พิมพ์ลองเล่น 1–2 เทิร์น กดติดแท็กจุดตรวจ แล้วลองกด "ส่งผลให้ทีมแก้สด"',
        action: 'playtest',
        actionLabel: 'เปิด Playtest',
      },
      {
        id: 'v320-voice',
        where: 'ปุ่มไมค์ข้างปุ่ม "ส่ง" และปุ่ม "ฟัง Podcast" เหนือช่องแชท / ไอคอนลำโพงบนหัวข้อความ AI',
        howToTest:
          'กดปุ่มไมค์ลองพูดภาษาไทยเพื่อดูข้อความเข้าช่องพิมพ์ และกดไอคอนลำโพงบนข้อความ AI หรือเปิด "ฟัง Podcast" เพื่อฟังเสียงอ่านแยกโทน',
        action: 'settings-voice',
        actionLabel: 'ตั้งค่าเสียงพูด',
      },
      {
        id: 'v320-proposal-preview',
        where: 'การ์ดข้อเสนอแก้ไฟล์ (Proposal) ในแชท เมื่อ AI เสนอไฟล์ .html / .svg / .jsx',
        howToTest:
          'กดแท็บ "พรีวิว UI ก่อนรับ" และลองสลับ "เทียบก่อน / หลัง" ก่อนกด Accept หรือลองใส่โค้ดที่มี Error ในหน้าพรีวิวเพื่อดูแถบ "ส่ง Error ให้ทีมแก้อัตโนมัติ"',
      },
    ],
  },
  {
    version: 'v3.1.0',
    phaseNumber: 4,
    phaseLabel: 'Phase 4',
    date: '2026-12-20',
    title: 'แยกไฟล์เฉพาะแชท vs กลางทีม, เลือกจุด UI สด, ตรวจ Diff ทีละท่อน & ภารกิจ Auto',
    summary:
      'จัดระเบียบไฟล์แยกตามประวัติแชทไม่ให้ตีกัน พร้อมเครื่องมือชี้เป้าแก้ UI ด้วยตา อนุมัติ Diff ทีละท่อน และรันภารกิจหลายขั้นอัตโนมัติ',
    changes: [
      'Per-Chat Scoped Files: แยก "เฉพาะแชทนี้" กับ "ไฟล์กลางทีม" พร้อมแถบกรองด้านบน Workbench, สารบัญ 3 หมวด (เฉพาะแชทนี้ / ไฟล์กลางทีม / แชทอื่นในทีม), ปุ่มดึงมา/แชร์ทีม และจำไฟล์ที่เปิดแยกตามแชท',
      'Visual UI Element Picker ("เลือกจุด UI"): กดชี้ปุ่มหรือการ์ดในหน้าพรีวิวสด ระบบดึง Selector + ขนาด + โค้ด/บรรทัด พร้อมช่องพิมพ์คำสั่ง "สั่งแก้จุดนี้" ส่งตรงเข้าแชท',
      'Hunk-by-Hunk Diff Review ("เลือกทีละท่อน"): ติ๊กเลือกอนุมัติหรือย้อนกลับเฉพาะท่อนที่ต้องการได้ทั้งในหน้า Diff ของ Workbench และในการ์ด Proposal ในแชท',
      'Autonomous Multi-Step Mission Pipeline ("ภารกิจ Auto"): 3 สูตรสำเร็จ (สร้าง & ขัดเกลา / Workshop เต็มระบบ / ปั้น UI ระดับโปร) พร้อมแถบขั้นสดและ Checkpoint Pause พักรออนุมัติทีละขั้น',
    ],
    testChecklist: [
      {
        id: 'v310-scoped-files',
        where: 'แถบไฟล์ Workbench (ฝั่งขวา หรือแท็บ "ไฟล์" บนมือถือ)',
        howToTest:
          'ลองสร้างไฟล์ใหม่แบบ "เฉพาะแชทนี้" แล้วกดสร้างแชทใหม่ในทีมเดิม ตรวจว่าไฟล์ไม่ปนกัน และลองเปิดดูหมวด "แชทอื่นในทีม" ในสารบัญไฟล์เพื่อกด "ดึงมา" หรือ "แชร์ทีม"',
        action: 'workbench',
        actionLabel: 'เปิดหน้าไฟล์',
      },
      {
        id: 'v310-ui-picker',
        where: 'หน้าพรีวิวโค้ด HTML / SVG / JSX (ในแชทหรือใน Workbench) -> ปุ่ม "เลือกจุด UI"',
        howToTest:
          'เปิดพรีวิว UI แล้วกดปุ่ม "เลือกจุด UI" จากนั้นคลิกองค์ประกอบใดก็ได้บนจอ พิมพ์คำสั่งสั้นๆ แล้วกด "สั่งแก้จุดนี้"',
      },
      {
        id: 'v310-pipeline',
        where: 'แถบเครื่องมือเหนือช่องพิมพ์แชท -> ปุ่ม "ภารกิจ Auto"',
        howToTest:
          'เลือก 1 สูตร พิมพ์เป้าหมาย ติ๊กเปิด Checkpoint Pause แล้วกดเริ่มภารกิจ ตรวจแถบขั้นสดและปุ่มอนุมัติ/ข้าม/หยุด',
      },
    ],
  },
  {
    version: 'v3.0.0',
    phaseNumber: 3,
    phaseLabel: 'Phase 3',
    date: '2026-12-19',
    title: 'Direct Stream, Local CLI Bridge (:8901), Thinking Effort, External Bridge & แจ้งเตือน Android',
    summary:
      'ทะลุขีดจำกัด Timeout 60 วิของ Vercel รองรับเชื่อมต่อ Termux CLI บน Android, ปรับระดับการคิด, ย่อความจำแชท และแจ้งเตือนเมื่อ AI เสร็จ',
    changes: [
      'Direct Browser Stream & Seamless In-Place Continue: สตรีมตรงไม่ติด 60s Vercel timeout พร้อมแยกสาเหตุ Timeout vs Max Tokens และกดต่อท้ายบับเบิลเดิมเนียนๆ',
      'Standalone Local CLI Bridge (scripts/local-bridge.mjs พอร์ต 8901): เชื่อมต่อ agy / claude / codex จาก Termux หรือ PC โดยไม่ต้องผ่าน SillyTavern พร้อม Self-Healing probe และชุดโมเดล Gemini 4/3.x/2.5',
      'Reasoning / Thinking Effort (default/off/low/medium/high) + กล่องพับ "ความคิดเบื้องหลัง" และ 1-Click External Bridge สำหรับ Gemini Pro & Claude Pro/Max',
      'Smart Memory Compaction (ย่อความจำแชท), เซ็ตสกิลจำแยกตามแชท + /bible-curator, Re-parse แยกบับเบิลฟรี 0 Token พร้อม Undo และ Usage & Token Ledger',
      'ระบบแจ้งเตือน Android/PWA 5 โทนเสียง ปรับความดัง แยกเหตุการณ์ แบนเนอร์ในแอป และ Wake Lock + คู่มือ Studio Handbook',
    ],
    testChecklist: [
      {
        id: 'v300-cli-api',
        where: 'ศูนย์ตั้งค่า -> API Presets & Backend',
        howToTest:
          'ตรวจตลับ API / CLI Bridge (:8901), ทดสอบกด Sync Models และ Test Connection รวมถึงเช็ก Direct Browser Stream',
        action: 'api',
        actionLabel: 'เปิด API Presets',
      },
      {
        id: 'v300-bridge',
        where: 'เหนือช่องแชท -> ปุ่ม "Bridge (Gemini/Claude)"',
        howToTest:
          'เปิดหน้าต่าง Bridge ลองสลับแท็บ Gemini Pro / Claude Pro กดคัดลอก Prompt Pack และทดสอบวางคำตอบกลับเข้าห้องแชท',
        action: 'bridge',
        actionLabel: 'เปิด Bridge',
      },
      {
        id: 'v300-usage',
        where: 'แถบซ้าย -> API Usage & Latency หรือศูนย์ตั้งค่า',
        howToTest:
          'ตรวจสอบสถิติ Latency / TTFT / Token แยกตามแชทปัจจุบันหรือทั้งหมด',
        action: 'usage',
        actionLabel: 'เปิด Usage Ledger',
      },
    ],
  },
  {
    version: 'v2.0.0',
    phaseNumber: 2,
    phaseLabel: 'Phase 2',
    date: '2026-12-17',
    title: 'Artifact Workbench, Large-File Engine (IndexedDB), Skills Library & PWA',
    summary:
      'ยกระดับเป็นสตูดิโอทำงานจริงกับไฟล์ขนาดใหญ่หลักล้านตัวอักษร พร้อมคลังสกิล /skills, Google Search, Backup เข้ารหัส และติดตั้งเป็นแอป PWA',
    changes: [
      'Artifact Workbench: โฟลเดอร์เสมือน, ลากไฟล์วาง, ย้อนเวอร์ชัน, เทียบ Diff, เรนเดอร์ Mermaid SVG สด และส่งออก .zip',
      'Large-File Engine: เก็บไฟล์ใหญ่ลง IndexedDB, โหมด Smart Outline, 2-Pass Agentic Read/Search และ Virtualized Editor 60fps',
      'Skills Library (/skills): 14 สกิลสำเร็จรูป + สร้าง/นำเข้า/ส่งออกสกิลเอง + Google Search Grounding',
      'Encrypted Backup (AES-GCM 256) สำหรับย้ายเครื่อง, External AI Handoff Pack, 6 ธีมสี และ PWA Auto-Update บน Vercel',
    ],
    testChecklist: [
      {
        id: 'v200-skills',
        where: 'พิมพ์ / ในช่องแชท หรือเปิดคลัง Skills Library',
        howToTest:
          'ลองเปิด/ปิดสกิล บันทึกเซ็ตสกิลโปรด และตรวจว่าแต่ละแชทจำสกิลแยกกัน',
        action: 'skills',
        actionLabel: 'เปิด Skills',
      },
      {
        id: 'v200-backup',
        where: 'ศูนย์ตั้งค่า -> Backup / ย้ายเครื่อง',
        howToTest:
          'ทดสอบส่งออกไฟล์สำรอง .json (พร้อมลองตัวเลือกเข้ารหัส AES-256) เพื่อมั่นใจว่าย้ายเครื่องได้ปลอดภัย',
        action: 'backup',
        actionLabel: 'เปิด Backup',
      },
    ],
  },
  {
    version: 'v1.0.0',
    phaseNumber: 1,
    phaseLabel: 'Phase 1',
    date: '2026-12-15',
    title: 'Core Multi-Agent Group Chat, Auto-Debate, Branch Tree & Project Bible',
    summary:
      'วางรากฐานห้องประชุม Multi-Agent AI ภาษาไทยที่ถกเถียงกันเองได้ แตกแขนงแชทได้ และจำกฎโปรเจกต์ข้ามแชทผ่าน Project Bible',
    changes: [
      'ห้องแชททีม Multi-Agent รองรับ XML Stream และ Deep Roundtable พร้อม @Mention, Direct Summon, Mute สมาชิก และ Auto-Debate 2–5 รอบ',
      'Reply / ลากคลุมข้อความเพื่ออ้างอิงเฉพาะท่อน, แก้ไขและ Swipe สลับเวอร์ชันคำตอบ และแตกแขนงแชทเป็น Branch Tree',
      'การ์ดโหวตแนวทาง (Decision Vote Card), สรุปรายงานประชุม (Meeting Minutes) และ Project Bible ความจำหลักข้ามแชท',
    ],
    testChecklist: [
      {
        id: 'v100-bible',
        where: 'ปุ่ม "Bible" บนหัวห้องแชท',
        howToTest:
          'ลองเพิ่มหรือปักหมุดกฎเหล็กเข้า Project Bible แล้วเปิดแชทใหม่เพื่อยืนยันว่าทีมยังจำกฎเดิมได้',
        action: 'bible',
        actionLabel: 'เปิด Project Bible',
      },
    ],
  },
];

export const PLANNED_NEXT_PHASES: PlannedPhaseItem[] = [];
