import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  FileCode2,
  FolderGit2,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Play,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  DownloadCloud,
  X,
  XCircle,
} from 'lucide-react';
import { ProjectFile } from '../types';

type FileScopeTarget = 'chat' | 'shared';
import {
  GitHubAuthContext,
  GitHubAuthMode,
  GitHubBranch,
  GitHubOAuthStatus,
  GitHubPulledFile,
  GitHubPushResult,
  GitHubRepo,
  GitHubTreeItem,
  GitHubUser,
  GitHubWorkflowRun,
  createGithubRepo,
  fetchGithubOAuthStatus,
  fetchGithubOAuthUrl,
  fetchRepoTree,
  fetchWorkflowRunJobs,
  fetchWorkflowRuns,
  isTrustedOAuthOrigin,
  listRepoBranches,
  listUserRepos,
  loadRememberedPat,
  loadSavedGithubWorkspaceLink,
  logoutGithubOAuth,
  normalizeRepoFilePath,
  pullFilesFromRepo,
  pushFilesAtomicCommit,
  saveGithubWorkspaceLink,
  saveRememberedPat,
  verifyGithubConnection,
} from '../utils/githubClient';

interface GitHubStudioModalProps {
  isOpen: boolean;
  teamId: string;
  teamName: string;
  workbenchFiles: ProjectFile[];
  defaultFileScope: FileScopeTarget;
  onImportFiles: (
    files: GitHubPulledFile[],
    scope: FileScopeTarget,
    sourceLabel: string
  ) => void;
  onSendPromptToTeam: (promptText: string) => void;
  onClose: () => void;
}

type StudioTab = 'repos' | 'pull' | 'push' | 'actions';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatRelativeDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const GitHubStudioModal: React.FC<GitHubStudioModalProps> = ({
  isOpen,
  teamId,
  teamName,
  workbenchFiles,
  defaultFileScope,
  onImportFiles,
  onSendPromptToTeam,
  onClose,
}) => {
  // Dual Auth State (PAT or OAuth)
  const [authMode, setAuthMode] = useState<GitHubAuthMode>('pat');
  const [patInput, setPatInput] = useState<string>(() => loadRememberedPat());
  const [rememberPat, setRememberPat] = useState<boolean>(() => Boolean(loadRememberedPat()));
  const [showPat, setShowPat] = useState(false);
  const [showPatGuide, setShowPatGuide] = useState(false);
  const [patUser, setPatUser] = useState<GitHubUser | null>(null);
  const [activePatToken, setActivePatToken] = useState<string>('');

  const [oauthStatus, setOauthStatus] = useState<GitHubOAuthStatus>({
    oauthConfigured: false,
    connected: false,
    user: null,
    callbackUrl:
      typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback',
  });
  const [oauthConnecting, setOauthConnecting] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  // Connected Workspace State
  const [activeTab, setActiveTab] = useState<StudioTab>('repos');
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoSearch, setRepoSearch] = useState('');
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null);
  const [branches, setBranches] = useState<GitHubBranch[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string>('main');
  const [loadingBranches, setLoadingBranches] = useState(false);

  // Create Repo State
  const [showCreateRepo, setShowCreateRepo] = useState(false);
  const [newRepoName, setNewRepoName] = useState('');
  const [newRepoDesc, setNewRepoDesc] = useState('');
  const [newRepoPrivate, setNewRepoPrivate] = useState(true);
  const [newRepoAutoInit, setNewRepoAutoInit] = useState(true);
  const [creatingRepo, setCreatingRepo] = useState(false);

  // Pull Tree State
  const [treeItems, setTreeItems] = useState<GitHubTreeItem[]>([]);
  const [treeTruncated, setTreeTruncated] = useState(false);
  const [treeEmpty, setTreeEmpty] = useState(false);
  const [loadingTree, setLoadingTree] = useState(false);
  const [treeSearch, setTreeSearch] = useState('');
  const [hideIgnoredAndBinary, setHideIgnoredAndBinary] = useState(true);
  const [selectedPullPaths, setSelectedPullPaths] = useState<Set<string>>(new Set());
  const [pullScope, setPullScope] = useState<FileScopeTarget>(defaultFileScope);
  const [pulling, setPulling] = useState(false);
  const [pullProgress, setPullProgress] = useState('');
  const [lastPullSummary, setLastPullSummary] = useState<{
    count: number;
    filenames: string[];
    repoFullName: string;
    branch: string;
  } | null>(null);

  // Push / PR State
  const [selectedPushIds, setSelectedPushIds] = useState<Set<string>>(new Set());
  const [commitMessage, setCommitMessage] = useState('');
  const [pushStrategy, setPushStrategy] = useState<'direct' | 'pr'>('pr');
  const [newBranchName, setNewBranchName] = useState('');
  const [openPrToggle, setOpenPrToggle] = useState(true);
  const [prTitle, setPrTitle] = useState('');
  const [prBody, setPrBody] = useState('');
  const [pushing, setPushing] = useState(false);
  const [pushStage, setPushStage] = useState('');
  const [pushResult, setPushResult] = useState<GitHubPushResult | null>(null);

  // Actions / CI State
  const [workflowRuns, setWorkflowRuns] = useState<GitHubWorkflowRun[]>([]);
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [sendingRunId, setSendingRunId] = useState<number | null>(null);

  // General Action Error/Banner
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const activeAuth: GitHubAuthContext | null = useMemo(() => {
    if (authMode === 'pat' && patUser && activePatToken) {
      return { mode: 'pat', token: activePatToken };
    }
    if (authMode === 'oauth' && oauthStatus.connected) {
      return { mode: 'oauth' };
    }
    return null;
  }, [authMode, patUser, activePatToken, oauthStatus.connected]);

  const activeUser: GitHubUser | null = useMemo(() => {
    if (authMode === 'pat') return patUser;
    if (authMode === 'oauth') return oauthStatus.user;
    return null;
  }, [authMode, patUser, oauthStatus.user]);

  const stopPopupPolling = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const refreshOAuthStatus = useCallback(async () => {
    const status = await fetchGithubOAuthStatus();
    setOauthStatus(status);
    return status;
  }, []);

  // Load OAuth status and auto-verify remembered PAT when modal opens
  useEffect(() => {
    if (!isOpen) return;
    setPullScope(defaultFileScope);
    setSelectedPushIds(new Set(workbenchFiles.map((f) => f.id)));
    const stamp = new Date().toISOString().slice(5, 16).replace(/[-:T]/g, '');
    setNewBranchName((prev) => prev || `ai-studio/update-${stamp}`);
    setCommitMessage(
      (prev) => prev || `Update ${workbenchFiles.length || 1} file(s) from ${teamName}`
    );

    let cancelled = false;
    (async () => {
      const status = await refreshOAuthStatus();
      if (cancelled) return;
      if (status.connected && !patUser) {
        setAuthMode('oauth');
      } else if (!patUser && patInput.trim()) {
        setAuthBusy(true);
        try {
          const user = await verifyGithubConnection({ mode: 'pat', token: patInput.trim() });
          if (!cancelled) {
            setPatUser(user);
            setActivePatToken(patInput.trim());
            setAuthError(null);
          }
        } catch {
          if (!cancelled) {
            setPatUser(null);
            setActivePatToken('');
          }
        } finally {
          if (!cancelled) setAuthBusy(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, defaultFileScope, workbenchFiles, teamName, refreshOAuthStatus]);

  // Listen to OAuth popup postMessage with strict same-origin & source check
  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      const msg = event.data as { type?: string; error?: string } | null;
      if (msg?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPopupPolling();
        popupRef.current = null;
        setOauthConnecting(false);
        setAuthError(null);
        setAuthMode('oauth');
        await refreshOAuthStatus();
      } else if (msg?.type === 'OAUTH_AUTH_ERROR') {
        stopPopupPolling();
        popupRef.current = null;
        setOauthConnecting(false);
        setAuthError(msg.error || 'การเข้าสู่ระบบ GitHub OAuth ไม่สำเร็จ');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPopupPolling();
    };
  }, [refreshOAuthStatus, stopPopupPolling]);

  // Fetch user repos whenever auth becomes active
  const loadRepos = useCallback(
    async (auth: GitHubAuthContext) => {
      setLoadingRepos(true);
      setWorkspaceError(null);
      try {
        const list = await listUserRepos(auth, 80);
        setRepos(list);
        const savedLink = loadSavedGithubWorkspaceLink(teamId);
        if (savedLink) {
          const matched = list.find(
            (r) => r.full_name.toLowerCase() === savedLink.fullName.toLowerCase()
          );
          if (matched) {
            setSelectedRepo(matched);
            setSelectedBranch(savedLink.branch || matched.default_branch || 'main');
            return;
          }
        }
        if (list.length > 0) {
          setSelectedRepo((prev) => {
            if (prev && list.some((r) => r.id === prev.id)) return prev;
            return list[0];
          });
        }
      } catch (err) {
        setWorkspaceError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อ Repo ได้');
      } finally {
        setLoadingRepos(false);
      }
    },
    [teamId]
  );

  useEffect(() => {
    if (!isOpen || !activeAuth) return;
    void loadRepos(activeAuth);
  }, [isOpen, activeAuth, loadRepos]);

  // Load branches when selectedRepo changes
  useEffect(() => {
    if (!isOpen || !activeAuth || !selectedRepo) return;
    let cancelled = false;
    setLoadingBranches(true);
    (async () => {
      try {
        const list = await listRepoBranches(
          activeAuth,
          selectedRepo.owner.login,
          selectedRepo.name
        );
        if (cancelled) return;
        setBranches(list);
        const savedLink = loadSavedGithubWorkspaceLink(teamId);
        const preferredBranch =
          savedLink?.fullName === selectedRepo.full_name
            ? savedLink.branch
            : selectedRepo.default_branch || 'main';
        const resolvedBranch =
          list.length === 0
            ? preferredBranch
            : list.some((b) => b.name === preferredBranch)
            ? preferredBranch
            : list[0].name;
        setSelectedBranch(resolvedBranch);
        saveGithubWorkspaceLink(teamId, {
          owner: selectedRepo.owner.login,
          repo: selectedRepo.name,
          fullName: selectedRepo.full_name,
          branch: resolvedBranch,
          htmlUrl: selectedRepo.html_url,
          isPrivate: selectedRepo.private,
          linkedAt: Date.now(),
        });
      } catch (err) {
        if (!cancelled) {
          setWorkspaceError(
            err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อ Branch ได้'
          );
        }
      } finally {
        if (!cancelled) setLoadingBranches(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeAuth, selectedRepo, teamId]);

  // Load tree when entering Pull tab or repo/branch changes
  const loadRepoTree = useCallback(async () => {
    if (!activeAuth || !selectedRepo) return;
    setLoadingTree(true);
    setWorkspaceError(null);
    try {
      const res = await fetchRepoTree(
        activeAuth,
        selectedRepo.owner.login,
        selectedRepo.name,
        selectedBranch || selectedRepo.default_branch || 'main'
      );
      setTreeItems(res.items);
      setTreeTruncated(res.truncated);
      setTreeEmpty(res.empty);
      setSelectedPullPaths(new Set());
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'ไม่สามารถโหลดโครงสร้างไฟล์ได้');
    } finally {
      setLoadingTree(false);
    }
  }, [activeAuth, selectedRepo, selectedBranch]);

  const loadWorkflowRuns = useCallback(async () => {
    if (!activeAuth || !selectedRepo) return;
    setLoadingRuns(true);
    setWorkspaceError(null);
    try {
      const runs = await fetchWorkflowRuns(
        activeAuth,
        selectedRepo.owner.login,
        selectedRepo.name,
        selectedBranch
      );
      setWorkflowRuns(runs);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูล GitHub Actions ได้'
      );
    } finally {
      setLoadingRuns(false);
    }
  }, [activeAuth, selectedRepo, selectedBranch]);

  useEffect(() => {
    if (!isOpen || !activeAuth || !selectedRepo) return;
    if (activeTab === 'pull') {
      void loadRepoTree();
    } else if (activeTab === 'actions') {
      void loadWorkflowRuns();
    }
  }, [isOpen, activeAuth, selectedRepo, selectedBranch, activeTab, loadRepoTree, loadWorkflowRuns]);

  const handleConnectPat = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = patInput.trim();
    if (!cleaned) {
      setAuthError('กรุณาวาง GitHub Personal Access Token ก่อนเชื่อมต่อ');
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      const user = await verifyGithubConnection({ mode: 'pat', token: cleaned });
      setPatUser(user);
      setActivePatToken(cleaned);
      setAuthMode('pat');
      saveRememberedPat(rememberPat ? cleaned : null);
    } catch (err) {
      setPatUser(null);
      setActivePatToken('');
      setAuthError(err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อด้วย Token ได้');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleConnectOAuth = async () => {
    setAuthError(null);
    setOauthConnecting(true);
    try {
      const { url } = await fetchGithubOAuthUrl();
      // Open provider authorize URL directly from click handler (never a container route)
      const popup = window.open(url, 'github_oauth_popup', 'width=620,height=740');
      if (!popup) {
        setOauthConnecting(false);
        setAuthError(
          'เบราว์เซอร์บล็อกหน้าต่าง Popup กรุณาอนุญาต Popup สำหรับหน้านี้แล้วกดเชื่อมต่ออีกครั้ง'
        );
        return;
      }
      popupRef.current = popup;
      stopPopupPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPopupPolling();
        popupRef.current = null;
        setOauthConnecting(false);
        const status = await refreshOAuthStatus();
        if (status.connected) {
          setAuthMode('oauth');
          setAuthError(null);
        }
      }, 500);
    } catch (err) {
      setOauthConnecting(false);
      setAuthError(err instanceof Error ? err.message : 'ไม่สามารถเริ่ม GitHub OAuth ได้');
    }
  };

  const handleDisconnect = async () => {
    if (authMode === 'pat') {
      setPatUser(null);
      setActivePatToken('');
      setPatInput('');
      setRememberPat(false);
      saveRememberedPat(null);
    } else {
      await logoutGithubOAuth();
      await refreshOAuthStatus();
    }
    setRepos([]);
    setSelectedRepo(null);
    setTreeItems([]);
    setWorkflowRuns([]);
    setPushResult(null);
    setLastPullSummary(null);
  };

  const handleCreateNewRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAuth) return;
    setCreatingRepo(true);
    setWorkspaceError(null);
    try {
      const created = await createGithubRepo(activeAuth, {
        name: newRepoName,
        description: newRepoDesc,
        isPrivate: newRepoPrivate,
        autoInit: newRepoAutoInit,
      });
      setRepos((prev) => [created, ...prev.filter((r) => r.id !== created.id)]);
      setSelectedRepo(created);
      setSelectedBranch(created.default_branch || 'main');
      setShowCreateRepo(false);
      setNewRepoName('');
      setNewRepoDesc('');
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'สร้าง Repository ไม่สำเร็จ');
    } finally {
      setCreatingRepo(false);
    }
  };

  const handleSelectRepo = (repo: GitHubRepo) => {
    setSelectedRepo(repo);
    setSelectedBranch(repo.default_branch || 'main');
    setPushResult(null);
    setLastPullSummary(null);
    saveGithubWorkspaceLink(teamId, {
      owner: repo.owner.login,
      repo: repo.name,
      fullName: repo.full_name,
      branch: repo.default_branch || 'main',
      htmlUrl: repo.html_url,
      isPrivate: repo.private,
      linkedAt: Date.now(),
    });
  };

  const handleBranchChange = (branch: string) => {
    setSelectedBranch(branch);
    if (selectedRepo) {
      saveGithubWorkspaceLink(teamId, {
        owner: selectedRepo.owner.login,
        repo: selectedRepo.name,
        fullName: selectedRepo.full_name,
        branch,
        htmlUrl: selectedRepo.html_url,
        isPrivate: selectedRepo.private,
        linkedAt: Date.now(),
      });
    }
  };

  const filteredRepos = useMemo(() => {
    const q = repoSearch.trim().toLowerCase();
    if (!q) return repos;
    return repos.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        (r.language || '').toLowerCase().includes(q)
    );
  }, [repos, repoSearch]);

  const filteredTreeItems = useMemo(() => {
    const q = treeSearch.trim().toLowerCase();
    return treeItems.filter((item) => {
      if (hideIgnoredAndBinary && (item.isIgnoredPath || !item.isTextLikely)) return false;
      if (q && !item.path.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [treeItems, treeSearch, hideIgnoredAndBinary]);

  const togglePullPath = (path: string) => {
    setSelectedPullPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  };

  const handleSmartSelectCodeFiles = () => {
    const candidates = filteredTreeItems
      .filter((item) => item.isTextLikely && !item.isIgnoredPath && item.size <= 200 * 1024)
      .slice(0, 20);
    setSelectedPullPaths(new Set(candidates.map((c) => c.path)));
  };

  const handlePullSelected = async () => {
    if (!activeAuth || !selectedRepo || selectedPullPaths.size === 0) return;
    setPulling(true);
    setWorkspaceError(null);
    setLastPullSummary(null);
    try {
      const targetItems = treeItems
        .filter((i) => selectedPullPaths.has(i.path))
        .map((i) => ({ path: i.path, sha: i.sha }));
      const pulled = await pullFilesFromRepo(
        activeAuth,
        selectedRepo.owner.login,
        selectedRepo.name,
        targetItems,
        (done, total, current) => {
          setPullProgress(
            current ? `กำลังดึงไฟล์ (${done + 1}/${total}): ${current}` : `เสร็จสิ้น ${total} ไฟล์`
          );
        }
      );
      onImportFiles(pulled, pullScope, `${selectedRepo.full_name}@${selectedBranch}`);
      setLastPullSummary({
        count: pulled.length,
        filenames: pulled.map((f) => f.filename),
        repoFullName: selectedRepo.full_name,
        branch: selectedBranch,
      });
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'ดึงไฟล์จาก GitHub ไม่สำเร็จ');
    } finally {
      setPulling(false);
      setPullProgress('');
    }
  };

  const togglePushFile = (fileId: string) => {
    setSelectedPushIds((prev) => {
      const next = new Set(prev);
      if (next.has(fileId)) next.delete(fileId);
      else next.add(fileId);
      return next;
    });
  };

  const handlePushFiles = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAuth || !selectedRepo) return;
    const filesToPush = workbenchFiles.filter((f) => selectedPushIds.has(f.id));
    if (filesToPush.length === 0) {
      setWorkspaceError('กรุณาติ๊กเลือกไฟล์อย่างน้อย 1 ไฟล์ก่อนส่งขึ้น GitHub');
      return;
    }
    setPushing(true);
    setWorkspaceError(null);
    setPushResult(null);
    try {
      const result = await pushFilesAtomicCommit(
        activeAuth,
        {
          owner: selectedRepo.owner.login,
          repo: selectedRepo.name,
          baseBranch: selectedBranch || selectedRepo.default_branch || 'main',
          targetBranch: newBranchName,
          createBranch: pushStrategy === 'pr',
          commitMessage,
          files: filesToPush.map((f) => ({
            filename: f.filename,
            content: f.content,
          })),
          openPr: pushStrategy === 'pr' && openPrToggle,
          prTitle: prTitle || commitMessage,
          prBody,
        },
        (stage) => setPushStage(stage)
      );
      setPushResult(result);
      // Refresh branches if a new branch was created
      if (pushStrategy === 'pr') {
        const updatedBranches = await listRepoBranches(
          activeAuth,
          selectedRepo.owner.login,
          selectedRepo.name
        );
        setBranches(updatedBranches);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'ส่งไฟล์ขึ้น GitHub ไม่สำเร็จ');
    } finally {
      setPushing(false);
      setPushStage('');
    }
  };

  const handleSendRunToTeam = async (run: GitHubWorkflowRun) => {
    if (!activeAuth || !selectedRepo) return;
    setSendingRunId(run.id);
    try {
      const jobs = await fetchWorkflowRunJobs(
        activeAuth,
        selectedRepo.owner.login,
        selectedRepo.name,
        run.id
      );
      const jobLines = jobs.map((job) => {
        const failedSteps = (job.steps || [])
          .filter((s) => s.conclusion === 'failure' || s.conclusion === 'timed_out')
          .map((s) => `    - Step #${s.number} "${s.name}" (${s.conclusion})`);
        const header = `- Job "${job.name}": ${job.conclusion || job.status}`;
        return failedSteps.length > 0 ? `${header}\n${failedSteps.join('\n')}` : header;
      });
      const prompt = [
        `ช่วยตรวจสอบและแก้ปัญหา GitHub Actions Build/CI สำหรับ Repo \`${selectedRepo.full_name}\` (Branch: \`${run.head_branch}\`)`,
        `- Workflow: ${run.name} (${run.display_title || run.event})`,
        `- สถานะ: ${run.status} / ผลลัพธ์: ${run.conclusion || 'กำลังทำงาน'}`,
        `- Commit: \`${run.head_sha.slice(0, 7)}\``,
        `- ลิงก์: ${run.html_url}`,
        jobLines.length > 0 ? `\nสรุป Jobs และขั้นตอนที่พัง:\n${jobLines.join('\n')}` : '',
        `\nกรุณาวิเคราะห์สาเหตุที่เป็นไปได้จากไฟล์ใน Workbench และเสนอไฟล์ที่ต้องแก้ไขให้พร้อม Commit กลับขึ้น GitHub`,
      ]
        .filter(Boolean)
        .join('\n');
      onSendPromptToTeam(prompt);
      onClose();
    } catch (err) {
      setWorkspaceError(
        err instanceof Error ? err.message : 'ไม่สามารถดึงรายละเอียด Job ของ Workflow ได้'
      );
    } finally {
      setSendingRunId(null);
    }
  };

  const handleCopyCallbackUrl = async () => {
    try {
      await navigator.clipboard.writeText(oauthStatus.callbackUrl);
      setCopiedCallback(true);
      window.setTimeout(() => setCopiedCallback(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-studio-title"
    >
      <div className="flex flex-col w-full max-w-4xl max-h-[92vh] rounded-xl border border-slate-800 bg-[#0B1120] text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800 bg-[#0F172A] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 shrink-0">
              <FolderGit2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="github-studio-title"
                className="text-sm font-semibold tracking-tight text-slate-100 truncate"
              >
                GitHub Repo Studio
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                เชื่อมต่อ Repo · ดึงโค้ดเข้า Workbench · Push / เปิด PR · ดูสถานะ CI/Actions
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง GitHub Repo Studio"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Auth Switcher / Connected Account Banner */}
        <div className="px-4 py-3 border-b border-slate-800/80 bg-[#0D1424] shrink-0 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Dual Auth Mode Switcher */}
            <div className="inline-flex rounded-lg border border-slate-800 bg-[#080E1A] p-0.5">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('pat');
                  setAuthError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  authMode === 'pat'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-500/35'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <KeyRound className="h-3.5 w-3.5 shrink-0" />
                <span>Personal Token (PAT)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('oauth');
                  setAuthError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  authMode === 'oauth'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-500/35'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>GitHub OAuth Login</span>
              </button>
            </div>

            {/* Connected Account Info */}
            {activeUser && activeAuth && (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  {activeUser.avatar_url ? (
                    <img
                      src={activeUser.avatar_url}
                      alt={activeUser.login}
                      className="h-6 w-6 rounded-full border border-slate-700 shrink-0"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300 truncate">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">@{activeUser.login}</span>
                      <span className="text-[10px] font-mono text-slate-400">
                        ({authMode === 'pat' ? 'PAT' : 'OAuth'})
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 px-2 py-1 text-[11px] text-slate-300 hover:border-rose-500/50 hover:text-rose-300 transition-colors shrink-0"
                >
                  <LogOut className="h-3 w-3" />
                  <span>ตัดการเชื่อมต่อ</span>
                </button>
              </div>
            )}
          </div>

          {/* Auth Setup Forms (when not yet connected in selected mode) */}
          {!activeAuth && authMode === 'pat' && (
            <form onSubmit={handleConnectPat} className="space-y-2.5 pt-1">
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1 min-w-0">
                  <input
                    type={showPat ? 'text' : 'password'}
                    value={patInput}
                    onChange={(e) => setPatInput(e.target.value)}
                    placeholder="วาง GitHub Fine-grained หรือ Classic Token (github_pat_... / ghp_...)"
                    autoComplete="off"
                    className="w-full rounded-lg border border-slate-700/90 bg-[#080E1A] px-3 py-2 pr-14 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPat((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[11px] text-slate-400 hover:text-slate-200"
                  >
                    {showPat ? 'ซ่อน' : 'ดู'}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-4 py-2 text-xs font-medium text-white transition-colors shrink-0"
                >
                  {authBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="h-3.5 w-3.5" />
                  )}
                  <span>เชื่อมต่อทันที</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberPat}
                    onChange={(e) => {
                      setRememberPat(e.target.checked);
                      if (!e.target.checked) saveRememberedPat(null);
                    }}
                    className="rounded border-slate-700 bg-slate-900 text-sky-500"
                  />
                  <span>จำ Token ในเบราว์เซอร์นี้ (สะดวกสำหรับเปิดผ่าน PWA)</span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowPatGuide((v) => !v)}
                  className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300"
                >
                  <span>วิธีสร้าง Token ใน 30 วินาที</span>
                  {showPatGuide ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {showPatGuide && (
                <div className="rounded-lg border border-slate-800 bg-[#080E1A] p-3 text-[11.5px] text-slate-300 space-y-1.5 leading-relaxed">
                  <p className="font-medium text-slate-100">
                    ใช้ได้ทุกที่ทันที (AI Studio / Vercel / มือถือ PWA) ไม่ต้องตั้งค่า Server
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-slate-400">
                    <li>
                      ไปที่ GitHub &rarr;{' '}
                      <a
                        href="https://github.com/settings/personal-access-tokens/new"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-400 underline hover:text-sky-300"
                      >
                        Settings &gt; Developer settings &gt; Fine-grained tokens
                      </a>
                    </li>
                    <li>
                      เลือก Repository access (เฉพาะ Repo ที่ต้องการ หรือ All repositories)
                    </li>
                    <li>
                      เปิดสิทธิ์ Repository permissions: <strong className="text-slate-200">Contents (Read and write)</strong>,{' '}
                      <strong className="text-slate-200">Pull requests (Read and write)</strong>,{' '}
                      <strong className="text-slate-200">Actions (Read-only)</strong> และ{' '}
                      <strong className="text-slate-200">Administration (Read and write)</strong> หากต้องการให้สร้าง Repo ใหม่จากแอปได้
                    </li>
                    <li>กด Generate token แล้วนำมาวางด้านบน</li>
                  </ol>
                </div>
              )}
            </form>
          )}

          {!activeAuth && authMode === 'oauth' && (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg border border-slate-800 bg-[#080E1A] p-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-100">
                    {oauthStatus.oauthConfigured ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        <span>ระบบ GitHub OAuth พร้อมใช้งานแล้ว</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                        <span>ยังไม่ได้ใส่ GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET</span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {oauthStatus.oauthConfigured
                      ? 'กดปุ่มเพื่อล็อกอินผ่านหน้าต่าง GitHub โดย Token จะถูกเก็บอย่างปลอดภัยบนเซิร์ฟเวอร์ (ไม่เก็บในเบราว์เซอร์)'
                      : 'ตั้งค่า GitHub OAuth App แล้วใส่ GITHUB_CLIENT_ID และ GITHUB_CLIENT_SECRET ใน AI Studio Settings > Secrets หรือสลับไปใช้โหมด Personal Token (PAT) ด้านซ้ายได้ทันที'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleConnectOAuth}
                  disabled={oauthConnecting || !oauthStatus.oauthConfigured}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-100 hover:bg-white disabled:opacity-40 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors shrink-0"
                >
                  {oauthConnecting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FolderGit2 className="h-3.5 w-3.5" />
                  )}
                  <span>{oauthConnecting ? 'กำลังรอการยืนยัน...' : 'Sign in with GitHub'}</span>
                </button>
              </div>

              {!oauthStatus.oauthConfigured && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-[#080E1A]/70 px-3 py-2 text-[11px]">
                  <div className="min-w-0">
                    <span className="text-slate-400">Callback URL สำหรับนำไปกรอกใน GitHub OAuth App: </span>
                    <code className="font-mono text-sky-300 break-all">{oauthStatus.callbackUrl}</code>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCallbackUrl}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800 shrink-0"
                  >
                    {copiedCallback ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    <span>{copiedCallback ? 'คัดลอกแล้ว' : 'คัดลอก URL'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
            >
              <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
              <span className="min-w-0 break-words">{authError}</span>
            </div>
          )}
        </div>

        {/* Connected Workspace Tabs & Active Repo Bar */}
        {activeAuth && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-slate-800 bg-[#0B1120] shrink-0">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    { id: 'repos', label: 'Repo & สร้างใหม่', icon: FolderGit2 },
                    { id: 'pull', label: 'ดึงไฟล์ (Pull)', icon: DownloadCloud },
                    { id: 'push', label: 'ส่งขึ้น GitHub (Push/PR)', icon: UploadCloud },
                    { id: 'actions', label: 'CI / Actions', icon: Play },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  const disabled = tab.id !== 'repos' && !selectedRepo;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setActiveTab(tab.id);
                        setWorkspaceError(null);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-40 ${
                        active
                          ? 'bg-sky-500/15 text-sky-200 border border-sky-500/35'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {selectedRepo && (
                <div className="flex items-center gap-2 min-w-0 text-xs">
                  <a
                    href={selectedRepo.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-300 hover:text-sky-200 truncate max-w-[200px]"
                    title={selectedRepo.full_name}
                  >
                    {selectedRepo.private ? (
                      <Lock className="h-3 w-3 text-amber-400 shrink-0" />
                    ) : (
                      <Globe className="h-3 w-3 text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate">{selectedRepo.full_name}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 opacity-70" />
                  </a>
                  <div className="flex items-center gap-1">
                    <GitBranch className="h-3 w-3 text-slate-400 shrink-0" />
                    <select
                      value={selectedBranch}
                      onChange={(e) => handleBranchChange(e.target.value)}
                      disabled={loadingBranches}
                      aria-label="เลือก Branch"
                      className="rounded-md border border-slate-700 bg-[#0F172A] px-2 py-1 text-[11px] font-mono text-slate-200 focus:border-sky-500 focus:outline-none max-w-[130px]"
                    >
                      {branches.length === 0 ? (
                        <option value={selectedBranch}>{selectedBranch}</option>
                      ) : (
                        branches.map((b) => (
                          <option key={b.name} value={b.name}>
                            {b.name}
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {workspaceError && (
              <div
                role="alert"
                className="mx-4 mt-3 flex items-start justify-between gap-2 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200 shrink-0"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <span className="break-words">{workspaceError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setWorkspaceError(null)}
                  className="text-rose-300 hover:text-white shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Main Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
              {/* TAB 1: REPOS & CREATE */}
              {activeTab === 'repos' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={repoSearch}
                        onChange={(e) => setRepoSearch(e.target.value)}
                        placeholder="ค้นหา Repository ของคุณ..."
                        className="w-full rounded-lg border border-slate-800 bg-[#080E1A] pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void loadRepos(activeAuth)}
                        disabled={loadingRepos}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-2 text-xs text-slate-300 hover:text-white hover:border-slate-600 transition-colors"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${loadingRepos ? 'animate-spin' : ''}`}
                        />
                        <span>รีเฟรช</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCreateRepo((v) => !v)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-medium text-white transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>สร้าง Repo ใหม่</span>
                      </button>
                    </div>
                  </div>

                  {showCreateRepo && (
                    <form
                      onSubmit={handleCreateNewRepo}
                      className="rounded-xl border border-emerald-500/30 bg-[#0F172A] p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-emerald-300">
                          สร้าง GitHub Repository ใหม่
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowCreateRepo(false)}
                          className="text-slate-400 hover:text-slate-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={newRepoName}
                          onChange={(e) => setNewRepoName(e.target.value)}
                          placeholder="ชื่อ Repo เช่น my-rpg-engine"
                          required
                          className="rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={newRepoDesc}
                          onChange={(e) => setNewRepoDesc(e.target.value)}
                          placeholder="คำอธิบายสั้นๆ (ไม่บังคับ)"
                          className="rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex flex-wrap items-center gap-4">
                          <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newRepoPrivate}
                              onChange={(e) => setNewRepoPrivate(e.target.checked)}
                              className="rounded border-slate-700 bg-slate-900 text-emerald-500"
                            />
                            <span>Private (ส่วนตัว)</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newRepoAutoInit}
                              onChange={(e) => setNewRepoAutoInit(e.target.checked)}
                              className="rounded border-slate-700 bg-slate-900 text-emerald-500"
                            />
                            <span>สร้าง README เริ่มต้น (แนะนำ)</span>
                          </label>
                        </div>
                        <button
                          type="submit"
                          disabled={creatingRepo}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3.5 py-1.5 text-xs font-medium text-white"
                        >
                          {creatingRepo ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                          <span>ยืนยันสร้าง Repo</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {loadingRepos ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                      <span>กำลังโหลดรายการ Repository...</span>
                    </div>
                  ) : filteredRepos.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-[#080E1A] p-8 text-center text-xs text-slate-400">
                      ไม่พบ Repository ที่ตรงกับคำค้นหา — กด &ldquo;สร้าง Repo ใหม่&rdquo; ด้านบนได้เลย
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {filteredRepos.map((repo) => {
                        const isSelected = selectedRepo?.id === repo.id;
                        return (
                          <button
                            key={repo.id}
                            type="button"
                            onClick={() => handleSelectRepo(repo)}
                            className={`text-left rounded-xl border p-3 transition-colors ${
                              isSelected
                                ? 'border-sky-500/60 bg-sky-500/10'
                                : 'border-slate-800/90 bg-[#0F172A]/60 hover:border-slate-700 hover:bg-[#0F172A]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-100 truncate">
                                {repo.private ? (
                                  <Lock className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                ) : (
                                  <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                                )}
                                <span className="truncate">{repo.full_name}</span>
                              </span>
                              {isSelected && (
                                <CheckCircle2 className="h-4 w-4 text-sky-400 shrink-0" />
                              )}
                            </div>
                            {repo.description && (
                              <p className="mt-1 text-[11px] text-slate-400 line-clamp-2">
                                {repo.description}
                              </p>
                            )}
                            <div className="mt-2 flex items-center justify-between gap-2 text-[10.5px] text-slate-500 font-mono">
                              <span className="truncate">
                                {repo.language || 'Repository'} · {repo.default_branch}
                              </span>
                              <span className="shrink-0">
                                {formatRelativeDate(repo.updated_at)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {selectedRepo && (
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() => setActiveTab('pull')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs text-slate-200 hover:border-sky-500/50 hover:text-sky-200"
                      >
                        <DownloadCloud className="h-3.5 w-3.5" />
                        <span>ดึงไฟล์จาก Repo นี้</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('push')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 px-3.5 py-1.5 text-xs font-medium text-white"
                      >
                        <UploadCloud className="h-3.5 w-3.5" />
                        <span>ส่งไฟล์ใน Workbench ขึ้น Repo นี้</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: PULL FILES */}
              {activeTab === 'pull' && selectedRepo && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={treeSearch}
                        onChange={(e) => setTreeSearch(e.target.value)}
                        placeholder="กรองชื่อไฟล์หรือโฟลเดอร์ เช่น src/ หรือ .tsx"
                        className="w-full rounded-lg border border-slate-800 bg-[#080E1A] pl-8 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={hideIgnoredAndBinary}
                          onChange={(e) => setHideIgnoredAndBinary(e.target.checked)}
                          className="rounded border-slate-700 bg-slate-900 text-sky-500"
                        />
                        <span>ซ่อนไฟล์ Binary / node_modules</span>
                      </label>
                      <button
                        type="button"
                        onClick={handleSmartSelectCodeFiles}
                        className="rounded-lg border border-slate-700 bg-[#0F172A] px-2.5 py-1.5 text-[11px] text-sky-300 hover:border-sky-500/50"
                      >
                        เลือกไฟล์โค้ดหลัก (สูงสุด 20)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedPullPaths(new Set())}
                        className="rounded-lg border border-slate-800 px-2.5 py-1.5 text-[11px] text-slate-400 hover:text-slate-200"
                      >
                        ล้างที่เลือก
                      </button>
                      <button
                        type="button"
                        onClick={() => void loadRepoTree()}
                        disabled={loadingTree}
                        className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200"
                        title="โหลดโครงสร้างไฟล์ใหม่"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${loadingTree ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {treeTruncated && (
                    <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-1.5">
                      Repo นี้มีไฟล์จำนวนมาก ระบบแสดงเฉพาะส่วนที่ GitHub API ส่งคืน สามารถค้นหาชื่อไฟล์ที่ต้องการได้
                    </p>
                  )}

                  {loadingTree ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                      <span>กำลังอ่านโครงสร้างไฟล์จาก {selectedRepo.full_name}...</span>
                    </div>
                  ) : treeEmpty ? (
                    <div className="rounded-xl border border-slate-800 bg-[#080E1A] p-8 text-center space-y-2">
                      <p className="text-xs text-slate-300">
                        Repo นี้ยังว่างอยู่ (ยังไม่มี Commit แรก)
                      </p>
                      <p className="text-[11px] text-slate-500">
                        สลับไปแท็บ &ldquo;ส่งขึ้น GitHub (Push/PR)&rdquo; เพื่ออัปโหลดไฟล์จาก Workbench สร้าง Commit แรกได้เลย
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-800 bg-[#080E1A] max-h-[300px] overflow-y-auto divide-y divide-slate-800/60">
                      {filteredTreeItems.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-500">
                          ไม่พบไฟล์ที่ตรงเงื่อนไข
                        </div>
                      ) : (
                        filteredTreeItems.slice(0, 300).map((item) => {
                          const checked = selectedPullPaths.has(item.path);
                          const isTooLarge = item.size > 500 * 1024;
                          return (
                            <label
                              key={item.path}
                              className={`flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer transition-colors ${
                                checked ? 'bg-sky-500/10 text-sky-100' : 'hover:bg-slate-900/70'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={isTooLarge}
                                  onChange={() => togglePullPath(item.path)}
                                  className="rounded border-slate-700 bg-slate-900 text-sky-500 shrink-0"
                                />
                                <FileCode2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                <span className="font-mono text-[11.5px] truncate">
                                  {item.path}
                                </span>
                              </span>
                              <span
                                className={`text-[10.5px] font-mono shrink-0 ${
                                  isTooLarge ? 'text-amber-400' : 'text-slate-500'
                                }`}
                              >
                                {formatBytes(item.size)}
                                {isTooLarge ? ' (ใหญ่เกิน 500KB)' : ''}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  )}

                  {/* Pull Action Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0F172A] p-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="text-slate-400">นำเข้าไปเก็บที่:</span>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-200">
                        <input
                          type="radio"
                          name="pull-scope"
                          checked={pullScope === 'chat'}
                          onChange={() => setPullScope('chat')}
                        />
                        <span>เฉพาะแชทนี้</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-200">
                        <input
                          type="radio"
                          name="pull-scope"
                          checked={pullScope === 'shared'}
                          onChange={() => setPullScope('shared')}
                        />
                        <span>ไฟล์กลางทีม (Shared)</span>
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handlePullSelected()}
                      disabled={pulling || selectedPullPaths.size === 0}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 px-4 py-2 text-xs font-medium text-white transition-colors"
                    >
                      {pulling ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <DownloadCloud className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {pulling
                          ? pullProgress || 'กำลังดึงไฟล์...'
                          : `ดึงเข้า Workbench (${selectedPullPaths.size} ไฟล์)`}
                      </span>
                    </button>
                  </div>

                  {lastPullSummary && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                      <div className="flex items-center gap-2 min-w-0">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>
                          นำเข้า <strong>{lastPullSummary.count} ไฟล์</strong> จาก{' '}
                          <code className="font-mono">
                            {lastPullSummary.repoFullName}@{lastPullSummary.branch}
                          </code>{' '}
                          เข้าสู่ Workbench แล้ว
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSendPromptToTeam(
                            `ฉันเพิ่งดึงไฟล์จาก GitHub Repo \`${lastPullSummary.repoFullName}\` (Branch: \`${lastPullSummary.branch}\`) เข้ามาใน Workbench จำนวน ${lastPullSummary.count} ไฟล์:\n${lastPullSummary.filenames
                              .map((f) => `- \`${f}\``)
                              .join('\n')}\n\nช่วยวิเคราะห์โครงสร้างโค้ดชุดนี้ และเสนอแผนพัฒนาต่อหรือจุดที่ควรปรับปรุงหน่อย`
                          );
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-medium text-white shrink-0"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>ส่งให้ทีม AI วิเคราะห์ต่อ</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: PUSH / PULL REQUEST */}
              {activeTab === 'push' && selectedRepo && (
                <form onSubmit={handlePushFiles} className="space-y-3.5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-200">
                        เลือกไฟล์ใน Workbench ที่ต้องการส่งขึ้น{' '}
                        <code className="font-mono text-sky-300">{selectedRepo.full_name}</code>
                      </span>
                      <div className="flex items-center gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedPushIds(new Set(workbenchFiles.map((f) => f.id)))
                          }
                          className="text-sky-400 hover:text-sky-300"
                        >
                          เลือกทั้งหมด ({workbenchFiles.length})
                        </button>
                        <span className="text-slate-600">|</span>
                        <button
                          type="button"
                          onClick={() => setSelectedPushIds(new Set())}
                          className="text-slate-400 hover:text-slate-200"
                        >
                          ล้าง
                        </button>
                      </div>
                    </div>

                    {workbenchFiles.length === 0 ? (
                      <div className="rounded-xl border border-slate-800 bg-[#080E1A] p-6 text-center text-xs text-slate-400">
                        ยังไม่มีไฟล์ใน Workbench ให้ส่งขึ้น GitHub — สร้างไฟล์หรือให้ทีม AI เขียนโค้ดก่อน
                      </div>
                    ) : (
                      <div className="rounded-xl border border-slate-800 bg-[#080E1A] max-h-[200px] overflow-y-auto divide-y divide-slate-800/60">
                        {workbenchFiles.map((file) => {
                          const checked = selectedPushIds.has(file.id);
                          const repoPath = normalizeRepoFilePath(file.filename);
                          const lines = file.content.split('\n').length;
                          return (
                            <label
                              key={file.id}
                              className={`flex items-center justify-between gap-2 px-3 py-2 text-xs cursor-pointer transition-colors ${
                                checked ? 'bg-sky-500/10 text-sky-100' : 'hover:bg-slate-900/70'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePushFile(file.id)}
                                  className="rounded border-slate-700 bg-slate-900 text-sky-500 shrink-0"
                                />
                                <FileCode2 className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                                <span className="font-mono text-[11.5px] truncate">
                                  {repoPath || file.filename}
                                </span>
                              </span>
                              <span className="text-[10.5px] font-mono text-slate-500 shrink-0">
                                {lines} บรรทัด · {formatBytes(new Blob([file.content]).size)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Push Mode Toggle: Safe PR vs Direct Commit */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPushStrategy('pr')}
                      className={`text-left rounded-xl border p-3 transition-colors ${
                        pushStrategy === 'pr'
                          ? 'border-emerald-500/60 bg-emerald-500/10'
                          : 'border-slate-800 bg-[#0F172A]/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                        <GitPullRequest className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>แตก Branch ใหม่ + เปิด Pull Request (ปลอดภัย)</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        สร้าง Branch ใหม่จาก <code className="font-mono">{selectedBranch}</code> แล้วให้คุณรีวิว Diff บน GitHub ก่อน Merge
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPushStrategy('direct')}
                      className={`text-left rounded-xl border p-3 transition-colors ${
                        pushStrategy === 'direct'
                          ? 'border-sky-500/60 bg-sky-500/10'
                          : 'border-slate-800 bg-[#0F172A]/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                        <GitCommitHorizontal className="h-4 w-4 text-sky-400 shrink-0" />
                        <span>Push ตรงเข้า Branch `{selectedBranch}`</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">
                        รวมทุกไฟล์ที่เลือกเป็น 1 Atomic Commit ส่งเข้า Branch ปัจจุบันทันที
                      </p>
                    </button>
                  </div>

                  {/* Commit & PR Details */}
                  <div className="space-y-2.5 rounded-xl border border-slate-800 bg-[#0F172A]/80 p-3.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        ข้อความ Commit (Commit Message)
                      </label>
                      <input
                        type="text"
                        value={commitMessage}
                        onChange={(e) => setCommitMessage(e.target.value)}
                        required
                        placeholder="เช่น feat: add combat system and updated GDD"
                        className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                      />
                    </div>

                    {pushStrategy === 'pr' && (
                      <div className="space-y-2.5 pt-1 border-t border-slate-800">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-300 mb-1">
                              ชื่อ Branch ใหม่
                            </label>
                            <input
                              type="text"
                              value={newBranchName}
                              onChange={(e) => setNewBranchName(e.target.value)}
                              required
                              placeholder="ai-studio/feature-name"
                              className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-xs font-mono text-slate-100 focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-300 mb-1">
                              หัวข้อ Pull Request (ถ้าเว้นว่างจะใช้ Commit Message)
                            </label>
                            <input
                              type="text"
                              value={prTitle}
                              onChange={(e) => setPrTitle(e.target.value)}
                              placeholder={commitMessage || 'หัวข้อ PR'}
                              className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                        </div>
                        <textarea
                          value={prBody}
                          onChange={(e) => setPrBody(e.target.value)}
                          rows={2}
                          placeholder="รายละเอียด Pull Request (ไม่บังคับ)"
                          className="w-full rounded-lg border border-slate-700 bg-[#080E1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none resize-none"
                        />
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={openPrToggle}
                            onChange={(e) => setOpenPrToggle(e.target.checked)}
                            className="rounded border-slate-700 bg-slate-900 text-emerald-500"
                          />
                          <span>เปิด Pull Request เข้าหา `{selectedBranch}` อัตโนมัติหลัง Push</span>
                        </label>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-slate-400">
                        {pushing ? pushStage : `พร้อมส่ง ${selectedPushIds.size} ไฟล์`}
                      </span>
                      <button
                        type="submit"
                        disabled={pushing || selectedPushIds.size === 0}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-40 px-4 py-2 text-xs font-medium text-white transition-colors"
                      >
                        {pushing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : pushStrategy === 'pr' ? (
                          <GitPullRequest className="h-3.5 w-3.5" />
                        ) : (
                          <UploadCloud className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {pushing
                            ? 'กำลังส่งขึ้น GitHub...'
                            : pushStrategy === 'pr'
                            ? 'Push Branch & เปิด PR'
                            : `Commit & Push (${selectedPushIds.size} ไฟล์)`}
                        </span>
                      </button>
                    </div>
                  </div>

                  {pushResult && (
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 space-y-2 text-xs text-emerald-100">
                      <div className="flex items-center gap-2 font-semibold text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          ส่งขึ้น GitHub สำเร็จแล้ว ({pushResult.pushedCount} ไฟล์บน Branch{' '}
                          <code className="font-mono">{pushResult.branch}</code>)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11.5px]">
                        <a
                          href={pushResult.commitUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-300 underline hover:text-sky-200"
                        >
                          <GitCommitHorizontal className="h-3.5 w-3.5" />
                          <span>ดู Commit ({pushResult.commitSha.slice(0, 7)})</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        {pushResult.prUrl && (
                          <a
                            href={pushResult.prUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-300 underline hover:text-emerald-200 font-medium"
                          >
                            <GitPullRequest className="h-3.5 w-3.5" />
                            <span>เปิดดู Pull Request #{pushResult.prNumber}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </form>
              )}

              {/* TAB 4: CI / ACTIONS */}
              {activeTab === 'actions' && selectedRepo && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium text-slate-200">
                        GitHub Actions ล่าสุด ({selectedRepo.full_name} · {selectedBranch})
                      </p>
                      <p className="text-[11px] text-slate-400">
                        เช็กผลการ Build / Test บน GitHub แล้วกดส่ง Error ให้ทีม AI ช่วยแก้ได้ทันที
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadWorkflowRuns()}
                      disabled={loadingRuns}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0F172A] px-3 py-1.5 text-xs text-slate-300 hover:text-white"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loadingRuns ? 'animate-spin' : ''}`} />
                      <span>รีเฟรช</span>
                    </button>
                  </div>

                  {loadingRuns ? (
                    <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                      <span>กำลังโหลดผล GitHub Actions...</span>
                    </div>
                  ) : workflowRuns.length === 0 ? (
                    <div className="rounded-xl border border-slate-800 bg-[#080E1A] p-8 text-center text-xs text-slate-400">
                      ยังไม่มีประวัติ GitHub Actions Workflow ใน Branch นี้
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {workflowRuns.map((run) => {
                        const isSuccess = run.conclusion === 'success';
                        const isFailure =
                          run.conclusion === 'failure' || run.conclusion === 'timed_out';
                        return (
                          <div
                            key={run.id}
                            className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-[#0F172A]/70 p-3"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              {isSuccess ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                              ) : isFailure ? (
                                <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                              ) : (
                                <Clock className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-slate-100 truncate">
                                  {run.display_title || run.name}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400 font-mono">
                                  <span>{run.name}</span>
                                  <span>·</span>
                                  <span>{run.head_sha.slice(0, 7)}</span>
                                  <span>·</span>
                                  <span>{run.conclusion || run.status}</span>
                                  <span>·</span>
                                  <span>{formatRelativeDate(run.created_at)}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <a
                                href={run.html_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-300 hover:text-white"
                              >
                                <span>ดู Log</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                              <button
                                type="button"
                                disabled={sendingRunId === run.id}
                                onClick={() => void handleSendRunToTeam(run)}
                                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                                  isFailure
                                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                                    : 'border border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                                }`}
                              >
                                {sendingRunId === run.id ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Send className="h-3 w-3" />
                                )}
                                <span>ส่งให้ทีม AI ช่วยแก้</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Empty State when not connected yet */}
        {!activeAuth && (
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-[#0F172A] text-sky-400">
              <FolderGit2 className="h-6 w-6" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="text-sm font-semibold text-slate-100">
                เชื่อม GitHub เพื่อทำงานกับ Repository จริง
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                เลือกวิธีเชื่อมต่อด้านบน (แนะนำ <strong className="text-slate-200">Personal Token</strong> สำหรับใช้งานทันทีทุกแพลตฟอร์ม หรือ{' '}
                <strong className="text-slate-200">GitHub OAuth Login</strong> สำหรับปุ่มล็อกอินแบบเซิร์ฟเวอร์) เมื่อเชื่อมต่อแล้วคุณจะสามารถสร้าง Repo, ดึงโค้ดเข้า Workbench, สั่งทีม AI แก้โค้ด, และ Push / เปิด Pull Request ได้ครบจบในที่เดียว
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
