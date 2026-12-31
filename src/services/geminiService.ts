import {
  AgentActivityStep,
  AgentMember,
  AgentWorkReport,
  AIBibleUpsert,
  AIFileOperation,
  ApiPreset,
  ApiUsageRecord,
  BackendProvider,
  ChatMessage,
  DecisionCardData,
  EngineMode,
  FileIntentMode,
  GeminiModelInfo,
  MeetingMinutesData,
  MessageMetrics,
  MultimodalAttachment,
  ProjectBibleItem,
  ProjectFile,
  ReasoningEffort,
  ReplyQuoteRef,
  SelectionSnippet,
  SkillItem,
  TeamPreset,
  WebSourceCitation,
  WorkshopPhase,
} from '../types';
import { ParsedStreamState, parseStreamingOutput } from '../utils/streamParser';
import {
  extractAgentFileInspectRequests,
  formatSmartFilesContext,
  fulfillAgentFileInspectRequests,
} from '../utils/largeFileEngine';

export const DEFAULT_FALLBACK_MODELS: GeminiModelInfo[] = [
  {
    id: 'gemini-3.5-flash-lite',
    displayName: 'Gemini 3.5 Flash Lite',
    description: 'ตอบเร็ว เหมาะกับ Multi-Agent Studio',
  },
  {
    id: 'gemini-3-flash-preview',
    displayName: 'Gemini 3 Flash Preview',
    description: 'สมดุลระหว่างความเร็วและคุณภาพการออกแบบ',
  },
  {
    id: 'gemini-3.1-pro-preview',
    displayName: 'Gemini 3.1 Pro Preview',
    description: 'วิเคราะห์เชิงลึกสำหรับงานออกแบบและโค้ดซับซ้อน',
  },
  {
    id: 'gemini-helium',
    displayName: 'Gemini Helium',
    description: 'Next-gen reasoning model',
  },
  {
    id: 'gemini-4-neon',
    displayName: 'Gemini 4 Neon',
    description: 'วิเคราะห์เชิงลึกและงานซับซ้อน (AI Pro / Ultra)',
  },
  {
    id: 'gemini-4-hydrogen',
    displayName: 'Gemini 4 Hydrogen',
    description: 'ตอบเร็ว เหมาะใช้งานประจำวันและระดมสมอง',
  },
  {
    id: 'gemini-4-carbon',
    displayName: 'Gemini 4 Carbon',
    description: 'งานวิเคราะห์ยาวและเวิร์กโฟลว์ต่อเนื่อง',
  },
  {
    id: 'gemini-4-argon',
    displayName: 'Gemini 4 Argon',
    description: 'โมเดลตระกูล Gemini 4 สำหรับงานเทคนิคและโค้ด',
  },
  {
    id: 'gemini-pro-orchestrator',
    displayName: 'Gemini Pro Orchestrator',
    description: 'Hybrid multi-model planner/executor',
  },
  {
    id: 'gemini-3.8-flash',
    displayName: 'Gemini 3.8 Flash',
    description: 'รุ่น Flash ความเร็วสูงรุ่นใหม่',
  },
  {
    id: 'gemini-3.5-flash',
    displayName: 'Gemini 3.5 Flash',
    description: 'รุ่น Flash สมดุลความเร็วและคุณภาพ',
  },
  {
    id: 'gemini-3.1-pro',
    displayName: 'Gemini 3.1 Pro',
    description: 'รุ่น Pro สำหรับงานสถาปัตยกรรมและโค้ด',
  },
  {
    id: 'gemini-2.5-pro',
    displayName: 'Gemini 2.5 Pro',
    description: 'รุ่น Pro เสถียร รองรับบริบทยาว',
  },
  {
    id: 'gemini-2.5-flash',
    displayName: 'Gemini 2.5 Flash',
    description: 'รุ่น Flash เสถียร ตอบไว',
  },
  {
    id: 'gemini-2.5-flash-lite',
    displayName: 'Gemini 2.5 Flash Lite',
    description: 'รุ่นประหยัดและเร็วที่สุดในตระกูล 2.5',
  },
];

export interface WorkshopPhaseMeta {
  id: WorkshopPhase;
  label: string;
  shortLabel: string;
  description: string;
  directive: string;
}

export const WORKSHOP_PHASES: WorkshopPhaseMeta[] = [
  {
    id: 'free',
    label: 'Free Discussion (คุยอิสระ)',
    shortLabel: 'คุยอิสระ',
    description: 'คุยปรึกษาและถกเถียงอย่างยืดหยุ่นตามโจทย์ของผู้ใช้',
    directive: 'โหมดคุยอิสระ: ปรับรูปแบบการวิเคราะห์และการโต้เถียงให้เหมาะกับคำถามของผู้ใช้ที่สุด',
  },
  {
    id: 'brainstorm',
    label: '1. Brainstorm (แตกไอเดีย)',
    shortLabel: '1. แตกไอเดีย',
    description: 'ขยายกรอบความคิด เสนอมุมมองหลากหลาย ต่างขั้ว และกล้าคิดนอกกรอบ',
    directive:
      'เฟส 1 — BRAINSTORM (แตกไอเดียเชิงลึก): ให้ทีมขยายกรอบความคิดอย่างเต็มที่ เสนอหลายแนวทางที่แตกต่างกันจริง (ไม่ใช่แค่เปลี่ยนคำ) ยกตัวอย่างเปรียบเทียบ แตกโครงสร้างด้วยหัวข้อและ Bullet Points อย่างละเอียด และหากมี 2-3 แนวทางหลักที่สูสี ให้สร้างการ์ด <decision> เพื่อเปรียบเทียบข้อดี/ข้อเสียและให้แต่ละคนโหวตด้วย',
  },
  {
    id: 'critique',
    label: '2. Critique (จับผิด & Stress-Test)',
    shortLabel: '2. จับผิด',
    description: 'วิจารณ์ตรงไปตรงมา ชี้ช่องโหว่ Edge Case ความน่าเบื่อ และจุดเสี่ยง',
    directive:
      'เฟส 2 — CRITIQUE & STRESS-TEST (จับผิดเชิงลึก): ให้ทีมสวมบทนักวิจารณ์อย่างตรงไปตรงมา ท้าทายทุกสมมติฐาน ชี้ช่องโหว่ (Loopholes), Edge Cases, จุดที่ผู้ใช้/ผู้เล่นจะเบื่อหรืองง, ปัญหาความสมดุล/เทคนิค พร้อมทำตารางความเสี่ยง (Risk Matrix) และเสนอวิธีแก้เชิงโครงสร้างที่เฉียบคมกว่าเดิม',
  },
  {
    id: 'blueprint',
    label: '3. Blueprint (วางโครงสร้างละเอียด)',
    shortLabel: '3. Blueprint',
    description: 'สังเคราะห์ข้อสรุปเป็นโครงร่าง สเปก สถาปัตยกรรม และแผนงานเป็นระบบ',
    directive:
      'เฟส 3 — BLUEPRINT & ARCHITECTURE (วางโครงร่างระดับสเปก): สังเคราะห์ไอเดียที่ตกลงกันแล้วให้กลายเป็นโครงสร้างที่เป็นระบบ มีลำดับขั้นชัดเจน ใช้หัวข้อ Markdown (## / ###), ตารางสเปก, ลำดับโฟลว์ (Core Loop / State Flow / แผนภาพ ```mermaid), ตัวเลขสมดุลเบื้องต้น และรายการ Checklist พร้อมเสนอสร้าง/อัปเดตไฟล์ Blueprint หากข้อมูลพร้อมลงเอกสารแล้ว',
  },
  {
    id: 'production',
    label: '4. Production (ลงมือเขียนไฟล์/โค้ด)',
    shortLabel: '4. ลงมือทำ',
    description: 'ผลิตเอกสารฉบับสมบูรณ์ โค้ด JSON หรือเนื้อหาใช้งานจริงลง Workbench',
    directive:
      'เฟส 4 — PRODUCTION (ผลิตชิ้นงานจริง): โฟกัสที่การแปลง Blueprint เป็นชิ้นงานจริงที่ครบถ้วน สมบูรณ์ ใช้งานได้ทันที (โค้ด, JSON Card, GDD ฉบับเต็ม, HTML Prototype) ตรวจสอบความถูกต้องและพร้อมเสนอหรืออัปเดตไฟล์ลง Workbench',
  },
];

function estimateTokens(text: string): number {
  if (!text) return 0;
  // Rough bilingual Thai + English heuristic (~3.2 chars per token)
  return Math.max(1, Math.round(text.length / 3.2));
}

function isRetryableFallbackError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (msg.includes('ยกเลิกการสร้างคำตอบ')) return false;
  return (
    msg.includes('429') ||
    msg.includes('502') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('quota') ||
    msg.includes('rate limit') ||
    msg.includes('overloaded') ||
    msg.includes('timeout') ||
    msg.includes('ใช้เวลาตอบเกิน')
  );
}

export async function checkServerGeminiStatus(): Promise<{ serverKeyConfigured: boolean }> {
  try {
    const res = await fetch('/api/gemini/status');
    if (!res.ok) return { serverKeyConfigured: false };
    const data = await res.json();
    return { serverKeyConfigured: Boolean(data?.serverKeyConfigured) };
  } catch {
    return { serverKeyConfigured: false };
  }
}

function isLoopbackUrl(rawUrl: string): boolean {
  return /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/i.test(rawUrl.trim());
}

function isBrowserOnLoopback(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

function normalizeOpenAiBase(rawBaseUrl: string): string {
  const clean = rawBaseUrl.trim().replace(/\/+$/, '');
  if (!clean) return '';
  if (/\/v1$/i.test(clean) || /\/v\d+$/i.test(clean)) return clean;
  return `${clean}/v1`;
}

export async function syncBackendModels(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  directBrowserStream?: boolean;
}): Promise<GeminiModelInfo[]> {
  const cleanBase = params.baseUrl.trim();
  const cleanKey = params.apiKey.trim();
  const isLocal = isLoopbackUrl(cleanBase);
  const shouldTryDirect = Boolean(params.directBrowserStream || isLocal);

  if (shouldTryDirect) {
    try {
      if (params.provider === 'openai-compatible' && cleanBase) {
        const endpoint = `${normalizeOpenAiBase(cleanBase)}/models`;
        const headers: Record<string, string> = {};
        if (cleanKey) headers.Authorization = `Bearer ${cleanKey}`;
        const directRes = await fetch(endpoint, { method: 'GET', headers });
        const directData = await directRes.json().catch(() => ({}));
        if (!directRes.ok) {
          throw new Error(
            directData?.error?.message ||
              directData?.error ||
              `Direct Sync ล้มเหลว (HTTP ${directRes.status})`
          );
        }
        const rawList = Array.isArray(directData?.data)
          ? directData.data
          : Array.isArray(directData?.models)
          ? directData.models
          : [];
        const models: GeminiModelInfo[] = rawList
          .map((item: any) => {
            const id = String(item?.id || item?.name || '').trim();
            if (!id) return null;
            return {
              id,
              displayName: String(
                item?.displayName || (item?.owned_by ? `${id} (${item.owned_by})` : id)
              ),
              description: item?.description ? String(item.description) : undefined,
            };
          })
          .filter(Boolean) as GeminiModelInfo[];

        if (models.length === 0) {
          throw new Error('ไม่พบรายชื่อโมเดลจาก Endpoint นี้ (Direct)');
        }
        return models;
      }

      if (params.provider === 'gemini' && cleanKey) {
        const geminiRoot = (cleanBase || 'https://generativelanguage.googleapis.com').replace(
          /\/+$/,
          ''
        );
        const endpoint = `${geminiRoot}/v1beta/models?key=${encodeURIComponent(cleanKey)}`;
        const directRes = await fetch(endpoint, { method: 'GET' });
        const directData = await directRes.json().catch(() => ({}));
        if (!directRes.ok) {
          throw new Error(
            directData?.error?.message || `Direct Gemini Sync ล้มเหลว (HTTP ${directRes.status})`
          );
        }
        const rawList = Array.isArray(directData?.models) ? directData.models : [];
        const models: GeminiModelInfo[] = rawList
          .filter((m: any) =>
            Array.isArray(m?.supportedGenerationMethods)
              ? m.supportedGenerationMethods.includes('generateContent')
              : true
          )
          .map((m: any) => {
            const id = String(m?.name || '').replace(/^models\//, '').trim();
            return {
              id,
              displayName: String(m?.displayName || id),
              description: m?.description ? String(m.description) : undefined,
            };
          })
          .filter((m: GeminiModelInfo) => Boolean(m.id));
        if (models.length > 0) return models;
      }
    } catch (directErr) {
      const msg = directErr instanceof Error ? directErr.message : String(directErr);
      const isNetworkOrCors =
        directErr instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(msg);
      if (isLocal && !isBrowserOnLoopback()) {
        throw new Error(
          `เบราว์เซอร์เชื่อม ${cleanBase} ไม่ได้ — ตรวจว่าเปิด "node scripts/local-bridge.mjs" ค้างไว้ใน Termux (และ git pull ล่าสุดแล้ว) หรือถ้า Chrome บล็อก Local HTTP ให้ใช้ Cloudflare Tunnel (https://...) แทน`
        );
      }
      if (!isNetworkOrCors) {
        throw directErr;
      }
      // Non-local CORS failure: fall back to server route below
    }
  }

  const response = await fetch('/api/gemini/models', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: params.provider,
      baseUrl: cleanBase,
      apiKey: cleanKey,
    }),
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data?.error || `ไม่สามารถดึงรายชื่อโมเดลได้ (HTTP ${response.status})`);
  }

  const models: GeminiModelInfo[] = Array.isArray(data?.models) ? data.models : [];
  if (models.length === 0) {
    throw new Error('ไม่พบรายชื่อโมเดลจาก Backend/Proxy นี้');
  }

  return models;
}

export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number;
  replyText?: string;
  error?: string;
}

export async function testBackendConnection(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  modelId: string;
  directBrowserStream?: boolean;
}): Promise<ConnectionTestResult> {
  const cleanModel = params.modelId.replace(/^models\//, '').trim();
  if (!cleanModel) {
    return {
      ok: false,
      latencyMs: 0,
      error: 'กรุณาเลือกหรือพิมพ์ชื่อโมเดลก่อนทดสอบการเชื่อมต่อ',
    };
  }

  const cleanBase = params.baseUrl.trim();
  const cleanKey = params.apiKey.trim();
  const isLocal = isLoopbackUrl(cleanBase);
  const shouldTryDirect = Boolean(params.directBrowserStream || isLocal);
  const start = performance.now();

  if (shouldTryDirect) {
    try {
      if (params.provider === 'openai-compatible' && cleanBase) {
        const endpoint = `${normalizeOpenAiBase(cleanBase)}/chat/completions`;
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (cleanKey) headers.Authorization = `Bearer ${cleanKey}`;
        const directRes = await fetch(endpoint, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: cleanModel,
            messages: [{ role: 'user', content: 'Reply with OK' }],
            max_tokens: 24,
            stream: false,
          }),
        });
        const latencyMs = Math.round(performance.now() - start);
        const directData = await directRes.json().catch(() => ({}));
        if (!directRes.ok) {
          return {
            ok: false,
            latencyMs,
            error:
              directData?.error?.message ||
              directData?.error ||
              `Direct HTTP ${directRes.status}`,
          };
        }
        const replyText =
          String(directData?.choices?.[0]?.message?.content || 'OK').trim().slice(0, 80) || 'OK';
        return {
          ok: true,
          latencyMs,
          replyText: `[Direct] ${replyText}`,
        };
      }

      if (params.provider === 'gemini' && cleanKey) {
        const geminiRoot = (cleanBase || 'https://generativelanguage.googleapis.com').replace(
          /\/+$/,
          ''
        );
        const endpoint = `${geminiRoot}/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
        const directRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: 'Reply with OK' }] }],
            generationConfig: { maxOutputTokens: 24 },
          }),
        });
        const latencyMs = Math.round(performance.now() - start);
        const directData = await directRes.json().catch(() => ({}));
        if (!directRes.ok) {
          return {
            ok: false,
            latencyMs,
            error: directData?.error?.message || `Direct Gemini HTTP ${directRes.status}`,
          };
        }
        const replyText =
          String(directData?.candidates?.[0]?.content?.parts?.[0]?.text || 'OK')
            .trim()
            .slice(0, 80) || 'OK';
        return {
          ok: true,
          latencyMs,
          replyText: `[Direct] ${replyText}`,
        };
      }
    } catch (directErr) {
      const latencyMs = Math.round(performance.now() - start);
      if (isLocal && !isBrowserOnLoopback()) {
        return {
          ok: false,
          latencyMs,
          error: `เบราว์เซอร์เชื่อม ${cleanBase} ไม่ได้ — ตรวจว่าใน Termux เปิด "node scripts/local-bridge.mjs" ค้างอยู่ (และ git pull ล่าสุดแล้ว) หรือถ้า Chrome บล็อก Local HTTP ให้ใช้ Cloudflare Tunnel (https://...) แทน`,
        };
      }
      // Non-local CORS error -> fall back to server route below
    }
  }

  try {
    const response = await fetch('/api/gemini/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: params.provider,
        baseUrl: cleanBase,
        apiKey: cleanKey,
        model: cleanModel,
      }),
    });
    const clientMs = Math.round(performance.now() - start);
    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data?.ok) {
      return {
        ok: false,
        latencyMs: typeof data?.latencyMs === 'number' ? data.latencyMs : clientMs,
        error: data?.error || `HTTP ${response.status}`,
      };
    }

    return {
      ok: true,
      latencyMs: typeof data?.latencyMs === 'number' ? data.latencyMs : clientMs,
      replyText: data?.replyText || 'OK',
    };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - start),
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

const FILE_CONSOLIDATION_RULE = `กฎกันสร้างไฟล์ซ้ำซ้อน (Consolidate & Patch-First — สำคัญมาก!):
- **ตรวจรายชื่อไฟล์ที่มีอยู่ใน Workbench ก่อนทุกครั้ง**: หากมีไฟล์เรื่องเดียวกัน/รายงานหลักอยู่แล้ว และรอบนี้เป็นการปรับแก้ ขยายเนื้อหา หรือเพิ่มหัวข้อย่อย ให้ใช้ \`action="patch"\` แก้หรือต่อเติมหัวข้อ \`##\` ใหม่เข้าไปในไฟล์เดิม — **ห้ามสร้างไฟล์ใหม่ชื่อคล้ายๆ กันสะสมทุกเทิร์น!**
- ใช้ \`action="create"\` เฉพาะเมื่อเป็นหัวข้อใหม่แยกชัดเจน, ชนิดไฟล์ต่างกัน (เช่น \`.svg\`, \`.html\`, \`.json\`), หรือผู้ใช้สั่งชัดเจนให้แยกเป็นไฟล์ใหม่
- แม้ผู้ใช้จะเปิดสกิลสร้างไฟล์/รายงานไว้ หากเทิร์นนี้เป็นแค่การคุย/ถามตอบ/ระดมสมองเบื้องต้น ไม่จำเป็นต้องสร้างไฟล์ใหม่ทุกครั้ง`;

function getFileOpsInstruction(fileIntentMode: FileIntentMode): string {
  if (fileIntentMode === 'chat-only') {
    return `กติกาไฟล์โปรเจค (โหมดคุยอย่างเดียว):
- ห้ามส่งแท็ก <file_op> โดยเด็ดขาด โฟกัสที่การวิเคราะห์และถกเถียงเชิงลึกในแชทเท่านั้น`;
  }

  if (fileIntentMode === 'auto-apply') {
    return `กติกาไฟล์โปรเจค (โหมดเขียนลงไฟล์ทันที):
- เมื่อมีการร่างเอกสาร โค้ด หรือแก้ไขไฟล์ ให้ส่งแท็ก <file_op mode="apply" action="create|overwrite|patch" filename="ชื่อไฟล์" summary="คำอธิบาย"> ด้านล่างสุดหลังจบการสนทนา
- หากเป็นแค่การทักทายหรือยังไม่มีเนื้อหาลงไฟล์ ไม่ต้องส่ง <file_op>
${FILE_CONSOLIDATION_RULE}`;
  }

  return `กติกาการจัดการไฟล์แบบอัตโนมัติอัจฉริยะ (Auto-Intent File Director):
คุณต้องประเมินเจตนาและจังหวะของบทสนทนาเองอย่างชาญฉลาดเป็น 3 กรณี:
1. **ยังอยู่ระหว่างคุย/ปรึกษา/แตกไอเดียเบื้องต้น**: ไม่ต้องส่งแท็ก <file_op> เลย — โฟกัสที่การคุยและวิเคราะห์ให้ลึกเต็มที่ก่อน
2. **ไอเดียเริ่มตกผลึก หรือมีร่างเอกสาร/โค้ด/Blueprint ที่ควรขึ้นเป็นไฟล์ให้ผู้ใช้ตรวจ**: ส่งแท็ก <file_op mode="propose" action="create|overwrite|patch" filename="..." summary="..."> เพื่อให้ระบบขึ้นการ์ด Proposal พร้อม Diff ให้ผู้ใช้กด Accept / Reject เอง
3. **ผู้ใช้สั่งชัดเจนให้เขียน/สร้าง/แก้ไขไฟล์ทันที** (เช่น "เขียนลงไฟล์เลย", "อัปเดต GDD ให้หน่อย", "แก้โค้ดท่อนนี้"): ส่งแท็ก <file_op mode="apply" action="create|overwrite|patch" filename="..." summary="..."> (หรือ mode="propose" หากเป็นการแก้ใหญ่ที่มีความเสี่ยง)

${FILE_CONSOLIDATION_RULE}

รูปแบบแท็ก <file_op>:
- สำหรับสร้างใหม่หรือเขียนทับทั้งไฟล์:
<file_op mode="propose" action="create" filename="docs/blueprint.md" summary="ร่างโครงสร้างโปรเจค">
เนื้อหาไฟล์เต็มรูปแบบ (ไม่ต้องครอบด้วย \`\`\` หรือ escape JSON)
</file_op>
- สำหรับแก้เฉพาะจุด (patch):
<file_op mode="propose" action="patch" filename="GDD.md" summary="ปรับสูตรค่า Oxygen">
<patch>
<target>ข้อความเดิมในไฟล์ตรงเป๊ะทุกตัวอักษร</target>
<replacement>ข้อความใหม่ที่ต้องการแทนที่</replacement>
</patch>
</file_op>
- สำหรับไฟล์ .json เนื้อหาต้องเป็น Valid JSON เสมอ`;
}

const DECISION_TAG_GUIDE = `การ์ดเปรียบเทียบทางเลือกและโหวต (<decision>):
- เมื่อทีมถกเถียงแล้วมีทางเลือกหลัก 2–3 แนวทางที่สูสี หรือผู้ใช้ขอให้เปรียบเทียบทางเลือก/ช่วยตัดสินใจ ให้แนบแท็ก <decision> ไว้ท้ายเทิร์น (ไม่จำเป็นต้องใส่ทุกรอบ ใส่เฉพาะตอนมีทางเลือกให้ตัดสินใจจริง):
<decision title="หัวข้อที่ต้องตัดสินใจ">
<summary>สรุปแกนหลักของทางเลือกสั้นๆ</summary>
<option id="A" label="ชื่อแนวทางที่ 1">
<pros>ข้อดี 1 | ข้อดี 2</pros>
<cons>ข้อเสีย 1 | ข้อเสีย 2</cons>
<risk>ความเสี่ยงหลักที่ต้องระวัง</risk>
<vote speaker="ชื่อสมาชิก">เหตุผลสั้นๆ ที่โหวตแนวทางนี้</vote>
</option>
<option id="B" label="ชื่อแนวทางที่ 2">
<pros>ข้อดี 1 | ข้อดี 2</pros>
<cons>ข้อเสีย 1 | ข้อเสีย 2</cons>
<risk>ความเสี่ยงหลัก</risk>
<vote speaker="ชื่อสมาชิก">เหตุผลสั้นๆ</vote>
</option>
</decision>`;

const BIBLE_UPSERT_TAG_GUIDE = `อัปเดต Project Bible อัตโนมัติ (<bible_upsert>):
- เมื่อเปิดใช้สกิล /bible-curator หรือผู้ใช้สั่งให้จดจำ/อัปเดตข้อตกลงสำคัญลง Project Bible ให้แนบแท็ก <bible_upsert> ท้ายเทิร์นได้ (ระบบจะบันทึกหรืออัปเดตหัวข้อซ้ำลง Project Bible ให้อัตโนมัติ):
<bible_upsert category="core|decision|lore|tech|constraint|note" title="หัวข้อสั้นชัดไม่เกิน 45 ตัวอักษร">
สรุปสาระสำคัญ กฎเหล็ก หรือสเปกที่ทีมตกลงร่วมกันและต้องยึดถือข้ามแชท
</bible_upsert>`;

const WORK_REPORT_TAG_GUIDE = `รายงานคืบหน้า Sub-batch & ส่งไม้ต่อ (<work_status> — ใส่เฉพาะเมื่องานมีหลายขั้น/แบ่ง Batch/ส่งไม้ต่อให้สมาชิกคนถัดไป):
<work_status owner="ชื่อผู้ทำหลักรอบนี้" current="สรุปสั้นๆ ว่าทำอะไรเสร็จในรอบนี้" next_owner="ชื่อคนรับไม้ต่อ (ถ้ามี)" next="งานขั้นถัดไปที่ควรทำต่อ">
  <batch status="done" owner="ชื่อ">Sub-batch ที่เสร็จแล้ว</batch>
  <batch status="running" owner="ชื่อ">Sub-batch ที่กำลังทำอยู่</batch>
  <batch status="pending" owner="ชื่อ">Sub-batch ที่รอคิวทำต่อ</batch>
</work_status>`;

const VISUAL_AND_DELIVERABLE_GUIDE = `ความสามารถสร้างภาพด้วยโค้ด (SVG/Canvas) และส่งออกไฟล์จริง (PDF/PNG/SVG/Word/CSV):
- **เมื่อผู้ใช้ขอให้วาดภาพร่าง แผนภาพระบบ ภาพสรุป Infographic หรืออยาก "เห็นภาพ"**: ให้วาดด้วยโค้ด \`\`\`svg ... \`\`\` คุณภาพสูง (ระบุ \`viewBox="0 0 960 600"\` และ \`width="960" height="600"\` หรือสัดส่วนที่เหมาะ, ใช้ \`<defs>\` ไล่สี/เงา, จัดเลย์เอาต์การ์ด กล่อง ลูกศร ไอคอนเวกเตอร์ และข้อความภาษาไทยให้อ่านชัดเจนไม่ซ้อนทับกัน) หรือ \`\`\`html ... \`\`\` (HTML+CSS+SVG/Canvas) — แอปจะเรนเดอร์เป็นภาพสดในแชทให้อัตโนมัติพร้อมปุ่มโหลด **PNG / SVG / PDF**
- **เมื่อผู้ใช้ขอให้สร้างหรืออัปเดตไฟล์ PDF / รายงาน / หรือไฟล์ฟอร์แมตอื่นๆ (.csv, .json, .html, .svg, .md, .txt)**: ตรวจไฟล์ที่มีอยู่ก่อนเสมอ หากมีรายงานเดิมเรื่องเดียวกันให้ใช้ \`action="patch"\` แก้หรือต่อเติมไฟล์เดิมแทนการสร้างไฟล์ซ้ำซ้อน (สร้างไฟล์ใหม่เฉพาะเมื่อยังไม่มีหรือผู้ใช้สั่งแยกไฟล์)`;

function buildSkillsDirectiveSection(activeSkills?: SkillItem[]): string {
  if (!activeSkills || activeSkills.length === 0) return '';
  return `\n\n=== ACTIVE STUDIO SKILLS (คำสั่งพิเศษที่ผู้ใช้เปิดใช้งานในรอบนี้ — ต้องปฏิบัติตามอย่างเคร่งครัด) ===\n${activeSkills
    .map(
      (s, i) =>
        `${i + 1}. [/${s.slug} — ${s.name}]\n${s.promptDirective}`
    )
    .join('\n\n')}`;
}

function buildXmlStreamSystemInstruction(
  team: TeamPreset,
  fileIntentMode: FileIntentMode,
  workshopPhase: WorkshopPhase,
  mentionedNames?: string[],
  activeSkills?: SkillItem[]
): string {
  const activeMembers = team.members.filter((m) => !m.muted);
  const memberRoster = activeMembers
    .map(
      (m, idx) =>
        `${idx + 1}. ชื่อ: "${m.name}" | ตำแหน่ง: "${m.role}"\n   บุคลิกและหน้าที่: ${m.systemPrompt}`
    )
    .join('\n\n');

  const phaseMeta = WORKSHOP_PHASES.find((p) => p.id === workshopPhase) || WORKSHOP_PHASES[0];

  const hasLargeRoster = activeMembers.length >= 4;
  const pacingHint = hasLargeRoster
    ? `\n   - **การคุมความยาวกันถูกตัดจบ (สำคัญมาก!):** ทีมนี้มีสมาชิก ${activeMembers.length} คน — ให้เลือก 3–4 คนที่ตรงประเด็นที่สุด (หรือพูดครบแบบกระชับคมชัด คนละ 120–260 คำ) เพื่อให้จบเทิร์นอย่างสมบูรณ์ครบถ้วนและไม่โดนตัดกลางประโยคเพราะติดเพดาน Output Token`
    : '';

  const mentionRule =
    mentionedNames && mentionedNames.length > 0
      ? `2. **กฎการ @Mention (สำคัญมาก)**: ผู้ใช้ระบุเรียกเจาะจงถึง **${mentionedNames.join(', ')}** — ให้เฉพาะตัวละครที่ถูก @Mention ออกมาตอบ วิเคราะห์เจาะลึก หรือถกเถียงกันเองอย่างเต็มที่ (สามารถส่งหลายข้อความโต้ตอบกันได้) โดยไม่จำเป็นต้องให้สมาชิกอื่นที่ไม่ได้ถูกเรียกพูดแทรก ยกเว้นจำเป็นจริงๆ`
      : `2. **แยกบทพูดของแต่ละตัวละครชัดเจน + ถกเถียงกันจริง**:
   - สมาชิกที่ Active ในทีมนี้คือ: ${activeMembers.map((m) => m.name).join(', ')} (ห้ามให้สมาชิกที่ Mute พูด)
   - ตัวละครเดิมสามารถย้อนกลับมาโต้เถียง/ตอบกลับเพื่อนร่วมทีมได้ในเทิร์นเดียว แต่ **ต้องแยกเป็นแท็ก \`<message>\` ใหม่ทุกครั้งที่เปลี่ยนคนพูด**${pacingHint}`;

  return `คุณคือระบบห้องระดมสมองและสตูดิโอออกแบบเชิงลึกแบบ Multi-Agent สำหรับทีม "${team.name}"
สมาชิกที่เปิดเสียง (Active) ในรอบนี้มี ${activeMembers.length} คน:

${memberRoster}

=== โหมดเฟสการทำงานปัจจุบัน ===
${phaseMeta.directive}${buildSkillsDirectiveSection(activeSkills)}

=== กติกาความลึก สไตล์ Markdown และการถกเถียง (สำคัญมากที่สุด!) ===
1. **วิเคราะห์ให้คม มีสาระ และเป็นโครงสร้างอ่านง่าย:**
   - ใช้ **Rich Markdown** เต็มรูปแบบ: หัวข้อ \`## / ###\`, รายการ (\`1.\`, \`-\`), ตาราง Markdown, แผนภาพ \`\`\`mermaid ... \`\`\`, ภาพเวกเตอร์/แผนระบบ \`\`\`svg ... \`\`\`, และโค้ด UI/Infographic \`\`\`html ... \`\`\` ได้เต็มที่
   - เจาะประเด็นเป็นรูปธรรม ยกตัวอย่างจริง ตัวเลข หรือโครงร่างที่จับต้องได้ ไม่ชมลอยๆ
${mentionRule}
3. **ใช้ภาษาเดียวกับผู้ใช้** (หากผู้ใช้พิมพ์ภาษาไทย ให้คุยเป็นภาษาไทยที่ลื่นไหล มีบุคลิกและน้ำเสียงต่างกันชัดในแต่ละคน)

${VISUAL_AND_DELIVERABLE_GUIDE}

${getFileOpsInstruction(fileIntentMode)}

${DECISION_TAG_GUIDE}

${BIBLE_UPSERT_TAG_GUIDE}

${WORK_REPORT_TAG_GUIDE}

=== รูปแบบเอาต์พุตบังคับ (XML Tag Stream — กฎเหล็กเด็ดขาด!) ===
- **ห้ามรวมคำพูดของหลายคนไว้ใน \`<message>\` เดียวเด็ดขาด!**
- ทุกครั้งที่เปลี่ยนตัวละคร **ต้อง** ปิด \`</message>\` ของคนก่อนหน้า และเปิด \`<message speaker="ชื่อสมาชิก" role="ตำแหน่ง">\` ใหม่เสมอ (ต้องมีอย่างน้อย 2 แท็ก \`<message>\` เมื่อมีสมาชิก Active มากกว่า 1 คน)
- **ห้าม** เขียนข้อความสนทนาไว้นอกแท็ก \`<message>\` และ **ห้าม** ครอบทั้งคำตอบด้วย \`\`\`xml หรือ JSON
- เขียน Markdown อิสระด้านในแท็กได้เลย ไม่ต้อง escape ใดๆ และ **ต้องเขียนให้จบสมบูรณ์ห้ามค้างกลางหัวข้อ**

ตัวอย่างโครงสร้างที่ถูกต้อง (ใช้ชื่อจริงของสมาชิกในทีมนี้):

<message speaker="${activeMembers[0]?.name || 'Kira'}" role="${activeMembers[0]?.role || 'Lead'}">
เนื้อหา Markdown เชิงลึกของ ${activeMembers[0]?.name || 'สมาชิกคนที่ 1'}...
</message>

<message speaker="${activeMembers[1]?.name || activeMembers[0]?.name || 'Dev'}" role="${activeMembers[1]?.role || activeMembers[0]?.role || 'Member'}">
เนื้อหาโต้ตอบ แย้ง หรือขยายความจาก ${activeMembers[1]?.name || 'สมาชิกคนที่ 2'}...
</message>

(ทำซ้ำ \`<message speaker="..." role="...">...</message>\` ต่อไปเรื่อยๆ ตามจังหวะการถกเถียง แล้วค่อยต่อท้ายด้วย \`<work_status>\`, \`<decision>\`, \`<bible_upsert>\` และ/หรือ \`<file_op>\` ท้ายสุดเฉพาะเมื่อเหมาะสม)`;
}

function buildRoundtableAgentSystemInstruction(
  team: TeamPreset,
  member: AgentMember,
  isLastSpeaker: boolean,
  fileIntentMode: FileIntentMode,
  workshopPhase: WorkshopPhase,
  activeSkills?: SkillItem[]
): string {
  const phaseMeta = WORKSHOP_PHASES.find((p) => p.id === workshopPhase) || WORKSHOP_PHASES[0];
  const teammates = team.members
    .filter((m) => !m.muted && m.id !== member.id)
    .map((m) => `- ${m.name} (${m.role})`)
    .join('\n');

  return `คุณกำลังสวมบทบาทเป็น "${member.name}" ตำแหน่ง "${member.role}" ในทีม "${team.name}" (โหมดเจาะลึกรายบุคคล / Deep Roundtable)

บุคลิก ความเชี่ยวชาญ และสไตล์ของคุณ:
${member.systemPrompt}

เพื่อนร่วมทีมที่ร่วมวงอยู่ในห้องนี้:
${teammates || '(ไม่มีสมาชิกอื่น)'}

เฟสการทำงานปัจจุบัน:
${phaseMeta.directive}${buildSkillsDirectiveSection(activeSkills)}

กติกาการตอบในโหมดเจาะลึกรายบุคคล:
1. **ตอบในฐานะ "${member.name}" เท่านั้น** ห้ามสวมบทพูดแทนเพื่อนร่วมทีมคนอื่น
2. **จัดเต็มความลึกและคุณภาพระดับผู้เชี่ยวชาญ**: เขียนยาว ละเอียด เป็นโครงสร้าง **Rich Markdown** เต็มรูปแบบ (หัวข้อ \`## / ###\`, เว้นบรรทัดอ่านง่าย, เรียงข้อ, ตารางเปรียบเทียบ, แผนภาพ \`\`\`mermaid, ภาพเวกเตอร์/แผนระบบ \`\`\`svg, หรือ Infographic \`\`\`html ได้ตามเหมาะ) ห้ามตอบสั้นทื่อ
3. **โต้ตอบกับเพื่อนร่วมทีมจริง**: อ้างอิงชื่อเพื่อนร่วมทีมที่พูดก่อนหน้าในรอบเดียวกันหรือในประวัติแชท ชี้จุดที่เห็นด้วย จุดที่ขอค้าน หรือต่อยอดให้เฉียบคมขึ้น
4. ใช้ภาษาเดียวกับผู้ใช้

${VISUAL_AND_DELIVERABLE_GUIDE}
${
  isLastSpeaker
    ? `\nเนื่องจากคุณเป็นผู้พูดคนสุดท้ายของรอบนี้ (หรือถูกเรียกพูดแทรกโดยตรง):\n${getFileOpsInstruction(fileIntentMode)}\n\n${DECISION_TAG_GUIDE}\n\n${BIBLE_UPSERT_TAG_GUIDE}\n\n${WORK_REPORT_TAG_GUIDE}\n(เขียนบทวิเคราะห์ของคุณเป็น Markdown ปกติก่อน แล้วค่อยต่อท้ายด้วย <work_status>, <decision>, <bible_upsert> หรือ <file_op> เฉพาะเมื่อเหมาะสม)`
    : `\nรอบนี้โฟกัสที่บทวิเคราะห์และการถกเถียงเชิงลึกของคุณในรูปแบบ Markdown เต็มรูปแบบ (ไม่ต้องใส่แท็ก <message> หรือ <file_op>)`
}`;
}

function buildSharedContextPrompt(params: {
  history: ChatMessage[];
  files: ProjectFile[];
  bible: ProjectBibleItem[];
  compactedMemory?: string;
  compactedUpToCount?: number;
  userPrompt: string;
  snippet?: SelectionSnippet;
  replyTo?: ReplyQuoteRef;
  isContinueDebate?: boolean;
  sameTurnMessages?: Array<{ speaker: string; role: string; content: string }>;
  customDirective?: string;
  debateRoundInfo?: { current: number; total: number };
  extraInspectContext?: string;
  allowMoreInspect?: boolean;
  xmlSpeakerReminder?: string[];
}): { promptText: string; hasLargeFiles: boolean } {
  const {
    history,
    files,
    bible,
    compactedMemory,
    compactedUpToCount,
    userPrompt,
    snippet,
    replyTo,
    isContinueDebate,
    sameTurnMessages,
    customDirective,
    debateRoundInfo,
    extraInspectContext,
    allowMoreInspect,
    xmlSpeakerReminder,
  } = params;

  const activeBible = bible.filter((b) => b.enabled);
  const bibleSection =
    activeBible.length === 0
      ? ''
      : `=== PROJECT BIBLE & ความจำหลักที่ผู้ใช้ปักหมุดไว้ (ต้องยึดถือและห้ามขัดแย้ง) ===
${activeBible
  .map((b, i) => `${i + 1}. [${b.category.toUpperCase()}] ${b.title}\n${b.content}`)
  .join('\n\n')}\n\n`;

  const smartFiles = formatSmartFilesContext(files);

  const nonSystemHistory = history.filter((m) => m.senderType !== 'system' && !m.isError);
  const slicedHistory =
    compactedMemory && compactedMemory.trim()
      ? nonSystemHistory.slice(
          typeof compactedUpToCount === 'number' && compactedUpToCount > 0
            ? Math.min(compactedUpToCount, Math.max(0, nonSystemHistory.length - 6))
            : Math.max(0, nonSystemHistory.length - 10)
        )
      : nonSystemHistory.slice(-28);

  const memoryPrefix =
    compactedMemory && compactedMemory.trim()
      ? `[สรุปความจำบทสนทนาช่วงก่อนหน้า (Compacted Memory — ยึดถือบริบทนี้โดยไม่ต้องถามซ้ำ)]:\n${compactedMemory.trim()}\n\n=== บทสนทนาล่าสุดต่อจากช่วงสรุป ===\n`
      : '';

  const recentHistory =
    memoryPrefix +
    slicedHistory
      .map((m) => {
        const prefix =
          m.senderType === 'user'
            ? '[USER / DIRECTOR]'
            : `[${m.speaker}${m.role ? ` - ${m.role}` : ''}]`;
        const replyNote = m.replyTo
          ? `\n  (อ้างอิงข้อความของ ${m.replyTo.speaker}: "${m.replyTo.excerpt.slice(0, 220)}")`
          : '';
        const snippetNote = m.snippetRef
          ? `\n  (แนบท่อนจาก ${m.snippetRef.filename} บรรทัด ${m.snippetRef.startLine}-${m.snippetRef.endLine}):\n  \`\`\`\n  ${m.snippetRef.text}\n  \`\`\``
          : '';
        return `${prefix}:${replyNote}\n${m.content}${snippetNote}`;
      })
      .join('\n\n---\n\n');

  const sameTurnSection =
    sameTurnMessages && sameTurnMessages.length > 0
      ? `\n\n=== ความเห็นของเพื่อนร่วมทีมที่เพิ่งพูดไปในรอบเดียวกันนี้ (ให้อ่านและโต้ตอบ/ต่อยอดจริง) ===\n${sameTurnMessages
          .map((m) => `[${m.speaker} - ${m.role}]:\n${m.content}`)
          .join('\n\n---\n\n')}`
      : '';

  const replySection = replyTo
    ? `\n\n[ผู้ใช้กำลัง Reply อ้างอิง${replyTo.isSelection ? 'ท่อนข้อความที่คลุมเลือกไว้' : 'ข้อความเดิม'}ของ "${replyTo.speaker}"${replyTo.role ? ` (${replyTo.role})` : ''}]:\n> ${replyTo.excerpt}\n(กรุณาตอบเจาะจงและเชื่อมโยงกับประเด็นที่อ้างอิงนี้เป็นหลัก)`
    : '';

  const snippetSection = snippet
    ? `\n\n[ท่อนข้อความที่ผู้ใช้ส่งมาจากไฟล์ "${snippet.filename}" บรรทัด ${snippet.startLine}-${snippet.endLine}]:\n\`\`\`\n${snippet.text}\n\`\`\``
    : '';

  const inspectSection = extraInspectContext
    ? `\n\n=== ผลการดึงช่วงบรรทัด/ค้นหาจากไฟล์ขนาดใหญ่ที่ทีมร้องขอ ===\n${extraInspectContext}\n${
        allowMoreInspect
          ? '(ใช้ข้อมูลด้านบนตอบคำถามหรือเสนอแผน/Patch ได้เลย หากยังต้องการเจาะอ่านช่วงบรรทัดเฉพาะจุดเพิ่มเติมอีก 1 ครั้ง สามารถส่ง <read_range> หรือ <search_file> เพิ่มได้)'
          : '(ใช้ข้อมูลด้านบนตอบคำถามและเสนอแผน/Patch ให้แม่นยำ ไม่ต้องส่ง <read_range> หรือ <search_file> ซ้ำอีก)'
      }`
    : '';

  let directive = '';
  if (customDirective) {
    directive = customDirective;
  } else if (debateRoundInfo) {
    const isFinal = debateRoundInfo.current >= debateRoundInfo.total;
    const roundGuidance = isFinal
      ? `นี่คือ **Auto-Debate รอบสุดท้าย (${debateRoundInfo.current}/${debateRoundInfo.total})** — ให้ทีมขมวดปมประเด็นที่ถกเถียงทั้งหมด สรุปข้อตกลงที่ตกผลึก ชี้ทางเลือกหลักที่ยังสูสีด้วยการ์ด <decision> (ถ้ามี) และเสนอแผนปฏิบัติการหรือร่างไฟล์ Proposal ที่พร้อมให้ Director ตัดสินใจ`
      : `นี่คือ **Auto-Debate รอบที่ ${debateRoundInfo.current} จาก ${debateRoundInfo.total}** — ห้ามพูดซ้ำของเดิม! ให้ทีมขุดลึกลงไปอีกระดับ ท้าทายจุดอ่อนของข้อเสนอในรอบก่อนหน้า ยกกรณีศึกษาหรือ Edge Case ใหม่มาโต้แย้งกันอย่างเข้มข้น`;
    directive = userPrompt
      ? `[Director แทรกกลางวงในรอบนี้]:\n${userPrompt}${replySection}${snippetSection}\n\n${roundGuidance}`
      : roundGuidance;
  } else if (isContinueDebate) {
    directive =
      'คำสั่งรอบนี้: ให้ทีมถกเถียง ขุดลึก ท้าทายสมมติฐาน ชี้ช่องโหว่ และต่อยอดประเด็นล่าสุดกันต่ออย่างเข้มข้นหลายจังหวะให้ได้ข้อสรุปหรือทางเลือกที่เฉียบคมขึ้น (ตัวละครเดิมพูดซ้ำโต้กลับกันได้)';
  } else {
    directive = `ข้อความล่าสุดจากผู้ใช้:\n${userPrompt}${replySection}${snippetSection}`;
  }

  const xmlFormatReminder =
    xmlSpeakerReminder && xmlSpeakerReminder.length > 0
      ? `\n\n[ย้ำรูปแบบเอาต์พุต: แยกคำพูดของสมาชิกแต่ละคน (${xmlSpeakerReminder.join(', ')}) ออกเป็นบล็อก <message speaker="ชื่อสมาชิก" role="ตำแหน่ง">...</message> แยกกันทีละคนเสมอ ห้ามรวมหลายคนไว้ในข้อความเดียว และอย่าลืมปิด </message> ก่อนขึ้นคนถัดไป]`
      : '';

  return {
    promptText: `${bibleSection}=== ไฟล์โปรเจคที่อยู่ใน Context ปัจจุบัน ===
${smartFiles.text}${inspectSection}

=== ประวัติการสนทนาล่าสุด ===
${recentHistory || '(เพิ่งเริ่มการสนทนา)'}${sameTurnSection}

=== รอบปัจจุบัน ===
${directive}${xmlFormatReminder}`,
    hasLargeFiles: smartFiles.hasLargeFiles,
  };
}

interface SseStreamResult {
  text: string;
  thoughts?: string;
  sources: WebSourceCitation[];
  modelUsed: string;
  usedFallback: boolean;
  metrics: MessageMetrics;
}

async function tryDirectBrowserStream(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature?: number;
  reasoningEffort?: ReasoningEffort;
  enableGoogleSearch?: boolean;
  systemInstruction: string;
  promptText: string;
  attachments?: MultimodalAttachment[];
  signal: AbortSignal;
  onDelta: (delta: string) => void;
  onThought: (thought: string) => void;
  onUsage: (usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    isExact: boolean;
  }) => void;
  onFinishReason: (reason: string) => void;
  onSources: (sources: WebSourceCitation[]) => void;
}): Promise<{ usedDirect: boolean }> {
  const cleanBase = params.baseUrl.trim().replace(/\/+$/, '');
  const cleanKey = params.apiKey.trim();

  // Only attempt direct browser fetch when we actually have a client-accessible endpoint
  // (OpenAI-compatible proxy with baseUrl, custom Gemini proxy with baseUrl, or official Gemini with user apiKey)
  if (params.provider === 'openai-compatible' && !cleanBase) {
    return { usedDirect: false };
  }
  if (params.provider === 'gemini' && !cleanBase && !cleanKey) {
    return { usedDirect: false };
  }

  let receivedAnyChunk = false;

  try {
    if (params.provider === 'openai-compatible') {
      const url = `${cleanBase}/chat/completions`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (cleanKey) headers['Authorization'] = `Bearer ${cleanKey}`;
      const imageAttachments = (params.attachments || []).filter((a) =>
        a.mimeType.startsWith('image/')
      );
      const userContent: string | Array<Record<string, unknown>> =
        imageAttachments.length > 0
          ? [
              { type: 'text', text: params.promptText },
              ...imageAttachments.flatMap((img, idx) => [
                { type: 'text', text: `[ภาพแนบที่ ${idx + 1}: ${img.filename}]` },
                {
                  type: 'image_url',
                  image_url: { url: `data:${img.mimeType};base64,${img.base64Data}` },
                },
              ]),
            ]
          : params.promptText;
      const messages: Array<{ role: string; content: string | Array<Record<string, unknown>> }> =
        [];
      if (params.systemInstruction) {
        messages.push({ role: 'system', content: params.systemInstruction });
      }
      messages.push({ role: 'user', content: userContent });

      const effortVal =
        params.reasoningEffort === 'low' ||
        params.reasoningEffort === 'medium' ||
        params.reasoningEffort === 'high'
          ? params.reasoningEffort
          : params.reasoningEffort === 'off'
          ? 'minimal'
          : undefined;

      const makeBody = (withExtras: boolean) => {
        const b: Record<string, unknown> = {
          model: params.model,
          messages,
          stream: true,
        };
        if (withExtras) {
          b.max_tokens = 16384;
          if (effortVal) b.reasoning_effort = effortVal;
        }
        if (typeof params.temperature === 'number') b.temperature = params.temperature;
        return JSON.stringify(b);
      };

      let res = await fetch(url, {
        method: 'POST',
        headers,
        body: makeBody(true),
        signal: params.signal,
      });

      if (!res.ok && res.status === 400) {
        const errData = await res.json().catch(() => ({}));
        const errMsg = String(errData?.error?.message || errData?.message || '').toLowerCase();
        if (
          errMsg.includes('max_tokens') ||
          errMsg.includes('reasoning') ||
          errMsg.includes('effort') ||
          errMsg.includes('token')
        ) {
          res = await fetch(url, {
            method: 'POST',
            headers,
            body: makeBody(false),
            signal: params.signal,
          });
        } else {
          throw new Error(errData?.error?.message || errData?.message || `HTTP ${res.status}`);
        }
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error?.message || errData?.message || `HTTP ${res.status}`);
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json().catch(() => ({}));
        const content = data?.choices?.[0]?.message?.content;
        const text =
          typeof content === 'string'
            ? content
            : Array.isArray(content)
            ? content.map((p: { text?: string }) => p?.text || '').join('')
            : '';
        if (text) {
          receivedAnyChunk = true;
          params.onDelta(text);
        }
        const u = data?.usage;
        if (u && (typeof u.prompt_tokens === 'number' || typeof u.completion_tokens === 'number')) {
          params.onUsage({
            inputTokens: Number(u.prompt_tokens || 0),
            outputTokens: Number(u.completion_tokens || 0),
            totalTokens:
              Number(u.total_tokens || 0) ||
              Number(u.prompt_tokens || 0) + Number(u.completion_tokens || 0),
            isExact: true,
          });
        }
        return { usedDirect: true };
      }

      if (!res.body) throw new Error('ไม่ได้รับ Stream จาก Proxy โดยตรง');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payload);
            const u = parsed?.usage;
            if (u && (typeof u.prompt_tokens === 'number' || typeof u.completion_tokens === 'number')) {
              params.onUsage({
                inputTokens: Number(u.prompt_tokens || 0),
                outputTokens: Number(u.completion_tokens || 0),
                totalTokens:
                  Number(u.total_tokens || 0) ||
                  Number(u.prompt_tokens || 0) + Number(u.completion_tokens || 0),
                isExact: true,
              });
            }
            const fr = parsed?.choices?.[0]?.finish_reason;
            if (typeof fr === 'string' && fr) params.onFinishReason(fr);
            const deltaObj = parsed?.choices?.[0]?.delta;
            const reasoning =
              deltaObj?.reasoning_content ?? deltaObj?.reasoning ?? deltaObj?.thinking;
            if (typeof reasoning === 'string' && reasoning.length > 0) {
              receivedAnyChunk = true;
              params.onThought(reasoning);
            }
            const contentDelta = deltaObj?.content;
            if (typeof contentDelta === 'string' && contentDelta.length > 0) {
              receivedAnyChunk = true;
              params.onDelta(contentDelta);
            }
          } catch {
            // ignore partial chunk
          }
        }
      }
      return { usedDirect: true };
    }

    // Direct Gemini REST Stream (bypasses Vercel 60s limit)
    const restBase = cleanBase || 'https://generativelanguage.googleapis.com/v1beta';
    const keyParam = cleanKey ? `&key=${encodeURIComponent(cleanKey)}` : '';
    const url = `${restBase}/models/${encodeURIComponent(params.model)}:streamGenerateContent?alt=sse${keyParam}`;
    const thinkingBudget =
      params.reasoningEffort === 'off'
        ? 0
        : params.reasoningEffort === 'low'
        ? 1024
        : params.reasoningEffort === 'medium'
        ? 4096
        : params.reasoningEffort === 'high'
        ? 12288
        : undefined;

    const makeBody = (withThinking: boolean, withSearch: boolean) => {
      const userParts: Array<Record<string, unknown>> = [{ text: params.promptText }];
      if (Array.isArray(params.attachments) && params.attachments.length > 0) {
        params.attachments.forEach((att, idx) => {
          userParts.push({ text: `[ภาพแนบที่ ${idx + 1}: ${att.filename}]` });
          userParts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.base64Data,
            },
          });
        });
      }
      const b: Record<string, unknown> = {
        contents: [{ role: 'user', parts: userParts }],
        generationConfig: {
          maxOutputTokens: 16384,
          ...(typeof params.temperature === 'number' ? { temperature: params.temperature } : {}),
          ...(withThinking && typeof thinkingBudget === 'number'
            ? { thinkingConfig: { thinkingBudget } }
            : {}),
        },
      };
      if (params.systemInstruction) {
        b.system_instruction = { parts: [{ text: params.systemInstruction }] };
      }
      if (withSearch) {
        b.tools = [{ google_search: {} }];
      }
      return JSON.stringify(b);
    };

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cleanKey) headers['x-goog-api-key'] = cleanKey;

    let res = await fetch(url, {
      method: 'POST',
      headers,
      body: makeBody(typeof thinkingBudget === 'number', Boolean(params.enableGoogleSearch)),
      signal: params.signal,
    });

    if (!res.ok && (res.status === 400 || res.status === 429) && (typeof thinkingBudget === 'number' || params.enableGoogleSearch)) {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: makeBody(false, false),
        signal: params.signal,
      });
    }

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error?.message || `HTTP ${res.status}`);
    }
    if (!res.body) throw new Error('ไม่ได้รับ Stream จาก Gemini โดยตรง');

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload);
          const um = parsed?.usageMetadata;
          if (um && (typeof um.promptTokenCount === 'number' || typeof um.candidatesTokenCount === 'number')) {
            const inp = Number(um.promptTokenCount || 0);
            const out = Number(um.candidatesTokenCount || 0);
            params.onUsage({
              inputTokens: inp,
              outputTokens: out,
              totalTokens: Number(um.totalTokenCount || 0) || inp + out,
              isExact: true,
            });
          }
          const gChunks = parsed?.candidates?.[0]?.groundingMetadata?.groundingChunks;
          if (Array.isArray(gChunks)) {
            const srcList: WebSourceCitation[] = [];
            for (const c of gChunks) {
              if (c?.web?.uri) srcList.push({ url: c.web.uri, title: c.web.title });
            }
            if (srcList.length > 0) params.onSources(srcList);
          }
          const fr = parsed?.candidates?.[0]?.finishReason;
          if (typeof fr === 'string' && fr) params.onFinishReason(fr);
          const parts = parsed?.candidates?.[0]?.content?.parts as
            | Array<{ text?: string; thought?: boolean }>
            | undefined;
          if (Array.isArray(parts)) {
            for (const p of parts) {
              if (!p?.text) continue;
              receivedAnyChunk = true;
              if (p.thought) {
                params.onThought(p.text);
              } else {
                params.onDelta(p.text);
              }
            }
          }
        } catch {
          // ignore partial line
        }
      }
    }
    return { usedDirect: true };
  } catch (err) {
    // If CORS / network blocked direct browser fetch BEFORE receiving any chunk, fall back cleanly to /api
    if (!receivedAnyChunk && !params.signal.aborted && err instanceof TypeError) {
      return { usedDirect: false };
    }
    throw err;
  }
}

async function executeSingleSseCall(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  presetName: string;
  sessionId?: string;
  teamId?: string;
  temperature?: number;
  directBrowserStream?: boolean;
  reasoningEffort?: ReasoningEffort;
  enableGoogleSearch?: boolean;
  systemInstruction: string;
  promptText: string;
  attachments?: MultimodalAttachment[];
  signal?: AbortSignal;
  usedFallback?: boolean;
  onRawText: (fullTextSoFar: string, sourcesSoFar: WebSourceCitation[], thoughtsSoFar?: string) => void;
  onUsageRecord?: (record: ApiUsageRecord) => void;
}): Promise<SseStreamResult> {
  const startMs = performance.now();
  let firstTokenMs: number | undefined;
  let exactUsage:
    | { inputTokens: number; outputTokens: number; totalTokens: number; isExact: boolean }
    | undefined;
  let streamNotice: string | undefined;
  let finishReason: string | undefined;
  let usedDirectStream = false;

  const timeoutController = new AbortController();
  const timeoutId = window.setTimeout(() => timeoutController.abort('timeout'), 300000);
  const onExternalAbort = () => timeoutController.abort('user_cancelled');
  params.signal?.addEventListener('abort', onExternalAbort);

  const cleanModel = params.model.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';
  const estIn = estimateTokens(params.systemInstruction + params.promptText);

  const detectTruncation = (
    outText: string,
    latencyMs: number
  ): { truncated: boolean; reason?: 'timeout' | 'max_tokens' | 'unknown' } => {
    const fr = (finishReason || '').toLowerCase();
    if (fr === 'length' || fr === 'max_tokens' || fr === 'max_output_tokens') {
      return { truncated: true, reason: 'max_tokens' };
    }
    const trimmed = outText.trim();
    if (trimmed.length < 120) return { truncated: false };

    const endsDanglingHeading = /(?:^|\n)#{1,6}\s*$/.test(trimmed);
    const unclosedFence = ((trimmed.match(/```/g) || []).length % 2) === 1;
    const openMsgs = (trimmed.match(/<message\b/gi) || []).length;
    const closeMsgs = (trimmed.match(/<\/message>/gi) || []).length;
    const unclosedMessage = openMsgs > closeMsgs && trimmed.length > 500;
    const missingCleanStop = !fr && !usedDirectStream && latencyMs >= 56000;
    const endsMidToken =
      !fr &&
      latencyMs >= 55000 &&
      !/[.!?…"'»)\]}*`>\n]$/.test(trimmed);

    if (missingCleanStop || endsMidToken) {
      return { truncated: true, reason: 'timeout' };
    }
    if (endsDanglingHeading || unclosedFence || unclosedMessage) {
      return {
        truncated: true,
        reason: !usedDirectStream && latencyMs >= 54000 ? 'timeout' : 'unknown',
      };
    }
    return { truncated: false };
  };

  const emitUsage = (status: 'ok' | 'error', outText: string): MessageMetrics => {
    const latencyMs = Math.round(performance.now() - startMs);
    const inputTokens = exactUsage?.inputTokens ?? estIn;
    const outputTokens = exactUsage?.outputTokens ?? estimateTokens(outText);
    const totalTokens = exactUsage?.totalTokens ?? inputTokens + outputTokens;
    const isExact = Boolean(exactUsage?.isExact);
    const trunc = status === 'ok' ? detectTruncation(outText, latencyMs) : { truncated: false };

    params.onUsageRecord?.({
      id: `usage-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      presetName: params.presetName || 'Default',
      provider: params.provider,
      model: cleanModel,
      latencyMs,
      firstTokenMs,
      estInputTokens: inputTokens,
      estOutputTokens: outputTokens,
      isExactTokens: isExact,
      sessionId: params.sessionId,
      teamId: params.teamId,
      status,
      usedFallback: params.usedFallback,
    });

    return {
      latencyMs,
      firstTokenMs,
      inputTokens,
      outputTokens,
      totalTokens,
      isExact,
      presetName: params.presetName || 'Default',
      usedFallback: params.usedFallback,
      usedDirectStream,
      notice: streamNotice,
      truncated: trunc.truncated,
      truncationReason: trunc.reason,
      finishReason,
    };
  };

  let accumulated = '';
  let accumulatedThoughts = '';
  const collectedSources: WebSourceCitation[] = [];
  const seenUrls = new Set<string>();

  const shouldTryDirect =
    params.directBrowserStream ??
    (params.provider === 'openai-compatible' || Boolean(params.baseUrl.trim()));

  if (shouldTryDirect) {
    try {
      const directResult = await tryDirectBrowserStream({
        provider: params.provider,
        baseUrl: params.baseUrl,
        apiKey: params.apiKey,
        model: cleanModel,
        temperature: params.temperature,
        reasoningEffort: params.reasoningEffort,
        enableGoogleSearch: params.enableGoogleSearch,
        systemInstruction: params.systemInstruction,
        promptText: params.promptText,
        attachments: params.attachments,
        signal: timeoutController.signal,
        onDelta: (delta) => {
          if (firstTokenMs === undefined) {
            firstTokenMs = Math.round(performance.now() - startMs);
          }
          accumulated += delta;
          params.onRawText(accumulated, [...collectedSources], accumulatedThoughts || undefined);
        },
        onThought: (thought) => {
          if (firstTokenMs === undefined) {
            firstTokenMs = Math.round(performance.now() - startMs);
          }
          accumulatedThoughts += thought;
          params.onRawText(accumulated, [...collectedSources], accumulatedThoughts);
        },
        onUsage: (u) => {
          exactUsage = u;
        },
        onFinishReason: (fr) => {
          finishReason = fr;
        },
        onSources: (srcs) => {
          for (const src of srcs) {
            if (src?.url && !seenUrls.has(src.url)) {
              seenUrls.add(src.url);
              collectedSources.push({ url: src.url, title: src.title });
            }
          }
        },
      });

      if (directResult.usedDirect) {
        usedDirectStream = true;
        window.clearTimeout(timeoutId);
        params.signal?.removeEventListener('abort', onExternalAbort);
        if (!accumulated.trim()) {
          emitUsage('error', accumulated);
          throw new Error(
            `โมเดล "${cleanModel}" ส่งคำตอบกลับมาเป็นค่าว่าง (0 ตัวอักษร) — อาจเกิดจากพรอมพ์ใหญ่เกินขีดจำกัดหรือตัวกรองของโมเดล ลองกด "ย่อความจำแชท" แล้วส่งใหม่ครับ`
          );
        }
        const metrics = emitUsage('ok', accumulated);
        return {
          text: accumulated,
          thoughts: accumulatedThoughts.trim() || undefined,
          sources: collectedSources,
          modelUsed: cleanModel,
          usedFallback: Boolean(params.usedFallback),
          metrics,
        };
      }
    } catch (directErr) {
      // If direct stream failed after partial content or explicit HTTP error (non-CORS), surface cleanly
      if (timeoutController.signal.aborted) {
        window.clearTimeout(timeoutId);
        params.signal?.removeEventListener('abort', onExternalAbort);
        emitUsage('error', accumulated);
        if (timeoutController.signal.reason === 'user_cancelled') {
          throw new Error('ยกเลิกการสร้างคำตอบแล้ว');
        }
        throw new Error(`โมเดล "${cleanModel}" ใช้เวลาตอบเกินกำหนด (Timeout)`);
      }
      if (accumulated.length > 0) {
        window.clearTimeout(timeoutId);
        params.signal?.removeEventListener('abort', onExternalAbort);
        const metrics = emitUsage('ok', accumulated);
        return {
          text: accumulated,
          thoughts: accumulatedThoughts.trim() || undefined,
          sources: collectedSources,
          modelUsed: cleanModel,
          usedFallback: Boolean(params.usedFallback),
          metrics: {
            ...metrics,
            truncated: true,
            truncationReason: 'timeout',
          },
        };
      }
      if (isLoopbackUrl(params.baseUrl) && !isBrowserOnLoopback()) {
        window.clearTimeout(timeoutId);
        params.signal?.removeEventListener('abort', onExternalAbort);
        emitUsage('error', accumulated);
        throw new Error(
          `เบราว์เซอร์เชื่อม ${params.baseUrl.trim()} ไม่ได้ — ตรวจว่าเปิด "node scripts/local-bridge.mjs" ค้างไว้ใน Termux (และ git pull ล่าสุดแล้ว) หรือถ้า Chrome บล็อก Local HTTP ให้ใช้ Cloudflare Tunnel (https://...) แทน`
        );
      }
      // Otherwise fall through to server proxy route /api/gemini/chat/stream
      streamNotice = 'Proxy ไม่อนุญาต Direct CORS — สลับวิ่งผ่านเซิร์ฟเวอร์กลางให้อัตโนมัติ';
    }
  }

  let response: Response;
  try {
    response = await fetch('/api/gemini/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: timeoutController.signal,
      body: JSON.stringify({
        provider: params.provider,
        baseUrl: params.baseUrl.trim(),
        apiKey: params.apiKey.trim(),
        model: cleanModel,
        temperature: params.temperature,
        reasoningEffort: params.reasoningEffort,
        enableGoogleSearch: Boolean(params.enableGoogleSearch),
        systemInstruction: params.systemInstruction,
        promptText: params.promptText,
        ...(params.attachments && params.attachments.length > 0
          ? { attachments: params.attachments }
          : {}),
      }),
    });
  } catch (err) {
    window.clearTimeout(timeoutId);
    params.signal?.removeEventListener('abort', onExternalAbort);
    emitUsage('error', '');
    if (timeoutController.signal.aborted) {
      if (timeoutController.signal.reason === 'user_cancelled') {
        throw new Error('ยกเลิกการสร้างคำตอบแล้ว');
      }
      throw new Error(
        `โมเดล "${cleanModel}" ใช้เวลาตอบเกินกำหนด — ลองเปิด Direct Browser Stream หรือลดระดับ Thinking`
      );
    }
    throw err;
  }

  try {
    const contentType = response.headers.get('content-type') || '';
    if (!response.ok || contentType.includes('application/json')) {
      const data = await response.json().catch(() => ({}));
      throw new Error(data?.error || `Backend API Error (HTTP ${response.status})`);
    }

    if (!response.body) {
      throw new Error('ไม่ได้รับ Stream จากเซิร์ฟเวอร์');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() ?? '';

      for (const evt of events) {
        const lines = evt.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const payloadStr = trimmed.slice(5).trim();
          if (!payloadStr) continue;
          let parsed: {
            delta?: string;
            thought?: string;
            done?: boolean;
            error?: string;
            sources?: WebSourceCitation[];
            usage?: {
              inputTokens?: number;
              outputTokens?: number;
              totalTokens?: number;
              isExact?: boolean;
            };
            notice?: string;
            finishReason?: string;
          };
          try {
            parsed = JSON.parse(payloadStr);
          } catch {
            continue;
          }
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.usage && (parsed.usage.inputTokens || parsed.usage.outputTokens)) {
            const inp = Number(parsed.usage.inputTokens || 0);
            const out = Number(parsed.usage.outputTokens || 0);
            exactUsage = {
              inputTokens: inp,
              outputTokens: out,
              totalTokens: Number(parsed.usage.totalTokens || inp + out),
              isExact: Boolean(parsed.usage.isExact),
            };
          }
          if (typeof parsed.finishReason === 'string' && parsed.finishReason.trim()) {
            finishReason = parsed.finishReason.trim();
          }
          if (typeof parsed.notice === 'string' && parsed.notice.trim()) {
            streamNotice = parsed.notice.trim();
          }
          if (Array.isArray(parsed.sources)) {
            for (const src of parsed.sources) {
              if (src?.url && !seenUrls.has(src.url)) {
                seenUrls.add(src.url);
                collectedSources.push({ url: src.url, title: src.title });
              }
            }
            params.onRawText(accumulated, [...collectedSources], accumulatedThoughts || undefined);
          }
          if (parsed.thought) {
            if (firstTokenMs === undefined) {
              firstTokenMs = Math.round(performance.now() - startMs);
            }
            accumulatedThoughts += parsed.thought;
            params.onRawText(accumulated, [...collectedSources], accumulatedThoughts);
          }
          if (parsed.delta) {
            if (firstTokenMs === undefined) {
              firstTokenMs = Math.round(performance.now() - startMs);
            }
            accumulated += parsed.delta;
            params.onRawText(accumulated, [...collectedSources], accumulatedThoughts || undefined);
          }
        }
      }
    }

    if (!accumulated.trim()) {
      throw new Error(
        `โมเดล "${cleanModel}" ส่งคำตอบกลับมาเป็นค่าว่าง (0 ตัวอักษร) — อาจเกิดจากพรอมพ์ใหญ่เกินขีดจำกัดหรือตัวกรองของโมเดล ลองกด "ย่อความจำแชท" แล้วส่งใหม่ครับ`
      );
    }

    const metrics = emitUsage('ok', accumulated);
    return {
      text: accumulated,
      thoughts: accumulatedThoughts.trim() || undefined,
      sources: collectedSources,
      modelUsed: cleanModel,
      usedFallback: Boolean(params.usedFallback),
      metrics,
    };
  } catch (err) {
    emitUsage('error', accumulated);
    if (timeoutController.signal.aborted) {
      if (timeoutController.signal.reason === 'user_cancelled') {
        throw new Error('ยกเลิกการสร้างคำตอบแล้ว');
      }
      throw new Error(
        `โมเดล "${cleanModel}" ใช้เวลาตอบเกินกำหนด — ลองเปิด Direct Browser Stream หรือลดระดับ Thinking`
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
    params.signal?.removeEventListener('abort', onExternalAbort);
  }
}

async function fetchSseWithFallback(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  presetName: string;
  sessionId?: string;
  teamId?: string;
  fallbackPreset?: ApiPreset;
  temperature?: number;
  directBrowserStream?: boolean;
  reasoningEffort?: ReasoningEffort;
  enableGoogleSearch?: boolean;
  systemInstruction: string;
  promptText: string;
  attachments?: MultimodalAttachment[];
  signal?: AbortSignal;
  onRawText: (fullTextSoFar: string, sourcesSoFar: WebSourceCitation[], thoughtsSoFar?: string) => void;
  onUsageRecord?: (record: ApiUsageRecord) => void;
}): Promise<SseStreamResult> {
  try {
    return await executeSingleSseCall({
      ...params,
      usedFallback: false,
    });
  } catch (err) {
    if (params.fallbackPreset && isRetryableFallbackError(err) && !params.signal?.aborted) {
      const fb = params.fallbackPreset;
      return await executeSingleSseCall({
        provider: fb.provider,
        baseUrl: fb.baseUrl,
        apiKey: fb.apiKey,
        model: fb.selectedModel,
        presetName: `${fb.name} (Fallback)`,
        sessionId: params.sessionId,
        teamId: params.teamId,
        temperature: params.temperature,
        directBrowserStream: fb.directBrowserStream,
        reasoningEffort: fb.reasoningEffort,
        enableGoogleSearch: params.enableGoogleSearch && fb.provider === 'gemini',
        systemInstruction: params.systemInstruction,
        promptText: params.promptText,
        attachments: params.attachments,
        signal: params.signal,
        usedFallback: true,
        onRawText: params.onRawText,
        onUsageRecord: params.onUsageRecord,
      });
    }
    throw err;
  }
}

export interface StreamProgressPayload {
  messages: Array<{
    speaker: string;
    role: string;
    content: string;
    thoughts?: string;
    isStreaming: boolean;
    modelUsed?: string;
    sources?: WebSourceCitation[];
    activityLog?: AgentActivityStep[];
  }>;
  activeSpeaker: { speaker: string; role: string; modelUsed?: string } | null;
}

export interface RunTeamStreamParams {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  defaultModel: string;
  presetName?: string;
  sessionId?: string;
  fallbackPreset?: ApiPreset;
  directBrowserStream?: boolean;
  reasoningEffort?: ReasoningEffort;
  engineMode: EngineMode;
  fileIntentMode: FileIntentMode;
  workshopPhase: WorkshopPhase;
  team: TeamPreset;
  history: ChatMessage[];
  compactedMemory?: string;
  compactedUpToCount?: number;
  files: ProjectFile[];
  bible: ProjectBibleItem[];
  userPrompt: string;
  snippet?: SelectionSnippet;
  replyTo?: ReplyQuoteRef;
  activeSkills?: SkillItem[];
  isContinueDebate?: boolean;
  customDirective?: string;
  summonedMemberId?: string;
  mentionedNames?: string[];
  debateRoundInfo?: { current: number; total: number };
  signal?: AbortSignal;
  onProgress: (progress: StreamProgressPayload) => void;
  onUsageRecord?: (record: ApiUsageRecord) => void;
}

export interface RunTeamStreamResult {
  messages: Array<{
    speaker: string;
    role: string;
    content: string;
    thoughts?: string;
    modelUsed?: string;
    metrics?: MessageMetrics;
    sources?: WebSourceCitation[];
    activityLog?: AgentActivityStep[];
  }>;
  fileOps: AIFileOperation[];
  decisions: DecisionCardData[];
  bibleUpserts: AIBibleUpsert[];
  activityLog?: AgentActivityStep[];
  workReport?: AgentWorkReport;
  sources?: WebSourceCitation[];
  cancelled?: boolean;
}

function stripInspectTags(text: string): string {
  return text
    .replace(/<read_range\s+[^>]*\/?>/gi, '')
    .replace(/<search_file\s+[^>]*\/?>/gi, '')
    .trim();
}

function detectRealMimeFromBase64(cleanB64: string): string | null {
  if (cleanB64.length < 44) return null;
  if (cleanB64.startsWith('iVBORw0KGgo')) return 'image/png';
  if (cleanB64.startsWith('/9j/')) return 'image/jpeg';
  if (cleanB64.startsWith('R0lGOD')) return 'image/gif';
  if (cleanB64.startsWith('UklGR')) return 'image/webp';
  if (cleanB64.startsWith('Qk')) return 'image/bmp';
  if (cleanB64.startsWith('JVBERi0')) return 'application/pdf';
  return null;
}

export function extractMultimodalAttachments(files: ProjectFile[]): MultimodalAttachment[] {
  const out: MultimodalAttachment[] = [];
  let totalChars = 0;
  const maxAttachments = 16;
  const maxTotalBase64Chars = 28 * 1024 * 1024;
  for (const f of files) {
    if (out.length >= maxAttachments) break;
    if (!f.binaryDataUrl) continue;
    const dataPrefixMatch = f.binaryDataUrl.match(/^data:([^;]+);base64,/i);
    const dataUriMime = dataPrefixMatch ? dataPrefixMatch[1].trim().toLowerCase() : '';
    const commaIdx = f.binaryDataUrl.indexOf(',');
    const rawBase64 = commaIdx >= 0 ? f.binaryDataUrl.slice(commaIdx + 1) : f.binaryDataUrl;
    const base64Data = rawBase64.replace(/\s+/g, '');
    if (base64Data.length < 44) continue;
    const detectedMime = detectRealMimeFromBase64(base64Data);
    const mime = (detectedMime || dataUriMime || f.mimeType || '').toLowerCase();
    if (!mime.startsWith('image/') && mime !== 'application/pdf') continue;
    if (mime === 'image/svg+xml') continue;
    if (totalChars + base64Data.length > maxTotalBase64Chars) continue;
    totalChars += base64Data.length;
    out.push({
      filename: f.filename,
      mimeType: mime,
      base64Data,
    });
  }
  return out;
}

export async function runTeamStreamTurn(
  params: RunTeamStreamParams
): Promise<RunTeamStreamResult> {
  const {
    provider,
    baseUrl,
    apiKey,
    defaultModel,
    presetName = 'Primary',
    sessionId,
    fallbackPreset,
    directBrowserStream,
    reasoningEffort,
    engineMode,
    fileIntentMode,
    workshopPhase,
    team,
    history,
    compactedMemory,
    compactedUpToCount,
    files,
    bible,
    userPrompt,
    snippet,
    replyTo,
    activeSkills,
    isContinueDebate,
    customDirective,
    summonedMemberId,
    mentionedNames,
    debateRoundInfo,
    signal,
    onProgress,
    onUsageRecord,
  } = params;

  const multimodalAttachments = extractMultimodalAttachments(files);
  const cleanDefaultModel =
    defaultModel.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';
  const enableGoogleSearch = Boolean(activeSkills?.some((s) => s.enableGoogleSearch));

  // MODE 0: Direct Summon a Specific Character
  if (summonedMemberId) {
    const member = team.members.find((m) => m.id === summonedMemberId);
    if (!member) {
      throw new Error('ไม่พบสมาชิกที่ต้องการเรียก');
    }
    const memberModel =
      (member.modelOverride || '').replace(/^models\//, '').trim() || cleanDefaultModel;
    const systemInstruction = buildRoundtableAgentSystemInstruction(
      team,
      member,
      true,
      fileIntentMode,
      workshopPhase,
      activeSkills
    );
    const summonDirective =
      customDirective ||
      `ผู้ใช้ (Director) กดเรียกคุณ (${member.name} — ${member.role}) ออกมาพูดแทรกโดยตรง! ให้คุณขยายความ โต้แย้ง ชี้จุดอ่อน หรือต่อยอดประเด็นล่าสุดจากมุมมองความเชี่ยวชาญของคุณอย่างเจาะลึกและเป็นโครงสร้าง Markdown เต็มรูปแบบ`;
    const built = buildSharedContextPrompt({
      history,
      compactedMemory,
      compactedUpToCount,
      files,
      bible,
      userPrompt,
      snippet,
      replyTo,
      customDirective: summonDirective,
    });

    onProgress({
      messages: [
        {
          speaker: member.name,
          role: member.role,
          content: '',
          isStreaming: true,
          modelUsed: memberModel,
        },
      ],
      activeSpeaker: { speaker: member.name, role: member.role, modelUsed: memberModel },
    });

    const streamRes = await fetchSseWithFallback({
      provider,
      baseUrl,
      apiKey,
      model: memberModel,
      presetName,
      sessionId,
      teamId: team.id,
      fallbackPreset,
      temperature: member.temperature,
      directBrowserStream,
      reasoningEffort,
      enableGoogleSearch,
      systemInstruction,
      promptText: built.promptText,
      attachments: multimodalAttachments,
      signal,
      onUsageRecord,
      onRawText: (rawSoFar, sourcesSoFar, thoughtsSoFar) => {
        const parsed = parseStreamingOutput(
          rawSoFar,
          { speaker: member.name, role: member.role },
          false,
          team.members
        );
        const hasMultipleDistinct =
          parsed.messages.length > 1 &&
          new Set(parsed.messages.map((m) => m.speaker.toLowerCase())).size > 1;
        if (hasMultipleDistinct) {
          const lastMsg = parsed.messages[parsed.messages.length - 1];
          onProgress({
            messages: parsed.messages.map((m, idx) => ({
              ...m,
              content: stripInspectTags(m.content),
              thoughts: idx === 0 ? thoughtsSoFar : undefined,
              modelUsed: memberModel,
              sources:
                idx === parsed.messages.length - 1 && sourcesSoFar.length > 0
                  ? sourcesSoFar
                  : undefined,
            })),
            activeSpeaker: lastMsg
              ? { speaker: lastMsg.speaker, role: lastMsg.role, modelUsed: memberModel }
              : { speaker: member.name, role: member.role, modelUsed: memberModel },
          });
        } else {
          const displayContent = stripInspectTags(
            parsed.messages.map((m) => m.content).join('\n\n')
          );
          onProgress({
            messages: [
              {
                speaker: member.name,
                role: member.role,
                content: displayContent,
                thoughts: thoughtsSoFar,
                isStreaming: true,
                modelUsed: memberModel,
                sources: sourcesSoFar,
              },
            ],
            activeSpeaker: { speaker: member.name, role: member.role, modelUsed: memberModel },
          });
        }
      },
    });

    const parsedFinal = parseStreamingOutput(
      streamRes.text,
      { speaker: member.name, role: member.role },
      true,
      team.members
    );
    const hasMultipleFinal =
      parsedFinal.messages.length > 1 &&
      new Set(parsedFinal.messages.map((m) => m.speaker.toLowerCase())).size > 1;
    if (hasMultipleFinal) {
      return {
        messages: parsedFinal.messages
          .map((m, idx) => ({
            speaker: m.speaker,
            role: m.role,
            content: stripInspectTags(m.content),
            thoughts: idx === 0 ? streamRes.thoughts : undefined,
            modelUsed: streamRes.modelUsed,
            metrics: idx === parsedFinal.messages.length - 1 ? streamRes.metrics : undefined,
            sources:
              idx === parsedFinal.messages.length - 1 && streamRes.sources.length > 0
                ? streamRes.sources
                : undefined,
          }))
          .filter((m) => m.content.length > 0),
        fileOps: fileIntentMode === 'chat-only' ? [] : parsedFinal.fileOps,
        decisions: parsedFinal.decisions,
        bibleUpserts: parsedFinal.bibleUpserts,
        sources: streamRes.sources,
      };
    }

    const finalText = stripInspectTags(parsedFinal.messages.map((m) => m.content).join('\n\n'));
    return {
      messages: finalText
        ? [
            {
              speaker: member.name,
              role: member.role,
              content: finalText,
              thoughts: streamRes.thoughts,
              modelUsed: streamRes.modelUsed,
              metrics: streamRes.metrics,
              sources: streamRes.sources.length > 0 ? streamRes.sources : undefined,
            },
          ]
        : [],
      fileOps: fileIntentMode === 'chat-only' ? [] : parsedFinal.fileOps,
      decisions: parsedFinal.decisions,
      bibleUpserts: parsedFinal.bibleUpserts,
      sources: streamRes.sources,
    };
  }

  const activeMembers = team.members.filter((m) => !m.muted);
  if (activeMembers.length === 0) {
    throw new Error('สมาชิกทุกคนในทีมถูก Mute อยู่ กรุณาเปิดเสียงอย่างน้อย 1 คนก่อนส่งข้อความ');
  }

  const mentionedMembers =
    mentionedNames && mentionedNames.length > 0
      ? team.members.filter((m) =>
          mentionedNames.some((n) => n.toLowerCase() === m.name.toLowerCase())
        )
      : [];

  // MODE 1: XML Tag-Based Real-Time Stream (1 call, rich Markdown, 2-pass Agentic Large-File Inspect)
  if (engineMode === 'xml-stream') {
    const effectiveMentionNames = mentionedMembers.map((m) => m.name);
    const systemInstruction = buildXmlStreamSystemInstruction(
      team,
      fileIntentMode,
      workshopPhase,
      effectiveMentionNames.length > 0 ? effectiveMentionNames : undefined,
      activeSkills
    );
    const xmlSpeakerNames =
      effectiveMentionNames.length > 0
        ? effectiveMentionNames
        : activeMembers.map((m) => m.name);
    const built = buildSharedContextPrompt({
      history,
      compactedMemory,
      compactedUpToCount,
      files,
      bible,
      userPrompt,
      snippet,
      replyTo,
      isContinueDebate,
      customDirective,
      debateRoundInfo,
      xmlSpeakerReminder: xmlSpeakerNames,
    });

    const leadMember = mentionedMembers[0] || activeMembers[0];
    const fallbackSpeaker = {
      speaker: leadMember.name,
      role: leadMember.role,
    };

    let lastParsed: ParsedStreamState = {
      messages: [],
      fileOps: [],
      decisions: [],
      bibleUpserts: [],
      hasStructuredTags: false,
    };

    const runXmlPass = async (promptText: string) =>
      fetchSseWithFallback({
        provider,
        baseUrl,
        apiKey,
        model: cleanDefaultModel,
        presetName,
        sessionId,
        teamId: team.id,
        fallbackPreset,
        directBrowserStream,
        reasoningEffort,
        enableGoogleSearch,
        systemInstruction,
        promptText,
        attachments: multimodalAttachments,
        signal,
        onUsageRecord,
        onRawText: (rawSoFar, sourcesSoFar, thoughtsSoFar) => {
          const parsed = parseStreamingOutput(rawSoFar, fallbackSpeaker, false, team.members);
          lastParsed = parsed;
          const lastMsg = parsed.messages[parsed.messages.length - 1];
          const progressMessages =
            parsed.messages.length > 0
              ? parsed.messages.map((m, idx) => ({
                  ...m,
                  content: stripInspectTags(m.content),
                  thoughts: idx === 0 ? thoughtsSoFar : undefined,
                  modelUsed: cleanDefaultModel,
                  sources:
                    idx === parsed.messages.length - 1 && sourcesSoFar.length > 0
                      ? sourcesSoFar
                      : undefined,
                }))
              : thoughtsSoFar
              ? [
                  {
                    speaker: fallbackSpeaker.speaker,
                    role: fallbackSpeaker.role,
                    content: '',
                    thoughts: thoughtsSoFar,
                    isStreaming: true,
                    modelUsed: cleanDefaultModel,
                    sources: sourcesSoFar.length > 0 ? sourcesSoFar : undefined,
                    activityLog: activityLog.length > 0 ? [...activityLog] : undefined,
                  },
                ]
              : [];
          if (progressMessages.length > 0 && activityLog.length > 0) {
            progressMessages[0] = {
              ...progressMessages[0],
              activityLog: [...activityLog],
            };
          }
          onProgress({
            messages: progressMessages,
            activeSpeaker: lastMsg
              ? { speaker: lastMsg.speaker, role: lastMsg.role, modelUsed: cleanDefaultModel }
              : { ...fallbackSpeaker, modelUsed: cleanDefaultModel },
          });
        },
      });

    const activityLog: AgentActivityStep[] = [];
    let streamRes = await runXmlPass(built.promptText);

    // Multi-Hop Agentic Large-File Search & Read Loop (up to 2 autonomous hops like Claude Code)
    if (built.hasLargeFiles && !signal?.aborted) {
      const MAX_INSPECT_HOPS = 2;
      const executedKeys = new Set<string>();
      const accumulatedInspectChunks: string[] = [];

      for (let hop = 0; hop < MAX_INSPECT_HOPS && !signal?.aborted; hop += 1) {
        const rawReqs = extractAgentFileInspectRequests(streamRes.text);
        const freshReqs = rawReqs.filter((req) => {
          const key =
            req.type === 'read_range'
              ? `read:${req.file.toLowerCase()}:${req.start}:${req.end}`
              : `search:${req.file.toLowerCase()}:${(req.query || '').toLowerCase()}`;
          if (executedKeys.has(key)) return false;
          executedKeys.add(key);
          return true;
        });

        if (freshReqs.length === 0) break;

        // Attribute search/read step to the active speaker if found, else first active member
        const speakerMatch = streamRes.text.match(/<message\b[^>]*\bspeaker\s*=\s*["']([^"']+)["']/i);
        const inspectActor = speakerMatch?.[1]?.trim() || fallbackSpeaker.speaker;

        const runningSteps: AgentActivityStep[] = freshReqs.map((req, idx) =>
          req.type === 'read_range'
            ? {
                id: `act-read-${Date.now()}-${hop}-${idx}`,
                kind: 'read_file',
                label: `อ่านไฟล์ ${req.file}`,
                filename: req.file,
                actor: inspectActor,
                lineRange:
                  typeof req.start === 'number' && typeof req.end === 'number'
                    ? `L${req.start}–L${req.end}`
                    : undefined,
                detail:
                  typeof req.start === 'number' && typeof req.end === 'number'
                    ? `เจาะอ่านบรรทัด ${req.start}–${req.end} จากไฟล์`
                    : 'เจาะอ่านช่วงข้อมูลจากไฟล์',
                status: 'running',
              }
            : {
                id: `act-search-${Date.now()}-${hop}-${idx}`,
                kind: 'search_file',
                label: `ค้นหาใน ${req.file}`,
                filename: req.file,
                actor: inspectActor,
                detail: req.query ? `คำค้น: "${req.query}"` : 'ค้นหาตำแหน่งในไฟล์',
                status: 'running',
              }
        );

        const stepStartIndex = activityLog.length;
        activityLog.push(...runningSteps);

        // Emit live Claude-style activity card BEFORE the next pass answers
        const firstReq = freshReqs[0];
        onProgress({
          messages: [
            {
              speaker: inspectActor,
              role: fallbackSpeaker.role,
              content: '',
              isStreaming: true,
              modelUsed: cleanDefaultModel,
              activityLog: [...activityLog],
            },
          ],
          activeSpeaker: {
            speaker: inspectActor,
            role:
              firstReq.type === 'search_file'
                ? `กำลังค้นหา "${firstReq.query}" ใน ${firstReq.file}...`
                : `กำลังอ่าน ${firstReq.file} (L${firstReq.start}–L${firstReq.end})...`,
            modelUsed: cleanDefaultModel,
          },
        });

        const fulfilled = fulfillAgentFileInspectRequests(freshReqs, files);
        for (let k = stepStartIndex; k < activityLog.length; k += 1) {
          activityLog[k] = { ...activityLog[k], status: fulfilled ? 'done' : 'failed' };
        }
        if (!fulfilled) break;
        accumulatedInspectChunks.push(fulfilled);

        // Update completed checkmarks while waiting for next pass tokens
        onProgress({
          messages: [
            {
              speaker: inspectActor,
              role: fallbackSpeaker.role,
              content: '',
              isStreaming: true,
              modelUsed: cleanDefaultModel,
              activityLog: [...activityLog],
            },
          ],
          activeSpeaker: {
            speaker: inspectActor,
            role: 'กำลังสรุปและเรียบเรียงคำตอบจากข้อมูลที่ค้นเจอ...',
            modelUsed: cleanDefaultModel,
          },
        });

        const isLastHop = hop >= MAX_INSPECT_HOPS - 1;
        const nextPassBuilt = buildSharedContextPrompt({
          history,
          compactedMemory,
          compactedUpToCount,
          files,
          bible,
          userPrompt,
          snippet,
          replyTo,
          isContinueDebate,
          customDirective,
          debateRoundInfo,
          extraInspectContext: accumulatedInspectChunks.join('\n\n'),
          allowMoreInspect: !isLastHop,
          xmlSpeakerReminder: xmlSpeakerNames,
        });
        streamRes = await runXmlPass(nextPassBuilt.promptText);
      }
    }

    const finalParsed = parseStreamingOutput(
      streamRes.text,
      fallbackSpeaker,
      true,
      team.members,
      activeMembers.length >= 2 && mentionedMembers.length !== 1
    );
    const messages = finalParsed.messages.length > 0 ? finalParsed.messages : lastParsed.messages;

    return {
      messages: messages
        .map((m, idx) => ({
          speaker: m.speaker,
          role: m.role,
          content: stripInspectTags(m.content),
          thoughts: idx === 0 ? streamRes.thoughts : undefined,
          modelUsed: streamRes.modelUsed,
          metrics: idx === messages.length - 1 ? streamRes.metrics : undefined,
          sources:
            idx === messages.length - 1 && streamRes.sources.length > 0
              ? streamRes.sources
              : undefined,
          activityLog: idx === 0 && activityLog.length > 0 ? [...activityLog] : undefined,
        }))
        .filter((m) => m.content.length > 0),
      fileOps: fileIntentMode === 'chat-only' ? [] : finalParsed.fileOps,
      decisions: finalParsed.decisions,
      bibleUpserts: finalParsed.bibleUpserts,
      activityLog,
      workReport: finalParsed.workReport,
      sources: streamRes.sources,
    };
  }

  // MODE 2: Deep Roundtable (Sequential Per-Agent Calls + Per-Member Multi-Hop File Search/Read)
  const speakersToRun = mentionedMembers.length > 0 ? mentionedMembers : activeMembers;
  const accumulatedMessages: Array<{
    speaker: string;
    role: string;
    content: string;
    thoughts?: string;
    modelUsed: string;
    metrics?: MessageMetrics;
    sources?: WebSourceCitation[];
    activityLog?: AgentActivityStep[];
  }> = [];
  let collectedFileOps: AIFileOperation[] = [];
  let collectedDecisions: DecisionCardData[] = [];
  let collectedBibleUpserts: AIBibleUpsert[] = [];
  const roundtableActivityLog: AgentActivityStep[] = [];
  let latestWorkReport: AgentWorkReport | undefined;
  const allSources: WebSourceCitation[] = [];

  for (let i = 0; i < speakersToRun.length; i++) {
    if (signal?.aborted) break;
    const member = speakersToRun[i];
    const isLast = i === speakersToRun.length - 1;
    const memberModel =
      (member.modelOverride || '').replace(/^models\//, '').trim() || cleanDefaultModel;
    const memberActivityLog: AgentActivityStep[] = [];

    const systemInstruction = buildRoundtableAgentSystemInstruction(
      team,
      member,
      isLast,
      fileIntentMode,
      workshopPhase,
      activeSkills
    );
    const built = buildSharedContextPrompt({
      history,
      compactedMemory,
      compactedUpToCount,
      files,
      bible,
      userPrompt,
      snippet,
      replyTo,
      isContinueDebate,
      customDirective,
      debateRoundInfo,
      sameTurnMessages: accumulatedMessages,
    });

    onProgress({
      messages: [
        ...accumulatedMessages.map((m) => ({ ...m, isStreaming: false })),
        {
          speaker: member.name,
          role: member.role,
          content: '',
          isStreaming: true,
          modelUsed: memberModel,
        },
      ],
      activeSpeaker: { speaker: member.name, role: member.role, modelUsed: memberModel },
    });

    const runMemberPass = (promptTextToSend: string) =>
      fetchSseWithFallback({
        provider,
        baseUrl,
        apiKey,
        model: memberModel,
        presetName,
        sessionId,
        teamId: team.id,
        fallbackPreset,
        temperature: member.temperature,
        directBrowserStream,
        reasoningEffort,
        enableGoogleSearch,
        systemInstruction,
        promptText: promptTextToSend,
        attachments: multimodalAttachments,
        signal,
        onUsageRecord,
        onRawText: (rawSoFar, sourcesSoFar, thoughtsSoFar) => {
          const parsed = parseStreamingOutput(
            rawSoFar,
            { speaker: member.name, role: member.role },
            false,
            team.members
          );
          const displayContent = stripInspectTags(parsed.messages.map((m) => m.content).join('\n\n'));
          onProgress({
            messages: [
              ...accumulatedMessages.map((m) => ({ ...m, isStreaming: false })),
              {
                speaker: member.name,
                role: member.role,
                content: displayContent,
                thoughts: thoughtsSoFar,
                isStreaming: true,
                modelUsed: memberModel,
                sources: sourcesSoFar,
                activityLog: memberActivityLog.length > 0 ? [...memberActivityLog] : undefined,
              },
            ],
            activeSpeaker: {
              speaker: member.name,
              role: member.role,
              modelUsed: memberModel,
            },
          });
        },
      });

    let streamRes: SseStreamResult;
    try {
      streamRes = await runMemberPass(built.promptText);

      // Multi-Hop Agentic Large-File Search & Read Loop per Roundtable Member (up to 2 hops)
      if (built.hasLargeFiles && !signal?.aborted) {
        const MAX_INSPECT_HOPS = 2;
        const executedKeys = new Set<string>();
        const accumulatedInspectChunks: string[] = [];

        for (let hop = 0; hop < MAX_INSPECT_HOPS && !signal?.aborted; hop += 1) {
          const rawReqs = extractAgentFileInspectRequests(streamRes.text);
          const freshReqs = rawReqs.filter((req) => {
            const key =
              req.type === 'read_range'
                ? `read:${req.file.toLowerCase()}:${req.start}:${req.end}`
                : `search:${req.file.toLowerCase()}:${(req.query || '').toLowerCase()}`;
            if (executedKeys.has(key)) return false;
            executedKeys.add(key);
            return true;
          });

          if (freshReqs.length === 0) break;

          const runningSteps: AgentActivityStep[] = freshReqs.map((req, idx) =>
            req.type === 'read_range'
              ? {
                  id: `act-rt-read-${Date.now()}-${i}-${hop}-${idx}`,
                  kind: 'read_file',
                  label: `อ่านไฟล์ ${req.file}`,
                  filename: req.file,
                  actor: member.name,
                  lineRange:
                    typeof req.start === 'number' && typeof req.end === 'number'
                      ? `L${req.start}–L${req.end}`
                      : undefined,
                  detail:
                    typeof req.start === 'number' && typeof req.end === 'number'
                      ? `เจาะอ่านบรรทัด ${req.start}–${req.end} จากไฟล์`
                      : 'เจาะอ่านช่วงข้อมูลจากไฟล์',
                  status: 'running',
                }
              : {
                  id: `act-rt-search-${Date.now()}-${i}-${hop}-${idx}`,
                  kind: 'search_file',
                  label: `ค้นหาใน ${req.file}`,
                  filename: req.file,
                  actor: member.name,
                  detail: req.query ? `คำค้น: "${req.query}"` : 'ค้นหาตำแหน่งในไฟล์',
                  status: 'running',
                }
          );

          const stepStartIdx = memberActivityLog.length;
          memberActivityLog.push(...runningSteps);

          const firstReq = freshReqs[0];
          onProgress({
            messages: [
              ...accumulatedMessages.map((m) => ({ ...m, isStreaming: false })),
              {
                speaker: member.name,
                role: member.role,
                content: '',
                isStreaming: true,
                modelUsed: memberModel,
                activityLog: [...memberActivityLog],
              },
            ],
            activeSpeaker: {
              speaker: member.name,
              role:
                firstReq.type === 'search_file'
                  ? `กำลังค้นหา "${firstReq.query}" ใน ${firstReq.file}...`
                  : `กำลังอ่าน ${firstReq.file} (L${firstReq.start}–L${firstReq.end})...`,
              modelUsed: memberModel,
            },
          });

          const fulfilled = fulfillAgentFileInspectRequests(freshReqs, files);
          for (let k = stepStartIdx; k < memberActivityLog.length; k += 1) {
            memberActivityLog[k] = {
              ...memberActivityLog[k],
              status: fulfilled ? 'done' : 'failed',
            };
          }
          if (!fulfilled) break;
          accumulatedInspectChunks.push(fulfilled);

          onProgress({
            messages: [
              ...accumulatedMessages.map((m) => ({ ...m, isStreaming: false })),
              {
                speaker: member.name,
                role: member.role,
                content: '',
                isStreaming: true,
                modelUsed: memberModel,
                activityLog: [...memberActivityLog],
              },
            ],
            activeSpeaker: {
              speaker: member.name,
              role: 'กำลังสรุปคำตอบจากข้อมูลที่ค้นเจอ...',
              modelUsed: memberModel,
            },
          });

          const isLastHop = hop >= MAX_INSPECT_HOPS - 1;
          const nextPassBuilt = buildSharedContextPrompt({
            history,
            compactedMemory,
            compactedUpToCount,
            files,
            bible,
            userPrompt,
            snippet,
            replyTo,
            isContinueDebate,
            customDirective,
            debateRoundInfo,
            sameTurnMessages: accumulatedMessages,
            extraInspectContext: accumulatedInspectChunks.join('\n\n'),
            allowMoreInspect: !isLastHop,
          });
          streamRes = await runMemberPass(nextPassBuilt.promptText);
        }
      }
    } catch (err) {
      if (signal?.aborted && accumulatedMessages.length > 0) {
        return {
          messages: accumulatedMessages,
          fileOps: fileIntentMode === 'chat-only' ? [] : collectedFileOps,
          decisions: collectedDecisions,
          bibleUpserts: collectedBibleUpserts,
          activityLog: roundtableActivityLog,
          sources: allSources,
          cancelled: true,
        };
      }
      throw err;
    }

    if (memberActivityLog.length > 0) {
      roundtableActivityLog.push(...memberActivityLog);
    }

    const parsedFinal = parseStreamingOutput(
      streamRes.text,
      { speaker: member.name, role: member.role },
      true,
      team.members
    );
    const hasMultipleFinal =
      parsedFinal.messages.length > 1 &&
      new Set(parsedFinal.messages.map((m) => m.speaker.toLowerCase())).size > 1;
    if (streamRes.sources.length > 0) {
      allSources.push(...streamRes.sources);
    }
    if (hasMultipleFinal) {
      parsedFinal.messages.forEach((m, idx) => {
        const cleaned = stripInspectTags(m.content);
        if (cleaned) {
          accumulatedMessages.push({
            speaker: m.speaker,
            role: m.role,
            content: cleaned,
            thoughts: idx === 0 ? streamRes.thoughts : undefined,
            modelUsed: streamRes.modelUsed,
            metrics: idx === parsedFinal.messages.length - 1 ? streamRes.metrics : undefined,
            sources:
              idx === parsedFinal.messages.length - 1 && streamRes.sources.length > 0
                ? streamRes.sources
                : undefined,
            activityLog:
              idx === 0 && memberActivityLog.length > 0 ? [...memberActivityLog] : undefined,
          });
        }
      });
    } else {
      const finalText = stripInspectTags(parsedFinal.messages.map((m) => m.content).join('\n\n'));
      if (finalText) {
        accumulatedMessages.push({
          speaker: member.name,
          role: member.role,
          content: finalText,
          thoughts: streamRes.thoughts,
          modelUsed: streamRes.modelUsed,
          metrics: streamRes.metrics,
          sources: streamRes.sources.length > 0 ? streamRes.sources : undefined,
          activityLog: memberActivityLog.length > 0 ? [...memberActivityLog] : undefined,
        });
      }
    }
    if (parsedFinal.fileOps.length > 0 && fileIntentMode !== 'chat-only') {
      collectedFileOps = [...collectedFileOps, ...parsedFinal.fileOps];
    }
    if (parsedFinal.decisions.length > 0) {
      collectedDecisions = [...collectedDecisions, ...parsedFinal.decisions];
    }
    if (parsedFinal.bibleUpserts.length > 0) {
      collectedBibleUpserts = [...collectedBibleUpserts, ...parsedFinal.bibleUpserts];
    }
    if (parsedFinal.workReport) {
      latestWorkReport = parsedFinal.workReport;
    }

    onProgress({
      messages: accumulatedMessages.map((m) => ({ ...m, isStreaming: false })),
      activeSpeaker: null,
    });
  }

  return {
    messages: accumulatedMessages,
    fileOps: fileIntentMode === 'chat-only' ? [] : collectedFileOps,
    decisions: collectedDecisions,
    bibleUpserts: collectedBibleUpserts,
    activityLog: roundtableActivityLog,
    workReport: latestWorkReport,
    sources: allSources,
  };
}

export async function generateMeetingMinutes(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  presetName?: string;
  teamName: string;
  sessionTitle: string;
  messages: ChatMessage[];
  onUsageRecord?: (record: ApiUsageRecord) => void;
}): Promise<MeetingMinutesData> {
  const startMs = performance.now();
  const cleanModel = params.model.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';
  const transcript = params.messages
    .filter((m) => m.senderType !== 'system' && !m.isError)
    .slice(-45)
    .map((m) => `[${m.speaker}${m.role ? ` (${m.role})` : ''}]: ${m.content.slice(0, 1800)}`)
    .join('\n\n---\n\n');

  const systemInstruction = `คุณคือ Executive Producer & Technical Scribe ผู้เชี่ยวชาญในการสรุปรายงานการประชุม (Meeting Minutes) จากวงสนทนา Multi-Agent
จงตอบกลับเป็น JSON Object ที่ถูกต้องเท่านั้น (ห้ามมีข้อความอื่นนอกเหนือจาก JSON) ตามโครงสร้างนี้:
{
  "overview": "สรุปภาพรวมการประชุม 2-3 ประโยคภาษาไทย",
  "consensus": [{ "title": "หัวข้อข้อตกลง", "detail": "รายละเอียดที่ทีมเห็นพ้องกัน" }],
  "disagreements": [{ "title": "ประเด็นที่ยังถกเถียง", "detail": "มุมมองที่ยังต่างกันและต้องตัดสินใจ" }],
  "risks": [{ "title": "ความเสี่ยง/ช่องโหว่", "detail": "ผลกระทบและแนวทางรับมือ" }],
  "actionItems": [{ "title": "สิ่งที่ต้องทำต่อ", "detail": "ขอบเขตงานชัดเจน", "owner": "ชื่อสมาชิกหรือ Director" }]
}`;

  const promptText = `ทีม: ${params.teamName}\nหัวข้อแชท: ${params.sessionTitle}\n\n=== บันทึกบทสนทนา ===\n${transcript}`;

  const response = await fetch('/api/gemini/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: params.provider,
      baseUrl: params.baseUrl.trim(),
      apiKey: params.apiKey.trim(),
      model: cleanModel,
      systemInstruction,
      promptText,
    }),
  });

  const data = await response.json().catch(() => ({}));
  const latencyMs = Math.round(performance.now() - startMs);

  const returnedText =
    typeof data?.text === 'string' && data.text.trim()
      ? data.text
      : typeof data?.rawText === 'string' && data.rawText.trim()
      ? data.rawText
      : '';

  if (!response.ok || !returnedText) {
    params.onUsageRecord?.({
      id: `usage-${Date.now()}-min`,
      timestamp: Date.now(),
      presetName: params.presetName || 'Primary',
      provider: params.provider,
      model: cleanModel,
      latencyMs,
      estInputTokens: estimateTokens(systemInstruction + promptText),
      estOutputTokens: 0,
      status: 'error',
    });
    throw new Error(data?.error || `ไม่สามารถสรุป Meeting Minutes ได้ (HTTP ${response.status})`);
  }

  const rawText: string = returnedText;
  params.onUsageRecord?.({
    id: `usage-${Date.now()}-min`,
    timestamp: Date.now(),
    presetName: params.presetName || 'Primary',
    provider: params.provider,
    model: cleanModel,
    latencyMs,
    estInputTokens: estimateTokens(systemInstruction + promptText),
    estOutputTokens: estimateTokens(rawText),
    status: 'ok',
  });

  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const jsonStart = cleaned.indexOf('{');
  const jsonEnd = cleaned.lastIndexOf('}');
  const jsonCandidate =
    jsonStart >= 0 && jsonEnd > jsonStart ? cleaned.slice(jsonStart, jsonEnd + 1) : cleaned;

  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(jsonCandidate) as Record<string, unknown>;
  } catch {
    // Graceful fallback if model returned plain prose instead of strict JSON
    parsed = {
      overview: cleaned.slice(0, 600),
      consensus: [],
      disagreements: [],
      risks: [],
      actionItems: [],
    };
  }

  const normalizeItems = (arr: unknown) =>
    Array.isArray(arr)
      ? arr
          .map((item) => {
            if (!item || typeof item !== 'object') return null;
            const obj = item as Record<string, unknown>;
            return {
              title: String(obj.title || 'ประเด็นสำคัญ').trim(),
              detail: String(obj.detail || '').trim(),
              owner: obj.owner ? String(obj.owner).trim() : undefined,
            };
          })
          .filter((x): x is { title: string; detail: string; owner: string | undefined } =>
            Boolean(x && (x.title || x.detail))
          )
      : [];

  return {
    id: `minutes-${Date.now()}`,
    createdAt: Date.now(),
    sessionTitle: params.sessionTitle,
    teamName: params.teamName,
    overview: String(parsed?.overview || 'สรุปประเด็นสำคัญจากการสนทนาของทีม'),
    consensus: normalizeItems(parsed?.consensus),
    disagreements: normalizeItems(parsed?.disagreements),
    risks: normalizeItems(parsed?.risks),
    actionItems: normalizeItems(parsed?.actionItems),
  };
}

/**
 * Seamlessly stitches a continuation chunk onto the end of a truncated message,
 * stripping leading overlap (up to 120 chars) and noisy continuation headers.
 */
export function stitchContinuationText(original: string, addition: string): string {
  const base = original.trimEnd();
  if (!addition.trim()) return base;

  // Strip common meta-intros like "(ต่อจากเดิม)" or "ต่อจากข้อความเดิม:"
  let add = addition
    .replace(/^\s*(?:\(ต่อจาก(?:เดิม|ข้อความก่อนหน้า)\)|ต่อจาก(?:เดิม|จุดที่ค้าง)[:\s-]*|\[?continued\]?[:\s-]*)/i, '')
    .replace(/^\s*\.\.\.\s*/, '');

  // Detect suffix/prefix overlap (longest exact match from 120 down to 12 chars)
  const tail = base.slice(-140);
  const maxOverlap = Math.min(tail.length, add.length, 120);
  let overlapLen = 0;
  for (let len = maxOverlap; len >= 12; len--) {
    const suffix = tail.slice(-len);
    if (add.startsWith(suffix)) {
      overlapLen = len;
      break;
    }
  }
  if (overlapLen > 0) {
    add = add.slice(overlapLen);
  }

  if (!add.trim()) return base;

  // Decide separator: if original ended mid-word/mid-sentence without punctuation or newline,
  // join seamlessly without forcing a blank line break; otherwise respect Markdown block starts.
  const endsWithNewline = /\n$/.test(original);
  const startsWithBlock = /^\s*(?:#{1,6}\s|[-*+]\s|\d+\.\s|```|\||>)/.test(add);
  const endsWithSentencePunct = /[.!?…:)"'\]\u0E2F\u0E46]$/.test(base);

  if (endsWithNewline) {
    return `${original}${add.replace(/^\n+/, '')}`;
  }
  if (startsWithBlock) {
    return `${base}\n\n${add.trimStart()}`;
  }
  if (endsWithSentencePunct) {
    return `${base}\n${add.trimStart()}`;
  }
  // Mid-sentence cut (e.g., cut right inside Thai/English sentence or code)
  const needsSpace =
    /[a-zA-Z0-9]$/.test(base) && /^[a-zA-Z0-9]/.test(add.trimStart());
  return `${base}${needsSpace ? ' ' : ''}${add.replace(/^\s+/, '')}`;
}

/**
 * Builds a complete, structured Prompt Pack for 1-Click External AI Bridge
 * (Gemini Pro App or Claude Pro/Max App/Web) so the reply can be pasted back
 * and auto-split into character bubbles, Workbench proposals, and Bible entries.
 */
export function buildExternalBridgePrompt(params: {
  target: 'gemini-pro' | 'claude';
  team: TeamPreset;
  history: ChatMessage[];
  files: ProjectFile[];
  bible: ProjectBibleItem[];
  activeSkills?: SkillItem[];
  workshopPhase: WorkshopPhase;
  fileIntentMode: FileIntentMode;
  compactedMemory?: string;
  compactedUpToCount?: number;
  userPrompt: string;
}): string {
  const activeMembers = params.team.members.filter((m) => !m.muted);
  const systemInstruction = buildXmlStreamSystemInstruction(
    params.team,
    params.fileIntentMode,
    params.workshopPhase,
    undefined,
    params.activeSkills
  );

  const built = buildSharedContextPrompt({
    history: params.history,
    compactedMemory: params.compactedMemory,
    compactedUpToCount: params.compactedUpToCount,
    files: params.files,
    bible: params.bible,
    userPrompt: params.userPrompt.trim() || 'ช่วยวิเคราะห์ต่อยอดและสรุปแนวทางที่ดีที่สุดให้ทีม',
    xmlSpeakerReminder: activeMembers.map((m) => m.name),
  });

  const targetHint =
    params.target === 'claude'
      ? 'ตอบด้วยสไตล์วิเคราะห์ลึกและโค้ด/โครงสร้างที่คมชัดตามมาตรฐาน Claude Pro/Max โดยห้ามละเลยแท็ก <message speaker="..."> ของแต่ละสมาชิก'
      : 'ตอบอย่างละเอียด ครบถ้วน และแยกคำพูดของสมาชิกแต่ละคนด้วยแท็ก <message speaker="...">...</message> เพื่อให้ระบบนำเข้ากลับเข้าห้องแชทได้ทันที';

  return [
    `[STUDIO MULTI-AGENT BRIDGE PACK — ${params.target === 'claude' ? 'CLAUDE PRO/MAX' : 'GEMINI PRO'}]`,
    targetHint,
    '',
    '=== SYSTEM ROLE & OUTPUT PROTOCOL ===',
    systemInstruction,
    '',
    '=== WORKSPACE CONTEXT & CONVERSATION ===',
    built.promptText,
    '',
    '=== STRICT RETURN FORMAT ===',
    'กรุณาตอบกลับโดยครอบคำพูดของแต่ละตัวละครด้วย <message speaker="ชื่อตัวละคร" role="ตำแหน่ง">...</message> แยกทีละคนอย่างชัดเจน',
  ].join('\n');
}

export interface CompactSessionResult {
  summary: string;
  bibleUpserts: AIBibleUpsert[];
}

function parseCompactionBibleUpserts(raw: string): {
  cleanText: string;
  bibleUpserts: AIBibleUpsert[];
} {
  const bibleUpserts: AIBibleUpsert[] = [];
  const validCategories = new Set(['core', 'decision', 'rule', 'character', 'note']);
  const regex =
    /<bible_upsert\s+[^>]*category=["']([^"']+)["'][^>]*title=["']([^"']+)["'][^>]*>([\s\S]*?)<\/bible_upsert>/gi;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    const rawCat = (match[1] || 'core').trim().toLowerCase();
    const category = (validCategories.has(rawCat) ? rawCat : 'core') as AIBibleUpsert['category'];
    const title = (match[2] || '').trim();
    const content = (match[3] || '').trim();
    if (title && content) {
      bibleUpserts.push({ category, title, content });
    }
  }

  const cleanText = raw.replace(regex, '').replace(/\n{3,}/g, '\n\n').trim();
  return { cleanText, bibleUpserts };
}

/**
 * Generates a rolling Smart Memory Compaction summary for long chats so subsequent
 * turns send [COMPACTED MEMORY] + recent turns instead of bloated full history.
 * Optionally extracts confirmed durable rules/decisions for Project Bible sync.
 */
export async function compactSessionHistory(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  presetName?: string;
  teamName: string;
  messages: ChatMessage[];
  existingMemory?: string;
  extractBibleRules?: boolean;
  onUsageRecord?: (record: ApiUsageRecord) => void;
}): Promise<CompactSessionResult> {
  const relevant = params.messages.filter((m) => m.senderType !== 'system' && !m.isError);
  if (relevant.length === 0) {
    return { summary: params.existingMemory || '', bibleUpserts: [] };
  }

  const buildLocalFallback = (): string => {
    const lines: string[] = [];
    if (params.existingMemory?.trim()) {
      lines.push(params.existingMemory.trim().slice(0, 1200));
    }
    const sample = relevant.slice(-24);
    for (const m of sample) {
      const firstLine = m.content
        .replace(/```[\s\S]*?```/g, '[โค้ด]')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 180);
      if (firstLine) {
        lines.push(`- ${m.speaker}: ${firstLine}`);
      }
    }
    return lines.join('\n').slice(0, 3200);
  };

  const cleanModel = params.model.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';
  const startMs = performance.now();
  const transcript = relevant
    .slice(-40)
    .map((m) => `[${m.speaker}${m.role ? ` (${m.role})` : ''}]: ${m.content.slice(0, 1100)}`)
    .join('\n\n');

  const bibleRuleAddon = params.extractBibleRules
    ? `\n\nนอกจากสรุปด้านบน หากพบ "กฎเหล็ก / ข้อสรุปถาวร / สเปกหลัก" ที่ทีมตกลงตรงกันชัดเจน (สูงสุด 3 ข้อ ไม่ต้องใส่ถ้าไม่มี) ให้แนบต่อท้ายด้วยแท็ก:
<bible_upsert category="core|decision|rule|character|note" title="หัวข้อสั้นชัด">รายละเอียดกฎหรือข้อสรุป</bible_upsert>`
    : '';

  const systemInstruction = `คุณคือ Memory Compactor สำหรับห้องประชุม Multi-Agent AI
หน้าที่ของคุณคือบีบอัดประวัติแชทเก่าให้เหลือเฉพาะแก่นสำคัญที่จำเป็นต่อการคุยต่ออย่างต่อเนื่อง (ความยาวไม่เกิน 450 คำ ภาษาไทย กระชับเป็นหัวข้อ):
1) เป้าหมายและบริบทหลักของโปรเจกต์
2) ข้อสรุป/มติที่ตกลงกันแล้ว
3) ประเด็นที่ยังค้างหรือข้อควรระวังสำคัญ
4) ชื่อไฟล์/ระบบ/ตัวแปรสำคัญที่พูดถึง
ห้ามใส่ข้อความเกริ่นนำ ตอบเป็น Markdown Bullet กระชับพร้อมใช้งานทันที${bibleRuleAddon}`;

  const promptText = [
    `ทีม: ${params.teamName}`,
    params.existingMemory?.trim()
      ? `=== ความจำบีบอัดก่อนหน้า ===\n${params.existingMemory.trim()}`
      : '',
    `=== ประวัติบทสนทนาที่จะบีบอัด (${relevant.length} ข้อความ) ===\n${transcript}`,
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const response = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: params.provider,
        baseUrl: params.baseUrl.trim(),
        apiKey: params.apiKey.trim(),
        model: cleanModel,
        systemInstruction,
        promptText,
      }),
    });
    const data = await response.json().catch(() => ({}));
    const latencyMs = Math.round(performance.now() - startMs);
    const text =
      typeof data?.text === 'string' && data.text.trim()
        ? data.text.trim()
        : typeof data?.rawText === 'string' && data.rawText.trim()
        ? data.rawText.trim()
        : '';

    if (response.ok && text) {
      params.onUsageRecord?.({
        id: `usage-${Date.now()}-compact`,
        timestamp: Date.now(),
        presetName: params.presetName || 'Primary',
        provider: params.provider,
        model: cleanModel,
        latencyMs,
        estInputTokens: estimateTokens(systemInstruction + promptText),
        estOutputTokens: estimateTokens(text),
        status: 'ok',
      });
      if (params.extractBibleRules) {
        const parsed = parseCompactionBibleUpserts(text);
        return {
          summary: parsed.cleanText || buildLocalFallback(),
          bibleUpserts: parsed.bibleUpserts,
        };
      }
      return { summary: text, bibleUpserts: [] };
    }
  } catch {
    // Fall back to deterministic local compaction so the user always gets instant compression
  }

  return { summary: buildLocalFallback(), bibleUpserts: [] };
}

export interface PlaytestHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Executes a single live Playtest Sandbox turn using the exact same Direct Stream /
 * Local CLI Bridge / Proxy / Official Gemini + Auto-Fallback pipeline as the main Studio.
 */
export async function runPlaytestTurn(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  presetName?: string;
  fallbackPreset?: ApiPreset;
  directBrowserStream?: boolean;
  reasoningEffort?: ReasoningEffort;
  temperature?: number;
  sessionId?: string;
  teamId?: string;
  systemPrompt: string;
  history: PlaytestHistoryItem[];
  userInput: string;
  signal?: AbortSignal;
  onDelta?: (textSoFar: string, thoughtsSoFar?: string) => void;
  onUsageRecord?: (record: ApiUsageRecord) => void;
}): Promise<{
  text: string;
  thoughts?: string;
  latencyMs: number;
  ttftMs?: number;
  inputTokens?: number;
  outputTokens?: number;
  usedDirect?: boolean;
}> {
  const cleanModel = params.model.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';
  const startMs = performance.now();

  const historyBlock = params.history
    .slice(-20)
    .map((m) => `${m.role === 'user' ? 'Player/User' : 'AI/Character'}: ${m.content}`)
    .join('\n\n');

  const promptText = [
    historyBlock ? `=== PLAYTEST CONVERSATION HISTORY ===\n${historyBlock}` : '',
    `=== CURRENT PLAYER INPUT ===\n${params.userInput.trim()}`,
    `Respond directly in-character / as the simulated system according to the System Rules. Do NOT break character or wrap output in XML studio tags.`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const result = await fetchSseWithFallback({
    provider: params.provider,
    baseUrl: params.baseUrl,
    apiKey: params.apiKey,
    model: cleanModel,
    presetName: params.presetName || 'Playtest',
    sessionId: params.sessionId,
    teamId: params.teamId,
    fallbackPreset: params.fallbackPreset,
    temperature: params.temperature,
    directBrowserStream: params.directBrowserStream,
    reasoningEffort: params.reasoningEffort,
    enableGoogleSearch: false,
    systemInstruction:
      params.systemPrompt.trim() ||
      'You are an interactive playtest simulator. Follow the user prompt naturally and stay consistent.',
    promptText,
    signal: params.signal,
    onRawText: (fullText, _sources, thoughtsSoFar) => {
      params.onDelta?.(fullText, thoughtsSoFar);
    },
    onUsageRecord: params.onUsageRecord,
  });

  const latencyMs = Math.round(performance.now() - startMs);
  return {
    text: result.text.trim(),
    thoughts: result.thoughts?.trim() || undefined,
    latencyMs,
    ttftMs: result.metrics.firstTokenMs,
    inputTokens: result.metrics.inputTokens,
    outputTokens: result.metrics.outputTokens,
    usedDirect: result.metrics.usedDirectStream,
  };
}

export type VisionNoteStyle = 'detailed' | 'summary';

export async function runVisionImageBatchToNotes(params: {
  provider: BackendProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  presetName?: string;
  sessionId?: string;
  teamId?: string;
  fallbackPreset?: ApiPreset;
  directBrowserStream?: boolean;
  reasoningEffort?: ReasoningEffort;
  files: ProjectFile[];
  startIndex: number;
  totalCount: number;
  style: VisionNoteStyle;
  extraInstruction?: string;
  signal?: AbortSignal;
  onDelta?: (textSoFar: string) => void;
  onUsageRecord?: (record: ApiUsageRecord) => void;
}): Promise<{ text: string }> {
  const cleanModel = params.model.replace(/^models\//, '').trim() || 'gemini-3.5-flash-lite';
  const attachments = extractMultimodalAttachments(params.files);
  if (attachments.length === 0) {
    throw new Error('ไม่พบข้อมูลภาพที่ถูกต้องสำหรับส่งให้ AI Vision');
  }

  const fileList = attachments
    .map((att, idx) => `${params.startIndex + idx + 1}. ${att.filename}`)
    .join('\n');

  const styleGuide =
    params.style === 'detailed'
      ? `ถอดข้อความทั้งหมดที่ปรากฏในแต่ละภาพให้ครบถ้วนแม่นยำ (ทั้งภาษาไทยและอังกฤษ ตัวเลข ชื่อ Handle ตัวละคร กฎ หรือค่าต่างๆ ห้ามตัดทอนหรือมโนเอง) พร้อมระบุรายละเอียดบริบท/UI ที่สำคัญแบบสั้นกระชับ`
      : `สรุปประเด็นสำคัญ ข้อมูลหลัก ตัวละคร/โปรไฟล์ UI Layout และข้อความเด่นจากแต่ละภาพอย่างเป็นระเบียบ อ่านง่าย ครบถ้วนพร้อมนำไปอ้างอิงต่อได้ทันที`;

  const promptText = [
    `แปลงไฟล์ภาพแนบชุดนี้ (${attachments.length} ภาพ จากทั้งหมด ${params.totalCount} ภาพ) เป็นโน้ต Markdown สำหรับเก็บอ้างอิงระยะยาว:`,
    fileList,
    `แนวทางการสรุป: ${styleGuide}`,
    params.extraInstruction?.trim()
      ? `คำสั่งเพิ่มเติมจากผู้ใช้: ${params.extraInstruction.trim()}`
      : '',
    `รูปแบบคำตอบที่ต้องการ:
- แยกหัวข้อระดับ \`## ภาพที่ N: <ชื่อไฟล์>\` เรียงตามลำดับทุกภาพ
- ห้ามใส่ XML tag (<message>, <file_write> ฯลฯ) และห้ามพิมพ์บทนำ/บทสรุปฟุ่มเฟือย ให้ส่งเนื้อหา Markdown ของภาพแต่ละภาพโดยตรง
- หากภาพใดมืดสนิทหรืออ่านข้อความไม่ได้ ให้ระบุชัดเจนว่า "[ภาพมืด/ไม่พบข้อความที่อ่านได้]" ห้ามเดาเอง`,
  ]
    .filter(Boolean)
    .join('\n\n');

  const result = await fetchSseWithFallback({
    provider: params.provider,
    baseUrl: params.baseUrl,
    apiKey: params.apiKey,
    model: cleanModel,
    presetName: params.presetName || 'Image-to-Notes',
    sessionId: params.sessionId,
    teamId: params.teamId,
    fallbackPreset: params.fallbackPreset,
    temperature: 0.2,
    directBrowserStream: params.directBrowserStream,
    reasoningEffort: params.reasoningEffort,
    enableGoogleSearch: false,
    systemInstruction:
      'You are a precise bilingual (Thai + English) OCR & Visual Transcription Specialist. Transcribe and summarize attached screenshots accurately into clean Markdown notes without hallucinating unseen details.',
    promptText,
    attachments,
    signal: params.signal,
    onRawText: (fullText) => {
      params.onDelta?.(fullText);
    },
    onUsageRecord: params.onUsageRecord,
  });

  return { text: result.text.trim() };
}



