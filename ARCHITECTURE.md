# Multi-Agent AI Studio & Artifact Workbench — Living Architecture

## Overview
A responsive Thai-localized Multi-Agent AI Studio & Artifact Workbench built with React 19, TypeScript, Tailwind CSS v4, Express (`server.ts`), and `localStorage` persistence. Combines real-time multi-agent group brainstorming, structured ideation workshops, persistent cross-chat memory, and a Cursor-style Artifact Workbench with Proposal Diff Staging and version history.

## System Architecture
- **Backend Proxy (`server.ts`)** on Port `3000`:
  - `GET /api/gemini/status`: Reports whether `process.env.GEMINI_API_KEY` is configured.
  - `POST /api/gemini/models`: Syncs available models from Official Gemini, Custom Gemini Reverse Proxy (`v1beta`), or OpenAI-Compatible Proxy (`/models`).
  - `POST /api/gemini/test`: Lightweight `"Reply with OK"` connection test (30s timeout) with latency reporting.
  - `POST /api/gemini/chat/stream`: Real-time Server-Sent Events (SSE) streaming endpoint (210s timeout) supporting unrestricted Markdown & XML Tag Streaming + per-agent `model` & `temperature` (auto-omitting temperature on Gemini 4 / Helium models). Supports Official Gemini (`@google/genai` `ai.interactions.create` with `stream: true`), Custom Gemini Proxy (`:streamGenerateContent?alt=sse`), and OpenAI-Compatible Proxy (`/chat/completions` `stream: true`).
  - `POST /api/gemini/chat`: Non-streaming fallback endpoint.

- **Dual AI Execution Engine & Direct Summon (`src/services/geminiService.ts` + `src/utils/streamParser.ts`)**:
  - **XML Stream Mode (`xml-stream`)**: Replaces legacy JSON-wrapped chat output with an incremental `<message>`, `<decision>`, `<file_op>` tag stream so models write unrestricted, deep, multi-paragraph Markdown (headings, GFM tables, lists, essays, code blocks) with real-time token streaming and multi-burst back-and-forth debates where the same character can speak multiple times in one turn.
  - **Deep Roundtable Mode (`roundtable`)**: Runs sequential per-character SSE calls where each unmuted agent sees all earlier teammates' full outputs in the same turn and uses their own `modelOverride` and `temperature`.
  - **`@Mention` Targeting & Direct Summon**: Typing `@Name` (with live autocomplete menu and colored mention highlights) targets specific character(s) to lead or debate; clicking the `@` Summon button on any member chip in the roster executes a dedicated single-character SSE stream (`MODE 0`) immediately using that member's own `modelOverride` and `temperature`.
  - **Autonomous Multi-Round Auto-Debate (`App.tsx`, `ChatPane.tsx`, `geminiService.ts`)**: Runs 2–5 consecutive escalating rounds where early rounds challenge assumptions and the final round synthesizes consensus/decisions. Includes live **Pause / Resume**, **Stop**, and mid-stream **Interject (แทรกกลางวง)** controls that cleanly abort-and-pivot the loop onto the Director's new directive.

- **Auto-Intent File Director & Proposal Diff Staging (`src/components/ProposalStagingCard.tsx`, `src/utils/fileEngine.ts`)**:
  - 3-way toggle: `Auto คิดเอง` (`auto`), `คุยอย่างเดียว` (`chat-only`), `แก้ไฟล์ทันที` (`auto-apply`).
  - In `auto` mode, AI autonomously chooses between chatting only, emitting `<file_op mode="propose">` staged proposals (rendered inline with live Red/Green Diff previews and Accept / Reject / Accept All buttons), or direct application when explicitly instructed.

- **Deep Ideation & Memory Systems**:
  - **Project Bible (`src/components/ProjectBibleModal.tsx`)**: Cross-chat and cross-branch persistent memory pinboard per team, injected into every prompt with per-item enable/disable toggles, categories (`core`, `decision`, `rule`, `character`, `note`), and 1-click Pin from any message or decision.
  - **Workshop Phase Pipeline (`ChatPane.tsx`)**: 5 selectable workflow stages (`Free`, `1. Brainstorm`, `2. Critique`, `3. Blueprint`, `4. Production`) plus a 1-click **"สรุป Blueprint"** synthesis trigger.
  - **Decision & Team Vote Cards (`src/components/DecisionVoteCard.tsx`)**: Interactive `<decision>` comparison cards showing pros, cons, risks, and member votes with 1-click Pin-to-Bible and Director Choice follow-up.

- **Chat Timeline Control & Ergonomic Composer (`ChatPane.tsx`, `App.tsx`)**:
  - **Multi-Line Newline Composer**: `Enter` always inserts a newline (`\n`) with auto-growing height (mobile & desktop friendly), while `Ctrl+Enter` / `Cmd+Enter` or the Send button submits; `Enter`/`Tab` selects from the `@Mention` dropdown only when open.
  - **Edit & Regenerate**: Edit any user message inline with choice to regenerate in-place or auto-branch first.
  - **Turn Swipe (`< 1 / N >`)**: Regenerating a team turn stores prior turn variants on `session.turnVariants[turnGroupId]` for non-destructive swiping.
  - **Branching & Tree History**: Branch from any message into a child `ChatSession` linked via `parentSessionId`, displayed as an indented Branch Tree in the History menu.

- **Artifact Workbench & Backup (`ArtifactWorkbench.tsx`, `MarkdownRenderer.tsx`, `Sidebar.tsx`, `src/utils/tokens.ts`, `src/utils/storage.ts`)**:
  - Rich Markdown renderer supporting GFM tables, nested lists, checklists, blockquotes, strikethrough, and 1-click Copy + **"สร้างเป็นไฟล์"** (Send Code Block to Workbench).
  - **Smart Context File Selector & Token Meter**: Per-file checkboxes controlling which Workbench files enter AI context, paired with a Thai/Code calibrated token estimator (`estimateWorkspaceContextTokens`).
  - **Full Workspace Export / Import (`.json`)**: Exports and restores teams, chat trees, Project Bible, and files/versions without exporting sensitive API keys.
  - Full file deletion (including clearing all files), Selection-to-Chat (mouse & touch), Version History with Rollback, sandboxed HTML preview, and JSON Validator/Formatter.
