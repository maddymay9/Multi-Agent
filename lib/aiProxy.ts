import { GoogleGenAI } from '@google/genai';

export const OFFICIAL_GEMINI_REST_BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const TEST_TIMEOUT_MS = 30000;
export const CHAT_TIMEOUT_MS = 210000;

export interface WebSourceCitation {
  url: string;
  title?: string;
}

export interface TokenUsageInfo {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  isExact: boolean;
}

export interface ProxyMultimodalAttachment {
  filename: string;
  mimeType: string;
  base64Data: string;
}

const ALLOWED_ATTACHMENT_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/avif',
  'application/pdf',
]);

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

export function sanitizeAttachments(raw: unknown): ProxyMultimodalAttachment[] {
  if (!Array.isArray(raw)) return [];
  const out: ProxyMultimodalAttachment[] = [];
  let totalChars = 0;
  const maxTotalBase64Chars = 28 * 1024 * 1024;
  for (const item of raw) {
    if (out.length >= 16) break;
    if (!item || typeof item !== 'object') continue;
    const rec = item as { filename?: unknown; mimeType?: unknown; base64Data?: unknown };
    const declaredMime = typeof rec.mimeType === 'string' ? rec.mimeType.trim().toLowerCase() : '';
    const base64Data =
      typeof rec.base64Data === 'string' ? rec.base64Data.replace(/\s+/g, '') : '';
    const filename =
      typeof rec.filename === 'string' && rec.filename.trim() ? rec.filename.trim() : 'attachment';
    const detectedMime = detectRealMimeFromBase64(base64Data);
    const mimeType = detectedMime || declaredMime;
    if (!ALLOWED_ATTACHMENT_MIMES.has(mimeType) || base64Data.length < 44) continue;
    if (totalChars + base64Data.length > maxTotalBase64Chars) continue;
    totalChars += base64Data.length;
    out.push({ filename, mimeType, base64Data });
  }
  return out;
}

function buildGeminiUserParts(
  promptText: string,
  attachments?: ProxyMultimodalAttachment[]
): Array<Record<string, unknown>> {
  const parts: Array<Record<string, unknown>> = [{ text: promptText }];
  if (Array.isArray(attachments) && attachments.length > 0) {
    attachments.forEach((att, idx) => {
      parts.push({ text: `[ภาพแนบที่ ${idx + 1}: ${att.filename}]` });
      parts.push({
        inlineData: {
          mimeType: att.mimeType,
          data: att.base64Data,
        },
      });
    });
  }
  return parts;
}

function buildOpenAIUserContent(
  promptText: string,
  attachments?: ProxyMultimodalAttachment[]
): string | Array<Record<string, unknown>> {
  const images = (attachments || []).filter((a) => a.mimeType.startsWith('image/'));
  if (images.length === 0) return promptText;
  return [
    { type: 'text', text: promptText },
    ...images.flatMap((img, idx) => [
      { type: 'text', text: `[ภาพแนบที่ ${idx + 1}: ${img.filename}]` },
      {
        type: 'image_url',
        image_url: {
          url: `data:${img.mimeType};base64,${img.base64Data}`,
        },
      },
    ]),
  ];
}

const MODELS_NO_TEMPERATURE = new Set([
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-argon',
  'gemini-4-carbon',
]);

export function supportsGeminiTemperature(model: string): boolean {
  const clean = model.replace(/^models\//, '').trim().toLowerCase();
  return !MODELS_NO_TEMPERATURE.has(clean);
}

export function sanitizeBaseUrl(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('URL ของ Backend/Proxy ต้องขึ้นต้นด้วย http:// หรือ https://');
    }
    return trimmed;
  } catch {
    throw new Error('รูปแบบ Base URL ไม่ถูกต้อง (ตัวอย่าง: https://openrouter.ai/api/v1)');
  }
}

export function resolveGeminiApiKey(customKey?: unknown, hasCustomBaseUrl?: boolean): string {
  if (typeof customKey === 'string' && customKey.trim().length > 0) {
    return customKey.trim();
  }
  if (hasCustomBaseUrl) return '';
  return (process.env.GEMINI_API_KEY || '').trim();
}

export function parseTemperature(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || Number.isNaN(raw)) return undefined;
  return Math.min(Math.max(raw, 0), 2);
}

export function createAiClient(apiKey: string, timeoutMs: number) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: timeoutMs,
      retryOptions: { attempts: 1 },
    },
  });
}

export function extractErrorInfo(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const maybe = err as { status?: number; message?: string };
    const status = typeof maybe.status === 'number' ? maybe.status : 0;
    const message = maybe.message || String(err);
    return { status, message };
  }
  return { status: 0, message: String(err || 'Unknown server error') };
}

function compactUpstreamDetail(raw: string): string {
  const clean = raw
    .replace(/key=[^&\s"']+/gi, 'key=***')
    .replace(/\s+/g, ' ')
    .trim();
  return clean.length > 180 ? `${clean.slice(0, 177)}...` : clean;
}

export function toFriendlyError(model: string, err: unknown): string {
  const { status, message } = extractErrorInfo(err);
  const lower = message.toLowerCase();
  const detail = compactUpstreamDetail(message);

  if (lower.includes('timeout') || lower.includes('aborted')) {
    return `โมเดล "${model}" ใช้เวลาตอบเกินกำหนด (Timeout) — ลองเปลี่ยนตลับ API หรือตรวจสอบ Proxy Backend`;
  }
  if (status === 503 || lower.includes('high demand') || lower.includes('unavailable')) {
    return `โมเดล "${model}" กำลังมีผู้ใช้งานหนาแน่น (503) — ลองสลับไปใช้ตลับอื่นหรือตั้ง Auto-Fallback`;
  }
  if (status === 404 || lower.includes('not found') || lower.includes('no longer available')) {
    return `ไม่พบโมเดล "${model}" บน Backend นี้ — กรุณากด Sync Models แล้วเลือกโมเดลใหม่`;
  }
  if (status === 429 || lower.includes('quota') || lower.includes('resource_exhausted')) {
    const searchHint =
      lower.includes('grounding') || lower.includes('google_search') || lower.includes('search')
        ? ' (สาเหตุ: โควต้า /web-search Google Search Grounding)'
        : '';
    return `เกินโควต้าการใช้งานของโมเดล "${model}" (429)${searchHint} — ลองรอสักครู่ ปิด /web-search หรือสลับตลับ API [${detail}]`;
  }
  return detail || message;
}

function dedupeSources(sources: WebSourceCitation[]): WebSourceCitation[] {
  const seen = new Map<string, WebSourceCitation>();
  for (const s of sources) {
    if (s.url && !seen.has(s.url)) {
      seen.set(s.url, { url: s.url, title: s.title });
    }
  }
  return Array.from(seen.values());
}

function extractRestGroundingSources(chunk: Record<string, unknown>): WebSourceCitation[] {
  const out: WebSourceCitation[] = [];
  const candidates = chunk?.candidates as Array<{
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
    };
  }> | undefined;
  const chunks = candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (Array.isArray(chunks)) {
    for (const c of chunks) {
      if (c?.web?.uri) {
        out.push({ url: c.web.uri, title: c.web.title });
      }
    }
  }
  return out;
}

export async function callGeminiRestGenerateContent(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemInstruction?: string;
  promptText: string;
  attachments?: ProxyMultimodalAttachment[];
  temperature?: number;
  enableGoogleSearch?: boolean;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<{ text: string; sources: WebSourceCitation[]; usage?: TokenUsageInfo }> {
  const {
    baseUrl,
    apiKey,
    model,
    systemInstruction,
    promptText,
    attachments,
    temperature,
    enableGoogleSearch,
    timeoutMs,
    signal,
  } = params;
  const cleanModel = model.replace(/^models\//, '').trim();
  const keyParam = apiKey ? `?key=${encodeURIComponent(apiKey)}` : '';
  const url = `${baseUrl}/models/${encodeURIComponent(cleanModel)}:generateContent${keyParam}`;

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: buildGeminiUserParts(promptText, attachments) }],
  };
  if (systemInstruction) {
    body.system_instruction = { parts: [{ text: systemInstruction }] };
  }
  if (typeof temperature === 'number' && supportsGeminiTemperature(cleanModel)) {
    body.generationConfig = { temperature };
  }
  if (enableGoogleSearch) {
    body.tools = [{ google_search: {} }];
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'aistudio-build',
  };
  if (apiKey) headers['x-goog-api-key'] = apiKey;

  const combinedSignal = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: combinedSignal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || `HTTP ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }

  const text: string =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: { text?: string }) => p.text || '')
      .join('') || '';
  const um = data?.usageMetadata;
  const usage: TokenUsageInfo | undefined =
    um && (typeof um.promptTokenCount === 'number' || typeof um.candidatesTokenCount === 'number')
      ? {
          inputTokens: Number(um.promptTokenCount || 0),
          outputTokens: Number(um.candidatesTokenCount || 0),
          totalTokens:
            Number(um.totalTokenCount || 0) ||
            Number(um.promptTokenCount || 0) + Number(um.candidatesTokenCount || 0),
          isExact: true,
        }
      : undefined;
  return {
    text: text.trim(),
    sources: dedupeSources(extractRestGroundingSources(data)),
    usage,
  };
}

function buildGeminiThinkingConfig(reasoningEffort?: string): Record<string, unknown> | undefined {
  if (!reasoningEffort || reasoningEffort === 'default') return undefined;
  if (reasoningEffort === 'off') return { thinkingBudget: 0 };
  if (reasoningEffort === 'low') return { thinkingBudget: 1024 };
  if (reasoningEffort === 'medium') return { thinkingBudget: 4096 };
  if (reasoningEffort === 'high') return { thinkingBudget: 12288 };
  return undefined;
}

export async function streamGeminiRestGenerateContent(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemInstruction?: string;
  promptText: string;
  attachments?: ProxyMultimodalAttachment[];
  temperature?: number;
  reasoningEffort?: string;
  enableGoogleSearch?: boolean;
  timeoutMs: number;
  signal: AbortSignal;
  onDelta: (text: string) => void;
  onThought?: (thought: string) => void;
  onSources?: (sources: WebSourceCitation[]) => void;
  onUsage?: (usage: TokenUsageInfo) => void;
  onFinishReason?: (reason: string) => void;
}): Promise<number> {
  const {
    baseUrl,
    apiKey,
    model,
    systemInstruction,
    promptText,
    attachments,
    temperature,
    reasoningEffort,
    enableGoogleSearch,
    timeoutMs,
    signal,
    onDelta,
    onThought,
    onSources,
    onUsage,
    onFinishReason,
  } = params;
  const cleanModel = model.replace(/^models\//, '').trim();
  const keyParam = apiKey ? `&key=${encodeURIComponent(apiKey)}` : '';
  const url = `${baseUrl}/models/${encodeURIComponent(cleanModel)}:streamGenerateContent?alt=sse${keyParam}`;

  const thinkingConfig = buildGeminiThinkingConfig(reasoningEffort);
  const buildBody = (includeThinking: boolean): Record<string, unknown> => {
    const body: Record<string, unknown> = {
      contents: [{ role: 'user', parts: buildGeminiUserParts(promptText, attachments) }],
      generationConfig: {
        maxOutputTokens: 16384,
        ...(typeof temperature === 'number' && supportsGeminiTemperature(cleanModel)
          ? { temperature }
          : {}),
        ...(includeThinking && thinkingConfig ? { thinkingConfig } : {}),
      },
    };
    if (systemInstruction) {
      body.system_instruction = { parts: [{ text: systemInstruction }] };
    }
    if (enableGoogleSearch) {
      body.tools = [{ google_search: {} }];
    }
    return body;
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'aistudio-build',
  };
  if (apiKey) headers['x-goog-api-key'] = apiKey;

  const combinedSignal = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
  let res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(buildBody(Boolean(thinkingConfig))),
    signal: combinedSignal,
  });

  if (!res.ok && res.status === 400 && thinkingConfig) {
    const firstErr = await res.json().catch(() => ({}));
    const firstMsg = String(firstErr?.error?.message || '').toLowerCase();
    if (firstMsg.includes('thinking') || firstMsg.includes('budget')) {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildBody(false)),
        signal: combinedSignal,
      });
    } else {
      const err = new Error(firstErr?.error?.message || `HTTP ${res.status}`) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = new Error(data?.error?.message || `HTTP ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }

  const allSources: WebSourceCitation[] = [];
  const captureRestUsage = (chunk: Record<string, unknown>) => {
    const um = chunk?.usageMetadata as
      | { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number }
      | undefined;
    if (um && (typeof um.promptTokenCount === 'number' || typeof um.candidatesTokenCount === 'number')) {
      const inp = Number(um.promptTokenCount || 0);
      const out = Number(um.candidatesTokenCount || 0);
      onUsage?.({
        inputTokens: inp,
        outputTokens: out,
        totalTokens: Number(um.totalTokenCount || 0) || inp + out,
        isExact: true,
      });
    }
  };

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json().catch(() => ({}));
    const list = Array.isArray(data) ? data : [data];
    let total = 0;
    for (const chunk of list) {
      allSources.push(...extractRestGroundingSources(chunk));
      captureRestUsage(chunk);
      const text: string =
        chunk?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('') || '';
      if (text) {
        onDelta(text);
        total += text.length;
      }
    }
    if (allSources.length > 0) onSources?.(dedupeSources(allSources));
    return total;
  }

  if (!res.body) return 0;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let totalChars = 0;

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
        allSources.push(...extractRestGroundingSources(parsed));
        captureRestUsage(parsed);
        const fr = parsed?.candidates?.[0]?.finishReason;
        if (typeof fr === 'string' && fr) {
          onFinishReason?.(fr);
        }
        const parts = parsed?.candidates?.[0]?.content?.parts as
          | Array<{ text?: string; thought?: boolean }>
          | undefined;
        if (Array.isArray(parts)) {
          for (const p of parts) {
            if (!p?.text) continue;
            if (p.thought) {
              onThought?.(p.text);
            } else {
              onDelta(p.text);
              totalChars += p.text.length;
            }
          }
        }
      } catch {
        // ignore partial line
      }
    }
  }

  if (allSources.length > 0) onSources?.(dedupeSources(allSources));
  return totalChars;
}

export async function callOpenAICompatibleChat(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemInstruction?: string;
  promptText: string;
  attachments?: ProxyMultimodalAttachment[];
  temperature?: number;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<string> {
  const {
    baseUrl,
    apiKey,
    model,
    systemInstruction,
    promptText,
    attachments,
    temperature,
    timeoutMs,
    signal,
  } = params;
  const url = `${baseUrl}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'aistudio-build',
  };
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

  const messages: Array<{ role: string; content: string | Array<Record<string, unknown>> }> = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: buildOpenAIUserContent(promptText, attachments) });

  const body: Record<string, unknown> = { model, messages };
  if (typeof temperature === 'number') body.temperature = temperature;

  const combinedSignal = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
    : AbortSignal.timeout(timeoutMs);

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: combinedSignal,
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg =
      data?.error?.message ||
      (typeof data?.error === 'string' ? data.error : '') ||
      data?.message ||
      `HTTP ${res.status}`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part: { text?: string }) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim();
  }
  return '';
}

export async function streamOpenAICompatibleChat(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemInstruction?: string;
  promptText: string;
  attachments?: ProxyMultimodalAttachment[];
  temperature?: number;
  reasoningEffort?: string;
  timeoutMs: number;
  signal: AbortSignal;
  onDelta: (text: string) => void;
  onThought?: (thought: string) => void;
  onUsage?: (usage: TokenUsageInfo) => void;
  onFinishReason?: (reason: string) => void;
}): Promise<number> {
  const {
    baseUrl,
    apiKey,
    model,
    systemInstruction,
    promptText,
    attachments,
    temperature,
    reasoningEffort,
    timeoutMs,
    signal,
    onDelta,
    onThought,
    onUsage,
    onFinishReason,
  } = params;
  const url = `${baseUrl}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'aistudio-build',
  };
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

  const messages: Array<{ role: string; content: string | Array<Record<string, unknown>> }> = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: buildOpenAIUserContent(promptText, attachments) });

  const normalizedEffort =
    reasoningEffort === 'low' || reasoningEffort === 'medium' || reasoningEffort === 'high'
      ? reasoningEffort
      : reasoningEffort === 'off'
      ? 'minimal'
      : undefined;

  const buildBody = (includeMaxTokens: boolean, includeReasoning: boolean): Record<string, unknown> => {
    const body: Record<string, unknown> = { model, messages, stream: true };
    if (includeMaxTokens) body.max_tokens = 16384;
    if (includeReasoning && normalizedEffort) body.reasoning_effort = normalizedEffort;
    if (typeof temperature === 'number') body.temperature = temperature;
    return body;
  };

  const combinedSignal = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
  let res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(buildBody(true, Boolean(normalizedEffort))),
    signal: combinedSignal,
  });

  // Some proxies/models reject explicit high max_tokens or reasoning_effort with 400 — retry cleanly
  if (!res.ok && res.status === 400) {
    const firstErrData = await res.json().catch(() => ({}));
    const firstMsg = String(firstErrData?.error?.message || firstErrData?.message || '').toLowerCase();
    if (
      firstMsg.includes('max_tokens') ||
      firstMsg.includes('token') ||
      firstMsg.includes('limit') ||
      firstMsg.includes('reasoning') ||
      firstMsg.includes('effort')
    ) {
      res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(buildBody(false, false)),
        signal: combinedSignal,
      });
    } else {
      const err = new Error(
        firstErrData?.error?.message ||
          (typeof firstErrData?.error === 'string' ? firstErrData.error : '') ||
          firstErrData?.message ||
          `HTTP ${res.status}`
      ) as Error & { status?: number };
      err.status = res.status;
      throw err;
    }
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const msg =
      data?.error?.message ||
      (typeof data?.error === 'string' ? data.error : '') ||
      data?.message ||
      `HTTP ${res.status}`;
    const err = new Error(msg) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }

  const captureOpenAiUsage = (chunk: Record<string, unknown>) => {
    const u = chunk?.usage as
      | { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
      | undefined;
    if (u && (typeof u.prompt_tokens === 'number' || typeof u.completion_tokens === 'number')) {
      const inp = Number(u.prompt_tokens || 0);
      const out = Number(u.completion_tokens || 0);
      onUsage?.({
        inputTokens: inp,
        outputTokens: out,
        totalTokens: Number(u.total_tokens || 0) || inp + out,
        isExact: true,
      });
    }
  };

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json().catch(() => ({}));
    captureOpenAiUsage(data);
    const content = data?.choices?.[0]?.message?.content;
    const text =
      typeof content === 'string'
        ? content
        : Array.isArray(content)
        ? content.map((p: { text?: string }) => p?.text || '').join('')
        : '';
    if (text) onDelta(text);
    return text.length;
  }

  if (!res.body) return 0;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let totalChars = 0;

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
        captureOpenAiUsage(parsed);
        const fr = parsed?.choices?.[0]?.finish_reason;
        if (typeof fr === 'string' && fr) {
          onFinishReason?.(fr);
        }
        const deltaObj = parsed?.choices?.[0]?.delta;
        const reasoningChunk =
          deltaObj?.reasoning_content ?? deltaObj?.reasoning ?? deltaObj?.thinking;
        if (typeof reasoningChunk === 'string' && reasoningChunk.length > 0) {
          onThought?.(reasoningChunk);
        }
        const delta = deltaObj?.content;
        if (typeof delta === 'string' && delta.length > 0) {
          onDelta(delta);
          totalChars += delta.length;
        }
      } catch {
        // ignore partial chunk
      }
    }
  }

  return totalChars;
}

export async function handleSyncModelsPayload(body: Record<string, unknown>): Promise<{
  status: number;
  payload: Record<string, unknown>;
}> {
  try {
    const provider = body?.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini';
    const customBaseUrl = sanitizeBaseUrl(body?.baseUrl);

    if (provider === 'openai-compatible') {
      if (!customBaseUrl) {
        return {
          status: 400,
          payload: {
            error:
              'กรุณากรอก Proxy / Backend Base URL ก่อนกด Sync Models (เช่น https://openrouter.ai/api/v1)',
          },
        };
      }
      const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
      const headers: Record<string, string> = { 'User-Agent': 'aistudio-build' };
      if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

      const upstream = await fetch(`${customBaseUrl}/models`, {
        headers,
        signal: AbortSignal.timeout(15000),
      });
      const data = await upstream.json().catch(() => ({}));
      if (!upstream.ok) {
        const msg = data?.error?.message || data?.message || `HTTP ${upstream.status}`;
        return { status: upstream.status, payload: { error: msg } };
      }

      const list = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.models)
        ? data.models
        : Array.isArray(data)
        ? data
        : [];

      const models = list
        .filter((m: unknown) => Boolean(m && typeof m === 'object'))
        .map((m: Record<string, unknown>) => {
          const id = String(m.id || m.name || '').trim();
          const displayName = String(m.name || m.displayName || id).trim();
          return {
            id,
            displayName,
            description: typeof m.description === 'string' ? m.description : undefined,
          };
        })
        .filter((m: { id: string }) => m.id.length > 0)
        .sort((a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id));

      return { status: 200, payload: { models } };
    }

    const baseUrl = customBaseUrl || OFFICIAL_GEMINI_REST_BASE;
    const apiKey = resolveGeminiApiKey(body?.apiKey, Boolean(customBaseUrl));
    if (!apiKey && !customBaseUrl) {
      return {
        status: 400,
        payload: {
          error: 'ยังไม่มี Gemini API Key กรุณากรอกคีย์ในหน้าตั้งค่าหรือตั้งค่า Environment Variable',
        },
      };
    }

    const keyParam = apiKey ? `key=${encodeURIComponent(apiKey)}&` : '';
    const url = `${baseUrl}/models?${keyParam}pageSize=100`;
    const headers: Record<string, string> = { 'User-Agent': 'aistudio-build' };
    if (apiKey) headers['x-goog-api-key'] = apiKey;

    const upstream = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(15000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return {
        status: upstream.status,
        payload: { error: data?.error?.message || `HTTP ${upstream.status}` },
      };
    }

    const rawModels: Array<{
      name?: string;
      id?: string;
      displayName?: string;
      description?: string;
      supportedGenerationMethods?: string[];
    }> = Array.isArray(data?.models) ? data.models : [];

    const models = rawModels
      .filter((m) => {
        const hasName = typeof m.name === 'string' || typeof m.id === 'string';
        if (!hasName) return false;
        if (Array.isArray(m.supportedGenerationMethods)) {
          return m.supportedGenerationMethods.includes('generateContent');
        }
        return true;
      })
      .map((m) => {
        const rawId = String(m.name || m.id || '');
        const cleanId = rawId.replace(/^models\//, '');
        return {
          id: cleanId,
          displayName: m.displayName || cleanId,
          description: m.description,
        };
      })
      .sort((a, b) => a.id.localeCompare(b.id));

    return { status: 200, payload: { models } };
  } catch (err) {
    return { status: 500, payload: { error: extractErrorInfo(err).message } };
  }
}

export async function handleTestConnectionPayload(body: Record<string, unknown>): Promise<{
  status: number;
  payload: Record<string, unknown>;
}> {
  const start = Date.now();
  const provider = body?.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini';
  const model = String(body?.model || 'gemini-3.5-flash-lite')
    .replace(/^models\//, '')
    .trim();

  try {
    const customBaseUrl = sanitizeBaseUrl(body?.baseUrl);

    if (provider === 'openai-compatible') {
      if (!customBaseUrl) {
        return {
          status: 400,
          payload: { ok: false, latencyMs: 0, error: 'กรุณากรอก Proxy / Backend Base URL ก่อนทดสอบ' },
        };
      }
      const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
      const replyText = await callOpenAICompatibleChat({
        baseUrl: customBaseUrl,
        apiKey,
        model,
        promptText: 'Reply with OK',
        timeoutMs: TEST_TIMEOUT_MS,
      });
      return {
        status: 200,
        payload: { ok: true, latencyMs: Date.now() - start, replyText: replyText || 'OK' },
      };
    }

    const apiKey = resolveGeminiApiKey(body?.apiKey, Boolean(customBaseUrl));
    if (!apiKey && !customBaseUrl) {
      return {
        status: 400,
        payload: { ok: false, latencyMs: 0, error: 'ยังไม่มี Gemini API Key กรุณากรอกคีย์ก่อนทดสอบ' },
      };
    }

    let replyText = '';
    if (customBaseUrl) {
      const res = await callGeminiRestGenerateContent({
        baseUrl: customBaseUrl,
        apiKey,
        model,
        promptText: 'Reply with OK',
        timeoutMs: TEST_TIMEOUT_MS,
      });
      replyText = res.text;
    } else {
      try {
        const ai = createAiClient(apiKey, TEST_TIMEOUT_MS);
        const interaction = await ai.interactions.create({
          model,
          input: 'Reply with OK',
          store: false,
        });
        replyText = (interaction.output_text || 'OK').trim();
      } catch (err) {
        const info = extractErrorInfo(err);
        if (info.status === 400 || info.status === 404) {
          const res = await callGeminiRestGenerateContent({
            baseUrl: OFFICIAL_GEMINI_REST_BASE,
            apiKey,
            model,
            promptText: 'Reply with OK',
            timeoutMs: TEST_TIMEOUT_MS,
          });
          replyText = res.text;
        } else {
          throw err;
        }
      }
    }

    return {
      status: 200,
      payload: { ok: true, latencyMs: Date.now() - start, replyText: replyText || 'OK' },
    };
  } catch (err) {
    return {
      status: 502,
      payload: {
        ok: false,
        latencyMs: Date.now() - start,
        error: toFriendlyError(model, err),
      },
    };
  }
}

export async function executeChatStream(params: {
  body: Record<string, unknown>;
  signal: AbortSignal;
  writeEvent: (payload: Record<string, unknown>) => void;
}): Promise<void> {
  const { body, signal, writeEvent } = params;
  const provider = body?.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini';
  const model = String(body?.model || 'gemini-3.5-flash-lite')
    .replace(/^models\//, '')
    .trim();
  const temperature = parseTemperature(body?.temperature);
  const enableGoogleSearch = Boolean(body?.enableGoogleSearch);

  let customBaseUrl = '';
  try {
    customBaseUrl = sanitizeBaseUrl(body?.baseUrl);
  } catch (err) {
    writeEvent({ error: extractErrorInfo(err).message });
    return;
  }

  const systemInstruction = String(body?.systemInstruction || '');
  const promptText = String(body?.promptText || '');
  if (!promptText.trim()) {
    writeEvent({ error: 'Prompt cannot be empty' });
    return;
  }

  if (provider === 'openai-compatible' && !customBaseUrl) {
    writeEvent({ error: 'กรุณากรอก Proxy / Backend Base URL ในหน้า API & Backend Settings' });
    return;
  }

  const apiKey =
    provider === 'openai-compatible'
      ? typeof body?.apiKey === 'string'
        ? body.apiKey.trim()
        : ''
      : resolveGeminiApiKey(body?.apiKey, Boolean(customBaseUrl));

  if (provider === 'gemini' && !apiKey && !customBaseUrl) {
    writeEvent({ error: 'ยังไม่มี Gemini API Key กรุณาใส่คีย์ในหน้า API & Backend Settings' });
    return;
  }

  const reasoningEffort =
    typeof body?.reasoningEffort === 'string' ? body.reasoningEffort : undefined;
  const attachments = sanitizeAttachments(body?.attachments);

  try {
    let totalChars = 0;
    const collectedSources: WebSourceCitation[] = [];
    let exactUsage: TokenUsageInfo | undefined;
    let streamNotice: string | undefined;
    let finishReason: string | undefined;

    const onDelta = (text: string) => {
      if (!text) return;
      totalChars += text.length;
      writeEvent({ delta: text });
    };
    const onThought = (thought: string) => {
      if (!thought) return;
      writeEvent({ thought });
    };
    const onSources = (sources: WebSourceCitation[]) => {
      collectedSources.push(...sources);
    };
    const onUsage = (usage: TokenUsageInfo) => {
      exactUsage = usage;
    };
    const onFinishReason = (reason: string) => {
      if (reason) finishReason = reason;
    };

    const runGeminiRestWithSearchFallback = async (targetBaseUrl: string) => {
      try {
        return await streamGeminiRestGenerateContent({
          baseUrl: targetBaseUrl,
          apiKey,
          model,
          systemInstruction,
          promptText,
          attachments,
          temperature,
          reasoningEffort,
          enableGoogleSearch,
          timeoutMs: CHAT_TIMEOUT_MS,
          signal,
          onDelta,
          onThought,
          onSources,
          onUsage,
          onFinishReason,
        });
      } catch (restErr) {
        if (signal.aborted) return 0;
        const rInfo = extractErrorInfo(restErr);
        const rLower = rInfo.message.toLowerCase();
        const isSearchQuotaOrReject =
          enableGoogleSearch &&
          totalChars === 0 &&
          (rInfo.status === 429 ||
            rInfo.status === 400 ||
            rInfo.status === 403 ||
            rLower.includes('quota') ||
            rLower.includes('resource_exhausted') ||
            rLower.includes('search') ||
            rLower.includes('grounding'));
        if (isSearchQuotaOrReject) {
          streamNotice =
            'โควต้า /web-search (Google Search Grounding) บนคีย์หรือโมเดลนี้ถูกจำกัด — สลับตอบแบบปกติให้อัตโนมัติแล้ว';
          return await streamGeminiRestGenerateContent({
            baseUrl: targetBaseUrl,
            apiKey,
            model,
            systemInstruction,
            promptText,
            attachments,
            temperature,
            reasoningEffort,
            enableGoogleSearch: false,
            timeoutMs: CHAT_TIMEOUT_MS,
            signal,
            onDelta,
            onThought,
            onSources,
            onUsage,
            onFinishReason,
          });
        }
        throw restErr;
      }
    };

    if (provider === 'openai-compatible') {
      totalChars = await streamOpenAICompatibleChat({
        baseUrl: customBaseUrl,
        apiKey,
        model,
        systemInstruction,
        promptText,
        attachments,
        temperature,
        reasoningEffort,
        timeoutMs: CHAT_TIMEOUT_MS,
        signal,
        onDelta,
        onThought,
        onUsage,
        onFinishReason,
      });
    } else if (customBaseUrl || attachments.length > 0) {
      totalChars = await runGeminiRestWithSearchFallback(
        customBaseUrl || OFFICIAL_GEMINI_REST_BASE
      );
    } else {
      const ai = createAiClient(apiKey, CHAT_TIMEOUT_MS);
      try {
        const genConfig: Record<string, unknown> = {
          max_output_tokens: 16384,
        };
        if (typeof temperature === 'number' && supportsGeminiTemperature(model)) {
          genConfig.temperature = temperature;
        }
        const stream = await ai.interactions.create({
          model,
          input: promptText,
          system_instruction: systemInstruction,
          store: false,
          stream: true,
          ...(enableGoogleSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
          ...(Object.keys(genConfig).length > 0 ? { generation_config: genConfig } : {}),
        });

        for await (const event of stream) {
          if (signal.aborted) break;
          if (
            event.event_type === 'step.delta' &&
            event.delta &&
            event.delta.type === 'text' &&
            event.delta.text
          ) {
            onDelta(event.delta.text);
          }
          // Capture Google Search citations & exact usage on interaction.completed
          if (event.event_type === 'interaction.completed' && event.interaction) {
            const rawStatus = (event.interaction as unknown as { status?: string }).status;
            if (rawStatus === 'incomplete') {
              onFinishReason('MAX_TOKENS');
            }
            const rawUsage = (event.interaction as unknown as {
              usage?: {
                total_input_tokens?: number;
                total_output_tokens?: number;
                total_tokens?: number;
                input_tokens?: number;
                output_tokens?: number;
              };
            }).usage;
            if (rawUsage) {
              const inp = Number(rawUsage.total_input_tokens ?? rawUsage.input_tokens ?? 0);
              const out = Number(rawUsage.total_output_tokens ?? rawUsage.output_tokens ?? 0);
              if (inp > 0 || out > 0) {
                onUsage({
                  inputTokens: inp,
                  outputTokens: out,
                  totalTokens: Number(rawUsage.total_tokens ?? inp + out),
                  isExact: true,
                });
              }
            }
            if (Array.isArray(event.interaction.steps)) {
              for (const step of event.interaction.steps) {
                if (step.type === 'model_output' && Array.isArray(step.content)) {
                  for (const block of step.content) {
                    if (block.type === 'text' && Array.isArray(block.annotations)) {
                      for (const ann of block.annotations) {
                        if (ann.type === 'url_citation' && ann.url) {
                          collectedSources.push({ url: ann.url, title: ann.title });
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      } catch (primaryErr) {
        if (signal.aborted) return;
        const info = extractErrorInfo(primaryErr);
        const lower = info.message.toLowerCase();
        // Fall back to standard v1beta streamGenerateContent on Interactions quota/429/400/404/403/503
        // (Standard generateContent has full user API key quota and handles google_search fallback cleanly)
        const shouldFallbackToRest =
          totalChars === 0 &&
          (info.status === 400 ||
            info.status === 403 ||
            info.status === 404 ||
            info.status === 429 ||
            info.status === 503 ||
            lower.includes('quota') ||
            lower.includes('resource_exhausted') ||
            lower.includes('not found') ||
            lower.includes('unsupported'));
        if (shouldFallbackToRest) {
          totalChars = await runGeminiRestWithSearchFallback(OFFICIAL_GEMINI_REST_BASE);
        } else {
          throw primaryErr;
        }
      }
    }

    if (!signal.aborted) {
      if (collectedSources.length > 0) {
        writeEvent({ sources: dedupeSources(collectedSources) });
      }
      if (exactUsage) {
        writeEvent({ usage: exactUsage });
      }
      if (finishReason) {
        writeEvent({ finishReason });
      }
      if (streamNotice) {
        writeEvent({ notice: streamNotice });
      }
      if (totalChars === 0) {
        writeEvent({
          error: 'โมเดลไม่ได้ส่งเนื้อหากลับมา กรุณาลองใหม่อีกครั้งหรือเปลี่ยนโมเดล',
        });
      } else {
        writeEvent({ done: true });
      }
    }
  } catch (err) {
    if (!signal.aborted) {
      writeEvent({ error: toFriendlyError(model, err) });
    }
  }
}

export async function handleChatNonStreamPayload(body: Record<string, unknown>): Promise<{
  status: number;
  payload: Record<string, unknown>;
}> {
  const provider = body?.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini';
  const model = String(body?.model || 'gemini-3.5-flash-lite')
    .replace(/^models\//, '')
    .trim();
  const temperature = parseTemperature(body?.temperature);
  const enableGoogleSearch = Boolean(body?.enableGoogleSearch);

  try {
    const customBaseUrl = sanitizeBaseUrl(body?.baseUrl);
    const systemInstruction = String(body?.systemInstruction || '');
    const promptText = String(body?.promptText || '');
    const attachments = sanitizeAttachments(body?.attachments);

    if (!promptText.trim()) {
      return { status: 400, payload: { error: 'Prompt cannot be empty' } };
    }

    let rawText = '';
    let sources: WebSourceCitation[] = [];

    if (provider === 'openai-compatible') {
      if (!customBaseUrl) {
        return {
          status: 400,
          payload: { error: 'กรุณากรอก Proxy / Backend Base URL ในหน้า API & Backend Settings' },
        };
      }
      const apiKey = typeof body?.apiKey === 'string' ? body.apiKey.trim() : '';
      rawText = await callOpenAICompatibleChat({
        baseUrl: customBaseUrl,
        apiKey,
        model,
        systemInstruction,
        promptText,
        attachments,
        temperature,
        timeoutMs: CHAT_TIMEOUT_MS,
      });
    } else {
      const apiKey = resolveGeminiApiKey(body?.apiKey, Boolean(customBaseUrl));
      if (!apiKey && !customBaseUrl) {
        return {
          status: 400,
          payload: { error: 'ยังไม่มี Gemini API Key กรุณาใส่คีย์ในหน้า API & Backend Settings' },
        };
      }

      if (customBaseUrl || attachments.length > 0) {
        const res = await callGeminiRestGenerateContent({
          baseUrl: customBaseUrl || OFFICIAL_GEMINI_REST_BASE,
          apiKey,
          model,
          systemInstruction,
          promptText,
          attachments,
          temperature,
          enableGoogleSearch,
          timeoutMs: CHAT_TIMEOUT_MS,
        });
        rawText = res.text;
        sources = res.sources;
      } else {
        const ai = createAiClient(apiKey, CHAT_TIMEOUT_MS);
        const genConfig: Record<string, unknown> = {};
        if (typeof temperature === 'number' && supportsGeminiTemperature(model)) {
          genConfig.temperature = temperature;
        }
        try {
          const interaction = await ai.interactions.create({
            model,
            input: promptText,
            system_instruction: systemInstruction,
            store: false,
            ...(enableGoogleSearch ? { tools: [{ type: 'google_search' as const }] } : {}),
            ...(Object.keys(genConfig).length > 0 ? { generation_config: genConfig } : {}),
          });
          rawText = (interaction.output_text || '').trim();
          for (const step of interaction.steps ?? []) {
            if (step.type === 'model_output' && Array.isArray(step.content)) {
              for (const block of step.content) {
                if (block.type === 'text' && Array.isArray(block.annotations)) {
                  for (const ann of block.annotations) {
                    if (ann.type === 'url_citation' && ann.url) {
                      sources.push({ url: ann.url, title: ann.title });
                    }
                  }
                }
              }
            }
          }
          sources = dedupeSources(sources);
        } catch (primaryErr) {
          const info = extractErrorInfo(primaryErr);
          const lower = info.message.toLowerCase();
          if (
            info.status === 400 ||
            info.status === 403 ||
            info.status === 404 ||
            info.status === 429 ||
            info.status === 503 ||
            lower.includes('quota') ||
            lower.includes('resource_exhausted')
          ) {
            try {
              const res = await callGeminiRestGenerateContent({
                baseUrl: OFFICIAL_GEMINI_REST_BASE,
                apiKey,
                model,
                systemInstruction,
                promptText,
                temperature,
                enableGoogleSearch,
                timeoutMs: CHAT_TIMEOUT_MS,
              });
              rawText = res.text;
              sources = res.sources;
            } catch (restErr) {
              if (enableGoogleSearch) {
                const resNoSearch = await callGeminiRestGenerateContent({
                  baseUrl: OFFICIAL_GEMINI_REST_BASE,
                  apiKey,
                  model,
                  systemInstruction,
                  promptText,
                  temperature,
                  enableGoogleSearch: false,
                  timeoutMs: CHAT_TIMEOUT_MS,
                });
                rawText = resNoSearch.text;
                sources = resNoSearch.sources;
              } else {
                throw restErr;
              }
            }
          } else {
            throw primaryErr;
          }
        }
      }
    }

    if (!rawText) {
      return {
        status: 502,
        payload: { error: 'โมเดลไม่ได้ส่งเนื้อหากลับมา กรุณาลองใหม่อีกครั้งหรือเปลี่ยนโมเดล' },
      };
    }

    return { status: 200, payload: { text: rawText, rawText, sources } };
  } catch (err) {
    return { status: 502, payload: { error: toFriendlyError(model, err) } };
  }
}
