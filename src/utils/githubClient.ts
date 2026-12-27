export type GitHubAuthMode = 'pat' | 'oauth';

export type GitHubAuthContext =
  | { mode: 'pat'; token: string }
  | { mode: 'oauth' };

export interface GitHubUser {
  login: string;
  name: string | null;
  avatar_url: string;
  html_url: string;
}

export interface GitHubOAuthStatus {
  oauthConfigured: boolean;
  connected: boolean;
  user: GitHubUser | null;
  callbackUrl: string;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: {
    login: string;
    avatar_url: string;
  };
  private: boolean;
  description: string | null;
  html_url: string;
  default_branch: string;
  updated_at: string;
  language: string | null;
  permissions?: {
    admin?: boolean;
    push?: boolean;
    pull?: boolean;
  };
}

export interface GitHubBranch {
  name: string;
  protected: boolean;
  commit: {
    sha: string;
  };
}

export interface GitHubTreeItem {
  path: string;
  sha: string;
  size: number;
  type: 'blob' | 'tree';
  isTextLikely: boolean;
  isIgnoredPath: boolean;
}

export interface GitHubPulledFile {
  filename: string;
  content: string;
  sha: string;
}

export interface GitHubPushResult {
  commitSha: string;
  commitUrl: string;
  branch: string;
  prUrl?: string;
  prNumber?: number;
  pushedCount: number;
  usedInitialContentsFallback?: boolean;
}

export interface GitHubWorkflowRun {
  id: number;
  name: string;
  display_title?: string;
  status: string;
  conclusion: string | null;
  head_branch: string;
  head_sha: string;
  html_url: string;
  created_at: string;
  updated_at: string;
  event: string;
}

export interface GitHubWorkflowJob {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  html_url: string;
  steps?: Array<{
    name: string;
    status: string;
    conclusion: string | null;
    number: number;
  }>;
}

export interface SavedGitHubWorkspaceLink {
  owner: string;
  repo: string;
  fullName: string;
  branch: string;
  htmlUrl: string;
  isPrivate: boolean;
  linkedAt: number;
}

const GITHUB_API_BASE = 'https://api.github.com';
const PAT_STORAGE_KEY = 'agent_workbench_github_pat_v1';
const LINK_STORAGE_PREFIX = 'agent_workbench_github_link_v1_';

const IGNORED_PATH_SEGMENTS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.nuxt',
  '.cache',
  'coverage',
  '.vercel',
  '.turbo',
  '__pycache__',
  '.venv',
  'venv',
]);

const BINARY_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'ico',
  'bmp',
  'tiff',
  'avif',
  'mp3',
  'wav',
  'ogg',
  'flac',
  'mp4',
  'mov',
  'webm',
  'avi',
  'mkv',
  'pdf',
  'zip',
  'tar',
  'gz',
  '7z',
  'rar',
  'woff',
  'woff2',
  'ttf',
  'otf',
  'eot',
  'exe',
  'dll',
  'so',
  'dylib',
  'wasm',
  'sqlite',
  'db',
  'bin',
  'psd',
  'ai',
  'sketch',
  'docx',
  'xlsx',
  'pptx',
]);

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToUtf8(base64: string): string {
  const clean = base64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export function normalizeRepoFilePath(rawPath: string): string {
  const cleaned = rawPath
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\/{2,}/g, '/')
    .trim();
  const segments = cleaned.split('/').filter((seg) => seg && seg !== '.' && seg !== '..');
  return segments.join('/');
}

export function isIgnoredRepoPath(path: string): boolean {
  const parts = path.split('/');
  return parts.some((part) => IGNORED_PATH_SEGMENTS.has(part));
}

export function isLikelyTextRepoPath(path: string): boolean {
  const lastSegment = path.split('/').pop() || '';
  const dotIdx = lastSegment.lastIndexOf('.');
  if (dotIdx <= 0) return true;
  const ext = lastSegment.slice(dotIdx + 1).toLowerCase();
  return !BINARY_EXTENSIONS.has(ext);
}

export function loadRememberedPat(): string {
  try {
    return localStorage.getItem(PAT_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveRememberedPat(token: string | null): void {
  try {
    if (token && token.trim()) {
      localStorage.setItem(PAT_STORAGE_KEY, token.trim());
    } else {
      localStorage.removeItem(PAT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function loadSavedGithubWorkspaceLink(
  teamId: string
): SavedGitHubWorkspaceLink | null {
  try {
    const raw = localStorage.getItem(`${LINK_STORAGE_PREFIX}${teamId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedGitHubWorkspaceLink;
    if (!parsed?.owner || !parsed?.repo) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveGithubWorkspaceLink(
  teamId: string,
  link: SavedGitHubWorkspaceLink | null
): void {
  try {
    const key = `${LINK_STORAGE_PREFIX}${teamId}`;
    if (link) {
      localStorage.setItem(key, JSON.stringify(link));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function fetchGithubOAuthStatus(): Promise<GitHubOAuthStatus> {
  try {
    const resp = await fetch('/api/auth/github/status', {
      credentials: 'include',
    });
    if (!resp.ok) {
      return {
        oauthConfigured: false,
        connected: false,
        user: null,
        callbackUrl: `${window.location.origin}/auth/callback`,
      };
    }
    return (await resp.json()) as GitHubOAuthStatus;
  } catch {
    return {
      oauthConfigured: false,
      connected: false,
      user: null,
      callbackUrl: `${window.location.origin}/auth/callback`,
    };
  }
}

export async function fetchGithubOAuthUrl(): Promise<{ url: string; callbackUrl: string }> {
  const resp = await fetch('/api/auth/github/url', {
    credentials: 'include',
  });
  const data = (await resp.json().catch(() => ({}))) as {
    url?: string;
    callbackUrl?: string;
    error?: string;
  };
  if (!resp.ok || !data.url) {
    throw new Error(data.error || 'ไม่สามารถเริ่มเชื่อมต่อ GitHub OAuth ได้');
  }
  return {
    url: data.url,
    callbackUrl: data.callbackUrl || `${window.location.origin}/auth/callback`,
  };
}

export async function logoutGithubOAuth(): Promise<void> {
  await fetch('/api/auth/github/logout', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
  }).catch(() => undefined);
}

export class GitHubApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

function formatGitHubErrorMessage(status: number, data: unknown): string {
  const obj = (data && typeof data === 'object' ? data : {}) as {
    message?: string;
    error?: string;
    errors?: Array<{ message?: string; resource?: string; field?: string; code?: string }>;
  };
  const detail = obj.errors?.map((e) => e.message || e.code).filter(Boolean).join(', ');
  const base = obj.message || obj.error || `GitHub API error (${status})`;

  if (status === 401) {
    return 'Token หรือสิทธิ์เข้าสู่ระบบ GitHub ไม่ถูกต้องหรือหมดอายุ กรุณาเชื่อมต่อใหม่';
  }
  if (status === 403 && base.toLowerCase().includes('rate limit')) {
    return 'ใช้งาน GitHub API เกินอัตราจำกัดชั่วคราว กรุณารอสักครู่แล้วลองใหม่';
  }
  if (status === 403) {
    return `ไม่มีสิทธิ์ดำเนินการนี้ใน Repo (${base}) — ตรวจสอบสิทธิ์ Contents / Pull requests ของ Token`;
  }
  if (status === 404) {
    return `ไม่พบข้อมูลหรือไม่มีสิทธิ์เข้าถึงปลายทาง (${base})`;
  }
  if (status === 422 && detail) {
    return `${base}: ${detail}`;
  }
  return detail ? `${base} (${detail})` : base;
}

async function githubRequest<T>(
  auth: GitHubAuthContext,
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  payload?: unknown
): Promise<T> {
  if (auth.mode === 'pat') {
    const token = auth.token.trim();
    if (!token) {
      throw new GitHubApiError('กรุณากรอก GitHub Personal Access Token', 401);
    }
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    };
    const init: RequestInit = { method, headers };
    if (method !== 'GET' && payload !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(payload);
    }
    const resp = await fetch(`${GITHUB_API_BASE}${path}`, init);
    if (resp.status === 204) return undefined as T;
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new GitHubApiError(formatGitHubErrorMessage(resp.status, data), resp.status);
    }
    return data as T;
  }

  // OAuth mode: route strictly through same-origin Express proxy (token stays server-side)
  const resp = await fetch('/api/github/proxy', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method, path, payload }),
  });
  if (resp.status === 204) return undefined as T;
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new GitHubApiError(formatGitHubErrorMessage(resp.status, data), resp.status);
  }
  return data as T;
}

export async function verifyGithubConnection(auth: GitHubAuthContext): Promise<GitHubUser> {
  const user = await githubRequest<GitHubUser>(auth, 'GET', '/user');
  return {
    login: user.login,
    name: user.name ?? null,
    avatar_url: user.avatar_url || '',
    html_url: user.html_url || `https://github.com/${user.login}`,
  };
}

export async function listUserRepos(
  auth: GitHubAuthContext,
  perPage = 60
): Promise<GitHubRepo[]> {
  return githubRequest<GitHubRepo[]>(
    auth,
    'GET',
    `/user/repos?sort=updated&direction=desc&per_page=${perPage}&affiliation=owner,collaborator,organization_member`
  );
}

export async function createGithubRepo(
  auth: GitHubAuthContext,
  opts: {
    name: string;
    description?: string;
    isPrivate: boolean;
    autoInit: boolean;
  }
): Promise<GitHubRepo> {
  const cleanName = opts.name
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanName) {
    throw new GitHubApiError('กรุณาตั้งชื่อ Repository (ภาษาอังกฤษ ตัวเลข - _ .)', 400);
  }
  return githubRequest<GitHubRepo>(auth, 'POST', '/user/repos', {
    name: cleanName,
    description: opts.description?.trim() || undefined,
    private: opts.isPrivate,
    auto_init: opts.autoInit,
  });
}

export async function listRepoBranches(
  auth: GitHubAuthContext,
  owner: string,
  repo: string
): Promise<GitHubBranch[]> {
  try {
    return await githubRequest<GitHubBranch[]>(
      auth,
      'GET',
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches?per_page=100`
    );
  } catch (err) {
    if (err instanceof GitHubApiError && (err.status === 404 || err.status === 409)) {
      return [];
    }
    throw err;
  }
}

export async function fetchRepoTree(
  auth: GitHubAuthContext,
  owner: string,
  repo: string,
  branch: string
): Promise<{ items: GitHubTreeItem[]; truncated: boolean; empty: boolean }> {
  try {
    const data = await githubRequest<{
      tree?: Array<{ path?: string; sha?: string; size?: number; type?: string }>;
      truncated?: boolean;
    }>(
      auth,
      'GET',
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`
    );

    const items: GitHubTreeItem[] = (data.tree || [])
      .filter((entry) => entry.type === 'blob' && entry.path && entry.sha)
      .map((entry) => {
        const path = entry.path as string;
        return {
          path,
          sha: entry.sha as string,
          size: typeof entry.size === 'number' ? entry.size : 0,
          type: 'blob' as const,
          isTextLikely: isLikelyTextRepoPath(path),
          isIgnoredPath: isIgnoredRepoPath(path),
        };
      })
      .sort((a, b) => a.path.localeCompare(b.path));

    return {
      items,
      truncated: Boolean(data.truncated),
      empty: false,
    };
  } catch (err) {
    if (err instanceof GitHubApiError && (err.status === 409 || err.status === 404)) {
      return { items: [], truncated: false, empty: true };
    }
    throw err;
  }
}

export async function pullFilesFromRepo(
  auth: GitHubAuthContext,
  owner: string,
  repo: string,
  items: Array<{ path: string; sha: string }>,
  onProgress?: (done: number, total: number, currentPath: string) => void
): Promise<GitHubPulledFile[]> {
  const results: GitHubPulledFile[] = [];
  const total = items.length;
  const encodedOwner = encodeURIComponent(owner);
  const encodedRepo = encodeURIComponent(repo);

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    onProgress?.(i, total, item.path);
    const blob = await githubRequest<{ content?: string; encoding?: string }>(
      auth,
      'GET',
      `/repos/${encodedOwner}/${encodedRepo}/git/blobs/${encodeURIComponent(item.sha)}`
    );
    const content =
      blob.encoding === 'base64' && typeof blob.content === 'string'
        ? base64ToUtf8(blob.content)
        : typeof blob.content === 'string'
        ? blob.content
        : '';
    results.push({
      filename: item.path,
      content,
      sha: item.sha,
    });
  }
  onProgress?.(total, total, '');
  return results;
}

function encodeBranchRef(branch: string): string {
  return branch
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export async function pushFilesAtomicCommit(
  auth: GitHubAuthContext,
  params: {
    owner: string;
    repo: string;
    baseBranch: string;
    targetBranch: string;
    createBranch: boolean;
    commitMessage: string;
    files: Array<{ filename: string; content: string }>;
    openPr: boolean;
    prTitle?: string;
    prBody?: string;
  },
  onProgress?: (stage: string) => void
): Promise<GitHubPushResult> {
  const encodedOwner = encodeURIComponent(params.owner);
  const encodedRepo = encodeURIComponent(params.repo);
  const repoPath = `/repos/${encodedOwner}/${encodedRepo}`;

  const preparedFiles = params.files
    .map((f) => ({
      path: normalizeRepoFilePath(f.filename),
      content: f.content,
    }))
    .filter((f) => f.path.length > 0);

  if (preparedFiles.length === 0) {
    throw new GitHubApiError('กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์ก่อนส่งขึ้น GitHub', 400);
  }

  const commitMessage =
    params.commitMessage.trim() || `Update ${preparedFiles.length} file(s) from Agent Workbench`;

  onProgress?.('กำลังอ่านสถานะ Branch ต้นทาง...');

  let baseCommitSha: string | null = null;
  try {
    const refData = await githubRequest<{ object: { sha: string } }>(
      auth,
      'GET',
      `${repoPath}/git/ref/heads/${encodeBranchRef(params.baseBranch)}`
    );
    baseCommitSha = refData.object.sha;
  } catch (err) {
    if (!(err instanceof GitHubApiError && (err.status === 404 || err.status === 409))) {
      throw err;
    }
  }

  // Empty repository fallback: initialize via Contents API sequentially
  if (!baseCommitSha) {
    onProgress?.('ตรวจพบ Repo ว่าง — กำลังสร้าง Commit แรก...');
    let lastSha = '';
    const initBranch = params.baseBranch || 'main';
    for (let i = 0; i < preparedFiles.length; i += 1) {
      const file = preparedFiles[i];
      onProgress?.(`กำลังอัปโหลดไฟล์เริ่มต้น (${i + 1}/${preparedFiles.length}): ${file.path}`);
      const encodedPath = file.path
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const created = await githubRequest<{ commit?: { sha?: string } }>(
        auth,
        'PUT',
        `${repoPath}/contents/${encodedPath}`,
        {
          message:
            preparedFiles.length === 1
              ? commitMessage
              : `${commitMessage} (${file.path})`,
          content: utf8ToBase64(file.content),
          branch: initBranch,
        }
      );
      if (created.commit?.sha) lastSha = created.commit.sha;
    }
    return {
      commitSha: lastSha,
      commitUrl: lastSha
        ? `https://github.com/${params.owner}/${params.repo}/commit/${lastSha}`
        : `https://github.com/${params.owner}/${params.repo}`,
      branch: initBranch,
      pushedCount: preparedFiles.length,
      usedInitialContentsFallback: true,
    };
  }

  const baseCommit = await githubRequest<{ tree: { sha: string } }>(
    auth,
    'GET',
    `${repoPath}/git/commits/${encodeURIComponent(baseCommitSha)}`
  );
  const baseTreeSha = baseCommit.tree.sha;

  const treeEntries: Array<{
    path: string;
    mode: '100644';
    type: 'blob';
    sha: string;
  }> = [];

  for (let i = 0; i < preparedFiles.length; i += 1) {
    const file = preparedFiles[i];
    onProgress?.(`กำลังเตรียมไฟล์ (${i + 1}/${preparedFiles.length}): ${file.path}`);
    const blob = await githubRequest<{ sha: string }>(auth, 'POST', `${repoPath}/git/blobs`, {
      content: utf8ToBase64(file.content),
      encoding: 'base64',
    });
    treeEntries.push({
      path: file.path,
      mode: '100644',
      type: 'blob',
      sha: blob.sha,
    });
  }

  onProgress?.('กำลังสร้าง Git Tree และ Commit...');
  const createdTree = await githubRequest<{ sha: string }>(
    auth,
    'POST',
    `${repoPath}/git/trees`,
    {
      base_tree: baseTreeSha,
      tree: treeEntries,
    }
  );

  const createdCommit = await githubRequest<{ sha: string; html_url?: string }>(
    auth,
    'POST',
    `${repoPath}/git/commits`,
    {
      message: commitMessage,
      tree: createdTree.sha,
      parents: [baseCommitSha],
    }
  );

  const finalBranch = params.createBranch
    ? params.targetBranch
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^a-zA-Z0-9._/-]/g, '')
    : params.baseBranch;

  if (!finalBranch) {
    throw new GitHubApiError('กรุณาระบุชื่อ Branch ปลายทางที่ถูกต้อง', 400);
  }

  if (params.createBranch) {
    onProgress?.(`กำลังสร้าง Branch ใหม่: ${finalBranch}...`);
    await githubRequest(auth, 'POST', `${repoPath}/git/refs`, {
      ref: `refs/heads/${finalBranch}`,
      sha: createdCommit.sha,
    });
  } else {
    onProgress?.(`กำลังอัปเดต Branch: ${finalBranch}...`);
    await githubRequest(
      auth,
      'PATCH',
      `${repoPath}/git/refs/heads/${encodeBranchRef(finalBranch)}`,
      {
        sha: createdCommit.sha,
        force: false,
      }
    );
  }

  let prUrl: string | undefined;
  let prNumber: number | undefined;
  if (params.createBranch && params.openPr) {
    onProgress?.('กำลังเปิด Pull Request บน GitHub...');
    const pr = await githubRequest<{ html_url: string; number: number }>(
      auth,
      'POST',
      `${repoPath}/pulls`,
      {
        title: params.prTitle?.trim() || commitMessage,
        body:
          params.prBody?.trim() ||
          `สร้างจาก Agent Workbench Studio\n\nไฟล์ที่อัปเดต (${preparedFiles.length} ไฟล์):\n${preparedFiles
            .map((f) => `- \`${f.path}\``)
            .join('\n')}`,
        head: finalBranch,
        base: params.baseBranch,
      }
    );
    prUrl = pr.html_url;
    prNumber = pr.number;
  }

  return {
    commitSha: createdCommit.sha,
    commitUrl:
      createdCommit.html_url ||
      `https://github.com/${params.owner}/${params.repo}/commit/${createdCommit.sha}`,
    branch: finalBranch,
    prUrl,
    prNumber,
    pushedCount: preparedFiles.length,
  };
}

export async function fetchWorkflowRuns(
  auth: GitHubAuthContext,
  owner: string,
  repo: string,
  branch?: string
): Promise<GitHubWorkflowRun[]> {
  const query = new URLSearchParams({ per_page: '12' });
  if (branch?.trim()) query.set('branch', branch.trim());
  const data = await githubRequest<{ workflow_runs?: GitHubWorkflowRun[] }>(
    auth,
    'GET',
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs?${query.toString()}`
  );
  return data.workflow_runs || [];
}

export async function fetchWorkflowRunJobs(
  auth: GitHubAuthContext,
  owner: string,
  repo: string,
  runId: number
): Promise<GitHubWorkflowJob[]> {
  const data = await githubRequest<{ jobs?: GitHubWorkflowJob[] }>(
    auth,
    'GET',
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/actions/runs/${runId}/jobs?per_page=30`
  );
  return data.jobs || [];
}
