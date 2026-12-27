import crypto from 'node:crypto';
import type { Request, Response } from 'express';

const PROVIDER_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const PROVIDER_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_API_ORIGIN = 'https://api.github.com';
const PROVIDER_SCOPE = 'repo read:user';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'github_oauth_session';

export interface GitHubOAuthUserSummary {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

interface SessionEntry {
  accessToken: string;
  user: GitHubOAuthUserSummary | null;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __githubOAuthPendingStates?: Map<string, PendingStateEntry>;
  __githubOAuthSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__githubOAuthPendingStates ??= new Map());
const sessions = (globalStore.__githubOAuthSessions ??= new Map());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = pair.slice(0, eqIdx).trim();
    const rawVal = pair.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

export function getAppUrl(): string {
  const raw = (process.env['APP_URL'] || 'http://localhost:3000').trim();
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  try {
    return new URL(getAppUrl()).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return originHeader === getExpectedOrigin();
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function isGithubOAuthConfigured(): boolean {
  const clientId = (process.env['GITHUB_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['GITHUB_CLIENT_SECRET'] || '').trim();
  return Boolean(clientId && clientSecret);
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): boolean {
  if (!incomingState || !cookieNonce) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState); // Single-use
  if (entry.expiresAt <= Date.now()) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

export function saveSessionEntry(
  sessionId: string,
  accessToken: string,
  user: GitHubOAuthUserSummary | null
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    accessToken,
    user,
    expiresAt: now + SESSION_TTL_MS,
  });
}

export function getSessionEntry(sessionId: string | undefined): SessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteSessionEntry(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'เชื่อมต่อ GitHub สำเร็จแล้ว หน้าต่างนี้จะปิดอัตโนมัติ...'
    : 'ไม่สามารถเชื่อมต่อ GitHub ได้ คุณสามารถปิดหน้าต่างนี้แล้วลองใหม่อีกครั้ง';

  return `<!doctype html>
<html lang="th">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>GitHub OAuth Callback</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #0b1120;
        color: #e2e8f0;
        font-family: system-ui, -apple-system, sans-serif;
        padding: 24px;
        text-align: center;
      }
      .card {
        max-width: 380px;
        padding: 20px 24px;
        border-radius: 12px;
        border: 1px solid #1e293b;
        background: #111827;
        font-size: 14px;
        line-height: 1.6;
      }
    </style>
  </head>
  <body>
    <div class="card">${statusText}</div>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}

export function handleGithubStatus(req: Request, res: Response): void {
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  const session = getSessionEntry(sid);
  res.json({
    oauthConfigured: isGithubOAuthConfigured(),
    connected: Boolean(session),
    user: session?.user ?? null,
    callbackUrl: getRedirectUri('/auth/callback'),
  });
}

export function handleGithubAuthUrl(_req: Request, res: Response): void {
  const clientId = (process.env['GITHUB_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['GITHUB_CLIENT_SECRET'] || '').trim();
  if (!clientId || !clientSecret) {
    res.status(400).json({
      error:
        'ยังไม่ได้ตั้งค่า GITHUB_CLIENT_ID และ GITHUB_CLIENT_SECRET ใน Settings > Secrets (หรือเลือกเชื่อมต่อด้วย Personal Access Token แทนได้ทันที)',
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: STATE_TTL_MS,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('/auth/callback'),
    scope: PROVIDER_SCOPE,
    state,
  });
  res.json({
    url: `${PROVIDER_AUTHORIZE_URL}?${params.toString()}`,
    callbackUrl: getRedirectUri('/auth/callback'),
  });
}

async function fetchGithubUserProfile(
  accessToken: string
): Promise<GitHubOAuthUserSummary | null> {
  try {
    const resp = await fetch(`${GITHUB_API_ORIGIN}/user`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'Agent-Workbench-Studio',
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      login?: string;
      name?: string | null;
      avatar_url?: string;
      html_url?: string;
    };
    if (!data.login) return null;
    return {
      login: data.login,
      name: data.name ?? null,
      avatar_url: data.avatar_url || '',
      html_url: data.html_url || `https://github.com/${data.login}`,
    };
  } catch {
    return null;
  }
}

export async function handleGithubOAuthCallback(req: Request, res: Response): Promise<void> {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const errorDesc =
    typeof req.query['error_description'] === 'string'
      ? req.query['error_description']
      : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const cookies = parseCookies(req.headers.cookie);
  const stateNonce = cookies[STATE_COOKIE_NAME];

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, errorDesc || error || 'Invalid OAuth state'));
    return;
  }

  try {
    const tokenResp = await fetch(PROVIDER_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: (process.env['GITHUB_CLIENT_ID'] || '').trim(),
        client_secret: (process.env['GITHUB_CLIENT_SECRET'] || '').trim(),
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const user = await fetchGithubUserProfile(tokenData.access_token);
    const sessionId = crypto.randomBytes(32).toString('hex');
    saveSessionEntry(sessionId, tokenData.access_token, user);

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: SESSION_TTL_MS,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('GitHub OAuth callback error:', err);
    // Avoid 502/503/504: AI Studio's Nginx proxy intercepts them with warmup.html.
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'ไม่สามารถแลก Token กับ GitHub ได้'));
  }
}

export function handleGithubLogout(req: Request, res: Response): void {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  deleteSessionEntry(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
}

const ALLOWED_PROXY_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

function buildValidatedGithubApiUrl(rawPath: unknown): string | null {
  if (typeof rawPath !== 'string') return null;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  if (
    trimmed.includes('..') ||
    trimmed.includes('://') ||
    trimmed.includes('@') ||
    trimmed.includes('\\') ||
    /[\r\n\s]/.test(trimmed)
  ) {
    return null;
  }
  try {
    const resolved = new URL(trimmed, GITHUB_API_ORIGIN);
    if (resolved.origin !== GITHUB_API_ORIGIN) return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

export async function handleGithubApiProxy(req: Request, res: Response): Promise<void> {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const cookies = parseCookies(req.headers.cookie);
  const sid = cookies[SESSION_COOKIE_NAME];
  const session = getSessionEntry(sid);
  if (!session) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ GitHub OAuth ใหม่อีกครั้ง' });
    return;
  }

  const body = (req.body || {}) as {
    method?: unknown;
    path?: unknown;
    payload?: unknown;
  };

  const method =
    typeof body.method === 'string' ? body.method.trim().toUpperCase() : 'GET';
  if (!ALLOWED_PROXY_METHODS.has(method)) {
    res.status(400).json({ error: 'Unsupported HTTP method' });
    return;
  }

  const targetUrl = buildValidatedGithubApiUrl(body.path);
  if (!targetUrl) {
    res.status(400).json({ error: 'Invalid GitHub API path' });
    return;
  }

  try {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${session.accessToken}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Agent-Workbench-Studio',
    };
    const fetchInit: RequestInit = { method, headers };
    if (method !== 'GET' && body.payload !== undefined) {
      headers['Content-Type'] = 'application/json';
      fetchInit.body = JSON.stringify(body.payload);
    }

    const upstream = await fetch(targetUrl, fetchInit);
    const contentType = upstream.headers.get('content-type') || '';

    if (upstream.status === 204) {
      res.status(204).end();
      return;
    }

    if (contentType.includes('application/json')) {
      const json = await upstream.json();
      const safeStatus =
        upstream.status >= 502 && upstream.status <= 504 ? 500 : upstream.status;
      res.status(safeStatus).json(json);
      return;
    }

    const text = await upstream.text();
    const safeStatus =
      upstream.status >= 502 && upstream.status <= 504 ? 500 : upstream.status;
    res.status(safeStatus).json({ message: text.slice(0, 1000) });
  } catch (err) {
    console.error('GitHub API proxy error:', err);
    res.status(500).json({ error: 'ไม่สามารถเชื่อมต่อ GitHub API ได้ในขณะนี้' });
  }
}
