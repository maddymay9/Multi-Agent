# Architecture — Multi-Agent AI Studio & Artifact Workbench (V3)

## 1. Runtime & Deployment Parity (AI Studio + Local Node + GitHub/Vercel + PWA)
- **Shared AI Proxy Engine (`/lib/aiProxy.ts`):**
  - Supports **Official Gemini API** (`@google/genai` `ai.interactions.create` with automatic fallback to `v1beta/models/{model}:streamGenerateContent` on `400/403/404/429/503`, plus automatic **Google Search Grounding** quota recovery that retries cleanly without `google_search` and emits an inline SSE `notice` if free-tier grounding hits `429`), **Custom Gemini REST Proxy**, and **OpenAI-Compatible Proxy** (`/models`, `/chat/completions`).
  - Streams exact upstream token usage (`usage` SSE event from `interaction.usage`, `usageMetadata`, or OpenAI `usage`) alongside sanitized upstream error snippets.
  - Powers both `/server.ts` (Express + Vite dev/prod on port `3000`) and `/api/gemini/*.ts` (Vercel Web Standard Serverless Functions).
- **Vercel Configuration (`/vercel.json`):** Static Vite output (`dist`) + `/api/*` routing + SPA fallback excluding PWA manifest/SW/icons.
- **PWA (`vite-plugin-pwa` in `/vite.config.ts`):** Auto-updating Workbox Service Worker (`skipWaiting`, `clientsClaim`, `cleanupOutdatedCaches`), `manifest.webmanifest`, real PNG icons (`192`, `512`, maskable `512` with safe zone, iOS `180`), `usePWAInstall` + `usePWAUpdate` hooks, `PWAInstallButton`, `PWAUpdateToast`, and `OfflineIndicator`.

## 2. Core Data, Persistence & Large-File Engine
- **Hybrid Storage (`/src/utils/storage.ts` + `/src/utils/idbStorage.ts`):**
  - Lightweight metadata, chats, Project Bible, API Presets, Skills, UI preferences (themes, notification tones/volume/event filters, ledger visibility), and Usage telemetry live in `localStorage` with quota-safe fallback.
  - Full multi-MB Workbench files persist in **IndexedDB** (`ma_studio_files_db_v1`) so massive files (100K–1M+ chars) never hit the 5MB `localStorage` cap.
- **Large File Engine (`/src/utils/largeFileEngine.ts`):**
  - Files exceeding `28,000` chars or `450` lines automatically enter **Smart Outline Mode** (local zero-token heading/symbol/JSON key extraction + first 35 lines sample).
  - Supports **2-Pass Agentic Inspection**: when the team emits `<read_range>` or `<search_file>`, `geminiService.ts` automatically slices/searches locally and runs Pass 2 with exact numbered excerpts.
- **Encrypted Migration Backup (`/src/utils/crypto.ts` + `/src/components/BackupModal.tsx`):**
  - Selective Export + optional Web Crypto **AES-GCM 256 + PBKDF2-SHA256** encryption (required when exporting API Presets/Keys) + **Merge** or **Replace All** Import.

## 3. Multi-Agent Orchestration (`/src/services/geminiService.ts`)
- **Dual Engines, Resilient Parser & Zero-Token Re-parse (`/src/utils/streamParser.ts`):** `xml-stream` & `roundtable` engines. Includes `reparseMergedAgentMessage` for 100% offline **0-token retroactive bubble splitting** (per-message and room-wide with Undo) detecting XML/Markdown speaker headers, handoffs (`"โยนไม้ให้ Dev"`), role self-IDs, and `[RED TEAM]` blocks.
- **Controls:** `@Mention` targeting, Direct Summon, Autonomous **Auto-Debate Loop (2–5 rounds)** with Pause/Resume/Interject, Edit & Regenerate with Turn Swipe variants, and Branch Tree sessions.
- **Skills & Real Grounding (`/src/data/skills.ts` + `/src/components/SkillsModal.tsx`):** 8 built-in Claude-style starter skills + custom skills + `/` slash command autocomplete. Enabling a skill with `enableGoogleSearch: true` activates live Google Search Grounding and renders clickable citations.
- **API Preset Cartridges, Auto-Fallback & Token Ledger (`/src/components/ApiSettingsModal.tsx` + `/src/components/UsageStatsModal.tsx`):** Switchable API profiles, automatic retry onto a designated Fallback preset on `429`/`502`/`503`/timeout, per-message Latency + TTFT + Input/Output/Total token badges (`exact` vs `~est`), and a scoped **Usage & Token Ledger** (Current Session / Today / All-Time) with a Quota Budget Calculator.

## 4. UI Modules & Artifact Workbench
- **Studio Settings & Notification Engine (`/src/components/StudioSettingsModal.tsx` + `/src/utils/notifications.ts`):** Dedicated 3-tab settings modal keeping the ChatPane header clean. Supports 6 themes (`data-theme`), font/density/Smart Fold/Ledger toggles, **5 Web Audio synthesized notification tones** (`soft-chime`, `studio-bell`, `crystal-chord`, `arcade-ping`, `zen-gong`) with live preview, Volume slider (0–100%), per-event toggles (`teamReply`, `fileUpdate`, `autoDebateDone`, `meetingMinutes`), focused-tab sound toggle, Screen Wake Lock, and manual PWA update checks.
- **Chat UI (`/src/components/ChatPane.tsx`):** Focus/Zen Mode, Reply button & highlight-to-quote selection, Smart Fold, live **Mermaid SVG** rendering (`/src/components/MermaidBlock.tsx`), 1-click **Meeting Minutes**, **Chat Export & AI Handoff Pack**, **Visual Interactive Studio Command Guide**, and root `StudioErrorBoundary`.
- **Artifact Workbench (`/src/components/ArtifactWorkbench.tsx` + `/src/components/VirtualizedCodeEditor.tsx`):** Virtual Folder Tree (`docs/`, `src/`, `data/`), multi-file Drag & Drop upload, 1-click `.zip` export (`jszip`), live `.mmd` / `.md` / `.html` Preview, Diff View, Version Rollback, and 60fps **Virtualized Large-File Editor** with RegEx Search, Go-to-Line, Outline Drawer, Chunk Editor, and Send Line-Range to Chat.
