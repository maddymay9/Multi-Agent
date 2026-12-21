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

function resolveCliCommand(model, clis, prompt) {
  const cleanModel = String(model || '').trim();
  const lower = cleanModel.toLowerCase();

  if (lower.startsWith('claude') && clis.claude) {
    return {
      cmd: clis.claude,
      args: ['-p', '--model', cleanModel, '--output-format', 'text'],
      useStdin: true,
    };
  }
  if ((lower.startsWith('gpt') || lower.startsWith('codex')) && clis.codex) {
    return {
      cmd: clis.codex,
      args: ['exec', '--skip-git-repo-check', '-'],
      useStdin: true,
    };
  }
  if (clis.agy) {
    const modelArgs =
      cleanModel && lower !== 'auto' && lower !== 'default' ? ['-m', cleanModel] : [];
    const promptBytes = Buffer.byteLength(prompt, 'utf8');
    // Linux/Android MAX_ARG_STRLEN is 128KB per argv entry — keep direct -p safely under 96KB
    if (promptBytes <= 96 * 1024) {
      return {
        cmd: clis.agy,
        args: [...modelArgs, '-p', prompt, '--output-format', 'text'],
        env: { AGY_CLI_NONINTERACTIVE_HEADLESS: 'true' },
        useStdin: false,
      };
    }
    const tempFile = path.join(
      os.tmpdir(),
      `studio-bridge-prompt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.txt`
    );
    fs.writeFileSync(tempFile, prompt, 'utf8');
    return {
      cmd: clis.agy,
      args: [
        ...modelArgs,
        '-p',
        `Read the complete prompt and instructions inside the file "${tempFile}" and respond directly to the user following every instruction and output tag format inside it.`,
        '--output-format',
        'text',
      ],
      env: { AGY_CLI_NONINTERACTIVE_HEADLESS: 'true' },
      useStdin: false,
      tempFile,
    };
  }
  if (clis.gemini) {
    return {
      cmd: clis.gemini,
      args: cleanModel ? ['-m', cleanModel] : [],
      useStdin: true,
    };
  }
  return null;
}

function flattenMessages(messages) {
  if (!Array.isArray(messages)) return '';
  return messages
    .map((m) => {
      const role = String(m.role || 'user').toUpperCase();
      const content =
        typeof m.content === 'string'
          ? m.content
          : Array.isArray(m.content)
          ? m.content.map((p) => (typeof p?.text === 'string' ? p.text : '')).join('')
          : '';
      return `[${role}]\n${content}`;
    })
    .join('\n\n---\n\n');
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
      const prompt = flattenMessages(body.messages);
      const cli = resolveCliCommand(model, clis, prompt);

      if (!cli) {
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
      };

      console.log(
        `[Bridge] -> ${path.basename(cli.cmd)} | model=${model} | stream=${stream} | chars=${prompt.length}${cli.tempFile ? ' (via temp file)' : ''}`
      );
      const child = spawn(cli.cmd, cli.args, {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, ...(cli.env || {}) },
      });
      const created = Math.floor(Date.now() / 1000);
      const completionId = `chatcmpl-local-${Date.now()}`;
      let responseFinished = false;

      // IMPORTANT: In Node.js v16+, req 'close' fires immediately when the request body ends.
      // Only abort the child when the HTTP *response* closes prematurely before finishing!
      res.on('close', () => {
        if (!responseFinished && !res.writableEnded && !child.killed) {
          child.kill('SIGTERM');
          cleanupTempFile();
        }
      });

      child.on('exit', () => {
        cleanupTempFile();
      });

      child.stdin.on('error', () => {
        // Ignore EPIPE if child exits before consuming stdin
      });

      if (stream) {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        });

        let stderrBuf = '';
        child.stdout.on('data', (chunk) => {
          if (responseFinished || res.writableEnded) return;
          const text = chunk.toString('utf8');
          if (!text) return;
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
          responseFinished = true;
          if (code !== 0) {
            console.error(
              `[Bridge] <- ${path.basename(cli.cmd)} exited code=${code} signal=${signal} stderr=${stderrBuf.trim().slice(0, 240)}`
            );
          } else {
            console.log(`[Bridge] <- ${path.basename(cli.cmd)} stream OK`);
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
          console.error(`[Bridge] spawn error (${cli.cmd}):`, err.message);
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: `CLI spawn error: ${err.message}` } }));
        });
        child.on('close', (code, signal) => {
          if (responseFinished || res.writableEnded) return;
          responseFinished = true;
          if (code !== 0 && !stdoutBuf.trim()) {
            console.error(
              `[Bridge] <- ${path.basename(cli.cmd)} FAILED code=${code} signal=${signal} stderr=${stderrBuf.trim().slice(0, 240)}`
            );
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                error: {
                  message:
                    stderrBuf.trim().slice(0, 400) ||
                    `CLI exited with code ${code}${signal ? ` (signal ${signal})` : ''}`,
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
  if (!summary.gemini && !summary.claude && !summary.codex && !summary.agy) {
    console.log(`   ⚠️  No AI CLI installed yet! Install one first, e.g.:`);
    console.log(`      npm install -g @google/gemini-cli    (then run: gemini)`);
    console.log(`      npm install -g @anthropic-ai/claude-code   (then run: claude)`);
  }
  console.log(`   Same Android phone (Chrome + Direct Stream ON): use http://${HOST}:${PORT}/v1 directly!`);
  console.log(`   Termux HTTPS Tunnel (2nd session): cloudflared tunnel --url http://${HOST}:${PORT}`);
  console.log(`   PC/Linux/Mac only (Tailscale CLI): tailscale serve --bg http://${HOST}:${PORT}\n`);
});
