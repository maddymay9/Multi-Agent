#!/usr/bin/env node
/**
 * Standalone Single-Port Local CLI-to-OpenAI Bridge (Zero Dependencies, Node 18+)
 * Runs on PC or Android Termux WITHOUT requiring SillyTavern!
 *
 * Usage:
 *   node scripts/local-bridge.mjs
 *   PORT=8901 BRIDGE_TOKEN=mysecret node scripts/local-bridge.mjs
 *
 * Exposes:
 *   GET  http://127.0.0.1:8901/v1/models
 *   POST http://127.0.0.1:8901/v1/chat/completions  (SSE stream & JSON)
 *
 * Routes by model prefix on ONE single port:
 *   claude-*  -> `claude -p` (Claude Code CLI)
 *   codex-* / gpt-* -> `codex exec` (OpenAI Codex CLI)
 *   gemini-*  -> `gemini` or `agy` CLI (Google Gemini / Antigravity CLI)
 *
 * WARNING: Routing consumer subscription CLIs to third-party apps may violate
 * provider Terms of Service. Use responsibly and at your own risk.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, spawnSync } from 'node:child_process';

const PORT = Number(process.env.PORT || 8901);
const HOST = process.env.HOST || '127.0.0.1';
const BRIDGE_TOKEN = (process.env.BRIDGE_TOKEN || '').trim();

function findExecutable(cmd) {
  const pathEnv = process.env.PATH || '';
  const sep = process.platform === 'win32' ? ';' : ':';
  const home = os.homedir();
  const extraDirs = [
    process.env.PREFIX ? path.join(process.env.PREFIX, 'bin') : '',
    '/data/data/com.termux/files/usr/bin',
    path.join(home, '.antigravity', 'bin'),
    path.join(home, '.npm-global', 'bin'),
    path.join(home, '.local', 'bin'),
    '/usr/local/bin',
  ].filter(Boolean);

  const searchDirs = Array.from(
    new Set([...pathEnv.split(sep).filter(Boolean), ...extraDirs])
  );
  const extensions =
    process.platform === 'win32' ? ['.cmd', '.exe', '.bat', ''] : [''];

  for (const dir of searchDirs) {
    for (const ext of extensions) {
      const fullPath = path.join(dir, cmd + ext);
      try {
        if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
          return fullPath;
        }
      } catch {
        // ignore permission/stat errors
      }
    }
  }
  return null;
}

function detectCLIs() {
  return {
    claude: findExecutable('claude'),
    codex: findExecutable('codex'),
    gemini: findExecutable('gemini'),
    agy: findExecutable('agy'),
  };
}

function summarizeDetected(clis) {
  return {
    claude: Boolean(clis.claude),
    codex: Boolean(clis.codex),
    gemini: Boolean(clis.gemini),
    agy: Boolean(clis.agy),
  };
}

const CURATED_GEMINI_MODELS = [
  'gemini-4-neon',
  'gemini-4-hydrogen',
  'gemini-4-carbon',
  'gemini-4-argon',
  'gemini-pro-orchestrator',
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-pro',
  'gemini-3.1-pro-preview',
  'gemini-3-flash-preview',
  'gemini-2.5-pro',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
];

let agyModelsCache = { ts: 0, ids: [] };

function discoverAgyModels(agyCmd) {
  if (!agyCmd) return [];
  const now = Date.now();
  if (now - agyModelsCache.ts < 60_000 && agyModelsCache.ids.length > 0) {
    return agyModelsCache.ids;
  }
  try {
    const res = spawnSync(agyCmd, ['models'], {
      encoding: 'utf8',
      timeout: 6000,
      env: { ...process.env, AGY_CLI_NONINTERACTIVE_HEADLESS: 'true', NO_COLOR: '1' },
    });
    const raw = `${res.stdout || ''}\n${res.stderr || ''}`.replace(
      /\x1b\[[0-9;]*[a-zA-Z]/g,
      ''
    );
    const matches = raw.match(/\b(?:gemini-[a-z0-9._-]+|claude-[a-z0-9._-]+|gpt-[a-z0-9._-]+)\b/gi);
    const unique = Array.from(new Set((matches || []).map((m) => m.trim().toLowerCase()))).filter(
      (id) => id.length >= 6 && !id.endsWith('-')
    );
    if (unique.length > 0) {
      agyModelsCache = { ts: now, ids: unique };
      console.log(`[Bridge] Discovered ${unique.length} live models from "agy models":`, unique);
    }
    return unique;
  } catch {
    return agyModelsCache.ids || [];
  }
}

function buildModelCatalog(clis) {
  const models = [];
  const seen = new Set();
  const pushUnique = (id, ownedBy) => {
    const clean = String(id || '').trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    models.push({ id: clean, object: 'model', owned_by: ownedBy });
  };

  if (clis.agy) {
    const liveIds = discoverAgyModels(clis.agy);
    for (const id of liveIds) {
      pushUnique(id, 'agy-live');
    }
    for (const id of CURATED_GEMINI_MODELS) {
      pushUnique(id, 'local-agy-cli');
    }
  } else if (clis.gemini) {
    for (const id of CURATED_GEMINI_MODELS) {
      pushUnique(id, 'local-gemini-cli');
    }
  }

  if (clis.claude) {
    pushUnique('claude-sonnet-4-5', 'local-claude-cli');
    pushUnique('claude-opus-4-6', 'local-claude-cli');
    pushUnique('claude-haiku-4-5', 'local-claude-cli');
  }
  if (clis.codex) {
    pushUnique('gpt-5-codex', 'local-codex-cli');
    pushUnique('gpt-5', 'local-codex-cli');
  }
  if (models.length === 0) {
    pushUnique('local-cli-not-installed', 'none');
  }
  return models;
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

let agyFlagsCache = null;

function probeAgyFlags(agyCmd) {
  if (!agyCmd) return null;
  if (agyFlagsCache) return agyFlagsCache;
  const fallback = {
    probed: false,
    promptFlag: '-p',
    modelFlag: '--model',
    hasOutputFormat: true,
    hasEffort: false,
    hasAddDir: false,
    hasDisableSlash: false,
    hasSkipPerms: false,
    detectedFlags: [],
  };
  try {
    const res = spawnSync(agyCmd, ['--help'], {
      encoding: 'utf8',
      timeout: 5000,
      env: { ...process.env, NO_COLOR: '1' },
    });
    const raw = `${res.stdout || ''}\n${res.stderr || ''}`.replace(
      /\x1b\[[0-9;]*[a-zA-Z]/g,
      ''
    );
    const flagMatches = raw.match(/(?:^|[\s,])(--?[a-zA-Z][a-zA-Z0-9-]*)/gm) || [];
    const flagSet = new Set(
      flagMatches.map((m) => m.replace(/^[\s,]+/, '').trim())
    );
    if (flagSet.size === 0) {
      agyFlagsCache = fallback;
      return fallback;
    }

    const promptFlag = flagSet.has('-p')
      ? '-p'
      : flagSet.has('--print')
      ? '--print'
      : flagSet.has('--prompt')
      ? '--prompt'
      : null;
    const modelFlag = flagSet.has('--model')
      ? '--model'
      : flagSet.has('-m')
      ? '-m'
      : null;

    agyFlagsCache = {
      probed: true,
      promptFlag,
      modelFlag,
      hasOutputFormat: flagSet.has('--output-format'),
      hasEffort: flagSet.has('--effort'),
      hasAddDir: flagSet.has('--add-dir'),
      hasDisableSlash: flagSet.has('--disable-slash-commands'),
      hasSkipPerms: flagSet.has('--dangerously-skip-permissions'),
      detectedFlags: Array.from(flagSet).sort(),
    };
    console.log('[Bridge] Probed agy --help flags:', {
      promptFlag: agyFlagsCache.promptFlag,
      modelFlag: agyFlagsCache.modelFlag,
      hasOutputFormat: agyFlagsCache.hasOutputFormat,
      hasEffort: agyFlagsCache.hasEffort,
      hasAddDir: agyFlagsCache.hasAddDir,
      hasDisableSlash: agyFlagsCache.hasDisableSlash,
      hasSkipPerms: agyFlagsCache.hasSkipPerms,
    });
    return agyFlagsCache;
  } catch {
    agyFlagsCache = fallback;
    return fallback;
  }
}

function sliceByUtf8Bytes(str, maxBytes, fromEnd = false) {
  if (Buffer.byteLength(str, 'utf8') <= maxBytes) return str;
  const approxRatio = maxBytes / Math.max(1, Buffer.byteLength(str, 'utf8'));
  let len = Math.max(64, Math.floor(str.length * approxRatio));
  let candidate = fromEnd ? str.slice(str.length - len) : str.slice(0, len);
  while (Buffer.byteLength(candidate, 'utf8') > maxBytes && candidate.length > 64) {
    len = Math.floor(candidate.length * 0.92);
    candidate = fromEnd ? str.slice(str.length - len) : str.slice(0, len);
  }
  return candidate;
}

function compactPromptToByteLimit(prompt, maxBytes) {
  if (Buffer.byteLength(prompt, 'utf8') <= maxBytes) return prompt;
  const marker =
    '\n\n[...ระบบย่อข้อความช่วงกลางชั่วคราวเพื่อให้ไม่เกินขีดจำกัดความยาวคำสั่งของระบบปฏิบัติการ — โปรดตอบตามคำสั่งหลักด้านบนและข้อความล่าสุดด้านล่าง...]\n\n';
  const markerBytes = Buffer.byteLength(marker, 'utf8');
  const budget = Math.max(4096, maxBytes - markerBytes);
  const headBudget = Math.floor(budget * 0.45);
  const tailBudget = budget - headBudget;
  const head = sliceByUtf8Bytes(prompt, headBudget, false);
  const tail = sliceByUtf8Bytes(prompt, tailBudget, true);
  return `${head}${marker}${tail}`;
}

function resolveCliCommand(model, clis, prompt, options = {}) {
  const cleanModel = String(model || '').trim();
  const lower = cleanModel.toLowerCase();
  const effort = String(options.reasoningEffort || '').toLowerCase();
  const mediaDir = options.mediaDir || null;

  if (lower.startsWith('claude') && clis.claude) {
    const args = ['-p', '--model', cleanModel, '--output-format', 'text'];
    if (mediaDir) {
      args.push('--add-dir', mediaDir);
    }
    return {
      provider: 'claude',
      cmd: clis.claude,
      args,
      useStdin: true,
      mediaDir,
    };
  }
  if ((lower.startsWith('gpt') || lower.startsWith('codex')) && clis.codex) {
    return {
      provider: 'codex',
      cmd: clis.codex,
      args: ['exec', '--skip-git-repo-check', '-'],
      useStdin: true,
      mediaDir,
    };
  }
  if (clis.agy) {
    const flags = probeAgyFlags(clis.agy);
    const promptBytes = Buffer.byteLength(prompt, 'utf8');
    // Linux/Android MAX_ARG_STRLEN is 131,072 bytes (128KB) per argv entry.
    // Keep direct -p safely under 120KB (~58,000+ Thai/English chars) with zero temp-file overhead.
    const DIRECT_BYTE_LIMIT = 120 * 1024;
    let promptArg = prompt;
    let tempFile = null;
    let usedTempFile = false;

    const buildAgyArgs = (argText, includeTempFilePerms, minimalOnly = false) => {
      const built = [];
      const useModel =
        !minimalOnly &&
        flags.modelFlag &&
        cleanModel &&
        lower !== 'auto' &&
        lower !== 'default';
      if (useModel) {
        built.push(flags.modelFlag, cleanModel);
      }
      if (
        !minimalOnly &&
        flags.hasEffort &&
        (effort === 'low' || effort === 'medium' || effort === 'high')
      ) {
        built.push('--effort', effort);
      }
      if (!minimalOnly && flags.hasDisableSlash) {
        built.push('--disable-slash-commands');
      }
      const needsDiskAccess = includeTempFilePerms || Boolean(mediaDir);
      if (!minimalOnly && needsDiskAccess) {
        if (flags.hasAddDir) {
          if (mediaDir) built.push('--add-dir', mediaDir);
          if (includeTempFilePerms) built.push('--add-dir', os.tmpdir());
        }
        if (flags.hasSkipPerms) {
          built.push('--dangerously-skip-permissions');
        }
      }
      if (flags.promptFlag) {
        built.push(flags.promptFlag, argText);
      }
      if (!minimalOnly && flags.hasOutputFormat) {
        built.push('--output-format', 'text');
      }
      return built;
    };

    let fallbackDirectArgs = null;
    if (promptBytes > DIRECT_BYTE_LIMIT) {
      usedTempFile = true;
      tempFile = path.join(
        os.tmpdir(),
        `studio-bridge-prompt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.txt`
      );
      fs.writeFileSync(tempFile, prompt, 'utf8');
      promptArg = `Read the complete prompt and instructions inside the file "${tempFile}" and respond directly to the user following every instruction and output tag format inside it.`;
      const compactedDirect = compactPromptToByteLimit(prompt, 114 * 1024);
      fallbackDirectArgs = buildAgyArgs(compactedDirect, false, false);
    }

    const args = buildAgyArgs(promptArg, usedTempFile, Boolean(options.minimalFlags));
    const minimalArgs = buildAgyArgs(
      usedTempFile ? compactPromptToByteLimit(prompt, 114 * 1024) : promptArg,
      false,
      true
    );

    return {
      provider: 'agy',
      cmd: clis.agy,
      args,
      minimalArgs,
      fallbackDirectArgs,
      usedTempFile,
      promptBytes,
      env: { AGY_CLI_NONINTERACTIVE_HEADLESS: 'true', NO_COLOR: '1' },
      useStdin: !flags.promptFlag,
      tempFile,
      mediaDir,
    };
  }
  if (clis.gemini) {
    return {
      provider: 'gemini',
      cmd: clis.gemini,
      args: cleanModel ? ['-m', cleanModel] : [],
      useStdin: true,
      mediaDir,
    };
  }
  return null;
}

const MIME_TO_EXT = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
};

function detectMediaFromBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 32) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // GIF: GIF87a / GIF89a
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
    return { mime: 'image/gif', ext: 'gif' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  // BMP: 42 4D
  if (buf[0] === 0x42 && buf[1] === 0x4d) {
    return { mime: 'image/bmp', ext: 'bmp' };
  }
  // PDF: %PDF-
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46 && buf[4] === 0x2d) {
    return { mime: 'application/pdf', ext: 'pdf' };
  }
  return null;
}

function sanitizeMediaFilename(rawName, index, forcedExt) {
  const leaf = String(rawName || '')
    .split('/')
    .pop()
    .replace(/\.[a-z0-9]{2,5}$/i, '');
  const base = leaf
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 52);
  // Always enforce extension matching real binary magic bytes so CLI/Gemini never rejects MIME mismatch
  return `${String(index).padStart(2, '0')}_${base || 'image'}.${forcedExt}`;
}

function extractMessagesAndMedia(messages) {
  if (!Array.isArray(messages)) return { prompt: '', mediaDir: null, mediaPaths: [] };

  let mediaDir = null;
  const mediaPaths = [];

  const ensureMediaDir = () => {
    if (!mediaDir) {
      mediaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-bridge-media-'));
    }
    return mediaDir;
  };

  const sections = messages.map((m) => {
    const role = String(m.role || 'user').toUpperCase();
    if (typeof m.content === 'string') {
      return `[${role}]\n${m.content}`;
    }
    if (!Array.isArray(m.content)) {
      return `[${role}]\n`;
    }

    const textParts = [];
    let lastFilenameHint = '';

    for (const part of m.content) {
      if (!part || typeof part !== 'object') continue;
      if (part.type === 'text' && typeof part.text === 'string') {
        const labelMatch = part.text.match(/\[ภาพแนบที่\s*\d+:\s*([^\]]+)\]/);
        if (labelMatch && labelMatch[1]) {
          lastFilenameHint = labelMatch[1].trim();
        }
        textParts.push(part.text);
        continue;
      }
      if (part.type === 'image_url') {
        const url = typeof part.image_url === 'string' ? part.image_url : part.image_url?.url || '';
        const dataMatch = String(url).match(/^data:([^;]+);base64,([\s\S]+)$/);
        if (dataMatch) {
          const declaredMime = dataMatch[1].trim().toLowerCase();
          const cleanB64 = dataMatch[2].replace(/\s+/g, '');
          try {
            const buf = Buffer.from(cleanB64, 'base64');
            const detected = detectMediaFromBuffer(buf);
            if (!detected) {
              console.warn(
                `[Bridge] Skipping invalid/empty media "${lastFilenameHint || 'image'}" (${buf.length} bytes, declared=${declaredMime})`
              );
              lastFilenameHint = '';
              continue;
            }
            const ext = detected.ext || MIME_TO_EXT[declaredMime] || 'jpg';
            const dir = ensureMediaDir();
            const safeName = sanitizeMediaFilename(lastFilenameHint, mediaPaths.length + 1, ext);
            const fullPath = path.join(dir, safeName);
            fs.writeFileSync(fullPath, buf);
            const kb = Math.max(1, Math.round(buf.length / 1024));
            console.log(
              `[Bridge]   media #${mediaPaths.length + 1}: ${safeName} (${kb}KB, ${detected.mime}${declaredMime !== detected.mime ? ` [fixed from ${declaredMime}]` : ''})`
            );
            mediaPaths.push({
              path: fullPath,
              label: lastFilenameHint || safeName,
              mime: detected.mime,
              bytes: buf.length,
            });
            lastFilenameHint = '';
          } catch (err) {
            console.warn('[Bridge] Failed to materialize attached image:', err?.message || err);
          }
        }
      }
    }

    return `[${role}]\n${textParts.join('\n')}`;
  });

  let prompt = sections.join('\n\n---\n\n');
  if (mediaPaths.length > 0) {
    const listText = mediaPaths
      .map(
        (item, idx) =>
          `${idx + 1}. "${item.path}" (ชื่อไฟล์ต้นฉบับ: ${item.label}, ชนิดจริง: ${item.mime}, ขนาด: ${Math.max(1, Math.round(item.bytes / 1024))}KB)`
      )
      .join('\n');
    prompt += `\n\n=== ATTACHED IMAGES SAVED ON LOCAL DISK (${mediaPaths.length} IMAGE${mediaPaths.length > 1 ? 'S' : ''}) ===\nผู้ใช้แนบไฟล์ภาพจริงมาด้วยในรอบนี้ ระบบบันทึกลงดิสก์ชั่วคราวให้แล้วที่พาธด้านล่าง:\n${listText}\nคำสั่งสำคัญมาก: ให้ใช้เครื่องมืออ่านไฟล์/ดูภาพของคุณเปิดดูไฟล์ภาพทุกไฟล์ตามพาธด้านบนก่อนตอบคำถาม ห้ามสรุปว่าเห็นแค่ Metadata โดยยังไม่ได้เปิดดูภาพเหล่านี้เด็ดขาด\n=== END ATTACHED IMAGES ===`;
  }

  return { prompt, mediaDir, mediaPaths };
}

const server = http.createServer((req, res) => {
  setCors(res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (BRIDGE_TOKEN) {
    const auth = req.headers.authorization || '';
    if (auth !== `Bearer ${BRIDGE_TOKEN}`) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { message: 'Invalid BRIDGE_TOKEN' } }));
      return;
    }
  }

  const urlPath = (req.url || '').split('?')[0];

  if (req.method === 'GET' && urlPath === '/health') {
    const clis = detectCLIs();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        bridgeVersion: '3.10.6',
        vision: true,
        clis: summarizeDetected(clis),
        agyFlags: clis.agy ? probeAgyFlags(clis.agy) : null,
      })
    );
    return;
  }

  if (req.method === 'GET' && (urlPath === '/v1/models' || urlPath === '/models')) {
    const clis = detectCLIs();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ object: 'list', data: buildModelCatalog(clis) }));
    return;
  }

  if (
    req.method === 'POST' &&
    (urlPath === '/v1/chat/completions' || urlPath === '/chat/completions')
  ) {
    let rawBody = '';
    req.on('data', (chunk) => {
      rawBody += chunk;
    });
    req.on('end', () => {
      let body = {};
      try {
        body = JSON.parse(rawBody || '{}');
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: 'Invalid JSON body' } }));
        return;
      }

      const clis = detectCLIs();
      const model = String(body.model || 'gemini-4-neon');
      const stream = Boolean(body.stream);
      const reasoningEffort = String(body.reasoning_effort || '').toLowerCase();
      const { prompt, mediaDir, mediaPaths } = extractMessagesAndMedia(body.messages);
      const cli = resolveCliCommand(model, clis, prompt, { reasoningEffort, mediaDir });

      const cleanupMediaDir = () => {
        if (mediaDir) {
          try {
            fs.rmSync(mediaDir, { recursive: true, force: true });
          } catch {
            // ignore
          }
        }
      };

      if (!cli) {
        cleanupMediaDir();
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: {
              message: `ไม่พบโปรแกรม CLI บน Termux/เครื่องสำหรับโมเดล "${model}" (ตรวจพบ: ${JSON.stringify(summarizeDetected(clis))}) — กรุณาติดตั้ง Antigravity CLI (agy) หรือ Claude/Codex CLI แล้วล็อกอิน 1 ครั้ง`,
            },
          })
        );
        return;
      }

      const cleanupTempFile = () => {
        if (cli.tempFile) {
          try {
            fs.unlinkSync(cli.tempFile);
          } catch {
            // ignore
          }
        }
        cleanupMediaDir();
      };

      const created = Math.floor(Date.now() / 1000);
      const completionId = `chatcmpl-local-${Date.now()}`;
      let responseFinished = false;
      let activeChild = null;
      let sseHeadersSent = false;

      // IMPORTANT: In Node.js v16+, req 'close' fires immediately when the request body ends.
      // Only abort the child when the HTTP *response* closes prematurely before finishing!
      res.on('close', () => {
        if (!responseFinished && !res.writableEnded && activeChild && !activeChild.killed) {
          activeChild.kill('SIGTERM');
          cleanupTempFile();
        }
      });

      const isUndefinedFlagError = (stderrText) =>
        /flags provided but not defined|unknown flag|unknown shorthand flag/i.test(stderrText);

      const runAttempt = (argsToRun, retryReason = '') => {
        const kb = Math.round(Buffer.byteLength(prompt, 'utf8') / 1024);
        console.log(
          `[Bridge] -> ${path.basename(cli.cmd)}${retryReason ? ` (${retryReason})` : ''} | model=${model} | stream=${stream} | chars=${prompt.length} (~${kb}KB)${mediaPaths.length > 0 ? ` | images=${mediaPaths.length}` : ''}${cli.usedTempFile && !retryReason ? ' (via temp file)' : ''}`
        );

        const child = spawn(cli.cmd, argsToRun, {
          stdio: ['pipe', 'pipe', 'pipe'],
          env: { ...process.env, ...(cli.env || {}) },
        });
        activeChild = child;

        child.stdin.on('error', () => {
          // Ignore EPIPE if child exits before consuming stdin
        });

        if (stream) {
          if (!sseHeadersSent) {
            sseHeadersSent = true;
            res.writeHead(200, {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache, no-transform',
              Connection: 'keep-alive',
            });
          }

          let stderrBuf = '';
          let stdoutChars = 0;
          child.stdout.on('data', (chunk) => {
            if (responseFinished || res.writableEnded) return;
            const text = chunk.toString('utf8');
            if (!text) return;
            stdoutChars += text.length;
            const payload = {
              id: completionId,
              object: 'chat.completion.chunk',
              created,
              model,
              choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
            };
            res.write(`data: ${JSON.stringify(payload)}\n\n`);
          });

          child.stderr.on('data', (chunk) => {
            stderrBuf += chunk.toString('utf8');
          });

          child.on('error', (err) => {
            if (responseFinished || res.writableEnded) return;
            responseFinished = true;
            cleanupTempFile();
            console.error(`[Bridge] spawn error (${cli.cmd}):`, err.message);
            const errChunk = {
              id: completionId,
              object: 'chat.completion.chunk',
              created,
              model,
              choices: [
                {
                  index: 0,
                  delta: { content: `\n\n[CLI spawn error]: ${err.message}` },
                  finish_reason: 'stop',
                },
              ],
            };
            res.write(`data: ${JSON.stringify(errChunk)}\n\n`);
            res.write('data: [DONE]\n\n');
            res.end();
          });

          child.on('close', (code, signal) => {
            if (responseFinished || res.writableEnded) return;

            // Retry 1: if temp-file mode returned 0 chars or errored, fall back to compacted direct -p
            if (
              !retryReason &&
              stdoutChars === 0 &&
              cli.provider === 'agy' &&
              cli.fallbackDirectArgs
            ) {
              console.warn(
                `[Bridge] temp-file run produced 0 chars (code=${code}); retrying with compacted direct -p (~114KB)...`
              );
              runAttempt(cli.fallbackDirectArgs, 'compacted-direct retry');
              return;
            }

            // Retry 2: if optional flag rejected, retry with minimal flags
            if (
              retryReason !== 'minimal-flag retry' &&
              stdoutChars === 0 &&
              code !== 0 &&
              cli.provider === 'agy' &&
              cli.minimalArgs &&
              isUndefinedFlagError(stderrBuf)
            ) {
              console.warn(
                `[Bridge] agy rejected optional flag; retrying with minimal flags...`
              );
              runAttempt(cli.minimalArgs, 'minimal-flag retry');
              return;
            }

            responseFinished = true;
            cleanupTempFile();
            if (code !== 0) {
              console.error(
                `[Bridge] <- ${path.basename(cli.cmd)} exited code=${code} signal=${signal} stdout=${stdoutChars} stderr=${stderrBuf.trim().slice(0, 260)}`
              );
            } else {
              console.log(
                `[Bridge] <- ${path.basename(cli.cmd)} stream OK (${stdoutChars} chars)${stderrBuf.trim() ? ` | stderr=${stderrBuf.trim().slice(0, 140)}` : ''}`
              );
            }

            if (code !== 0 && stderrBuf.trim()) {
              const errChunk = {
                id: completionId,
                object: 'chat.completion.chunk',
                created,
                model,
                choices: [
                  {
                    index: 0,
                    delta: {
                      content: `\n\n[CLI exited ${code}${signal ? `/${signal}` : ''}]: ${stderrBuf.trim().slice(0, 400)}`,
                    },
                    finish_reason: 'stop',
                  },
                ],
              };
              res.write(`data: ${JSON.stringify(errChunk)}\n\n`);
            } else if (stdoutChars === 0) {
              const emptyMsg = stderrBuf.trim()
                ? `[Bridge Error] ${path.basename(cli.cmd)} ส่งคำตอบว่าง (0 ตัวอักษร): ${stderrBuf.trim().slice(0, 320)}`
                : `[Bridge Error] ${path.basename(cli.cmd)} จบการทำงานแต่ส่งคำตอบกลับมาเป็นค่าว่าง (0 ตัวอักษร) — ลองกด "ย่อความจำแชท" หรือเปลี่ยนรุ่นโมเดลแล้วส่งใหม่ครับ`;
              const errChunk = {
                id: completionId,
                object: 'chat.completion.chunk',
                created,
                model,
                choices: [
                  {
                    index: 0,
                    delta: { content: emptyMsg },
                    finish_reason: 'stop',
                  },
                ],
              };
              res.write(`data: ${JSON.stringify(errChunk)}\n\n`);
            } else {
              const doneChunk = {
                id: completionId,
                object: 'chat.completion.chunk',
                created,
                model,
                choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
              };
              res.write(`data: ${JSON.stringify(doneChunk)}\n\n`);
            }
            res.write('data: [DONE]\n\n');
            res.end();
          });
        } else {
          let stdoutBuf = '';
          let stderrBuf = '';
          child.stdout.on('data', (chunk) => {
            stdoutBuf += chunk.toString('utf8');
          });
          child.stderr.on('data', (chunk) => {
            stderrBuf += chunk.toString('utf8');
          });
          child.on('error', (err) => {
            if (responseFinished || res.writableEnded) return;
            responseFinished = true;
            cleanupTempFile();
            console.error(`[Bridge] spawn error (${cli.cmd}):`, err.message);
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: { message: `CLI spawn error: ${err.message}` } }));
          });
          child.on('close', (code, signal) => {
            if (responseFinished || res.writableEnded) return;

            if (
              !retryReason &&
              !stdoutBuf.trim() &&
              cli.provider === 'agy' &&
              cli.fallbackDirectArgs
            ) {
              console.warn(
                `[Bridge] temp-file run produced 0 chars (code=${code}); retrying with compacted direct -p (~114KB)...`
              );
              runAttempt(cli.fallbackDirectArgs, 'compacted-direct retry');
              return;
            }

            if (
              retryReason !== 'minimal-flag retry' &&
              !stdoutBuf.trim() &&
              code !== 0 &&
              cli.provider === 'agy' &&
              cli.minimalArgs &&
              isUndefinedFlagError(stderrBuf)
            ) {
              console.warn(
                `[Bridge] agy rejected optional flag; retrying with minimal flags...`
              );
              runAttempt(cli.minimalArgs, 'minimal-flag retry');
              return;
            }

            responseFinished = true;
            cleanupTempFile();
            if ((code !== 0 || !stdoutBuf.trim()) && !stdoutBuf.trim()) {
              console.error(
                `[Bridge] <- ${path.basename(cli.cmd)} FAILED code=${code} signal=${signal} stderr=${stderrBuf.trim().slice(0, 240)}`
              );
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(
                JSON.stringify({
                  error: {
                    message:
                      stderrBuf.trim().slice(0, 400) ||
                      `CLI ส่งคำตอบว่าง (code ${code}${signal ? ` / ${signal}` : ''})`,
                  },
                })
              );
              return;
            }
            console.log(`[Bridge] <- ${path.basename(cli.cmd)} OK (${stdoutBuf.trim().length} chars)`);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                id: completionId,
                object: 'chat.completion',
                created,
                model,
                choices: [
                  {
                    index: 0,
                    message: { role: 'assistant', content: stdoutBuf.trim() },
                    finish_reason: 'stop',
                  },
                ],
              })
            );
          });
        }

        if (cli.useStdin) {
          child.stdin.write(prompt);
        }
        child.stdin.end();
      };

      runAttempt(cli.args, '');
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: { message: 'Not Found. Use /v1/models or /v1/chat/completions' } }));
});

server.listen(PORT, HOST, () => {
  const clis = detectCLIs();
  const summary = summarizeDetected(clis);
  console.log(`\n🚀 Multi-Agent Studio Standalone CLI Bridge running on http://${HOST}:${PORT}/v1`);
  console.log(`   Detected CLIs:`, summary);
  if (clis.agy) {
    probeAgyFlags(clis.agy);
  }
  if (!summary.gemini && !summary.claude && !summary.codex && !summary.agy) {
    console.log(`   ⚠️  No AI CLI installed yet! Install one first, e.g.:`);
    console.log(`      npm install -g @anthropic-ai/claude-code   (then run: claude)`);
  }
  console.log(`   Health check: http://${HOST}:${PORT}/health`);
  console.log(`   Same Android phone (Chrome + Direct Stream ON): use http://${HOST}:${PORT}/v1 directly!`);
  console.log(`   Termux HTTPS Tunnel (2nd session): cloudflared tunnel --url http://${HOST}:${PORT}`);
  console.log(`   PC/Linux/Mac only (Tailscale CLI): tailscale serve --bg http://${HOST}:${PORT}\n`);
});
