# Multi-Agent AI Studio & Artifact Workbench

สตูดิโอระดมสมอง Multi-Agent AI ภาษาไทย พร้อมคลังไฟล์ Artifact Workbench, Live Mermaid Diagrams, Skills Library (`/skills` + Google Search Grounding), ระบบจัดการไฟล์ใหญ่ (IndexedDB + Virtualized Editor), และรองรับการติดตั้งเป็นแอป **PWA** + Deploy ขึ้น **Vercel** ฟรี

## ไฮไลต์ความสามารถหลัก (V3)
- **Multi-Agent Group Chat:** รองรับทั้ง **XML Stream** (เร็ว โต้ตอบหลายจังหวะใน 1 คอล) และ **Deep Roundtable** (แยกโมเดล/Temperature รายตัวละคร), `@Mention`, Direct Summon, **Auto-Debate 2–5 รอบ** (กดพัก/พิมพ์แทรกกลางวงได้), Edit & Regenerate พร้อมสลับเวอร์ชัน, และ Branch Tree
- **Reply & Highlight Quote:** กด Reply หรือลากคลุมข้อความใดๆ ในแชทเพื่ออ้างอิงเฉพาะท่อน
- **Skills Library (`/skills`) + Google Search จริง:** มี Starter Skills 8 ตัว (`/web-search`, `/red-team`, `/balance-math`, `/mermaid-diagram`, `/handoff-plan`, `/spec-architect`, `/socratic-coach`, `/exec-summary`) พร้อมสร้าง/Import/Export สกิลส่วนตัว
- **Live Mermaid Diagrams & Meeting Minutes:** เรนเดอร์บล็อก ```` ```mermaid ```` และไฟล์ `.mmd` เป็นภาพ SVG สด + ปุ่มสรุปรายงานประชุม 1 คลิกพร้อม Pin เข้า Project Bible
- **Large File Engine + Virtual Folder Tree + `.zip`:** เก็บไฟล์ขนาดใหญ่ลง IndexedDB, โหมด Outline + 2-Pass Agentic Read/Search, Virtualized Editor (ค้นหา RegEx, Go-to-Line, แก้ Chunk, ส่งช่วงบรรทัดเข้าแชท), ลากไฟล์วางได้ และส่งออก **External AI Handoff Pack**
- **API Preset Cartridges + Auto-Fallback + Usage Tracker:** สลับตลับ API ได้หลายชุด (Gemini API, Custom Proxy, OpenAI-Compatible), ตั้งตลับสำรองอัตโนมัติ และเก็บสถิติ Latency/Token ในเครื่อง
- **6 Curated Themes + Focus/Zen Mode + Encrypted Backup (AES-256)**
- **PWA Installable:** ติดตั้งเป็นแอปเต็มจอบน Android, iOS Safari, Windows และ macOS

---

## วิธี Deploy ขึ้น Vercel ผ่าน GitHub (1-Click)

โปรเจคนี้รองรับทั้ง **Express Server (`server.ts`)** และ **Vercel Serverless Functions (`/api/gemini/*.ts`)** พร้อมไฟล์ `vercel.json` เรียบร้อยแล้ว:

1. Push โค้ดนี้ขึ้น GitHub Repository ของคุณ
2. เข้า [vercel.com](https://vercel.com) → **Add New Project** → เลือก Repository นี้
3. **Environment Variables (ไม่บังคับ):**
   - คุณสามารถเพิ่ม `GEMINI_API_KEY` ในหน้า Vercel Settings เพื่อให้เปิดใช้ได้ทันทีโดยไม่ต้องกรอกคีย์ในหน้าเว็บ
   - หรือปล่อยว่างไว้ แล้วผู้ใช้แต่ละคนใส่ API Key / Proxy ส่วนตัวในเมนู **API Presets & Backend** ได้เลย (เก็บไว้ในเบราว์เซอร์ของเครื่องนั้นๆ)
4. กด **Deploy**

## รันบนเครื่อง (Local Development)

```bash
npm install
npm run dev
```

เปิดเบราว์เซอร์ที่ `http://localhost:3000`
