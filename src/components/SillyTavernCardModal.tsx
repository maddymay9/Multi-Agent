import React, { useMemo, useRef, useState } from 'react';
import {
  X,
  IdCard,
  Upload,
  Download,
  Image as ImageIcon,
  Plus,
  Trash2,
  FileJson,
  BookOpen,
  MessageSquare,
  Sliders,
  Save,
  Gamepad2,
  CheckCircle2,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import { ProjectFile } from '../types';
import {
  createEmptySillyTavernCard,
  embedCardIntoPngBlob,
  extractCardFromPngBuffer,
  LorebookEntryV2,
  normalizeToSillyTavernCardV2,
  SillyTavernCardV2,
  slugifyCardFilename,
} from '../utils/sillyTavernCard';
import { estimateTextTokens } from '../utils/tokens';

interface SillyTavernCardModalProps {
  isOpen: boolean;
  workbenchFiles: ProjectFile[];
  onSaveCardToWorkbench: (filename: string, jsonContent: string) => void;
  onSendCardToTeam?: (prompt: string) => void;
  onOpenPlaytest?: () => void;
  onClose: () => void;
}

type CardEditorTab = 'identity' | 'dialogue' | 'prompts' | 'lorebook';

export const SillyTavernCardModal: React.FC<SillyTavernCardModalProps> = ({
  isOpen,
  workbenchFiles,
  onSaveCardToWorkbench,
  onSendCardToTeam,
  onOpenPlaytest,
  onClose,
}) => {
  const [card, setCard] = useState<SillyTavernCardV2>(() => createEmptySillyTavernCard());
  const [coverDataUrl, setCoverDataUrl] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<CardEditorTab>('identity');
  const [tagsDraft, setTagsDraft] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [isExportingPng, setIsExportingPng] = useState(false);

  const importCardInputRef = useRef<HTMLInputElement>(null);
  const coverImageInputRef = useRef<HTMLInputElement>(null);

  const jsonFiles = useMemo(
    () => workbenchFiles.filter((f) => f.filename.toLowerCase().endsWith('.json')),
    [workbenchFiles]
  );

  const tokenStats = useMemo(() => {
    const d = card.data;
    const coreTokens =
      estimateTextTokens(d.name) +
      estimateTextTokens(d.description) +
      estimateTextTokens(d.personality) +
      estimateTextTokens(d.scenario) +
      estimateTextTokens(d.mes_example);
    const greetingTokens =
      estimateTextTokens(d.first_mes) +
      d.alternate_greetings.reduce((sum, g) => sum + estimateTextTokens(g), 0);
    const loreEntries = d.character_book?.entries || [];
    const loreTokens = loreEntries
      .filter((e) => e.enabled)
      .reduce((sum, e) => sum + estimateTextTokens(e.content), 0);
    return {
      coreTokens,
      greetingTokens,
      loreTokens,
      total: coreTokens + greetingTokens + loreTokens,
      enabledLoreCount: loreEntries.filter((e) => e.enabled).length,
    };
  }, [card]);

  if (!isOpen) return null;

  const updateData = (patch: Partial<SillyTavernCardV2['data']>) => {
    setCard((prev) => ({
      ...prev,
      data: { ...prev.data, ...patch },
    }));
  };

  const handleImportCardFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusMsg(null);
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.png')) {
      try {
        const buffer = await file.arrayBuffer();
        const extracted = extractCardFromPngBuffer(buffer);
        if (!extracted) {
          setStatusMsg({
            type: 'error',
            text: 'ไม่พบข้อมูลการ์ด SillyTavern (chara chunk) ในไฟล์ PNG นี้ — นำเข้าเฉพาะรูปปกแทนแล้ว',
          });
        } else {
          setCard(extracted.card);
          setTagsDraft(extracted.card.data.tags.join(', '));
          setStatusMsg({
            type: 'ok',
            text: `โหลดการ์ด "${extracted.card.data.name}" จาก PNG (${extracted.rawChunkKey}) สำเร็จ!`,
          });
        }
        // Always load PNG visual as cover portrait
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') setCoverDataUrl(reader.result);
        };
        reader.readAsDataURL(file);
      } catch (err) {
        setStatusMsg({
          type: 'error',
          text: err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ PNG ได้',
        });
      }
      return;
    }

    if (lower.endsWith('.json')) {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const normalized = normalizeToSillyTavernCardV2(parsed);
        setCard(normalized);
        setTagsDraft(normalized.data.tags.join(', '));
        setStatusMsg({
          type: 'ok',
          text: `นำเข้าการ์ด JSON "${normalized.data.name}" สำเร็จ!`,
        });
      } catch {
        setStatusMsg({ type: 'error', text: 'ไฟล์ JSON ไม่ถูกต้องหรืออ่านไม่สำเร็จ' });
      }
    }
  };

  const handleUploadCoverImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverDataUrl(reader.result);
        setStatusMsg({ type: 'ok', text: 'อัปเดตรูปปกการ์ดแล้ว (พร้อมฝังข้อมูลเมื่อส่งออก PNG)' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLoadFromWorkbenchFile = (fileId: string) => {
    const found = jsonFiles.find((f) => f.id === fileId);
    if (!found) return;
    try {
      const parsed = JSON.parse(found.content);
      const normalized = normalizeToSillyTavernCardV2(parsed);
      setCard(normalized);
      setTagsDraft(normalized.data.tags.join(', '));
      setStatusMsg({
        type: 'ok',
        text: `ดึงการ์ดจากไฟล์ ${found.filename} เข้ามาแก้ไขเรียบร้อย`,
      });
    } catch {
      setStatusMsg({
        type: 'error',
        text: `ไฟล์ ${found.filename} ไม่ใช่ JSON ที่สมบูรณ์`,
      });
    }
  };

  const handleExportPng = async () => {
    setIsExportingPng(true);
    setStatusMsg(null);
    try {
      const blob = await embedCardIntoPngBlob(coverDataUrl, card);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slugifyCardFilename(card.data.name)}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMsg({
        type: 'ok',
        text: `ส่งออก ${slugifyCardFilename(card.data.name)}.png (ฝัง chara V2 chunk จริง) พร้อมลากเข้า SillyTavern!`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'ไม่สามารถสร้างไฟล์ PNG ได้',
      });
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleExportJson = () => {
    const json = JSON.stringify(card, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyCardFilename(card.data.name)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg({ type: 'ok', text: 'ดาวน์โหลดไฟล์ JSON (V2 Spec) เรียบร้อยแล้ว' });
  };

  const handleSaveToWorkbench = () => {
    const filename = `${slugifyCardFilename(card.data.name)}-card.json`;
    onSaveCardToWorkbench(filename, JSON.stringify(card, null, 2));
    setStatusMsg({
      type: 'ok',
      text: `บันทึกเป็น ${filename} ลง Workbench แล้ว (ทีม AI และ Playtest อ่านได้ทันที)`,
    });
  };

  const loreEntries = card.data.character_book?.entries || [];

  const updateLoreEntries = (nextEntries: LorebookEntryV2[]) => {
    updateData({
      character_book: {
        name: card.data.character_book?.name || `${card.data.name} Lorebook`,
        entries: nextEntries,
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="SillyTavern Character Card Visual Studio"
    >
      <div className="flex h-[94dvh] sm:h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl sm:rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-amber-500/15 text-amber-300 shrink-0">
              <IdCard className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                SillyTavern Card Studio (V2 · PNG)
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums truncate">
                <span className="truncate">{card.data.name || 'ยังไม่ตั้งชื่อ'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-amber-300">~{tokenStats.total} tok</span>
                <span aria-hidden="true">·</span>
                <span>{tokenStats.enabledLoreCount} Lorebook</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={importCardInputRef}
              type="file"
              accept=".png,.json"
              onChange={handleImportCardFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importCardInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 min-h-[36px] text-xs font-medium text-slate-200 hover:border-sky-500/40 hover:text-sky-200 transition-colors whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span className="hidden sm:inline">นำเข้า PNG / JSON</span>
              <span className="sm:hidden">นำเข้า</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง Card Studio"
              className="rounded-lg p-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Status Banner */}
        {statusMsg && (
          <div
            className={`flex items-center justify-between gap-2 px-4 py-2 text-xs border-b shrink-0 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-200'
                : 'bg-rose-500/10 border-rose-500/25 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {statusMsg.type === 'ok' ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">{statusMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusMsg(null)}
              className="text-slate-400 hover:text-slate-200 px-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Body Split: Left Portrait Preview & Actions | Right Structured V2 Editor */}
        <div className="flex flex-1 min-h-0 flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          {/* Left Column: Portrait Card Preview & Quick Import/Export */}
          <aside className="lg:w-72 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#0B1120]/80 p-4 space-y-4 lg:overflow-y-auto shrink-0">
            <input
              ref={coverImageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadCoverImage}
              className="hidden"
            />

            {/* Visual Character Portrait Preview */}
            <div className="relative mx-auto w-44 sm:w-52 lg:w-full aspect-[2/3] rounded-xl border border-slate-700/90 bg-[#162033] overflow-hidden flex flex-col items-center justify-center text-center">
              {coverDataUrl ? (
                <img
                  src={coverDataUrl}
                  alt={card.data.name || 'Character Cover'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="p-5 flex flex-col items-center justify-center gap-2.5 text-slate-400">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-amber-500/40 bg-amber-500/10 text-2xl font-semibold text-amber-300">
                    {(card.data.name.trim() || 'C').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="text-xs font-medium text-slate-200 truncate max-w-[160px]">
                    {card.data.name || 'ตัวละครใหม่'}
                  </div>
                  <p className="text-[10.5px] text-slate-500 leading-relaxed">
                    ยังไม่อัปโหลดภาพปก (ถ้าส่งออก PNG ระบบจะสร้างภาพการ์ดให้โดยอัตโนมัติ)
                  </p>
                </div>
              )}

              {/* Bottom Scrim Nameplate */}
              {coverDataUrl && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 py-2.5 text-left">
                  <div className="text-xs font-semibold text-white truncate">
                    {card.data.name || 'ตัวละครใหม่'}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate">
                    v{card.data.character_version || '1.0'}
                    {card.data.creator ? ` · โดย ${card.data.creator}` : ''}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => coverImageInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-200 hover:border-amber-500/45 hover:text-amber-200 transition-colors"
            >
              <ImageIcon className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>{coverDataUrl ? 'เปลี่ยนรูปปกการ์ด' : 'อัปโหลดรูปปกการ์ด'}</span>
            </button>

            {/* Pull from existing Workbench JSON */}
            {jsonFiles.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                <label
                  htmlFor="st-wb-json-select"
                  className="text-[11px] font-medium text-slate-400"
                >
                  ดึงจากไฟล์ JSON ใน Workbench
                </label>
                <select
                  id="st-wb-json-select"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      handleLoadFromWorkbenchFile(e.target.value);
                      e.target.value = '';
                    }
                  }}
                  className="w-full rounded-lg border border-slate-700/80 bg-[#0F172A] px-2.5 py-2 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                >
                  <option value="">-- เลือกไฟล์ .json --</option>
                  {jsonFiles.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.filename}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Token Breakdown */}
            <div className="rounded-lg border border-slate-800 bg-[#0F172A]/80 p-3 space-y-1.5 text-[11px] tabular-nums">
              <div className="font-medium text-slate-300">ประมาณการ Token</div>
              <div className="flex justify-between text-slate-400">
                <span>Core Persona</span>
                <span className="font-mono text-slate-200">{tokenStats.coreTokens}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Greetings ({1 + card.data.alternate_greetings.length})</span>
                <span className="font-mono text-slate-200">{tokenStats.greetingTokens}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Lorebook ({tokenStats.enabledLoreCount})</span>
                <span className="font-mono text-slate-200">{tokenStats.loreTokens}</span>
              </div>
              <div className="flex justify-between pt-1.5 border-t border-slate-800 font-semibold text-amber-300">
                <span>รวมทั้งหมด</span>
                <span className="font-mono">{tokenStats.total} tok</span>
              </div>
            </div>
          </aside>

          {/* Right Column: Tabs + Structured Form */}
          <div className="flex-1 flex flex-col min-h-0">
            {/* Section Tabs */}
            <div className="flex items-center gap-1 border-b border-slate-800 bg-[#0D1424] px-4 py-2 overflow-x-auto shrink-0">
              {(
                [
                  { id: 'identity', label: 'ข้อมูลหลัก & บุคลิก', icon: IdCard },
                  { id: 'dialogue', label: `บทเปิด (${1 + card.data.alternate_greetings.length})`, icon: MessageSquare },
                  { id: 'prompts', label: 'System & Notes', icon: Sliders },
                  { id: 'lorebook', label: `Lorebook (${loreEntries.length})`, icon: BookOpen },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 min-h-[36px] text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-sky-500/15 text-sky-200 border border-sky-500/35'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Fields */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {activeTab === 'identity' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-xs font-medium text-slate-300">ชื่อตัวละคร (Name)</label>
                      <input
                        type="text"
                        value={card.data.name}
                        onChange={(e) => updateData({ name: e.target.value })}
                        placeholder="เช่น Aria Vance"
                        className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-slate-300">เวอร์ชัน (Version)</label>
                      <input
                        type="text"
                        value={card.data.character_version}
                        onChange={(e) => updateData({ character_version: e.target.value })}
                        placeholder="1.0"
                        className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs font-mono text-slate-100 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-slate-300">ผู้สร้าง (Creator)</label>
                      <input
                        type="text"
                        value={card.data.creator}
                        onChange={(e) => updateData({ creator: e.target.value })}
                        placeholder="ชื่อผู้สร้างการ์ด"
                        className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-slate-300">
                        แท็ก (คั่นด้วยจุลภาค ,)
                      </label>
                      <input
                        type="text"
                        value={tagsDraft}
                        onChange={(e) => {
                          setTagsDraft(e.target.value);
                          updateData({
                            tags: e.target.value
                              .split(',')
                              .map((t) => t.trim())
                              .filter(Boolean),
                          });
                        }}
                        placeholder="Fantasy, RPG, Mystery"
                        className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-medium text-slate-300">รายละเอียดตัวละคร (Description)</label>
                      <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">
                        ~{estimateTextTokens(card.data.description)} tok
                      </span>
                    </div>
                    <textarea
                      rows={6}
                      value={card.data.description}
                      onChange={(e) => updateData({ description: e.target.value })}
                      placeholder="รูปลักษณ์ ปูมหลัง แรงจูงใจ ความสัมพันธ์ สไตล์การพูด..."
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-300">บุคลิกย่อ (Personality)</label>
                    <textarea
                      rows={3}
                      value={card.data.personality}
                      onChange={(e) => updateData({ personality: e.target.value })}
                      placeholder="นิสัยเด่น สิ่งที่ชอบ/ไม่ชอบ วิธีรับมือความกดดัน..."
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-300">สถานการณ์เริ่มต้น (Scenario)</label>
                    <textarea
                      rows={3}
                      value={card.data.scenario}
                      onChange={(e) => updateData({ scenario: e.target.value })}
                      placeholder="ฉากหลัง สถานที่ และเหตุการณ์ก่อนเริ่มบทสนทนา..."
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                    />
                  </div>
                </>
              )}

              {activeTab === 'dialogue' && (
                <>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <label className="font-medium text-slate-300">ข้อความเปิดเรื่องหลัก (First Message)</label>
                      <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">
                        ~{estimateTextTokens(card.data.first_mes)} tok
                      </span>
                    </div>
                    <textarea
                      rows={6}
                      value={card.data.first_mes}
                      onChange={(e) => updateData({ first_mes: e.target.value })}
                      placeholder="ใช้ {{char}} และ {{user}} ได้ตามมาตรฐาน SillyTavern..."
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                    />
                  </div>

                  {/* Alternate Greetings */}
                  <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-slate-200">
                          ข้อความเปิดสำรอง (Alternate Greetings)
                        </div>
                        <div className="text-[11px] text-slate-400">
                          รองรับการ Swipe เลือกฉากเปิดหลายแบบใน SillyTavern
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateData({
                            alternate_greetings: [...card.data.alternate_greetings, ''],
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>เพิ่มฉากเปิด</span>
                      </button>
                    </div>

                    {card.data.alternate_greetings.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
                        ยังไม่มี Alternate Greeting — กด "+ เพิ่มฉากเปิด" เพื่อสร้างตัวเลือกฉากเริ่มต้น
                      </div>
                    ) : (
                      card.data.alternate_greetings.map((greeting, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-slate-800 bg-[#0B1120] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span className="font-medium text-slate-300">
                              Alternate Greeting #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateData({
                                  alternate_greetings: card.data.alternate_greetings.filter(
                                    (_, i) => i !== idx
                                  ),
                                })
                              }
                              className="text-slate-500 hover:text-rose-400 p-1"
                              aria-label={`ลบ Alternate Greeting ${idx + 1}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <textarea
                            rows={4}
                            value={greeting}
                            onChange={(e) => {
                              const next = [...card.data.alternate_greetings];
                              next[idx] = e.target.value;
                              updateData({ alternate_greetings: next });
                            }}
                            placeholder="เขียนฉากเปิดทางเลือก..."
                            className="w-full rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                          />
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-1 pt-2 border-t border-slate-800/80">
                    <label className="text-xs font-medium text-slate-300">
                      ตัวอย่างบทสนทนา (Dialogue Examples / mes_example)
                    </label>
                    <textarea
                      rows={5}
                      value={card.data.mes_example}
                      onChange={(e) => updateData({ mes_example: e.target.value })}
                      placeholder="<START>\n{{user}}: ...\n{{char}}: ..."
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 font-mono text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                    />
                  </div>
                </>
              )}

              {activeTab === 'prompts' && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-300">
                      System Prompt Override
                    </label>
                    <textarea
                      rows={5}
                      value={card.data.system_prompt}
                      onChange={(e) => updateData({ system_prompt: e.target.value })}
                      placeholder="คำสั่งระบบเฉพาะของการ์ดนี้ (เว้นว่างเพื่อใช้ค่าหลักของ SillyTavern)"
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-300">
                      Post-History Instructions (Jailbreak / Author's Note ท้ายแชท)
                    </label>
                    <textarea
                      rows={4}
                      value={card.data.post_history_instructions}
                      onChange={(e) => updateData({ post_history_instructions: e.target.value })}
                      placeholder="กฎเหล็กหรือรูปแบบการตอบที่แนบท้ายประวัติแชทเสมอ..."
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-300">
                      บันทึกผู้สร้าง (Creator Notes — ไม่กิน Token ตอนเล่น)
                    </label>
                    <textarea
                      rows={4}
                      value={card.data.creator_notes}
                      onChange={(e) => updateData({ creator_notes: e.target.value })}
                      placeholder="คำแนะนำการตั้งค่า Preset, Regex ที่แนะนำ หรือวิธีเล่น..."
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0B1120] px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                    />
                  </div>
                </>
              )}

              {activeTab === 'lorebook' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-200">
                        Embedded Lorebook (Character Book)
                      </div>
                      <div className="text-[11px] text-slate-400">
                        ฝังข้อมูลโลก สถานที่ หรือกลไกเกมที่จะเด้งเมื่อพิมพ์คีย์เวิร์ดตรงกัน
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateLoreEntries([
                          ...loreEntries,
                          {
                            id: Date.now(),
                            keys: ['คีย์เวิร์ด'],
                            content: '',
                            comment: `Entry #${loreEntries.length + 1}`,
                            enabled: true,
                            insertion_order: 100,
                            position: 'before_char',
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:border-sky-500/40 whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>เพิ่ม Lore Entry</span>
                    </button>
                  </div>

                  {loreEntries.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-800 p-6 text-center text-xs text-slate-500">
                      ยังไม่มี Lorebook Entry ในการ์ดนี้ — กด "+ เพิ่ม Lore Entry" เพื่อเริ่มสร้าง
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {loreEntries.map((entry, idx) => (
                        <div
                          key={entry.id}
                          className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <input
                                type="checkbox"
                                checked={entry.enabled}
                                onChange={(e) => {
                                  const next = [...loreEntries];
                                  next[idx] = { ...entry, enabled: e.target.checked };
                                  updateLoreEntries(next);
                                }}
                                aria-label="เปิดใช้งาน Lore Entry"
                                className="rounded border-slate-600"
                              />
                              <input
                                type="text"
                                value={entry.comment || ''}
                                onChange={(e) => {
                                  const next = [...loreEntries];
                                  next[idx] = { ...entry, comment: e.target.value };
                                  updateLoreEntries(next);
                                }}
                                placeholder="ชื่อหัวข้อ Lore"
                                className="flex-1 min-w-0 bg-transparent text-xs font-semibold text-slate-100 focus:outline-none"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                updateLoreEntries(loreEntries.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-slate-500 hover:text-rose-400"
                              aria-label="ลบ Lore Entry"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={entry.keys.join(', ')}
                              onChange={(e) => {
                                const next = [...loreEntries];
                                next[idx] = {
                                  ...entry,
                                  keys: e.target.value
                                    .split(',')
                                    .map((k) => k.trim())
                                    .filter(Boolean),
                                };
                                updateLoreEntries(next);
                              }}
                              placeholder="คีย์เวิร์ด (คั่นด้วย ,)"
                              className="sm:col-span-2 rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                            />
                            <input
                              type="number"
                              value={entry.insertion_order}
                              onChange={(e) => {
                                const next = [...loreEntries];
                                next[idx] = {
                                  ...entry,
                                  insertion_order: Number(e.target.value) || 100,
                                };
                                updateLoreEntries(next);
                              }}
                              title="ลำดับการแทรก (Order)"
                              className="rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-sky-500 focus:outline-none"
                            />
                          </div>

                          <textarea
                            rows={3}
                            value={entry.content}
                            onChange={(e) => {
                              const next = [...loreEntries];
                              next[idx] = { ...entry, content: e.target.value };
                              updateLoreEntries(next);
                            }}
                            placeholder="เนื้อหา Lore ที่จะแทรกเข้าบริบทเมื่อพบคีย์เวิร์ด..."
                            className="w-full rounded-md border border-slate-800 bg-[#0F172A] px-2.5 py-2 text-xs text-slate-100 focus:border-sky-500 focus:outline-none resize-y"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sticky Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-[#0B1120] px-4 sm:px-5 py-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveToWorkbench}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-200 hover:border-sky-500/45 hover:text-sky-200 transition-colors whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              <span>บันทึกเข้า Workbench</span>
            </button>

            {onSendCardToTeam && (
              <button
                type="button"
                onClick={() => {
                  handleSaveToWorkbench();
                  onSendCardToTeam(
                    `ช่วยตรวจสอบและขัดเกลาการ์ดตัวละคร SillyTavern "${card.data.name}" (${slugifyCardFilename(
                      card.data.name
                    )}-card.json) ใน Workbench — เช็กความลื่นไหลของบทเปิด มิติตัวละคร และจุดที่เสี่ยงหลุดบท (OOC)`
                  );
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-200 hover:border-violet-500/45 hover:text-violet-200 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                <span className="hidden sm:inline">ส่งทีมช่วยเกลา</span>
              </button>
            )}

            {onOpenPlaytest && (
              <button
                type="button"
                onClick={() => {
                  handleSaveToWorkbench();
                  onClose();
                  onOpenPlaytest();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-200 hover:border-emerald-500/45 hover:text-emerald-200 transition-colors whitespace-nowrap"
              >
                <Gamepad2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline">ลอง Playtest</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap"
            >
              <FileJson className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              <span>Export .json</span>
            </button>
            <button
              type="button"
              disabled={isExportingPng}
              onClick={handleExportPng}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>{isExportingPng ? 'กำลังฝัง PNG...' : 'Export .png Card'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
