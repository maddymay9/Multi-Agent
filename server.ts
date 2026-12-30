import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  executeChatStream,
  handleChatNonStreamPayload,
  handleSyncModelsPayload,
  handleTestConnectionPayload,
} from './lib/aiProxy.js';
import {
  handleGithubApiProxy,
  handleGithubAuthUrl,
  handleGithubLogout,
  handleGithubOAuthCallback,
  handleGithubStatus,
} from './lib/githubOAuth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  // Required behind AI Studio's TLS-terminating reverse proxy so Secure SameSite=None cookies work
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '36mb' }));

  app.get('/api/gemini/status', (_req, res) => {
    res.json({
      serverKeyConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    });
  });

  app.post('/api/gemini/models', async (req, res) => {
    const result = await handleSyncModelsPayload(req.body || {});
    res.status(result.status).json(result.payload);
  });

  app.post('/api/gemini/test', async (req, res) => {
    const result = await handleTestConnectionPayload(req.body || {});
    res.status(result.status).json(result.payload);
  });

  app.post('/api/gemini/chat/stream', async (req, res) => {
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
      await executeChatStream({
        body: req.body || {},
        signal: abortController.signal,
        writeEvent,
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  app.post('/api/gemini/chat', async (req, res) => {
    const result = await handleChatNonStreamPayload(req.body || {});
    res.status(result.status).json(result.payload);
  });

  // GitHub OAuth 2.0 & Server-Side Proxy Routes
  app.get('/api/auth/github/status', handleGithubStatus);
  app.get('/api/auth/github/url', handleGithubAuthUrl);
  app.get(['/auth/callback', '/auth/callback/'], handleGithubOAuthCallback);
  app.post('/api/auth/github/logout', handleGithubLogout);
  app.post('/api/github/proxy', handleGithubApiProxy);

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
    app.get(/.*/, (_req, res) => {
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
