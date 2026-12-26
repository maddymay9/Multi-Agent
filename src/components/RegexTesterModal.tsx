import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  Regex,
  Copy,
  Check,
  Download,
  Upload,
  Save,
  AlertCircle,
  CheckCircle2,
  FileText,
  Sparkles,
} from 'lucide-react';
import { ProjectFile } from '../types';

interface RegexTesterModalProps {
  isOpen: boolean;
  activeFile?: ProjectFile | null;
  onSaveRegexToWorkbench?: (filename: string, content: string) => void;
  onClose: () => void;
}

interface RegexPreset {
  id: string;
  label: string;
  desc: string;
  pattern: string;
  flags: string;
  replacement: string;
  sample: string;
}

const REGEX_PRESETS: RegexPreset[] = [
  {
    id: 'strip-think',
    label: 'ซ่อน <think>...</think>',
    desc: 'ลบกล่องความคิดโมเดล Reasoning ก่อนแสดงผลใน SillyTavern',
    pattern: '<think>[\\s\\S]*?</think>\\s*',
    flags: 'gi',
    replacement: '',
    sample:
      '<think>\nกำลังวิเคราะห์ความรู้สึกตัวละครและแผนการตอบ...\n</think>\n"ยินดีต้อนรับกลับมานะ ข้านึกว่าเจ้าจะไม่กลับมาเสียแล้ว"',
  },
  {
    id: 'quote-highlight',
    label: 'คลุมบทพูด "..." ด้วย HTML',
    desc: 'ครอบข้อความในเครื่องหมายคำพูดให้เด่นชัดด้วย <span class="dialogue">',
    pattern: '"([^"]+)"',
    flags: 'g',
    replacement: '<span class="dialogue">"$1"</span>',
    sample: 'เธอยิ้มมุมปากแล้วเอ่ยขึ้น "ถ้าเจ้าพร้อมแล้ว เราเริ่มทดสอบแผนนี้กันเลย"',
  },
  {
    id: 'status-block',
    label: 'จับ Status Block [HP/MP]',
    desc: 'แยกค่าสถิติจาก [HP: 80/100 | Mood: Calm] เพื่อจัดสไตล์ใหม่',
    pattern: '\\[HP:\\s*(\\d+/\\d+)\\s*\\|\\s*Mood:\\s*([^\\]]+)\\]',
    flags: 'gi',
    replacement: '<div class="hud">HP $1 · อารมณ์: $2</div>',
    sample: 'ประตูเหล็กค่อยๆ เปิดออกพร้อมเสียงเอี๊ยด\n[HP: 85/100 | Mood: Cautious]',
  },
  {
    id: 'trim-blank-lines',
    label: 'ยุบบรรทัดว่างเกิน 2 บรรทัด',
    desc: 'ทำความสะอาดช่องว่างเกินในบทนิยายหรือ Prompt ยาวๆ',
    pattern: '\\n{3,}',
    flags: 'g',
    replacement: '\\n\\n',
    sample: 'ย่อหน้าแรกของเรื่อง\n\n\n\nย่อหน้าที่สองที่ห่างเกินไป\n\n\nย่อหน้าสุดท้าย',
  },
];

const ALL_FLAGS = [
  { flag: 'g', title: 'Global (จับทุกจุด)' },
  { flag: 'i', title: 'Ignore Case (ไม่สนตัวพิมพ์ใหญ่/เล็ก)' },
  { flag: 'm', title: 'Multiline (^ และ $ รายบรรทัด)' },
  { flag: 's', title: 'DotAll (. จับขึ้นบรรทัดใหม่ด้วย)' },
  { flag: 'u', title: 'Unicode' },
];

function unescapeReplacement(str: string): string {
  return str
    .replace(/\\n/g, '\n')
    .replace(/\\t/g, '\t')
    .replace(/\\r/g, '\r');
}

export const RegexTesterModal: React.FC<RegexTesterModalProps> = ({
  isOpen,
  activeFile,
  onSaveRegexToWorkbench,
  onClose,
}) => {
  const [scriptName, setScriptName] = useState('custom-regex-script');
  const [pattern, setPattern] = useState(REGEX_PRESETS[0].pattern);
  const [flags, setFlags] = useState(REGEX_PRESETS[0].flags);
  const [replacement, setReplacement] = useState(REGEX_PRESETS[0].replacement);
  const [trimStringsRaw, setTrimStringsRaw] = useState('');
  const [unescapeEscapes, setUnescapeEscapes] = useState(true);
  const [sampleText, setSampleText] = useState(REGEX_PRESETS[0].sample);
  const [copiedResult, setCopiedResult] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const importJsonRef = useRef<HTMLInputElement>(null);

  const evalResult = useMemo(() => {
    if (!pattern) {
      return {
        error: null as string | null,
        matches: [] as Array<{ index: number; text: string; groups: string[] }>,
        segments: [{ text: sampleText, isMatch: false, matchIndex: -1 }],
        output: sampleText,
      };
    }

    try {
      const effectiveFlags = flags.includes('g') ? flags : `${flags}g`;
      const scanRegex = new RegExp(pattern, effectiveFlags);
      const replaceRegex = new RegExp(pattern, flags);

      const matches: Array<{ index: number; text: string; groups: string[] }> = [];
      const segments: Array<{ text: string; isMatch: boolean; matchIndex: number }> = [];

      let lastIndex = 0;
      let safety = 0;
      let m: RegExpExecArray | null;

      while ((m = scanRegex.exec(sampleText)) !== null && safety < 500) {
        safety++;
        const start = m.index;
        const matchedStr = m[0];

        if (start > lastIndex) {
          segments.push({
            text: sampleText.slice(lastIndex, start),
            isMatch: false,
            matchIndex: -1,
          });
        }
        segments.push({
          text: matchedStr,
          isMatch: true,
          matchIndex: matches.length,
        });
        matches.push({
          index: start,
          text: matchedStr,
          groups: m.slice(1).map((g) => (g === undefined ? '' : g)),
        });

        lastIndex = start + matchedStr.length;
        if (matchedStr.length === 0) {
          scanRegex.lastIndex++;
        }
        if (!flags.includes('g')) break;
      }

      if (lastIndex < sampleText.length) {
        segments.push({
          text: sampleText.slice(lastIndex),
          isMatch: false,
          matchIndex: -1,
        });
      }

      const resolvedReplacement = unescapeEscapes
        ? unescapeReplacement(replacement)
        : replacement;

      let output = sampleText.replace(replaceRegex, resolvedReplacement);

      // Apply optional SillyTavern trimStrings
      const trims = trimStringsRaw
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      for (const t of trims) {
        output = output.split(t).join('');
      }

      return { error: null, matches, segments, output };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Regex Pattern ไม่ถูกต้อง',
        matches: [],
        segments: [{ text: sampleText, isMatch: false, matchIndex: -1 }],
        output: sampleText,
      };
    }
  }, [pattern, flags, replacement, trimStringsRaw, unescapeEscapes, sampleText]);

  if (!isOpen) return null;

  const toggleFlag = (f: string) => {
    setFlags((prev) => (prev.includes(f) ? prev.replace(f, '') : `${prev}${f}`));
  };

  const buildSillyTavernRegexJson = () => {
    const trims = trimStringsRaw
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    return JSON.stringify(
      {
        id: `st-regex-${Date.now()}`,
        scriptName: scriptName.trim() || 'custom-regex-script',
        findRegex: `/${pattern}/${flags}`,
        replaceString: unescapeEscapes ? unescapeReplacement(replacement) : replacement,
        trimStrings: trims,
        placement: [2],
        disabled: false,
        markdownOnly: false,
        promptOnly: false,
        runOnEdit: true,
        substituteRegex: 0,
        minDepth: null,
        maxDepth: null,
      },
      null,
      2
    );
  };

  const handleImportRegexJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const rawFind = typeof parsed.findRegex === 'string' ? parsed.findRegex : '';
      const slashMatch = rawFind.match(/^\/([\s\S]*)\/([gimsuy]*)$/);
      if (slashMatch) {
        setPattern(slashMatch[1]);
        setFlags(slashMatch[2] || 'g');
      } else if (rawFind) {
        setPattern(rawFind);
      }
      if (typeof parsed.replaceString === 'string') setReplacement(parsed.replaceString);
      if (typeof parsed.scriptName === 'string') setScriptName(parsed.scriptName);
      if (Array.isArray(parsed.trimStrings)) {
        setTrimStringsRaw(parsed.trimStrings.map(String).join('\n'));
      }
      setStatusMsg({ type: 'ok', text: `นำเข้า SillyTavern Regex "${parsed.scriptName || file.name}" แล้ว` });
    } catch {
      setStatusMsg({ type: 'error', text: 'ไฟล์ Regex JSON ไม่ถูกต้อง' });
    }
  };

  const handleExportRegexJson = () => {
    const json = buildSillyTavernRegexJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(scriptName.trim() || 'regex-script').replace(/\s+/g, '-').toLowerCase()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg({ type: 'ok', text: 'ดาวน์โหลด SillyTavern Regex JSON เรียบร้อยแล้ว' });
  };

  const handleSaveToWorkbench = () => {
    if (!onSaveRegexToWorkbench) return;
    const slug = (scriptName.trim() || 'regex-script')
      .replace(/[^a-zA-Z0-9ก-๙_-]+/g, '-')
      .toLowerCase();
    const filename = `regex-${slug}.json`;
    onSaveRegexToWorkbench(filename, buildSillyTavernRegexJson());
    setStatusMsg({ type: 'ok', text: `บันทึก ${filename} ลง Workbench เรียบร้อย` });
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Live Regex Tester"
    >
      <div className="flex h-[94dvh] sm:h-[88dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl sm:rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-300 shrink-0">
              <Regex className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                Live Regex Tester & SillyTavern Script Builder
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums truncate">
                <span>จับคู่ได้ {evalResult.matches.length} จุด</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-emerald-300">/{flags || '-'}/</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={importJsonRef}
              type="file"
              accept=".json"
              onChange={handleImportRegexJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importJsonRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-slate-200 hover:border-sky-500/40 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span className="hidden sm:inline">นำเข้า ST JSON</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิด Regex Tester"
              className="rounded-lg p-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:bg-slate-800 hover:text-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`flex items-center justify-between gap-2 px-4 py-2 text-xs border-b shrink-0 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                : 'bg-rose-500/10 border-rose-500/25 text-rose-200'
            }`}
          >
            <span className="inline-flex items-center gap-2 truncate">
              {statusMsg.type === 'ok' ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              {statusMsg.text}
            </span>
            <button type="button" onClick={() => setStatusMsg(null)} className="px-1">
              ✕
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Quick Presets Row */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <span className="text-[11px] font-medium text-slate-400 shrink-0 inline-flex items-center gap-1 pr-1">
              <Sparkles className="h-3 w-3 text-emerald-400" />
              สูตรลัด:
            </span>
            {REGEX_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                title={p.desc}
                onClick={() => {
                  setScriptName(p.id);
                  setPattern(p.pattern);
                  setFlags(p.flags);
                  setReplacement(p.replacement);
                  setSampleText(p.sample);
                }}
                className="rounded-lg border border-slate-700/80 bg-[#0B1120] px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:border-emerald-500/45 hover:text-emerald-200 transition-colors whitespace-nowrap shrink-0"
              >
                {p.label}
              </button>
            ))}
            {activeFile && (
              <button
                type="button"
                onClick={() => {
                  setSampleText(activeFile.content.slice(0, 12000));
                  setStatusMsg({
                    type: 'ok',
                    text: `ดึงข้อความจากไฟล์ ${activeFile.filename} มาทดสอบแล้ว`,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 hover:bg-sky-500/20 whitespace-nowrap shrink-0"
              >
                <FileText className="h-3 w-3" />
                <span>ดึงจาก {activeFile.filename}</span>
              </button>
            )}
          </div>

          {/* Pattern & Flags Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-6 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-300">Find Regex Pattern</label>
                <div className="flex items-center gap-1">
                  {ALL_FLAGS.map((item) => {
                    const on = flags.includes(item.flag);
                    return (
                      <button
                        key={item.flag}
                        type="button"
                        title={item.title}
                        onClick={() => toggleFlag(item.flag)}
                        className={`h-6 w-6 rounded font-mono text-[11px] font-semibold transition-colors ${
                          on
                            ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/45'
                            : 'bg-[#0B1120] text-slate-500 border border-slate-800 hover:text-slate-300'
                        }`}
                      >
                        {item.flag}
                      </button>
                    );
                  })}
                </div>
              </div>
              <input
                type="text"
                value={pattern}
                onChange={(e) => setPattern(e.target.value)}
                placeholder="ใส่แพตเทิร์น Regex เช่น <think>[\s\S]*?</think>"
                className={`w-full rounded-lg border bg-[#0B1120] px-3 py-2 font-mono text-xs text-slate-100 focus:outline-none ${
                  evalResult.error
                    ? 'border-rose-500/70 focus:border-rose-400'
                    : 'border-slate-700/80 focus:border-emerald-500'
                }`}
              />
              {evalResult.error && (
                <div className="text-[11px] text-rose-300 flex items-center gap-1.5 pt-0.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{evalResult.error}</span>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-slate-300">
                  Replace With (รองรับ $1, $2, $&)
                </label>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={unescapeEscapes}
                    onChange={(e) => setUnescapeEscapes(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  <span>แปลง \n / \t</span>
                </label>
              </div>
              <input
                type="text"
                value={replacement}
                onChange={(e) => setReplacement(e.target.value)}
                placeholder="เว้นว่างเพื่อลบข้อความที่จับคู่ได้"
                className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* 2-Column Live Test Area */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Left: Test Input & Highlighted Matches */}
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">
                  ข้อความตัวอย่าง (Test Input)
                </label>
                <textarea
                  rows={6}
                  value={sampleText}
                  onChange={(e) => setSampleText(e.target.value)}
                  placeholder="วางข้อความจากแชท SillyTavern หรือโค้ดเพื่อทดสอบ..."
                  className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 font-mono text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">ไฮไลต์จุดที่จับคู่ได้</span>
                  <span className="font-mono text-[11px] text-emerald-300 tabular-nums">
                    {evalResult.matches.length} matches
                  </span>
                </div>
                <div className="min-h-[110px] max-h-56 overflow-y-auto rounded-lg border border-slate-800 bg-[#0B1120] p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-slate-300">
                  {evalResult.segments.map((seg, idx) =>
                    seg.isMatch ? (
                      <mark
                        key={idx}
                        className="rounded bg-emerald-500/25 text-emerald-200 px-0.5 border border-emerald-500/40"
                      >
                        {seg.text || '∅'}
                      </mark>
                    ) : (
                      <span key={idx}>{seg.text}</span>
                    )
                  )}
                </div>
              </div>
            </div>

            {/* Right: Live Replacement Output & Capture Groups */}
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">ผลลัพธ์หลัง Replace สด</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(evalResult.output);
                      setCopiedResult(true);
                      window.setTimeout(() => setCopiedResult(false), 1600);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
                  >
                    {copiedResult ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedResult ? 'คัดลอกแล้ว' : 'คัดลอกผลลัพธ์'}</span>
                  </button>
                </div>
                <pre className="min-h-[146px] max-h-56 overflow-y-auto rounded-lg border border-slate-800 bg-[#0B1120] p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-slate-100">
                  {evalResult.output || <span className="text-slate-600">(ว่างเปล่า)</span>}
                </pre>
              </div>

              {/* Capture Groups Inspector */}
              <div className="space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  ตาราง Capture Groups ($1, $2...)
                </span>
                <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-800 bg-[#0B1120] divide-y divide-slate-800/70 text-[11px] font-mono">
                  {evalResult.matches.length === 0 ? (
                    <div className="p-3 text-slate-500 font-sans">
                      ไม่พบจุดที่ตรงกับแพตเทิร์นนี้
                    </div>
                  ) : (
                    evalResult.matches.slice(0, 30).map((m, idx) => (
                      <div key={idx} className="px-3 py-2 space-y-1">
                        <div className="flex items-center justify-between text-slate-400 tabular-nums">
                          <span className="text-emerald-300 font-semibold">Match #{idx + 1}</span>
                          <span>pos {m.index}</span>
                        </div>
                        <div className="text-slate-200 truncate">$&amp;: {m.text}</div>
                        {m.groups.length > 0 && (
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-sky-300">
                            {m.groups.map((g, gIdx) => (
                              <span key={gIdx}>
                                ${gIdx + 1}: {g || '""'}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Optional SillyTavern Script Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">
                ชื่อ Regex Script (สำหรับ Export SillyTavern)
              </label>
              <input
                type="text"
                value={scriptName}
                onChange={(e) => setScriptName(e.target.value)}
                className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">
                Trim Out Strings (ตัดคำทิ้งทีละบรรทัด — Optional)
              </label>
              <input
                type="text"
                value={trimStringsRaw}
                onChange={(e) => setTrimStringsRaw(e.target.value)}
                placeholder="เช่น ข้อความขยะที่ต้องการตัดทิ้งเพิ่ม"
                className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3 shrink-0">
          <div className="text-[11px] text-slate-500">
            รองรับไฟล์ Regex Script มาตรฐาน SillyTavern (.json)
          </div>
          <div className="flex items-center gap-2">
            {onSaveRegexToWorkbench && (
              <button
                type="button"
                onClick={handleSaveToWorkbench}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-200 hover:border-sky-500/45 hover:text-sky-200 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <span>บันทึกเข้า Workbench</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportRegexJson}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>Export ST Regex .json</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
