# Architecture — Multi-Agent AI Studio & Artifact Workbench (V3)

## 1. Runtime & Deployment Parity (AI Studio + Local Node + GitHub/Vercel + PWA)
- **Shared AI Proxy Engine (`/lib/aiProxy.ts`) & Direct Browser Stream (`/src/services/geminiService.ts`):**
  - Supports **Official Gemini API** (`@google/genai` `ai.interactions.create` with automatic fallback to `v1beta/models/{model}:streamGenerateContent`), **Custom Gemini REST Proxy**, **OpenAI-Compatible Proxy**, and **Direct Browser Stream** mode (browser fetches upstream Proxy / Gemini / `127.0.0.1:8901` directly to bypass Vercel's 60s Serverless timeout, with silent fallback to `/api/gemini/chat/stream` if CORS blocks the request).
  - Supports configurable **Reasoning / Thinking Effort** (`default | off | low | medium | high`) via Gemini `thinkingConfig` and OpenAI `reasoning_effort` (with clean HTTP 400 fallback), and streams model thought deltas (`{ thought }`) into a collapsible **Thinking Box** per message.
  - Enforces expanded output token caps (`16,384` tokens), captures `finishReason`, distinguishes **60s Timeout** vs **Max Tokens** truncation (`truncationReason`), and streams exact upstream token usage (`usage` SSE event).
  - Powers both `/server.ts` (Express + Vite dev/prod on port `3000`) and `/api/gemini/*.ts` (Vercel Web Standard Serverless Functions).
- **Standalone Local CLI Bridge (`/scripts/local-bridge.mjs`):** Zero-dependency Node 18+ single-port (`8901`) OpenAI-compatible bridge with CORS for Android Termux or PC (no SillyTavern required), auto-routing `claude-*`, `gpt-*`/`codex-*`, and `gemini-*` models to locally authenticated CLIs (`claude`, `codex`, `agy`/`gemini`).
- **Vercel Configuration (`/vercel.json`):** Static Vite output (`dist`) + `/api/*` routing + SPA fallback excluding PWA manifest/SW/icons.
- **PWA (`vite-plugin-pwa` in `/vite.config.ts`):** Auto-updating Workbox Service Worker (`skipWaiting`, `clientsClaim`, `cleanupOutdatedCaches`), `manifest.webmanifest`, real PNG icons (`192`, `512`, maskable `512` with safe zone, iOS `180`), `usePWAInstall` + `usePWAUpdate` hooks, `PWAInstallButton`, `PWAUpdateToast`, and `OfflineIndicator`.

## 2. Core Data, Persistence & Large-File Engine
- **Hybrid Storage (`/src/utils/storage.ts` + `/src/utils/idbStorage.ts`):**
  - Lightweight metadata, chats (including per-chat `activeSkillIds`, `compactedMemory`, `compactedUpToCount`), Project Bible, API Presets, Skills & reusable `SkillPreset` bundles, UI preferences, and Usage telemetry live in `localStorage` with quota-safe fallback.
  - Full multi-MB Workbench files persist in **IndexedDB** (`ma_studio_files_db_v1`) so massive files (100K–1M+ chars) never hit the 5MB `localStorage` cap.
- **Large File Engine (`/src/utils/largeFileEngine.ts`):**
  - Files exceeding `28,000` chars or `450` lines automatically enter **Smart Outline Mode** (local zero-token heading/symbol/JSON key extraction + first 35 lines sample).
  - Supports **2-Pass Agentic Inspection**: when the team emits `<read_range>` or `<search_file>`, `geminiService.ts` automatically slices/searches locally and runs Pass 2 with exact numbered excerpts.
- **Encrypted Migration Backup (`/src/utils/crypto.ts` + `/src/components/BackupModal.tsx`):**
  - Selective Export + optional Web Crypto **AES-GCM 256 + PBKDF2-SHA256** encryption (required when exporting API Presets/Keys) + **Merge** or **Replace All** Import.

## 3. Multi-Agent Orchestration (`/src/services/geminiService.ts`)
- **Dual Engines, Auto-Split Proxy Parser, In-Place Continue & Smart Memory Compaction (`/src/utils/streamParser.ts`):**
  - `xml-stream` & `roundtable` engines with automatic splitting of merged proxy outputs and 0-token manual Re-parse with Undo.
  - **Seamless In-Place Continue (`stitchContinuationText`):** Appends continuation streams directly onto the tail of truncated bubbles with 120-char overlap deduplication and accumulated token metrics.
  - **Smart Memory Compaction (`compactSessionHistory`):** Compresses long chat histories into a rolling summary (`compactedMemory` + recent 8 turns) to reduce tokens and TTFT, with deterministic local fallback.
- **1-Click External AI Bridge (`/src/components/ExternalBridgeModal.tsx`):** 2-tab Bridge for **Gemini Pro App** and **Claude Pro/Max App/Web** (`buildExternalBridgePrompt`) — 1-click copy full structured Team Prompt Pack and paste replies back for automatic character splitting, Workbench proposals, and Auto-Bible updates.
- **Per-Chat Saved Skill Sets (`/src/data/skills.ts` + `/src/components/SkillsModal.tsx`):** 14 built-in skills + custom skills remembered automatically per `ChatSession`, plus 4 built-in and user-saved `SkillPreset` bundles.
- **API Preset Cartridges, Auto-Fallback & Token Ledger (`/src/components/ApiSettingsModal.tsx` + `/src/components/UsageStatsModal.tsx`):** Includes 1-click `+ CLI Bridge (:8901)` preset creation, per-preset Direct Browser Stream & Reasoning Effort, automatic fallback on `429`/`502`/`503`/timeout, per-message Latency/TTFT/Token/Direct badges, and scoped Usage Ledger.

## 4. UI Modules, Notifications, Handbook & Artifact Workbench
- **Autonomous Multi-Step Mission Pipeline (`/src/data/pipelinePresets.ts` + `/src/App.tsx` + `/src/components/ChatPane.tsx`):** 3 built-in multi-stage workflows (`build-polish`, `full-workshop`, `ui-craft`) with automatic `WorkshopPhase` transitions, live horizontal stage stepper, optional **Checkpoint Pause** approval/skip gates between stages, and completion notifications.
- **Studio Settings & Reliable Android/PWA Notifications (`/src/components/StudioSettingsModal.tsx` + `/src/utils/notifications.ts`):** Synchronous `unlockNotificationAudio()` on user action, `navigator.serviceWorker.ready` + `renotify: true` + Android haptic vibration, visible in-app completion banner (`notifyBannerWhenFocused`), 5 Web Audio tones with volume control, per-event triggers, Screen Wake Lock, and 6 themes.
- **Interactive Handbook (`/src/components/HandbookModal.tsx`):** Visual 5-zone studio map, 5-stage Workshop Pipeline, dedicated **CLI Bridge & External Bridge Tutorial** tab with 1-click Copy commands for Termux/PC/Tailscale/Cloudflare + honest ToS notes, Large File guide, Skills & UI Preview guide, Cookbook checklists, and PWA/Android Notification setup.
- **Live UI Preview & Visual Element Picker (`/src/utils/uiPreviewBuilder.ts`, `/src/components/UIPreviewFrame.tsx`, `/src/components/UIPreviewModal.tsx`):** Sandboxed inline & fullscreen preview for HTML/Tailwind, SVG, and React JSX/TSX with responsive viewports, live split editing, and an interactive **Visual UI Element Picker** (`postMessage` bridge) that highlights hovered elements, extracts selector/dimensions/HTML snippet + approximate source lines, and sends targeted edit requests directly into Chat.
- **Per-Chat Scoped Files & Hunk-by-Hunk Diff Review (`/src/components/ArtifactWorkbench.tsx`, `/src/components/ProposalStagingCard.tsx`, `/src/utils/diff.ts`, `/src/utils/fileEngine.ts`):**
  - Files support dual scope: **Chat-Scoped** (`ProjectFile.sessionId = session.id`, default for new/uploaded/AI files) vs **Shared Team Files** (`sessionId = null`, shared across all chats in a team). Per-chat `activeFileId` and `contextFileIds` prevent cross-chat file/context leakage, branching clones chat-scoped files cleanly, and Explorer organizes files into `เฉพาะแชทนี้`, `ไฟล์กลางทีม`, and collapsible `แชทอื่นในทีม` with 1-click Copy or Share-to-Team actions.
  - **Hunk-by-Hunk Diff Engine (`computeDiffHunks` / `applySelectedHunks`):** Cherry-pick individual diff hunks inside both Workbench Diff View (save selected hunks as a new version) and Chat `ProposalStagingCard` (accept only selected hunks of an AI file proposal).
  - Includes Virtual Folder Tree, multi-file Drag & Drop, `.zip` export, live Preview, Version Rollback, and 60fps Virtualized Large-File Editor.
