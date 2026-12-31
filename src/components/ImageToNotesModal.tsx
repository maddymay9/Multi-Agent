import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ScanText,
  Sparkles,
  Check,
  AlertTriangle,
  FileText,
  Loader2,
  EyeOff,
  RotateCcw,
  StopCircle,
  Copy,
  Image as ImageIcon,
  Wand2,
} from 'lucide-react';
import { ApiPreset, ApiUsageRecord, BackendProvider, ProjectFile, ReasoningEffort } from '../types';
import {
  runVisionImageBatchToNotes,
  VisionNoteStyle,
} from '../services/geminiService';
import { formatFileSize } from '../utils/binaryFileProcessor';
import {
  buildDefaultImageNotesFilename,
  compileLocalOcrMarkdown,
  compileVisionNotesMarkdown,
  detectImageQualityWarning,
  runLocalOcrOnFiles,
} from '../utils/imageOcrEngine';

export type ImageNotesEngineMode = 'local-ocr' | 'vision-ai';

interface ImageToNotesModalProps {
  isOpen: boolean;
  initialMode?: ImageNotesEngineMode;
  triggerReason?: string | null;
  imageFiles: ProjectFile[];
  activeContextIds?: string[] | null;
  apiConfig: {
    provider: BackendProvider;
    baseUrl: string;
    apiKey: string;
    model: string;
    presetName: string;
    fallbackPreset?: ApiPreset;
    directBrowserStream?: boolean;
    reasoningEffort?: ReasoningEffort;
  };
  sessionId?: string;
  teamId?: string;
  canRetryLastPrompt?: boolean;
  onUsageRecord?: (record: ApiUsageRecord) => void;
  onSaveNoteFile: (payload: {
    filename: string;
    content: string;
    hideSourceImageIds: string[];
    retryAfterSave?: boolean;
  }) => void;
  onClose: () => void;
}

export const ImageToNotesModal: React.FC<ImageToNotesModalProps> = ({
  isOpen,
  initialMode = 'vision-ai',
  triggerReason,
  imageFiles,
  activeContextIds,
  apiConfig,
  sessionId,
  teamId,
  canRetryLastPrompt = false,
  onUsageRecord,
  onSaveNoteFile,
  onClose,
}) => {
  const [engineMode, setEngineMode] = useState<ImageNotesEngineMode>(initialMode);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [outputFilename, setOutputFilename] = useState('');
  const [hideSourceImages, setHideSourceImages] = useState(true);
  const [retryAfterSave, setRetryAfterSave] = useState(false);

  // Engine options
  const [ocrLanguages, setOcrLanguages] = useState<'tha+eng' | 'eng'>('tha+eng');
  const [visionStyle, setVisionStyle] = useState<VisionNoteStyle>('detailed');
  const [visionBatchSize, setVisionBatchSize] = useState<number>(3);
  const [extraInstruction, setExtraInstruction] = useState('');

  // Execution state
  const [isRunning, setIsRunning] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [progressStage, setProgressStage] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultMarkdown, setResultMarkdown] = useState('');
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const isFileInActiveContext = (id: string) =>
    activeContextIds === null || activeContextIds === undefined
      ? true
      : activeContextIds.includes(id);

  // Reset modal state on open
  useEffect(() => {
    if (!isOpen) return;
    setEngineMode(initialMode);
    setOutputFilename(buildDefaultImageNotesFilename(initialMode));
    const activeImages = imageFiles.filter((f) => isFileInActiveContext(f.id));
    setSelectedIds(
      (activeImages.length > 0 ? activeImages : imageFiles).map((f) => f.id)
    );
    setHideSourceImages(true);
    setRetryAfterSave(Boolean(triggerReason && canRetryLastPrompt));
    setErrorMsg(null);
    setResultMarkdown('');
    setProgressPercent(0);
    setProgressStage('');
    setIsRunning(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialMode, triggerReason]);

  // Clean up any in-flight work if closed
  useEffect(() => {
    if (!isOpen && abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, [isOpen]);

  const selectedFiles = useMemo(
    () => imageFiles.filter((f) => selectedIds.includes(f.id)),
    [imageFiles, selectedIds]
  );

  const suspiciousCount = useMemo(
    () => selectedFiles.filter((f) => Boolean(detectImageQualityWarning(f))).length,
    [selectedFiles]
  );

  if (!isOpen) return null;

  const handleModeSwitch = (nextMode: ImageNotesEngineMode) => {
    if (isRunning) return;
    setEngineMode(nextMode);
    setErrorMsg(null);
    if (!outputFilename || outputFilename.startsWith('notes/ocr-screenshots-') || outputFilename.startsWith('notes/vision-notes-')) {
      setOutputFilename(buildDefaultImageNotesFilename(nextMode));
    }
  };

  const toggleFile = (id: string) => {
    if (isRunning) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setProgressStage('ยกเลิกการทำงานแล้ว');
  };

  const handleRun = async (overrideMode?: ImageNotesEngineMode) => {
    const modeToRun = overrideMode || engineMode;
    if (selectedFiles.length === 0) {
      setErrorMsg('กรุณาเลือกไฟล์ภาพอย่างน้อย 1 ภาพ');
      return;
    }
    if (overrideMode && overrideMode !== engineMode) {
      setEngineMode(overrideMode);
      setOutputFilename(buildDefaultImageNotesFilename(overrideMode));
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRunning(true);
    setErrorMsg(null);
    setResultMarkdown('');
    setProgressPercent(5);
    setProgressStage(
      modeToRun === 'local-ocr'
        ? 'กำลังเตรียมเอนจิน OCR ในเครื่อง...'
        : `กำลังเตรียมส่งภาพชุดแรกให้ ${apiConfig.model}...`
    );

    try {
      if (modeToRun === 'local-ocr') {
        const ocrResults = await runLocalOcrOnFiles({
          files: selectedFiles,
          languages: ocrLanguages,
          signal: controller.signal,
          onProgress: (ev) => {
            setProgressPercent(ev.percent);
            setProgressStage(ev.stage);
          },
        });
        const md = compileLocalOcrMarkdown(ocrResults, selectedFiles);
        setResultMarkdown(md);
        setProgressPercent(100);
        setProgressStage(`สแกน OCR เสร็จสมบูรณ์ (${selectedFiles.length} ภาพ)`);
      } else {
        const batchSize = Math.max(1, Math.min(4, visionBatchSize));
        const chunks: string[] = [];
        const total = selectedFiles.length;
        const totalBatches = Math.ceil(total / batchSize);

        for (let b = 0; b < totalBatches; b += 1) {
          if (controller.signal.aborted) {
            throw new DOMException('ยกเลิกการทำงาน', 'AbortError');
          }
          const start = b * batchSize;
          const batchFiles = selectedFiles.slice(start, start + batchSize);
          const endNum = start + batchFiles.length;
          setProgressPercent(Math.min(95, Math.round((b / totalBatches) * 90 + 6)));
          setProgressStage(
            `กำลังให้ AI Vision อ่านภาพที่ ${start + 1}–${endNum} / ${total} (ชุดที่ ${b + 1}/${totalBatches})...`
          );

          const res = await runVisionImageBatchToNotes({
            provider: apiConfig.provider,
            baseUrl: apiConfig.baseUrl,
            apiKey: apiConfig.apiKey,
            model: apiConfig.model,
            presetName: apiConfig.presetName,
            sessionId,
            teamId,
            fallbackPreset: apiConfig.fallbackPreset,
            directBrowserStream: apiConfig.directBrowserStream,
            reasoningEffort: apiConfig.reasoningEffort,
            files: batchFiles,
            startIndex: start,
            totalCount: total,
            style: visionStyle,
            extraInstruction,
            signal: controller.signal,
            onUsageRecord,
          });
          chunks.push(res.text);
        }

        const md = compileVisionNotesMarkdown(chunks, selectedFiles, apiConfig.model);
        setResultMarkdown(md);
        setProgressPercent(100);
        setProgressStage(`สรุปภาพด้วย AI Vision ครบ ${total} ภาพแล้ว`);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        setProgressStage('ยกเลิกการทำงานแล้ว');
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(msg || 'เกิดข้อผิดพลาดระหว่างประมวลผลภาพ');
      }
    } finally {
      setIsRunning(false);
      abortRef.current = null;
    }
  };

  const handleSave = () => {
    const cleanName = (outputFilename.trim() || buildDefaultImageNotesFilename(engineMode)).replace(
      /^\/+/,
      ''
    );
    const finalFilename = cleanName.toLowerCase().endsWith('.md')
      ? cleanName
      : `${cleanName}.md`;
    onSaveNoteFile({
      filename: finalFilename,
      content: resultMarkdown,
      hideSourceImageIds: hideSourceImages ? selectedFiles.map((f) => f.id) : [],
      retryAfterSave: retryAfterSave && canRetryLastPrompt,
    });
    onClose();
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(resultMarkdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      onClick={() => {
        if (!isRunning) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] bg-[#161b22] border border-gray-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-gray-800 bg-[#0d1117]/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-300 shrink-0">
              {engineMode === 'local-ocr' ? (
                <ScanText className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-gray-100 truncate">
                Image-to-Notes & OCR Studio
              </h2>
              <p className="text-[11px] text-gray-400 truncate">
                แปลงภาพ/สกรีนช็อตทั้งชุดเป็นไฟล์โน้ต .md ครั้งเดียว ใช้อ้างอิงยาวไม่ต้องส่งภาพซ้ำ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (isRunning) handleStop();
              onClose();
            }}
            className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-gray-800 transition-colors shrink-0"
            title="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3.5 custom-scrollbar">
          {/* Context / Fallback reason banner */}
          {triggerReason && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 flex items-start gap-2.5 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="leading-relaxed">{triggerReason}</div>
            </div>
          )}

          {/* Dual-Engine Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isRunning}
              onClick={() => handleModeSwitch('vision-ai')}
              className={`text-left rounded-xl p-3 border transition-all ${
                engineMode === 'vision-ai'
                  ? 'bg-indigo-500/15 border-indigo-400/60 ring-1 ring-indigo-400/30'
                  : 'bg-[#0d1117] border-gray-800 hover:border-gray-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Vision สรุปภาพ (ทีละชุด)
                </span>
                {engineMode === 'vision-ai' && (
                  <span className="w-4 h-4 rounded-full bg-indigo-500 text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-400 leading-snug">
                ใช้โมเดล AI ({apiConfig.model}) อ่านทั้งข้อความ + บริบท/UI ทยอยส่งทีละ 2–4 ภาพเพื่อกันพังแล้วรวมเป็นไฟล์ .md เดียว
              </p>
            </button>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => handleModeSwitch('local-ocr')}
              className={`text-left rounded-xl p-3 border transition-all ${
                engineMode === 'local-ocr'
                  ? 'bg-emerald-500/15 border-emerald-400/60 ring-1 ring-emerald-400/30'
                  : 'bg-[#0d1117] border-gray-800 hover:border-gray-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                  <ScanText className="w-3.5 h-3.5" />
                  สแกน OCR ในเครื่อง (ไทย+อังกฤษ)
                </span>
                {engineMode === 'local-ocr' && (
                  <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>
              <p className="text-[11px] text-gray-400 leading-snug">
                อ่านตัวอักษรตรงบนเบราว์เซอร์ 100% ฟรี ไม่พึ่ง Vision AI ใช้ได้แม้โมเดลไม่รองรับภาพหรือติด Error 400
              </p>
            </button>
          </div>

          {/* Engine-specific settings */}
          {engineMode === 'vision-ai' ? (
            <div className="rounded-xl bg-[#0d1117] border border-gray-800 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2 justify-between">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] text-gray-400">รูปแบบโน้ต:</span>
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => setVisionStyle('detailed')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                      visionStyle === 'detailed'
                        ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
                        : 'bg-gray-900 text-gray-400 border-gray-700/70 hover:text-gray-200'
                    }`}
                  >
                    ถอดข้อความละเอียดครบถ้วน
                  </button>
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() => setVisionStyle('summary')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                      visionStyle === 'summary'
                        ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
                        : 'bg-gray-900 text-gray-400 border-gray-700/70 hover:text-gray-200'
                    }`}
                  >
                    สรุปประเด็นสำคัญ & UI
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-gray-400">ส่งทีละ:</span>
                  {[2, 3, 4].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={isRunning}
                      onClick={() => setVisionBatchSize(n)}
                      className={`px-2 py-0.5 rounded-md text-[11px] border ${
                        visionBatchSize === n
                          ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
                          : 'bg-gray-900 text-gray-400 border-gray-700/70'
                      }`}
                    >
                      {n} รูป
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                disabled={isRunning}
                value={extraInstruction}
                onChange={(e) => setExtraInstruction(e.target.value)}
                placeholder="คำสั่งเน้นเพิ่มเติม (ไม่บังคับ) เช่น เน้นดึงข้อมูลตัวละคร บุคลิก และความสัมพันธ์..."
                className="w-full px-3 py-1.5 rounded-lg bg-[#161b22] border border-gray-700/80 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-indigo-400"
              />
            </div>
          ) : (
            <div className="rounded-xl bg-[#0d1117] border border-gray-800 p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-gray-400">ภาษาที่สแกน:</span>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setOcrLanguages('tha+eng')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                    ocrLanguages === 'tha+eng'
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                      : 'bg-gray-900 text-gray-400 border-gray-700/70'
                  }`}
                >
                  ไทย + อังกฤษ (แนะนำ)
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setOcrLanguages('eng')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border ${
                    ocrLanguages === 'eng'
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                      : 'bg-gray-900 text-gray-400 border-gray-700/70'
                  }`}
                >
                  อังกฤษอย่างเดียว (เร็วขึ้น)
                </button>
              </div>
              <span className="text-[10.5px] text-gray-500">
                ปรับภาพ Dark Mode เป็นพื้นขาวตัวดำอัตโนมัติ
              </span>
            </div>
          )}

          {/* Image File Selection */}
          <div className="rounded-xl bg-[#0d1117] border border-gray-800 overflow-hidden">
            <div className="px-3 py-2 border-b border-gray-800 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-gray-200 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-amber-400" />
                เลือกภาพที่ต้องการแปลง ({selectedFiles.length}/{imageFiles.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedIds(imageFiles.map((f) => f.id))}
                  className="text-[11px] text-indigo-300 hover:text-indigo-200 px-1.5 py-0.5 rounded hover:bg-gray-800"
                >
                  เลือกทั้งหมด
                </button>
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => setSelectedIds([])}
                  className="text-[11px] text-gray-400 hover:text-gray-200 px-1.5 py-0.5 rounded hover:bg-gray-800"
                >
                  ล้าง
                </button>
              </div>
            </div>

            {imageFiles.length === 0 ? (
              <div className="p-5 text-center text-xs text-gray-500">
                ยังไม่มีไฟล์ภาพในห้องแชทนี้ — แนบภาพสกรีนช็อตก่อนแล้วเปิดเครื่องมือนี้ได้ทันที
              </div>
            ) : (
              <div className="max-h-44 overflow-y-auto divide-y divide-gray-800/70 custom-scrollbar">
                {imageFiles.map((file, idx) => {
                  const checked = selectedIds.includes(file.id);
                  const warn = detectImageQualityWarning(file);
                  const sizeBytes =
                    file.binarySize ||
                    (file.binaryDataUrl ? Math.round((file.binaryDataUrl.length * 3) / 4) : 0);
                  return (
                    <label
                      key={file.id}
                      className={`flex items-center gap-2.5 px-3 py-2 cursor-pointer transition-colors ${
                        checked ? 'bg-indigo-500/8' : 'hover:bg-gray-800/40'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isRunning}
                        onChange={() => toggleFile(file.id)}
                        className="rounded border-gray-600 bg-gray-900 text-indigo-500 focus:ring-0"
                      />
                      {file.binaryDataUrl ? (
                        <img
                          src={file.previewThumbnailUrl || file.binaryDataUrl}
                          alt={file.filename}
                          className="w-8 h-8 rounded object-cover border border-gray-700/80 bg-black/50 shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded bg-gray-800 border border-gray-700 flex items-center justify-center shrink-0">
                          <ImageIcon className="w-3.5 h-3.5 text-gray-500" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs text-gray-200 truncate font-medium">
                          {idx + 1}. {file.filename}
                        </div>
                        <div className="text-[10.5px] text-gray-500 flex items-center gap-2 flex-wrap">
                          {file.imageWidth && file.imageHeight ? (
                            <span>
                              {file.imageWidth}×{file.imageHeight}px
                            </span>
                          ) : null}
                          {sizeBytes > 0 && <span>{formatFileSize(sizeBytes)}</span>}
                          {warn && (
                            <span className="text-amber-400 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              {warn}
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {suspiciousCount > 0 && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/8 px-3 py-2 text-[11px] text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>
                พบ {suspiciousCount} ภาพที่มีขนาดเล็กผิดปกติ (อาจเป็นภาพดำจากการอัปโหลดก่อนอัปเดต v3.10.4) — หากสแกนแล้วไม่พบตัวอักษร แนะนำอัปโหลดภาพชุดนั้นซ้ำใหม่ 1 ครั้งครับ
              </span>
            </div>
          )}

          {/* Output file & auto-hide controls */}
          <div className="rounded-xl bg-[#0d1117] border border-gray-800 p-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="text-xs text-gray-400 shrink-0 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-sky-400" />
                ชื่อไฟล์โน้ต (.md):
              </label>
              <input
                type="text"
                disabled={isRunning}
                value={outputFilename}
                onChange={(e) => setOutputFilename(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#161b22] border border-gray-700/80 text-xs font-mono text-gray-200 focus:outline-none focus:border-sky-400"
              />
            </div>

            <label className="flex items-start gap-2 cursor-pointer text-xs text-gray-300">
              <input
                type="checkbox"
                checked={hideSourceImages}
                disabled={isRunning}
                onChange={(e) => setHideSourceImages(e.target.checked)}
                className="mt-0.5 rounded border-gray-600 bg-gray-900 text-emerald-500 focus:ring-0"
              />
              <span className="leading-snug">
                <span className="font-medium text-emerald-300 inline-flex items-center gap-1">
                  <EyeOff className="w-3 h-3" /> ซ่อนไฟล์ภาพต้นฉบับจาก AI Context อัตโนมัติหลังบันทึก
                </span>
                <span className="block text-[11px] text-gray-500">
                  ไฟล์ภาพยังเก็บอยู่ใน Workbench ครบเหมือนเดิม แต่เทิร์นถัดไปทีม AI จะอ่านจากไฟล์ .md นี้แทน (เร็ว ประหยัด และไม่ติด Error 400)
                </span>
              </span>
            </label>

            {canRetryLastPrompt && (
              <label className="flex items-center gap-2 cursor-pointer text-xs text-indigo-300">
                <input
                  type="checkbox"
                  checked={retryAfterSave}
                  disabled={isRunning}
                  onChange={(e) => setRetryAfterSave(e.target.checked)}
                  className="rounded border-gray-600 bg-gray-900 text-indigo-500 focus:ring-0"
                />
                <span className="inline-flex items-center gap-1">
                  <RotateCcw className="w-3 h-3" /> ส่งข้อความล่าสุดให้ทีมตอบใหม่จากไฟล์โน้ตนี้ทันทีหลังบันทึก
                </span>
              </label>
            )}
          </div>

          {/* Progress Bar */}
          {(isRunning || progressPercent > 0) && (
            <div className="rounded-xl bg-[#0d1117] border border-gray-800 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-gray-200 flex items-center gap-2 min-w-0 truncate">
                  {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400 shrink-0" />}
                  <span className="truncate">{progressStage}</span>
                </span>
                <span className="font-mono text-[11px] text-gray-400 shrink-0">
                  {progressPercent}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    engineMode === 'local-ocr' ? 'bg-emerald-500' : 'bg-indigo-500'
                  }`}
                  style={{ width: `${Math.max(2, Math.min(100, progressPercent))}%` }}
                />
              </div>
            </div>
          )}

          {/* Error Box with 1-Click Switch to Local OCR! */}
          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 space-y-2">
              <div className="text-xs text-red-200 break-words leading-relaxed">
                <span className="font-semibold text-red-300">เกิดข้อผิดพลาด: </span>
                {errorMsg}
              </div>
              {engineMode === 'vision-ai' && (
                <button
                  type="button"
                  onClick={() => handleRun('local-ocr')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
                >
                  <ScanText className="w-3.5 h-3.5" />
                  สลับไปสแกน OCR ในเครื่องทันที (ไม่พึ่ง Vision AI)
                </button>
              )}
            </div>
          )}

          {/* Editable Result Preview */}
          {resultMarkdown && (
            <div className="rounded-xl bg-[#0d1117] border border-emerald-500/35 overflow-hidden">
              <div className="px-3 py-2 border-b border-gray-800 flex items-center justify-between gap-2 bg-emerald-500/8">
                <span className="text-xs font-medium text-emerald-300 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  พรีวิวไฟล์โน้ต ({resultMarkdown.length.toLocaleString()} ตัวอักษร — แก้ไขก่อนบันทึกได้)
                </span>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-gray-800 hover:bg-gray-700 text-gray-200"
                >
                  <Copy className="w-3 h-3" />
                  {copied ? 'คัดลอกแล้ว' : 'คัดลอก'}
                </button>
              </div>
              <textarea
                value={resultMarkdown}
                onChange={(e) => setResultMarkdown(e.target.value)}
                rows={10}
                className="w-full p-3 bg-transparent text-xs font-mono text-gray-200 focus:outline-none resize-y custom-scrollbar"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3 border-t border-gray-800 bg-[#0d1117]/90 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (isRunning) handleStop();
              onClose();
            }}
            className="px-3 py-2 rounded-xl text-xs font-medium text-gray-300 hover:text-white bg-gray-800/80 hover:bg-gray-700/80 transition-colors"
          >
            ปิด
          </button>

          <div className="flex items-center gap-2">
            {isRunning ? (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-red-600/90 hover:bg-red-500 text-white transition-colors"
              >
                <StopCircle className="w-3.5 h-3.5" />
                หยุด
              </button>
            ) : (
              <button
                type="button"
                disabled={selectedFiles.length === 0}
                onClick={() => handleRun()}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white transition-colors disabled:opacity-40 ${
                  engineMode === 'local-ocr'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-indigo-600 hover:bg-indigo-500'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                {resultMarkdown
                  ? 'สแกนใหม่อีกครั้ง'
                  : engineMode === 'local-ocr'
                    ? `เริ่มสแกน OCR (${selectedFiles.length} ภาพ)`
                    : `เริ่มให้ AI สรุปภาพ (${selectedFiles.length} ภาพ)`}
              </button>
            )}

            {resultMarkdown && !isRunning && (
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white shadow-lg shadow-sky-900/30 transition-colors"
              >
                <FileText className="w-3.5 h-3.5" />
                {retryAfterSave && canRetryLastPrompt
                  ? 'บันทึก .md & ให้ทีมตอบใหม่'
                  : 'บันทึก .md ลง Workbench'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
