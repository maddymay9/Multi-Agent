import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const OFFICIAL_GEMINI_REST_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const TEST_TIMEOUT_MS = 30000;
const CHAT_TIMEOUT_MS = 210000; // 3.5 minutes for deep multi-agent reasoning & long essays

const MODELS_NO_TEMPERATURE = new Set([
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-argon',
  'gemini-4-carbon',
]);

function supportsGeminiTemperature(model: string): boolean {
  const clean = model.replace(/^models\//, '').trim().toLowerCase();
  return !MODELS_NO_TEMPERATURE.has(clean);
}

function sanitizeBaseUrl(raw?: unknown): string {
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

function resolveGeminiApiKey(customKey?: unknown, hasCustomBaseUrl?: boolean): string {
  if (typeof customKey === 'string' && customKey.trim().length > 0) {
    return customKey.trim();
  }
  if (hasCustomBaseUrl) return '';
  return (process.env.GEMINI_API_KEY || '').trim();
}

function parseTemperature(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || Number.isNaN(raw)) return undefined;
  return Math.min(Math.max(raw, 0), 2);
}

function createAiClient(apiKey: string, timeoutMs: number) {
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: timeoutMs,
      retryOptions: { attempts: 1 },
    },
  });
}

function extractErrorInfo(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const maybe = err as { status?: number; message?: string };
    const status = typeof maybe.status === 'number' ? maybe.status : 0;
    const message = maybe.message || String(err);
    return { status, message };
  }
  return { status: 0, message: String(err || 'Unknown server error') };
}

function toFriendlyError(model: string, err: unknown): string {
  const { status, message } = extractErrorInfo(err);
  const lower = message.toLowerCase();

  if (lower.includes('timeout') || lower.includes('aborted')) {
    return `โมเดล "${model}" ใช้เวลาตอบเกินกำหนด (Timeout) — ลองเปลี่ยนโมเดลหรือตรวจสอบ Proxy Backend`;
  }
  if (status === 503 || lower.includes('high demand') || lower.includes('unavailable')) {
    return `โมเดล "${model}" กำลังมีผู้ใช้งานหนาแน่น (503) — ลองสลับไปใช้โมเดลอื่นหรือ Proxy ในหน้า API & Backend Settings`;
  }
  if (status === 404 || lower.includes('not found') || lower.includes('no longer available')) {
    return `ไม่พบโมเดล "${model}" บน Backend นี้ — กรุณากด Sync Models แล้วเลือกโมเดลใหม่`;
  }
  if (status === 429 || lower.includes('quota') || lower.includes('resource_exhausted')) {
    return `เกินโควต้าการใช้งานของโมเดล "${model}" (429) — ลองรอสักครู่หรือเปลี่ยนโมเดล/API Key`;
  }
  return message;
}

async function callGeminiRestGenerateContent(params: {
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

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': 'aistudio-build',
  };
  if (apiKey) {
    headers['x-goog-api-key'] = apiKey;
  }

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
  return text.trim();
}

async function streamGeminiRestGenerateContent(params: {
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

  const contentType = res.headers.get('content-type') || '';
  // Fallback if proxy ignores alt=sse and sends a JSON response
  if (contentType.includes('application/json')) {
    const data = await res.json().catch(() => ({}));
    const list = Array.isArray(data) ? data : [data];
    let total = 0;
    for (const chunk of list) {
      const text: string =
        chunk?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('') || '';
      if (text) {
        onDelta(text);
        total += text.length;
      }
    }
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
        const text: string =
          parsed?.candidates?.[0]?.content?.parts
            ?.map((p: { text?: string }) => p.text || '')
            .join('') || '';
        if (text) {
          onDelta(text);
          totalChars += text.length;
        }
      } catch {
        // ignore partial SSE line
      }
    }
  }

  return totalChars;
}

async function callOpenAICompatibleChat(params: {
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
  if (apiKey) {
    headers['Authorization'] = `Bearer ${apiKey}`;
  }

  const messages: Array<{ role: string; content: string }> = [];
  if (systemInstruction) {
    messages.push({ role: 'system', content: systemInstruction });
  }
  messages.push({ role: 'user', content: promptText });

  const body: Record<string, unknown> = { model, messages };
  if (typeof temperature === 'number') {
    body.temperature = temperature;
  }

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

async function streamOpenAICompatibleChat(params: {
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
  if (systemInstruction) {
    messages.push({ role: 'system', content: systemInstruction });
  }
  messages.push({ role: 'user', content: promptText });

  const body: Record<string, unknown> = {
    model,
    messages,
    stream: true,
  };
  if (typeof temperature === 'number') {
    body.temperature = temperature;
  }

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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/gemini/status', (_req, res) => {
    res.json({
      serverKeyConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    });
  });

  // Sync models from Official Gemini, Custom Gemini Proxy, or OpenAI-Compatible Proxy
  app.post('/api/gemini/models', async (req, res) => {
    try {
      const provider =
        req.body?.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini';
      const customBaseUrl = sanitizeBaseUrl(req.body?.baseUrl);

      if (provider === 'openai-compatible') {
        if (!customBaseUrl) {
          res.status(400).json({
            error:
              'กรุณากรอก Proxy / Backend Base URL ก่อนกด Sync Models (เช่น https://openrouter.ai/api/v1)',
          });
          return;
        }
        const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
        const headers: Record<string, string> = { 'User-Agent': 'aistudio-build' };
        if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

        const upstream = await fetch(`${customBaseUrl}/models`, {
          headers,
          signal: AbortSignal.timeout(15000),
        });
        const data = await upstream.json().catch(() => ({}));
        if (!upstream.ok) {
          const msg = data?.error?.message || data?.message || `HTTP ${upstream.status}`;
          res.status(upstream.status).json({ error: msg });
          return;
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

        res.json({ models });
        return;
      }

      const baseUrl = customBaseUrl || OFFICIAL_GEMINI_REST_BASE;
      const apiKey = resolveGeminiApiKey(req.body?.apiKey, Boolean(customBaseUrl));
      if (!apiKey && !customBaseUrl) {
        res.status(400).json({
          error: 'ยังไม่มี Gemini API Key กรุณากรอกคีย์ในหน้าตั้งค่าหรือตั้งค่าใน AI Studio Secrets',
        });
        return;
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
        res.status(upstream.status).json({
          error: data?.error?.message || `HTTP ${upstream.status}`,
        });
        return;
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

      res.json({ models });
    } catch (err) {
      res.status(500).json({ error: extractErrorInfo(err).message });
    }
  });

  // Test Connection ("Reply with OK")
  app.post('/api/gemini/test', async (req, res) => {
    const start = Date.now();
    const provider =
      req.body?.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini';
    const model = String(req.body?.model || 'gemini-3.5-flash-lite')
      .replace(/^models\//, '')
      .trim();

    try {
      const customBaseUrl = sanitizeBaseUrl(req.body?.baseUrl);

      if (provider === 'openai-compatible') {
        if (!customBaseUrl) {
          res.status(400).json({
            ok: false,
            latencyMs: 0,
            error: 'กรุณากรอก Proxy / Backend Base URL ก่อนทดสอบ',
          });
          return;
        }
        const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
        const replyText = await callOpenAICompatibleChat({
          baseUrl: customBaseUrl,
          apiKey,
          model,
          promptText: 'Reply with OK',
          timeoutMs: TEST_TIMEOUT_MS,
        });
        res.json({
          ok: true,
          latencyMs: Date.now() - start,
          replyText: replyText || 'OK',
        });
        return;
      }

      const apiKey = resolveGeminiApiKey(req.body?.apiKey, Boolean(customBaseUrl));
      if (!apiKey && !customBaseUrl) {
        res.status(400).json({
          ok: false,
          latencyMs: 0,
          error: 'ยังไม่มี Gemini API Key กรุณากรอกคีย์ก่อนทดสอบ',
        });
        return;
      }

      let replyText = '';
      if (customBaseUrl) {
        replyText = await callGeminiRestGenerateContent({
          baseUrl: customBaseUrl,
          apiKey,
          model,
          promptText: 'Reply with OK',
          timeoutMs: TEST_TIMEOUT_MS,
        });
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
            replyText = await callGeminiRestGenerateContent({
              baseUrl: OFFICIAL_GEMINI_REST_BASE,
              apiKey,
              model,
              promptText: 'Reply with OK',
              timeoutMs: TEST_TIMEOUT_MS,
            });
          } else {
            throw err;
          }
        }
      }

      res.json({
        ok: true,
        latencyMs: Date.now() - start,
        replyText: replyText || 'OK',
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        latencyMs: Date.now() - start,
        error: toFriendlyError(model, err),
      });
    }
  });

  // Real-time SSE Streaming Endpoint (Unrestricted Markdown & XML Tag Stream)
  app.post('/api/gemini/chat/stream', async (req, res) => {
    const provider =
      req.body?.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini';
    const model = String(req.body?.model || 'gemini-3.5-flash-lite')
      .replace(/^models\//, '')
      .trim();
    const temperature = parseTemperature(req.body?.temperature);

    let customBaseUrl = '';
    try {
      customBaseUrl = sanitizeBaseUrl(req.body?.baseUrl);
    } catch (err) {
      res.status(400).json({ error: extractErrorInfo(err).message });
      return;
    }

    const systemInstruction = String(req.body?.systemInstruction || '');
    const promptText = String(req.body?.promptText || '');
    if (!promptText.trim()) {
      res.status(400).json({ error: 'Prompt cannot be empty' });
      return;
    }

    if (provider === 'openai-compatible' && !customBaseUrl) {
      res.status(400).json({
        error: 'กรุณากรอก Proxy / Backend Base URL ในหน้า API & Backend Settings',
      });
      return;
    }

    const apiKey =
      provider === 'openai-compatible'
        ? typeof req.body?.apiKey === 'string'
          ? req.body.apiKey.trim()
          : ''
        : resolveGeminiApiKey(req.body?.apiKey, Boolean(customBaseUrl));

    if (provider === 'gemini' && !apiKey && !customBaseUrl) {
      res.status(400).json({
        error: 'ยังไม่มี Gemini API Key กรุณาใส่คีย์ในหน้า API & Backend Settings',
      });
      return;
    }

    // Begin SSE stream
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const abortController = new AbortController();
    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
        abortController.abort();
      }
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (clientClosed || res.writableEnded) return;
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      let totalChars = 0;
      const onDelta = (text: string) => {
        if (!text) return;
        totalChars += text.length;
        writeEvent({ delta: text });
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
          signal: abortController.signal,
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
          timeoutMs: CHAT_TIMEOUT_MS,
          signal: abortController.signal,
          onDelta,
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
            ...(Object.keys(genConfig).length > 0 ? { generation_config: genConfig } : {}),
          });

          for await (const event of stream) {
            if (abortController.signal.aborted) break;
            if (
              event.event_type === 'step.delta' &&
              event.delta &&
              event.delta.type === 'text' &&
              event.delta.text
            ) {
              onDelta(event.delta.text);
            }
          }
        } catch (primaryErr) {
          if (abortController.signal.aborted) {
            res.end();
            return;
          }
          const info = extractErrorInfo(primaryErr);
          if ((info.status === 400 || info.status === 404) && totalChars === 0) {
            totalChars = await streamGeminiRestGenerateContent({
              baseUrl: OFFICIAL_GEMINI_REST_BASE,
              apiKey,
              model,
              systemInstruction,
              promptText,
              temperature,
              timeoutMs: CHAT_TIMEOUT_MS,
              signal: abortController.signal,
              onDelta,
            });
          } else {
            throw primaryErr;
          }
        }
      }

      if (!clientClosed && !abortController.signal.aborted) {
        if (totalChars === 0) {
          writeEvent({
            error: 'โมเดลไม่ได้ส่งเนื้อหากลับมา กรุณาลองใหม่อีกครั้งหรือเปลี่ยนโมเดล',
          });
        } else {
          writeEvent({ done: true });
        }
      }
    } catch (err) {
      if (!clientClosed && !abortController.signal.aborted) {
        writeEvent({ error: toFriendlyError(model, err) });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Non-streaming fallback endpoint
  app.post('/api/gemini/chat', async (req, res) => {
    const provider =
      req.body?.provider === 'openai-compatible' ? 'openai-compatible' : 'gemini';
    const model = String(req.body?.model || 'gemini-3.5-flash-lite')
      .replace(/^models\//, '')
      .trim();
    const temperature = parseTemperature(req.body?.temperature);

    try {
      const customBaseUrl = sanitizeBaseUrl(req.body?.baseUrl);
      const systemInstruction = String(req.body?.systemInstruction || '');
      const promptText = String(req.body?.promptText || '');

      if (!promptText.trim()) {
        res.status(400).json({ error: 'Prompt cannot be empty' });
        return;
      }

      let rawText = '';

      if (provider === 'openai-compatible') {
        if (!customBaseUrl) {
          res.status(400).json({
            error: 'กรุณากรอก Proxy / Backend Base URL ในหน้า API & Backend Settings',
          });
          return;
        }
        const apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';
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
        const apiKey = resolveGeminiApiKey(req.body?.apiKey, Boolean(customBaseUrl));
        if (!apiKey && !customBaseUrl) {
          res.status(400).json({
            error: 'ยังไม่มี Gemini API Key กรุณาใส่คีย์ในหน้า API & Backend Settings',
          });
          return;
        }

        if (customBaseUrl) {
          rawText = await callGeminiRestGenerateContent({
            baseUrl: customBaseUrl,
            apiKey,
            model,
            systemInstruction,
            promptText,
            temperature,
            timeoutMs: CHAT_TIMEOUT_MS,
          });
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
              ...(Object.keys(genConfig).length > 0 ? { generation_config: genConfig } : {}),
            });
            rawText = (interaction.output_text || '').trim();
          } catch (primaryErr) {
            const info = extractErrorInfo(primaryErr);
            if (info.status === 400 || info.status === 404) {
              rawText = await callGeminiRestGenerateContent({
                baseUrl: OFFICIAL_GEMINI_REST_BASE,
                apiKey,
                model,
                systemInstruction,
                promptText,
                temperature,
                timeoutMs: CHAT_TIMEOUT_MS,
              });
            } else {
              throw primaryErr;
            }
          }
        }
      }

      if (!rawText) {
        res.status(502).json({
          error: 'โมเดลไม่ได้ส่งเนื้อหากลับมา กรุณาลองใหม่อีกครั้งหรือเปลี่ยนโมเดล',
        });
        return;
      }

      res.json({ rawText });
    } catch (err) {
      res.status(502).json({ error: toFriendlyError(model, err) });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
