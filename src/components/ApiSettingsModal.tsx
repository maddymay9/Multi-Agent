import React, { useEffect, useState } from 'react';
import {
  X,
  Eye,
  EyeOff,
  RefreshCw,
  Zap,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  Cpu,
  Server,
  Plus,
  Trash2,
  ShieldCheck,
  Layers,
  Globe,
  Brain,
  Terminal,
  DollarSign,
} from 'lucide-react';
import {
  ApiPreset,
  ApiSettings,
  BackendProvider,
  GeminiModelInfo,
  ReasoningEffort,
} from '../types';
import {
  DEFAULT_FALLBACK_MODELS,
  syncBackendModels,
  testBackendConnection,
} from '../services/geminiService';
import { QUICK_PRICING_TEMPLATES } from '../utils/pricing';

interface ApiSettingsModalProps {
  isOpen: boolean;
  settings: ApiSettings;
  serverKeyConfigured: boolean;
  onSave: (next: ApiSettings) => void;
  onClose: () => void;
}

export const ApiSettingsModal: React.FC<ApiSettingsModalProps> = ({
  isOpen,
  settings,
  serverKeyConfigured,
  onSave,
  onClose,
}) => {
  const [presets, setPresets] = useState<ApiPreset[]>(settings.presets || []);
  const [activePresetId, setActivePresetId] = useState<string>(
    settings.activePresetId || settings.presets?.[0]?.id || 'preset-default-main'
  );
  const [fallbackPresetId, setFallbackPresetId] = useState<string>(
    settings.fallbackPresetId || ''
  );
  const [presetName, setPresetName] = useState<string>(
    settings.presets?.find((p) => p.id === settings.activePresetId)?.name || 'ตลับ API หลัก'
  );

  const [provider, setProvider] = useState<BackendProvider>(settings.provider || 'gemini');
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl || '');
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [showKey, setShowKey] = useState(false);
  const [selectedModel, setSelectedModel] = useState(settings.selectedModel);
  const [syncedModels, setSyncedModels] = useState<GeminiModelInfo[]>(
    settings.syncedModels.length > 0 ? settings.syncedModels : DEFAULT_FALLBACK_MODELS
  );
  const [directBrowserStream, setDirectBrowserStream] = useState<boolean>(
    Boolean(settings.directBrowserStream)
  );
  const [reasoningEffort, setReasoningEffort] = useState<ReasoningEffort>(
    settings.reasoningEffort || 'default'
  );
  const [costInputStr, setCostInputStr] = useState<string>(() => {
    const active = settings.presets?.find((p) => p.id === settings.activePresetId);
    return typeof active?.costPer1MInput === 'number' ? String(active.costPer1MInput) : '';
  });
  const [costOutputStr, setCostOutputStr] = useState<string>(() => {
    const active = settings.presets?.find((p) => p.id === settings.activePresetId);
    return typeof active?.costPer1MOutput === 'number' ? String(active.costPer1MOutput) : '';
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    status: 'ok' | 'error';
    latencyMs: number;
    text: string;
  } | null>(
    settings.lastTestStatus
      ? {
          status: settings.lastTestStatus,
          latencyMs: settings.lastTestLatencyMs ?? 0,
          text: settings.lastTestMessage ?? '',
        }
      : null
  );

  useEffect(() => {
    if (isOpen) {
      const list =
        settings.presets && settings.presets.length > 0
          ? settings.presets
          : [
              {
                id: 'preset-default-main',
                name: 'ตลับ API หลัก',
                provider: settings.provider || 'gemini',
                baseUrl: settings.baseUrl || '',
                apiKey: settings.apiKey,
                selectedModel: settings.selectedModel,
                syncedModels:
                  settings.syncedModels.length > 0
                    ? settings.syncedModels
                    : DEFAULT_FALLBACK_MODELS,
              },
            ];
      const activeId =
        settings.activePresetId && list.some((p) => p.id === settings.activePresetId)
          ? settings.activePresetId
          : list[0].id;
      const activeObj = list.find((p) => p.id === activeId) || list[0];

      setPresets(list);
      setActivePresetId(activeId);
      setFallbackPresetId(settings.fallbackPresetId || '');
      setPresetName(activeObj.name);
      setProvider(settings.provider || activeObj.provider || 'gemini');
      setBaseUrl(settings.baseUrl ?? activeObj.baseUrl ?? '');
      setApiKey(settings.apiKey ?? activeObj.apiKey ?? '');
      setSelectedModel(settings.selectedModel || activeObj.selectedModel);
      setSyncedModels(
        settings.syncedModels.length > 0 ? settings.syncedModels : DEFAULT_FALLBACK_MODELS
      );
      setDirectBrowserStream(
        Boolean(settings.directBrowserStream ?? activeObj.directBrowserStream)
      );
      setReasoningEffort(settings.reasoningEffort || activeObj.reasoningEffort || 'default');
      setCostInputStr(
        typeof activeObj.costPer1MInput === 'number' ? String(activeObj.costPer1MInput) : ''
      );
      setCostOutputStr(
        typeof activeObj.costPer1MOutput === 'number' ? String(activeObj.costPer1MOutput) : ''
      );
      setSyncMessage(null);
      setTestResult(
        settings.lastTestStatus
          ? {
              status: settings.lastTestStatus,
              latencyMs: settings.lastTestLatencyMs ?? 0,
              text: settings.lastTestMessage ?? '',
            }
          : null
      );
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const canConnect =
    provider === 'openai-compatible'
      ? baseUrl.trim().length > 0
      : apiKey.trim().length > 0 || serverKeyConfigured || baseUrl.trim().length > 0;

  const parseOptionalPrice = (raw: string): number | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const n = Number(trimmed);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };

  const buildUpdatedPresets = (overrides?: Partial<ApiPreset>): ApiPreset[] => {
    const cleanModel =
      (overrides?.selectedModel ?? selectedModel).trim() ||
      syncedModels[0]?.id ||
      'gemini-3.5-flash-lite';
    const updatedItem: ApiPreset = {
      id: activePresetId,
      name: (overrides?.name ?? presetName).trim() || 'API Cartridge',
      provider: overrides?.provider ?? provider,
      baseUrl: (overrides?.baseUrl ?? baseUrl).trim(),
      apiKey: (overrides?.apiKey ?? apiKey).trim(),
      selectedModel: cleanModel,
      syncedModels: overrides?.syncedModels ?? syncedModels,
      directBrowserStream: overrides?.directBrowserStream ?? directBrowserStream,
      reasoningEffort: overrides?.reasoningEffort ?? reasoningEffort,
      costPer1MInput:
        overrides && 'costPer1MInput' in overrides
          ? overrides.costPer1MInput
          : parseOptionalPrice(costInputStr),
      costPer1MOutput:
        overrides && 'costPer1MOutput' in overrides
          ? overrides.costPer1MOutput
          : parseOptionalPrice(costOutputStr),
      lastTestedAt: overrides?.lastTestedAt,
      lastTestStatus: overrides?.lastTestStatus,
      lastTestLatencyMs: overrides?.lastTestLatencyMs,
      lastTestMessage: overrides?.lastTestMessage,
    };

    const exists = presets.some((p) => p.id === activePresetId);
    if (!exists) {
      return [...presets, updatedItem];
    }
    return presets.map((p) => (p.id === activePresetId ? { ...p, ...updatedItem } : p));
  };

  const handleSelectPreset = (preset: ApiPreset) => {
    // Save current edits into previous active preset in local state first
    const saved = buildUpdatedPresets();
    setPresets(saved);
    setActivePresetId(preset.id);
    setPresetName(preset.name);
    setProvider(preset.provider);
    setBaseUrl(preset.baseUrl);
    setApiKey(preset.apiKey);
    setSelectedModel(preset.selectedModel);
    setSyncedModels(
      preset.syncedModels.length > 0 ? preset.syncedModels : DEFAULT_FALLBACK_MODELS
    );
    setDirectBrowserStream(Boolean(preset.directBrowserStream));
    setReasoningEffort(preset.reasoningEffort || 'default');
    setCostInputStr(
      typeof preset.costPer1MInput === 'number' ? String(preset.costPer1MInput) : ''
    );
    setCostOutputStr(
      typeof preset.costPer1MOutput === 'number' ? String(preset.costPer1MOutput) : ''
    );
    setSyncMessage(null);
    setTestResult(
      preset.lastTestStatus
        ? {
            status: preset.lastTestStatus,
            latencyMs: preset.lastTestLatencyMs ?? 0,
            text: preset.lastTestMessage ?? '',
          }
        : null
    );
  };

  const handleAddNewPreset = () => {
    const saved = buildUpdatedPresets();
    const newPreset: ApiPreset = {
      id: `preset-${Date.now()}`,
      name: `ตลับใหม่ #${saved.length + 1}`,
      provider: 'gemini',
      baseUrl: '',
      apiKey: '',
      selectedModel: 'gemini-3.5-flash-lite',
      syncedModels: DEFAULT_FALLBACK_MODELS,
      directBrowserStream: false,
      reasoningEffort: 'default',
    };
    const nextList = [...saved, newPreset];
    setPresets(nextList);
    setActivePresetId(newPreset.id);
    setPresetName(newPreset.name);
    setProvider(newPreset.provider);
    setBaseUrl(newPreset.baseUrl);
    setApiKey(newPreset.apiKey);
    setSelectedModel(newPreset.selectedModel);
    setSyncedModels(newPreset.syncedModels);
    setDirectBrowserStream(false);
    setReasoningEffort('default');
    setCostInputStr('');
    setCostOutputStr('');
    setSyncMessage(null);
    setTestResult(null);
  };

  const handleAddLocalCliBridgePreset = () => {
    const saved = buildUpdatedPresets();
    const cliModels: GeminiModelInfo[] = [
      { id: 'gemini-4-neon', displayName: 'Gemini 4 Neon (Reasoning / Pro)' },
      { id: 'gemini-4-hydrogen', displayName: 'Gemini 4 Hydrogen (Fast Everyday)' },
      { id: 'gemini-4-carbon', displayName: 'Gemini 4 Carbon (Deep / Long Workflow)' },
      { id: 'gemini-4-argon', displayName: 'Gemini 4 Argon' },
      { id: 'gemini-pro-orchestrator', displayName: 'Gemini Pro Orchestrator (Hybrid)' },
      { id: 'gemini-3.8-flash', displayName: 'Gemini 3.8 Flash' },
      { id: 'gemini-3.5-flash', displayName: 'Gemini 3.5 Flash' },
      { id: 'gemini-3.5-flash-lite', displayName: 'Gemini 3.5 Flash Lite' },
      { id: 'gemini-3.1-pro', displayName: 'Gemini 3.1 Pro' },
      { id: 'gemini-3.1-pro-preview', displayName: 'Gemini 3.1 Pro Preview' },
      { id: 'gemini-3-flash-preview', displayName: 'Gemini 3 Flash Preview' },
      { id: 'gemini-2.5-pro', displayName: 'Gemini 2.5 Pro' },
      { id: 'gemini-2.5-flash', displayName: 'Gemini 2.5 Flash' },
      { id: 'gemini-2.5-flash-lite', displayName: 'Gemini 2.5 Flash Lite' },
      { id: 'claude-sonnet-4-5', displayName: 'Claude Sonnet 4.5 (Claude CLI)' },
      { id: 'claude-opus-4-6', displayName: 'Claude Opus 4.6 (Claude CLI)' },
      { id: 'gpt-5', displayName: 'Codex / GPT-5 (Codex CLI)' },
    ];
    const newPreset: ApiPreset = {
      id: `preset-cli-${Date.now()}`,
      name: 'Local CLI Bridge (:8901)',
      provider: 'openai-compatible',
      baseUrl: 'http://127.0.0.1:8901/v1',
      apiKey: 'local-bridge',
      selectedModel: 'gemini-4-neon',
      syncedModels: cliModels,
      directBrowserStream: true,
      reasoningEffort: 'low',
      costPer1MInput: 0,
      costPer1MOutput: 0,
    };
    const nextList = [...saved, newPreset];
    setPresets(nextList);
    setActivePresetId(newPreset.id);
    setPresetName(newPreset.name);
    setProvider(newPreset.provider);
    setBaseUrl(newPreset.baseUrl);
    setApiKey(newPreset.apiKey);
    setSelectedModel(newPreset.selectedModel);
    setSyncedModels(cliModels);
    setDirectBrowserStream(true);
    setReasoningEffort('low');
    setCostInputStr('0');
    setCostOutputStr('0');
    setSyncMessage({
      type: 'ok',
      text: 'สร้างตลับ Local CLI Bridge พร้อมเปิด Direct Browser Stream แล้ว (ดูวิธีรัน Termux ในคู่มือหัวข้อ CLI Bridge)',
    });
    setTestResult(null);
  };

  const handleDeletePreset = (id: string) => {
    if (presets.length <= 1) return;
    const remaining = presets.filter((p) => p.id !== id);
    setPresets(remaining);
    if (fallbackPresetId === id) {
      setFallbackPresetId('');
    }
    if (activePresetId === id) {
      const next = remaining[0];
      setActivePresetId(next.id);
      setPresetName(next.name);
      setProvider(next.provider);
      setBaseUrl(next.baseUrl);
      setApiKey(next.apiKey);
      setSelectedModel(next.selectedModel);
      setSyncedModels(
        next.syncedModels.length > 0 ? next.syncedModels : DEFAULT_FALLBACK_MODELS
      );
      setDirectBrowserStream(Boolean(next.directBrowserStream));
      setReasoningEffort(next.reasoningEffort || 'default');
      setCostInputStr(
        typeof next.costPer1MInput === 'number' ? String(next.costPer1MInput) : ''
      );
      setCostOutputStr(
        typeof next.costPer1MOutput === 'number' ? String(next.costPer1MOutput) : ''
      );
      setTestResult(null);
    }
  };

  const commitSettings = (
    nextPresets: ApiPreset[],
    activeId: string,
    extra?: Partial<ApiSettings>
  ) => {
    const activeObj = nextPresets.find((p) => p.id === activeId) || nextPresets[0];
    onSave({
      ...settings,
      provider: activeObj.provider,
      baseUrl: activeObj.baseUrl,
      apiKey: activeObj.apiKey,
      selectedModel: activeObj.selectedModel,
      syncedModels: activeObj.syncedModels,
      directBrowserStream: Boolean(activeObj.directBrowserStream),
      reasoningEffort: activeObj.reasoningEffort || 'default',
      lastTestedAt: activeObj.lastTestedAt,
      lastTestStatus: activeObj.lastTestStatus,
      lastTestLatencyMs: activeObj.lastTestLatencyMs,
      lastTestMessage: activeObj.lastTestMessage,
      presets: nextPresets,
      activePresetId: activeObj.id,
      fallbackPresetId:
        fallbackPresetId && fallbackPresetId !== activeObj.id ? fallbackPresetId : undefined,
      ...extra,
    });
  };

  const handleSyncModels = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      const models = await syncBackendModels({
        provider,
        baseUrl,
        apiKey,
        directBrowserStream,
      });
      setSyncedModels(models);
      const nextModel = models.some((m) => m.id === selectedModel)
        ? selectedModel
        : models.find((m) => m.id === 'gemini-3.5-flash-lite')?.id ||
          models.find((m) => m.id.includes('flash-lite'))?.id ||
          models.find((m) => m.id.includes('flash'))?.id ||
          models[0].id;
      setSelectedModel(nextModel);
      setSyncMessage({
        type: 'ok',
        text: `ซิงก์สำเร็จ พบ ${models.length} โมเดลพร้อมใช้งาน`,
      });
      const nextPresets = buildUpdatedPresets({
        selectedModel: nextModel,
        syncedModels: models,
      });
      setPresets(nextPresets);
      commitSettings(nextPresets, activePresetId);
    } catch (err) {
      setSyncMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถซิงก์รายชื่อโมเดลได้',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    const res = await testBackendConnection({
      provider,
      baseUrl,
      apiKey,
      modelId: selectedModel,
      directBrowserStream,
    });
    const resultText = res.ok
      ? `เชื่อมต่อสำเร็จ · ตอบกลับ: "${res.replyText || 'OK'}"`
      : `เชื่อมต่อไม่สำเร็จ: ${res.error || 'Unknown error'}`;

    setTestResult({
      status: res.ok ? 'ok' : 'error',
      latencyMs: res.latencyMs,
      text: resultText,
    });

    const nextPresets = buildUpdatedPresets({
      lastTestedAt: Date.now(),
      lastTestStatus: res.ok ? 'ok' : 'error',
      lastTestLatencyMs: res.latencyMs,
      lastTestMessage: resultText,
    });
    setPresets(nextPresets);
    commitSettings(nextPresets, activePresetId);
    setIsTesting(false);
  };

  const handleSaveAndClose = (e: React.FormEvent) => {
    e.preventDefault();
    const nextPresets = buildUpdatedPresets();
    setPresets(nextPresets);
    commitSettings(nextPresets, activePresetId);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-settings-title"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 shrink-0">
          <div>
            <h2 id="api-settings-title" className="text-base font-semibold text-slate-100">
              API Presets & Backend Settings
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              บันทึกและสลับตลับ API ได้หลายชุด พร้อมระบบ Auto-Fallback สำรองอัตโนมัติ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตั้งค่า"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSaveAndClose} className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* API Preset Cartridges Strip */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1120]/80 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Layers className="h-3.5 w-3.5 text-sky-400" />
                <span>ตลับ API ที่บันทึกไว้ (API Cartridges)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleAddLocalCliBridgePreset}
                  title="สร้างตลับสำเร็จรูปสำหรับเชื่อมต่อ Termux / PC Local CLI Bridge (พอร์ต 8901)"
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                >
                  <Terminal className="h-3 w-3" />
                  <span>+ CLI Bridge (:8901)</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddNewPreset}
                  className="inline-flex items-center gap-1 rounded-md border border-sky-500/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-300 hover:bg-sky-500/25 transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  <span>เพิ่มตลับใหม่</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {presets.map((p) => {
                const isActive = p.id === activePresetId;
                const isFallback = p.id === fallbackPresetId;
                return (
                  <div
                    key={p.id}
                    onClick={() => handleSelectPreset(p)}
                    className={`group flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 cursor-pointer transition-colors ${
                      isActive
                        ? 'border-sky-500/60 bg-sky-500/15 text-slate-100'
                        : 'border-slate-800 bg-[#0F172A] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold truncate">{p.name}</span>
                        {isFallback && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-amber-300 shrink-0">
                            Fallback
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                        {p.provider === 'openai-compatible' ? 'OpenAI Proxy' : 'Gemini'} ·{' '}
                        {p.selectedModel}
                      </div>
                    </div>
                    {presets.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePreset(p.id);
                        }}
                        title="ลบตลับนี้"
                        className="rounded p-1 text-slate-500 opacity-70 hover:bg-rose-500/15 hover:text-rose-400 hover:opacity-100 transition-colors shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Preset Name & Auto-Fallback Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-800/80">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">
                  ชื่อตลับที่กำลังแก้ไข
                </label>
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="เช่น Flash Lite ฟรี / OpenRouter Claude"
                  className="w-full rounded-lg border border-slate-700/80 bg-[#0F172A] px-3 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                  <ShieldCheck className="h-3 w-3 text-amber-400" />
                  <span>Auto-Fallback เมื่อหลักล่ม/429</span>
                </label>
                <select
                  value={fallbackPresetId}
                  onChange={(e) => setFallbackPresetId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700/80 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">ปิด Auto-Fallback</option>
                  {presets
                    .filter((p) => p.id !== activePresetId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        สลับไป: {p.name} ({p.selectedModel})
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>

          {/* Backend Provider Mode */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Server className="h-3.5 w-3.5 text-sky-400" />
              <span>ประเภท Backend / Proxy</span>
            </label>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800 bg-[#0B1120] p-1">
              <button
                type="button"
                onClick={() => {
                  setProvider('gemini');
                  setSyncMessage(null);
                }}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  provider === 'gemini'
                    ? 'bg-slate-800 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Gemini API / Proxy
              </button>
              <button
                type="button"
                onClick={() => {
                  setProvider('openai-compatible');
                  setSyncMessage(null);
                }}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors ${
                  provider === 'openai-compatible'
                    ? 'bg-slate-800 text-sky-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                OpenAI-Compatible Proxy
              </button>
            </div>
          </div>

          {/* Custom Base URL / Proxy Endpoint */}
          <div className="space-y-1.5">
            <label
              htmlFor="backend-base-url"
              className="flex items-center justify-between text-xs font-medium text-slate-300"
            >
              <span>
                {provider === 'openai-compatible'
                  ? 'Proxy Base URL (จำเป็น)'
                  : 'Custom Gemini Proxy URL (เว้นว่างเพื่อใช้ Official Google API)'}
              </span>
            </label>
            <input
              id="backend-base-url"
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={
                provider === 'openai-compatible'
                  ? 'https://openrouter.ai/api/v1 หรือ https://your-proxy.com/v1'
                  : 'https://generativelanguage.googleapis.com/v1beta'
              }
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-lg border border-slate-700/90 bg-[#0B1120] px-3.5 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          {/* API Key Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="gemini-api-key"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
              >
                <KeyRound className="h-3.5 w-3.5 text-sky-400" />
                <span>
                  API Key{' '}
                  {provider === 'gemini' && !baseUrl.trim() && serverKeyConfigured
                    ? '(เว้นว่างเพื่อใช้คีย์หลักได้)'
                    : provider === 'openai-compatible'
                    ? '(ไม่บังคับถ้า Proxy ไม่ต้องใช้)'
                    : ''}
                </span>
              </label>
              {provider === 'gemini' && !baseUrl.trim() && serverKeyConfigured && !apiKey.trim() && (
                <span className="text-[11px] text-emerald-400">พร้อมใช้งานอัตโนมัติ</span>
              )}
            </div>
            <div className="relative">
              <input
                id="gemini-api-key"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={
                  provider === 'openai-compatible'
                    ? 'sk-... หรือเว้นว่างหาก Proxy ไม่ต้องใช้คีย์'
                    : serverKeyConfigured && !baseUrl.trim()
                    ? 'เว้นว่างเพื่อใช้คีย์หลัก หรือวางคีย์ส่วนตัว AIzaSy...'
                    : 'AIzaSy...'
                }
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-lg border border-slate-700/90 bg-[#0B1120] pl-3.5 pr-10 py-2.5 text-sm font-mono text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'ซ่อน API Key' : 'แสดง API Key'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-200 transition-colors"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Model Selection & Sync Models */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="gemini-model-select"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-300"
              >
                <Cpu className="h-3.5 w-3.5 text-sky-400" />
                <span>เลือกโมเดล</span>
              </label>
              <button
                type="button"
                onClick={handleSyncModels}
                disabled={isSyncing || !canConnect}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-sky-500/50 hover:text-sky-300 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'กำลังซิงก์...' : 'Sync Models'}</span>
              </button>
            </div>

            <select
              id="gemini-model-select"
              value={syncedModels.some((m) => m.id === selectedModel) ? selectedModel : '__custom__'}
              onChange={(e) => {
                if (e.target.value !== '__custom__') {
                  setSelectedModel(e.target.value);
                }
              }}
              className="w-full rounded-lg border border-slate-700/90 bg-[#0B1120] px-3.5 py-2.5 text-sm font-mono text-slate-100 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            >
              {syncedModels.map((model) => (
                <option key={model.id} value={model.id} className="bg-[#0F172A] text-slate-100">
                  {model.id}
                  {model.displayName && model.displayName !== model.id
                    ? ` — ${model.displayName}`
                    : ''}
                </option>
              ))}
              {!syncedModels.some((m) => m.id === selectedModel) && (
                <option value="__custom__" className="bg-[#0F172A] text-sky-300">
                  กำหนดชื่อโมเดลเอง: {selectedModel || '(พิมพ์ด้านล่าง)'}
                </option>
              )}
            </select>

            <input
              type="text"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              placeholder="หรือพิมพ์ชื่อ Model ID เอง เช่น deepseek/deepseek-r1, claude-3.7-sonnet"
              spellCheck={false}
              className="w-full rounded-lg border border-slate-800 bg-[#0B1120]/80 px-3 py-1.5 text-xs font-mono text-slate-300 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />

            {syncMessage && (
              <div
                className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                  syncMessage.type === 'ok'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                }`}
              >
                {syncMessage.type === 'ok' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                )}
                <span>{syncMessage.text}</span>
              </div>
            )}
          </div>

          {/* Direct Browser Stream & Reasoning Effort Controls */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1120]/80 p-3.5 space-y-3">
            <label className="flex items-start justify-between gap-3 cursor-pointer">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                  <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>Direct Browser Stream (ทะลุเพดาน Timeout 60 วิ + ต่อ Termux/Localhost)</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                  ให้เบราว์เซอร์ยิงตรงไปที่ Proxy / Gemini / <span className="font-mono text-slate-300">127.0.0.1:8901</span> โดยไม่ผ่าน Serverless 60 วิ (ถ้า Proxy ติด CORS จะสลับกลับผ่าน Server ให้อัตโนมัติ)
                </p>
              </div>
              <input
                type="checkbox"
                checked={directBrowserStream}
                onChange={(e) => setDirectBrowserStream(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-900 text-emerald-500 shrink-0"
              />
            </label>

            <div className="pt-2.5 border-t border-slate-800/80 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Brain className="h-3.5 w-3.5 text-violet-400" />
                  <span>ระดับการคิด (Reasoning / Thinking Effort)</span>
                </span>
                <span className="text-[10.5px] text-slate-400">
                  ลดระดับลงเพื่อลดเวลารอคำแรก (TTFT)
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1 rounded-lg border border-slate-800 bg-[#0F172A] p-1">
                {(
                  [
                    { id: 'default', label: 'ค่าเริ่มต้น' },
                    { id: 'off', label: 'ปิด (ไวสุด)' },
                    { id: 'low', label: 'ต่ำ' },
                    { id: 'medium', label: 'กลาง' },
                    { id: 'high', label: 'สูง' },
                  ] as Array<{ id: ReasoningEffort; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setReasoningEffort(opt.id)}
                    className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors ${
                      reasoningEffort === opt.id
                        ? 'bg-violet-500/25 text-violet-200 border border-violet-500/45'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Cost per 1M Tokens */}
            <div className="pt-2.5 border-t border-slate-800/80 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <DollarSign className="h-3.5 w-3.5 text-emerald-400" />
                  <span>ตั้งราคาต่อ 1M Tokens สำหรับตลับนี้ (USD)</span>
                </span>
                <span className="text-[10.5px] text-slate-400">
                  เว้นว่าง = คำนวณตามเรตมาตรฐาน · ใส่ 0 = ฟรี / CLI
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] text-slate-400 mb-1">
                    Input / 1M tok ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={costInputStr}
                    onChange={(e) => setCostInputStr(e.target.value)}
                    placeholder="อัตโนมัติ เช่น 0.15"
                    className="w-full rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] text-slate-400 mb-1">
                    Output / 1M tok ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={costOutputStr}
                    onChange={(e) => setCostOutputStr(e.target.value)}
                    placeholder="อัตโนมัติ เช่น 0.60"
                    className="w-full rounded-lg border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs font-mono tabular-nums text-slate-200 placeholder:text-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {QUICK_PRICING_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setCostInputStr(String(tpl.inputPer1M));
                      setCostOutputStr(String(tpl.outputPer1M));
                    }}
                    className="rounded-md border border-slate-800 bg-[#0F172A] px-2 py-0.5 text-[10.5px] text-slate-300 hover:border-emerald-500/40 hover:text-emerald-200 transition-colors whitespace-nowrap"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Test Connection */}
          <div className="rounded-lg border border-slate-800 bg-[#0B1120]/70 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-200">ทดสอบการเชื่อมต่อตลับนี้</div>
                <div className="text-[11px] text-slate-400">
                  ส่ง prompt สั้นๆ ("Reply with OK") เพื่อตรวจเช็คความเร็วและความพร้อมใช้งาน
                </div>
              </div>
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={isTesting || !canConnect}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/25 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                {isTesting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                <span>{isTesting ? 'กำลังทดสอบ...' : 'Test Connection'}</span>
              </button>
            </div>

            {testResult && (
              <div
                className={`flex items-start justify-between gap-2.5 rounded-md border px-3 py-2 text-xs overflow-hidden ${
                  testResult.status === 'ok'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                }`}
              >
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  {testResult.status === 'ok' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  )}
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere] leading-relaxed">
                    {testResult.text}
                  </span>
                </div>
                {testResult.latencyMs > 0 && (
                  <span className="font-mono tabular-nums text-[11px] whitespace-nowrap shrink-0 opacity-90">
                    {testResult.latencyMs} ms
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
            >
              บันทึก & ใช้งานตลับนี้
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
