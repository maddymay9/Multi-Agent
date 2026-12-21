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
import { spawn } from 'node:child_process';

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

function buildModelCatalog(clis) {
  const models = [];
  if (clis.claude) {
    models.push(
      { id: 'claude-sonnet-4-5', object: 'model', owned_by: 'local-claude-cli' },
      { id: 'claude-opus-4-6', object: 'model', owned_by: 'local-claude-cli' },
      { id: 'claude-haiku-4-5', object: 'model', owned_by: 'local-claude-cli' }
    );
  }
  if (clis.codex) {
    models.push(
      { id: 'gpt-5-codex', object: 'model', owned_by: 'local-codex-cli' },
      { id: 'gpt-5', object: 'model', owned_by: 'local-codex-cli' }
    );
  }
  if (clis.agy || clis.gemini) {
    const owner = clis.agy ? 'local-agy-cli' : 'local-gemini-cli';
    models.push(
      { id: 'gemini-2.5-pro', object: 'model', owned_by: owner },
      { id: 'gemini-2.5-flash', object: 'model', owned_by: owner },
      { id: 'gemini-3.1-pro', object: 'model', owned_by: owner }
    );
  }
  if (models.length === 0) {
    models.push({
      id: 'local-cli-not-installed',
      object: 'model',
      owned_by: 'none',
    });
  }
  return models;
}

function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function resolveCliCommand(model, clis) {
  const lower = String(model || '').toLowerCase();
  if (lower.startsWith('claude') && clis.claude) {
    return { cmd: clis.claude, args: ['-p', '--output-format', 'text'] };
  }
  if ((lower.startsWith('gpt') || lower.startsWith('codex')) && clis.codex) {
    return { cmd: clis.codex, args: ['exec', '--skip-git-repo-check', '-'] };
  }
  if (clis.agy) {
    return {
      cmd: clis.agy,
      args: [
        '-p',
        'Respond directly to the prompt provided via standard input.',
        '--output-format',
        'text',
      ],
      env: { AGY_CLI_NONINTERACTIVE_HEADLESS: 'true' },
    };
  }
  if (clis.gemini) {
    return { cmd: clis.gemini, args: ['-m', model] };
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
      const model = String(body.model || 'gemini-2.5-pro');
      const stream = Boolean(body.stream);
      const cli = resolveCliCommand(model, clis);

      if (!cli) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: {
              message: `ไม่พบโปรแกรม CLI บน Termux/เครื่องสำหรับโมเดล "${model}" (ตรวจพบ: ${JSON.stringify(summarizeDetected(clis))}) — กรุณาติดตั้งด้วย npm install -g @google/gemini-cli หรือ @anthropic-ai/claude-code แล้วล็อกอิน 1 ครั้ง`,
            },
          })
        );
        return;
      }

      const prompt = flattenMessages(body.messages);
      console.log(
        `[Bridge] -> ${path.basename(cli.cmd)} | model=${model} | stream=${stream} | chars=${prompt.length}`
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
        }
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

      child.stdin.write(prompt);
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
