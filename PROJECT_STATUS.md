# Project Status & Living Roadmap — Multi-Agent AI Studio & Artifact Workbench

> **Purpose:** Single source of truth for code-verified phase history, confirmed decisions, version tracking, ordered upcoming phases, and critical environment constraints. Update this file at the end of every implementation turn so any new chat or post-compaction session has full context with minimal tokens.

- **Current Version:** `v3.6.0` (`2026-12-22` — **Phase 1–9 Complete: Multi-File Live Preview Bundle & Portable Studio Bundle Share**)
- **In-App Changelog & QA Guide:** `/src/data/changelog.ts` + `/src/components/UpdateLogModal.tsx` (collapsible by version, section, and QA item)
- **Stack:** React 19 + TypeScript + Tailwind CSS v4 + Vite PWA + Express (`server.ts`, port `3000`) + Vercel Serverless (`/api/gemini/*.ts`) + Local-first `localStorage` & `IndexedDB` (`ma_studio_files_db_v1`) + Standalone Local CLI Bridge (`scripts/local-bridge.mjs`, port `8901`).
- **Primary User Environment:** Android Chrome PWA (mobile-first ergonomics, zero-overflow popovers) + Android Termux (`127.0.0.1:8901` Direct Browser Stream to `agy` / `claude` / `codex` CLIs).

---

## Code-Verified Chronological Phase History (Phase 1–9 Done)

### Phase 1 (`v1.0.0`) — Core Multi-Agent Studio Foundation ✅
- Multi-Agent Group Chat (`xml-stream` & `roundtable`), Team Editor & Custom Personas (`TeamEditorModal`, `data/presets.ts`), `@Mention` autocomplete, Direct Member Summon, Mute toggle.
- Auto-Debate loop (2–5 rounds with Pause/Resume & live Interject), Reply/Highlight Quote, Chat Branch Tree (`parentSessionId`), Edit & Swipe Turn Variants.
- Structured Decision Cards (`DecisionVoteCard`), 1-click Meeting Minutes (`MeetingMinutesModal`), and Persistent Project Bible (`ProjectBibleModal`) across chats/branches.

### Phase 2 (`v2.0.0`) — Artifact Workbench, Large-File Engine, Skills & PWA ✅
- Artifact Workbench (`ArtifactWorkbench.tsx`): Virtual Folder Tree, Multi-File Drag & Drop, `.zip` export (`utils/exporters.ts`), JSON validation, Live Markdown & Mermaid SVG (`MermaidBlock`), Version Rollback, and Selection-to-Chat.
- Large-File Engine (`utils/largeFileEngine.ts`, `utils/idbStorage.ts`, `VirtualizedCodeEditor.tsx`): IndexedDB multi-MB storage, Smart Outline Mode (`>28K chars / >450 lines`), 2-Pass Agentic Inspection (`<read_range>` / `<search_file>`), 60fps Virtualized Editor, External AI Handoff Pack (`ChatExportModal`).
- Studio Ecosystem: Skills Library (`data/skills.ts`, `SkillsModal`, `/web-search` Google Search Grounding), Multi-Preset API Cartridges + Auto-Fallback (`ApiSettingsModal`), 6 Studio Themes + Zen/Focus Mode (`data/themes.ts`), AES-256-GCM Encrypted Backup (`utils/crypto.ts`, `BackupModal`), PWA Install + Auto-Update (`vite-plugin-pwa`, `usePWAInstall`, `usePWAUpdate`, `PWAInstallButton`).

### Phase 3 (`v3.0.0`) — Speed, Reliability, CLI Bridge, Reasoning & Notifications ✅
- **Direct Browser Stream & Reliability (`lib/aiProxy.ts`, `services/geminiService.ts`):** Bypasses Vercel 60s Serverless timeout for Proxy/Gemini/`127.0.0.1:8901` with silent CORS fallback; 16,384 output cap; `timeout` vs `max_tokens` truncation tracking; Official Gemini 429 Grounding auto-recovery.
- **Seamless In-Place Continue (`stitchContinuationText`):** Appends continuation output onto truncated bubbles with 120-char overlap dedup and accumulated metrics.
- **Reasoning / Thinking Effort & Collapsible Thinking Box:** `default | off | low | medium | high` (`thinkingConfig` / `reasoning_effort`) + streamed `{ thought }` deltas.
- **Standalone Local CLI Bridge (`scripts/local-bridge.mjs`, port `8901`):** Single-port OpenAI-compatible bridge for Android Termux/PC (no SillyTavern required), dynamic `agy --help` flag probing (`--model`, `-p`, `--disable-slash-commands`), 120KB direct `-p` + auto-compact retry, `GET /health`, Gemini 4 / 3.x / 2.5 catalog.
- **1-Click External AI Bridge (`ExternalBridgeModal.tsx`):** 2-tab bridge for Gemini Pro App & Claude Pro/Max App/Web with auto-split bubble & proposal import.
- **Productivity & Notifications:** Smart Memory Compaction (`compactSessionHistory`), Per-Chat Saved Skill Sets & Reusable `SkillPreset` bundles, Auto-Bible Keeper (`/bible-curator` + `<bible_upsert>`), 0-Token Bubble Re-parse with Undo, Usage & Latency Ledger (`UsageStatsModal`), Reliable Android/PWA Notifications (`utils/notifications.ts`, 5 Web Audio tones, Wake Lock, In-App Banner), Interactive `HandbookModal`.

### Phase 4 (`v3.1.0`) — Visual UI Picker, Per-Chat Scoped Files, Hunk Diff & Mission Pipeline ✅
- **Per-Chat Scoped Files vs Shared Team Files:** Dual scope (`ProjectFile.sessionId` vs `null` shared team), Explorer filter bar (`ทั้งหมด`, `เฉพาะแชท`, `กลางทีม`, `แชทอื่น`), 3-section Explorer (`เฉพาะแชทนี้`, `ไฟล์กลางทีม`, collapsible `แชทอื่นในทีม` with 1-click Copy/Share), per-chat `activeFileId` & `contextFileIds`, branch file cloning, orphan cleanup.
- **Live UI Preview & Visual UI Element Picker (`uiPreviewBuilder.ts`, `UIPreviewFrame.tsx`, `UIPreviewModal.tsx`):** Sandboxed HTML/Tailwind/SVG/React JSX preview + hover highlight & click lock (`เลือกจุด UI`) extracting selector, dimensions, HTML, and source line range to send directly to chat.
- **Hunk-by-Hunk Diff Review (`utils/diff.ts`, `ArtifactWorkbench.tsx`, `ProposalStagingCard.tsx`):** Cherry-pick exact hunks (`computeDiffHunks` / `applySelectedHunks`) in both Workbench Diff View and Chat proposals.
- **Autonomous Multi-Step Mission Pipeline (`data/pipelinePresets.ts`, `ChatPane.tsx`, `App.tsx`):** 3 presets (`build-polish`, `full-workshop`, `ui-craft`), live horizontal stepper, optional **Checkpoint Pause** (`อนุมัติไปขั้นถัดไป` / `ข้ามขั้นนี้` / `พัก` / `หยุด`).

### Phase 5 (`v3.2.0`) — Self-Healing UI, Patch Preview, Playtest Sandbox & Voice Director ✅
- **Live Error Catcher & 1-Click Auto-Fix:** Captures runtime/promise/`console.error`/Babel JSX errors inside sandboxed UI Preview iframes via `postMessage` and sends structured error reports directly to the AI team in 1 click.
- **Preview UI Patch Before Accepting (`พรีวิว UI ก่อนรับ`):** Live preview tab inside `ProposalStagingCard.tsx` with **หลังแก้ (Patch)** and **เทียบก่อน / หลัง** split view (reflecting cherry-picked hunks before accepting).
- **Interactive Playtest Simulator Sandbox (`PlaytestModal.tsx` + `runPlaytestTurn`):** Live testbench for SillyTavern character cards (auto JSON V2 parser), game loops, and interactive stories with Project Bible + current files, per-turn issue tagging (`หลุดบท/OOC`, `กฎไม่ทำงาน`, `สำนวนแข็ง/ซ้ำ`, `ผ่าน/ดีมาก`), and 1-click diagnostic handoff to the team.
- **Voice Director Mode (`utils/voiceDirector.ts`, `ChatPane.tsx`):** Zero-cost Web Speech Recognition mic input (`th-TH` / `en-US`) + Multi-Agent Podcast TTS (`speechSynthesis`) with distinct pitch/rate per speaker, Android-safe chunking, per-message listen, Auto-Read, and floating player bar.

### Phase 6 (`v3.3.0`) — Dedicated Settings Control Center & In-App Update Log + QA Guide ✅
- **In-App Update Log & Interactive QA Test Guide (`data/changelog.ts` + `UpdateLogModal.tsx`):** Displays current version, release date, chronological Phase release history, Phase filter & search, persisted interactive QA checklist (`"จุดเข้า / วิธีเทส"`), 1-click **"พาไปเปิดหน้านี้"** deep-links, unread `"NEW"` badge (`loadLastSeenAppVersion`), and upcoming Roadmap tab.
- **Dedicated 6-Section Settings Control Center (`StudioSettingsModal.tsx`):** 6-section hub (`หน้าตา & การแสดงผล`, `AI & ห้องแชท`, `เสียงพูด & แจ้งเตือน`, `ไฟล์ & พื้นที่จัดเก็บ`, `การเชื่อมต่อ & เครื่องมือ`, `เวอร์ชัน & อัปเดต`) with live storage metrics (`StudioStorageStats`), Voice Director defaults, default File Scope, default Engine & File Intent, Thinking Effort, and API Preset switching.
- **Clean Dedicated Entry Points:** Promoted `ตั้งค่าสตูดิโอ` and Update Log into Sidebar and upgraded the Mobile Bottom Nav 4th tab to **`ตั้งค่า`**.

### Phase 7 (`v3.4.0`) — Smart Governance, Cost Analytics, Per-Event Audio & Studio Polish ✅
- **Project Bible Auto-Conflict Check & Audit (`utils/bibleConflict.ts`, `BibleConflictModal.tsx`, `ProjectBibleModal.tsx`):** Deterministic Thai + English conflict detection intercepting `<bible_upsert>` from team chat, External Bridge, and Auto-Compaction with a side-by-side resolution modal (`keep-old` / `merge` / `replace`), plus manual `"ตรวจกฎชนกัน"` audit inside Project Bible.
- **Custom Cost per 1M Tokens & Cost Ledger (`utils/pricing.ts`, `ApiSettingsModal.tsx`, `UsageStatsModal.tsx`):** Per-preset Input/Output USD pricing + quick pricing templates (`$0` default for `127.0.0.1` CLI Bridge), automatic cost recording per API call, and USD + approx THB cost KPIs, per-preset breakdown, and call-level cost tags.
- **Per-Event Custom Notification Tone (`StudioSettingsModal.tsx`, `App.tsx`):** Distinct Web Audio notification tone overrides for all 4 events (`teamReply`, `fileUpdate`, `autoDebateDone`, `meetingMinutes`) with live per-event preview buttons.
- **Auto-Memory Compaction & Auto-Bible Sync (`StudioSettingsModal.tsx`, `geminiService.ts`, `App.tsx`):** Configurable background auto-compaction trigger (`16 / 24 / 36 / 50` messages) with optional automatic `<bible_upsert>` extraction routed through conflict detection.
- **Pipeline Checkpoint Steering Note & Desktop Docked Playtest (`ChatPane.tsx`, `PlaytestModal.tsx`, `App.tsx`):** Mid-flight direction note input inside Pipeline `waiting_approval` banner injected into the next stage, plus 1-click `"วางข้างแชท / เต็มจอ"` desktop split-pane docking for Playtest without auto-closing on report send.
- **Collapsible Update Log (`UpdateLogModal.tsx`):** Multi-level collapsible release cards (latest expanded by default), collapsible inner sections (`สิ่งที่อัปเดต` / `วิธีเทส`), collapsible per-item QA instructions, and 1-click `"ขยายทั้งหมด / ย่อทั้งหมด"` toggle.

### Phase 8 (`v3.5.0` → `v3.5.1`) — Activity Timeline, Agent Handoffs, Custom Pipeline Builder, Cross-Chat Diff, Style Inspector & Full-App UI Declutter ✅
- **Claude-Style Collapsible Activity Timeline (`AgentActivityLog.tsx`, `geminiService.ts`, `App.tsx`, `ChatPane.tsx`):** Compact collapsible summary strip per agent message (`อ่านไฟล์ X ไฟล์, แก้ไขไฟล์ Y ไฟล์, ส่งไม้ต่อ Z ขั้น >`) expanding into a vertical timeline of 2-Pass file reads (`<read_range>` with line ranges), searches (`<search_file>`), created/edited files with clickable `"เปิดไฟล์"`, Bible updates, web search citations, and handoff arrows.
- **Structured Agent Handoff & Sub-Batch Progress Card (`streamParser.ts`, `AgentActivityLog.tsx`, `ChatPane.tsx`, `App.tsx`):** Parses `<work_status owner="..." current="..." next_owner="..." next="...">` + `<batch status="done|running|pending" owner="...">` (and synthesizes stage progress automatically during Pipelines) with a 1-click `"ส่งไม้ต่อให้ [คนถัดไป]"` trigger.
- **Custom Mission Pipeline Builder (`PipelineBuilderModal.tsx`, `data/pipelinePresets.ts`, `utils/storage.ts`, `App.tsx`, `ChatPane.tsx`):** Full CRUD modal to create, duplicate, edit, reorder, and delete custom multi-stage Mission Pipelines with per-stage **Lead Owner Member**, Workshop Phase, per-stage Skills, Directive, default Checkpoint Pause, live Handoff Flow preview (`A → B → C`), and `"บันทึก & เริ่มรันเลย"`.
- **Cross-Chat File Diff (`CrossChatDiffModal.tsx`, `ArtifactWorkbench.tsx`):** `"เทียบ Diff"` button on files in `"แชทอื่นในทีม"` opening a hunk-by-hunk diff modal against same-named or selected current-chat files with cherry-pick merge (`รวมเฉพาะท่อนที่เลือก`) or copy-as-new.
- **Visual Style Inspector in UI Picker (`uiPreviewBuilder.ts`, `UIPreviewFrame.tsx`):** Extracts computed styles (hex background/text color, font size, padding, border radius, font weight) on picked elements, live-previews inline style overrides inside the sandboxed iframe (`__studio_style_preview`), and emits targeted CSS/Tailwind patch prompts straight to chat.
- **Settings Reload Persistence Fix (`utils/storage.ts`):** Updated `loadUiPrefs()` to preserve all v3.3–v3.4 preferences cleanly across browser reloads.
- **Full-App Mobile-First UI/UX Declutter (`v3.5.1` — `ChatPane.tsx`, `ArtifactWorkbench.tsx`, `Sidebar.tsx`, `App.tsx`):**
  - Collapsed 3 stacked Chat headers into 1 crisp `h-12` bar + collapsible **Room Controls Drawer** (Members & Workshop Phases) and upgraded fresh chats to an atmospheric centered Welcome State.
  - Replaced the 4-row 11-button composer toolbar explosion with a unified Claude-style rounded Input Dock (`+` **Studio Tools Sheet** bottom-sheet/popover, `Paperclip`, `Sparkles`, quiet clickable mode indicator, `Mic`, `Send`).
  - Streamlined `ArtifactWorkbench.tsx` from 3 wrapping bars to 2 strictly single-line bars + `...` File Actions & Scope popover + mobile overlay FolderTree drawer + polished 2-action empty state.
  - Cleaned `Sidebar.tsx` (removed duplicate Handbook link, unboxed metadata counts, unified API & footer block) and refined Mobile Bottom Nav (`ทีม / แชท / ไฟล์ / ตั้งค่า` with crisp top active bar and no noisy `(0)` counts).

### Phase 9 (`v3.6.0`) — Multi-File Live Preview Bundle & Portable Studio Bundle Share ✅ *(Current)*
- **Multi-File Live Preview Bundler (`utils/uiPreviewBuilder.ts`, `UIPreviewFrame.tsx`, `UIPreviewModal.tsx`, `ArtifactWorkbench.tsx`, `ProposalStagingCard.tsx`):**
  - Automatically resolves and inlines local `<link rel="stylesheet">` (plus recursive CSS `@import` up to depth 5), `<script src>` (classic, ES module, and JSX/Babel), conventional sibling CSS/JS fallback when HTML has no explicit refs, and multi-file React JSX/TSX local module imports (`./Component.tsx`, `./styles.css`, `./data.json`, plus a `lucide-react` fallback SVG proxy so icon imports never crash previews).
  - Compact single-line **Bundle Status Strip** inside `UIPreviewFrame` displaying inlined assets, missing asset warnings, and a 1-click `"ดูไฟล์เดี่ยว / เปิดรวมไฟล์"` toggle; `.html` download in `UIPreviewModal` exports the complete self-contained bundled document.
  - **Smart Linked Asset Preview:** Previewing a `.css` or `.js` file in `ArtifactWorkbench` or inside `ProposalStagingCard` (`พรีวิว UI ก่อนรับ` + Before/After split) automatically pairs it with its linked `.html` entry (`findLinkedHtmlEntryForAsset`) and overlays patched content live.
- **Portable Studio Bundle Share (`utils/studioBundle.ts`, `StudioBundleModal.tsx`, `Sidebar.tsx`, `StudioSettingsModal.tsx`, `App.tsx`):**
  - Exports and imports **Teams + Pipelines + Skills + Skill Presets** in a single portable `.studio-bundle.json` file (strictly excluding API keys, private chats, and Workbench files, with optional `includeModelOverrides` toggle).
  - Supports cherry-pick selection, Download `.json` + Copy JSON, File Upload + Clipboard Paste + raw JSON editor, validation rejecting Full Backups cleanly, conflict resolution (`keep-both` vs `replace-matching`), automatic workspace initialization for imported teams, optional instant team switch, and full **ID remapping** so Pipeline stage `ownerMemberId` / `skillIds` and `SkillPreset.skillIds` stay wired after import.

---

## Ordered Next Phases (Planned — Do Not Start Until Confirmed)

### Phase 10 (`v3.7.0`) — Visual Project Bible, Memory Map & Cross-Project Intelligence *(Next)*
1. **Visual Project Bible & Memory Map:** Interactive graph view linking Project Bible rules, chat branches (Branch Tree), scoped Workbench files, and active Skills.
2. **Global Instant Search (`Cmd/Ctrl+K`):** Unified search across messages, Project Bible rules, Workbench file contents, and Pipelines across all chats in the team.
3. **Playtest Scenario Library & Scorecards:** Reusable Playtest test cases with automated rubric scorecards (character fidelity, Bible compliance, pacing) to compare runs before and after edits.

---

## Critical Constraints & Environment Lessons (Do Not Regress)
1. **No Browser Dialogs:** Never use `window.alert`, `window.confirm`, `window.prompt`, or `window.open`.
2. **Preserve Model Strings & Config:** Do not remove or mutate existing Gemini model strings or API settings.
3. **Android Termux `local-bridge.mjs`:**
   - Never use `req.on('close')` to kill child processes (Node v26 fires it immediately after body read → kills CLI in 26ms); always use `res.on('close')` guarded by `!responseFinished`.
   - Never rely on `which` on Termux; scan `PATH` + Termux `bin` via `fs`.
   - `agy` uses `--model` (not `-m`), `-p` direct up to 120KB, and `--disable-slash-commands`; probe `agy --help` dynamically.
4. **Vercel 60s Timeout:** Keep Direct Browser Stream working for Chat, Sync Models, and Test Connection (especially for `127.0.0.1` / `localhost`).
5. **Living Docs Rule:** Every implementation turn must update `PROJECT_STATUS.md`, `src/data/changelog.ts` (when releasing user-facing updates), `ARCHITECTURE.md` (if architecture changes), and `src/components/HandbookModal.tsx` (for user-facing features).
