import { GoogleGenAI } from '@google/genai';

export const OFFICIAL_GEMINI_REST_BASE = 'https://generativelanguage.googleapis.com/v1beta';
export const TEST_TIMEOUT_MS = 30000;
export const CHAT_TIMEOUT_MS = 210000;

export interface WebSourceCitation {
  url: string;
  title?: string;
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

export function toFriendlyError(model: string, err: unknown): string {
  const { status, message } = extractErrorInfo(err);
  const lower = message.toLowerCase();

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
    return `เกินโควต้าการใช้งานของโมเดล "${model}" (429) — ลองรอสักครู่หรือสลับตลับ API`;
  }
  return message;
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
  temperature?: number;
  enableGoogleSearch?: boolean;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<{ text: string; sources: WebSourceCitation[] }> {
  const {
    baseUrl,
    apiKey,
    model,
    systemInstruction,
    promptText,
    temperature,
    enableGoogleSearch,
    timeoutMs,
    signal,
  } = params;
  const cleanModel = model.replace(/^models\//, '').trim();
  const keyParam = apiKey ? `?key=${encodeURIComponent(apiKey)}` : '';
  const url = `${baseUrl}/models/${encodeURIComponent(cleanModel)}:generateContent${keyParam}`;

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: promptText }] }],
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
  return {
    text: text.trim(),
    sources: dedupeSources(extractRestGroundingSources(data)),
  };
}

export async function streamGeminiRestGenerateContent(params: {
  baseUrl: string;
  apiKey: string;
  model: string;
  systemInstruction?: string;
  promptText: string;
  temperature?: number;
  enableGoogleSearch?: boolean;
  timeoutMs: number;
  signal: AbortSignal;
  onDelta: (text: string) => void;
  onSources?: (sources: WebSourceCitation[]) => void;
}): Promise<number> {
  const {
    baseUrl,
    apiKey,
    model,
    systemInstruction,
    promptText,
    temperature,
    enableGoogleSearch,
    timeoutMs,
    signal,
    onDelta,
    onSources,
  } = params;
  const cleanModel = model.replace(/^models\//, '').trim();
  const keyParam = apiKey ? `&key=${encodeURIComponent(apiKey)}` : '';
  const url = `${baseUrl}/models/${encodeURIComponent(cleanModel)}:streamGenerateContent?alt=sse${keyParam}`;

  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: promptText }] }],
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

  const combinedSignal = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: combinedSignal,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const err = new Error(data?.error?.message || `HTTP ${res.status}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }

  const allSources: WebSourceCitation[] = [];
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json().catch(() => ({}));
    const list = Array.isArray(data) ? data : [data];
    let total = 0;
    for (const chunk of list) {
      allSources.push(...extractRestGroundingSources(chunk));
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
        const text: string =
          parsed?.candidates?.[0]?.content?.parts
            ?.map((p: { text?: string }) => p.text || '')
            .join('') || '';
        if (text) {
          onDelta(text);
          totalChars += text.length;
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
  temperature?: number;
  timeoutMs: number;
  signal?: AbortSignal;
}): Promise<string> {
  const { baseUrl, apiKey, model, systemInstruction, promptText, temperature, timeoutMs, signal } =
    params;
  const url = `${baseUrl}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'aistudio-build',
  };
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

  const messages: Array<{ role: string; content: string }> = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: promptText });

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
  temperature?: number;
  timeoutMs: number;
  signal: AbortSignal;
  onDelta: (text: string) => void;
}): Promise<number> {
  const {
    baseUrl,
    apiKey,
    model,
    systemInstruction,
    promptText,
    temperature,
    timeoutMs,
    signal,
    onDelta,
  } = params;
  const url = `${baseUrl}/chat/completions`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'aistudio-build',
  };
  if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

  const messages: Array<{ role: string; content: string }> = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: promptText });

  const body: Record<string, unknown> = { model, messages, stream: true };
  if (typeof temperature === 'number') body.temperature = temperature;

  const combinedSignal = AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]);
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: combinedSignal,
  });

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
        const delta = parsed?.choices?.[0]?.delta?.content;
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

  try {
    let totalChars = 0;
    const collectedSources: WebSourceCitation[] = [];
    const onDelta = (text: string) => {
      if (!text) return;
      totalChars += text.length;
      writeEvent({ delta: text });
    };
    const onSources = (sources: WebSourceCitation[]) => {
      collectedSources.push(...sources);
    };

    if (provider === 'openai-compatible') {
      totalChars = await streamOpenAICompatibleChat({
        baseUrl: customBaseUrl,
        apiKey,
        model,
        systemInstruction,
        promptText,
        temperature,
        timeoutMs: CHAT_TIMEOUT_MS,
        signal,
        onDelta,
      });
    } else if (customBaseUrl) {
      totalChars = await streamGeminiRestGenerateContent({
        baseUrl: customBaseUrl,
        apiKey,
        model,
        systemInstruction,
        promptText,
        temperature,
        enableGoogleSearch,
        timeoutMs: CHAT_TIMEOUT_MS,
        signal,
        onDelta,
        onSources,
      });
    } else {
      const ai = createAiClient(apiKey, CHAT_TIMEOUT_MS);
      try {
        const genConfig: Record<string, unknown> = {};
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
          // Capture Google Search citations on interaction.completed
          if (event.event_type === 'interaction.completed' && event.interaction?.steps) {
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
      } catch (primaryErr) {
        if (signal.aborted) return;
        const info = extractErrorInfo(primaryErr);
        if ((info.status === 400 || info.status === 404) && totalChars === 0) {
          totalChars = await streamGeminiRestGenerateContent({
            baseUrl: OFFICIAL_GEMINI_REST_BASE,
            apiKey,
            model,
            systemInstruction,
            promptText,
            temperature,
            enableGoogleSearch,
            timeoutMs: CHAT_TIMEOUT_MS,
            signal,
            onDelta,
            onSources,
          });
        } else {
          throw primaryErr;
        }
      }
    }

    if (!signal.aborted) {
      if (collectedSources.length > 0) {
        writeEvent({ sources: dedupeSources(collectedSources) });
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

      if (customBaseUrl) {
        const res = await callGeminiRestGenerateContent({
          baseUrl: customBaseUrl,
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
          if (info.status === 400 || info.status === 404) {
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
