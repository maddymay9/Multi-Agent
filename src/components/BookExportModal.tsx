import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  BookOpen,
  FileText,
  FileCode2,
  Image as ImageIcon,
  Globe,
  ChevronUp,
  ChevronDown,
  Check,
  Search,
  Loader2,
  Download,
  Sparkles,
  ListOrdered,
  FileDown,
} from 'lucide-react';
import { ProjectFile } from '../types';
import { DocumentPaperTheme } from '../utils/artifactExporter';
import {
  BookChapterKind,
  BookExportFormat,
  BookExportProgress,
  classifyBookFile,
  exportCombinedDocxBook,
  exportCombinedHtmlBook,
  exportCombinedMarkdownBook,
  exportCombinedPdfBook,
  extractBookChapterMeta,
} from '../utils/bookExporter';

interface BookExportModalProps {
  isOpen: boolean;
  files: ProjectFile[];
  initialSelectedIds?: string[];
  defaultTitle?: string;
  defaultAuthor?: string;
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{
  id: BookExportFormat;
  label: string;
  ext: string;
  desc: string;
}> = [
  {
    id: 'pdf',
    label: 'PDF Book',
    ext: '.pdf',
    desc: 'รวมเล่ม A4 พร้อมหน้าปก + สารบัญคำนวณเลขหน้าจริง + ภาพ SVG คมชัด',
  },
  {
    id: 'docx',
    label: 'Word Book',
    ext: '.docx',
    desc: 'ไฟล์ Word แท้เปิดได้ใน Google Docs / Word พร้อมสารบัญ แบ่งหน้า และฝังภาพแผนภาพ',
  },
  {
    id: 'html',
    label: 'Interactive E-Book',
    ext: '.html',
    desc: 'เว็บเล่มเดียวจบ มีแถบสารบัญคลิกข้ามบท ภาพ SVG ซูมไม่แตก และสั่งพิมพ์ Vector PDF ได้',
  },
  {
    id: 'md',
    label: 'Markdown Bundle',
    ext: '.md',
    desc: 'รวมทุกไฟล์เป็นเอกสาร Markdown เดียวพร้อมสารบัญและโค้ดครบถ้วน',
  },
];

function kindIcon(kind: BookChapterKind) {
  if (kind === 'svg') return <ImageIcon className="h-3.5 w-3.5 text-amber-400 shrink-0" />;
  if (kind === 'html') return <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0" />;
  if (kind === 'markdown') return <FileText className="h-3.5 w-3.5 text-sky-400 shrink-0" />;
  return <FileCode2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />;
}

export const BookExportModal: React.FC<BookExportModalProps> = ({
  isOpen,
  files,
  initialSelectedIds,
  defaultTitle,
  defaultAuthor,
  onClose,
}) => {
  const [selectedOrder, setSelectedOrder] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [format, setFormat] = useState<BookExportFormat>('pdf');
  const [bookTitle, setBookTitle] = useState('');
  const [bookSubtitle, setBookSubtitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [paperTheme, setPaperTheme] = useState<DocumentPaperTheme>('light');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [includeCover, setIncludeCover] = useState(true);
  const [includeToc, setIncludeToc] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<BookExportProgress | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'ok' | 'error';
    text: string;
  } | null>(null);

  const fileMetaMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof extractBookChapterMeta>>();
    for (const f of files) {
      map.set(f.id, extractBookChapterMeta(f));
    }
    return map;
  }, [files]);

  // Initialize selection & title whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    setStatusMessage(null);
    setProgress(null);
    setSearchQuery('');

    const validIds = new Set(files.map((f) => f.id));
    if (initialSelectedIds && initialSelectedIds.length > 0) {
      const filtered = initialSelectedIds.filter((id) => validIds.has(id));
      if (filtered.length > 0) {
        setSelectedOrder(filtered);
      } else {
        setSelectedOrder(pickDefaultDocsAndVisuals(files));
      }
    } else {
      setSelectedOrder(pickDefaultDocsAndVisuals(files));
    }

    setBookTitle(defaultTitle?.trim() || 'Studio Compiled Dossier');
    setBookAuthor(defaultAuthor?.trim() || 'Multi-Agent AI Studio');
    setBookSubtitle('');
  }, [isOpen, files, initialSelectedIds, defaultTitle, defaultAuthor]);

  const selectedFiles = useMemo(() => {
    const byId = new Map(files.map((f) => [f.id, f]));
    return selectedOrder
      .map((id) => byId.get(id))
      .filter((f): f is ProjectFile => Boolean(f));
  }, [files, selectedOrder]);

  const unselectedFiles = useMemo(() => {
    const selectedSet = new Set(selectedOrder);
    const q = searchQuery.trim().toLowerCase();
    return files.filter((f) => {
      if (selectedSet.has(f.id)) return false;
      if (!q) return true;
      const meta = fileMetaMap.get(f.id);
      return (
        f.filename.toLowerCase().includes(q) ||
        (meta?.displayTitle.toLowerCase().includes(q) ?? false)
      );
    });
  }, [files, selectedOrder, searchQuery, fileMetaMap]);

  if (!isOpen) return null;

  const toggleFile = (id: string) => {
    setSelectedOrder((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const moveSelected = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= selectedOrder.length) return;
    setSelectedOrder((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const selectDocsAndVisuals = () => {
    setSelectedOrder(pickDefaultDocsAndVisuals(files));
  };

  const selectAllFiles = () => {
    setSelectedOrder(files.map((f) => f.id));
  };

  const clearSelection = () => {
    setSelectedOrder([]);
  };

  const totalDiagrams = selectedFiles.reduce(
    (sum, f) => sum + (fileMetaMap.get(f.id)?.diagramCount ?? 0),
    0
  );

  const handleRunExport = async () => {
    if (selectedFiles.length === 0 || isExporting) return;
    setIsExporting(true);
    setStatusMessage(null);
    setProgress({
      current: 0,
      total: selectedFiles.length,
      label: 'กำลังเตรียมรวมไฟล์...',
    });

    try {
      const opts = {
        title: bookTitle.trim() || 'Studio Compiled Dossier',
        subtitle: bookSubtitle.trim() || undefined,
        author: bookAuthor.trim() || 'Multi-Agent AI Studio',
        theme: paperTheme,
        orientation,
        includeCover,
        includeToc,
        projectFiles: files,
        onProgress: (p: BookExportProgress) => setProgress(p),
      };

      if (format === 'pdf') {
        await exportCombinedPdfBook(selectedFiles, opts);
      } else if (format === 'docx') {
        await exportCombinedDocxBook(selectedFiles, opts);
      } else if (format === 'html') {
        exportCombinedHtmlBook(selectedFiles, opts);
      } else {
        exportCombinedMarkdownBook(selectedFiles, opts);
      }

      const fmtObj = FORMAT_OPTIONS.find((o) => o.id === format);
      setStatusMessage({
        type: 'ok',
        text: `ส่งออกรวมเล่ม ${selectedFiles.length} ไฟล์เป็น ${fmtObj?.label || format} (${fmtObj?.ext}) เรียบร้อยแล้ว`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'ไม่สามารถรวมเล่มได้ กรุณาลองอีกครั้งหรือเปลี่ยนเป็นรูปแบบ .html / .docx',
      });
    } finally {
      setIsExporting(false);
      setProgress(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-2.5 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExporting) onClose();
      }}
    >
      <div className="flex flex-col w-full max-w-5xl max-h-[92vh] rounded-2xl border border-slate-700/90 bg-[#0B1120] text-slate-100 shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 sm:px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/35 bg-sky-500/12 text-sky-300 shrink-0">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-semibold text-slate-100 truncate">
                รวมเล่มหลายไฟล์ (Multi-File Book Export)
              </h2>
              <p className="text-xs text-slate-400 truncate">
                เลือกและเรียงลำดับไฟล์ (GDD, รายงาน, แผนภาพ SVG, หน้าเว็บ HTML) เพื่อสร้างเอกสารเล่มเดียวพร้อมสารบัญอัตโนมัติ
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-40 transition-colors shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main 2-Column Content */}
        <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
          {/* Left Column (7 cols): Chapter Selection & Reordering */}
          <div className="lg:col-span-7 flex flex-col min-h-0 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <ListOrdered className="h-4 w-4 text-sky-400" />
                <span>
                  ลำดับบทที่จะรวมเล่ม ({selectedFiles.length}/{files.length} ไฟล์)
                </span>
              </div>

              <div className="flex items-center gap-2 text-[11.5px]">
                <button
                  type="button"
                  onClick={selectDocsAndVisuals}
                  className="text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap"
                >
                  รายงาน + ภาพ
                </button>
                <span className="text-slate-700">|</span>
                <button
                  type="button"
                  onClick={selectAllFiles}
                  className="text-slate-300 hover:text-white transition-colors whitespace-nowrap"
                >
                  เลือกทั้งหมด
                </button>
                <span className="text-slate-700">|</span>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="text-slate-400 hover:text-rose-300 transition-colors whitespace-nowrap"
                >
                  ล้าง
                </button>
              </div>
            </div>

            {/* Selected Ordered Chapter List */}
            {selectedFiles.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700/90 bg-[#080D1A] px-4 py-7 text-center text-xs text-slate-400">
                ยังไม่ได้เลือกไฟล์ที่จะรวมเล่ม — กดเลือกจากรายการไฟล์ด้านล่างได้เลยครับ
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[290px] overflow-y-auto pr-1">
                {selectedFiles.map((file, idx) => {
                  const meta = fileMetaMap.get(file.id);
                  return (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-[#0F172A]/90 px-3 py-2 hover:border-slate-700 transition-colors"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span className="font-mono text-[11px] font-semibold text-sky-400 tabular-nums mt-0.5 shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="mt-0.5">{kindIcon(meta?.kind || 'code')}</span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-slate-100 truncate">
                            {meta?.displayTitle || file.filename}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-400 font-mono">
                            <span className="truncate max-w-[220px]">{file.filename}</span>
                            {meta && meta.subHeadings.length > 0 && (
                              <span className="text-slate-500">
                                · {meta.subHeadings.length} หัวข้อ
                              </span>
                            )}
                            {meta && meta.diagramCount > 0 && (
                              <span className="text-amber-300/90">
                                · {meta.diagramCount} แผนภาพ
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSelected(idx, -1)}
                          title="เลื่อนขึ้น"
                          aria-label="เลื่อนบทขึ้น"
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25 transition-colors"
                        >
                          <ChevronUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedFiles.length - 1}
                          onClick={() => moveSelected(idx, 1)}
                          title="เลื่อนลง"
                          aria-label="เลื่อนบทลง"
                          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white disabled:opacity-25 transition-colors"
                        >
                          <ChevronDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFile(file.id)}
                          title="นำออกจากเล่ม"
                          aria-label="นำไฟล์นี้ออกจากเล่ม"
                          className="rounded-md p-1 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Available Unselected Files Picker */}
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400">
                  เพิ่มไฟล์อื่นในโปรเจกต์ ({unselectedFiles.length})
                </span>
                <div className="relative w-48 sm:w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาชื่อไฟล์..."
                    className="w-full rounded-lg border border-slate-800 bg-[#080D1A] pl-8 pr-2.5 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {unselectedFiles.length === 0 ? (
                <div className="text-xs text-slate-500 py-2">
                  {files.length === selectedFiles.length
                    ? 'เลือกครบทุกไฟล์ในโปรเจกต์แล้ว'
                    : 'ไม่พบไฟล์ที่ตรงกับคำค้นหา'}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[190px] overflow-y-auto pr-1">
                  {unselectedFiles.map((file) => {
                    const meta = fileMetaMap.get(file.id);
                    return (
                      <button
                        key={file.id}
                        type="button"
                        onClick={() => toggleFile(file.id)}
                        className="flex items-center gap-2 rounded-lg border border-slate-800/90 bg-[#080D1A] px-2.5 py-2 text-left hover:border-sky-500/45 hover:bg-[#0F172A] transition-colors min-w-0"
                      >
                        {kindIcon(meta?.kind || 'code')}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-slate-200 truncate">
                            {meta?.displayTitle || file.filename}
                          </div>
                          <div className="text-[10.5px] font-mono text-slate-500 truncate">
                            {file.filename}
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-sky-400 shrink-0">+ เพิ่ม</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column (5 cols): Book Metadata & Format Options */}
          <div className="lg:col-span-5 p-4 sm:p-5 space-y-4 bg-[#080D1A]/60">
            <div className="space-y-3">
              <div className="text-xs font-semibold text-slate-200">ข้อมูลปกและเอกสาร</div>

              <div className="space-y-1">
                <label className="block text-[11px] text-slate-400">ชื่อหนังสือ / รายงาน</label>
                <input
                  type="text"
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  placeholder="เช่น Game Design Document & Architecture"
                  className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] text-slate-400">คำโปรยรอง (ไม่บังคับ)</label>
                <input
                  type="text"
                  value={bookSubtitle}
                  onChange={(e) => setBookSubtitle(e.target.value)}
                  placeholder="เช่น เอกสารสรุประบบ แผนภาพโครงสร้าง และแผนพัฒนา"
                  className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] text-slate-400">ผู้จัดทำ / ชื่อทีม</label>
                <input
                  type="text"
                  value={bookAuthor}
                  onChange={(e) => setBookAuthor(e.target.value)}
                  placeholder="Multi-Agent AI Studio"
                  className="w-full rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Output Format Picker */}
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <div className="text-xs font-semibold text-slate-200">รูปแบบไฟล์ส่งออก</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FORMAT_OPTIONS.map((opt) => {
                  const active = format === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormat(opt.id)}
                      className={`rounded-xl border p-2.5 text-left transition-colors ${
                        active
                          ? 'border-sky-500/60 bg-sky-500/12 text-slate-100'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold">{opt.label}</span>
                        <span className="font-mono text-[10.5px] text-sky-300">{opt.ext}</span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-400">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Page & Structure Options */}
            <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
              {(format === 'pdf' || format === 'html') && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <div className="text-[11px] text-slate-400">โทนกระดาษ</div>
                    <div className="grid grid-cols-2 rounded-lg border border-slate-800 bg-[#0B1120] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPaperTheme('light')}
                        className={`rounded-md py-1 font-medium transition-colors ${
                          paperTheme === 'light'
                            ? 'bg-slate-200 text-slate-900'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        ขาว
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaperTheme('dark')}
                        className={`rounded-md py-1 font-medium transition-colors ${
                          paperTheme === 'dark'
                            ? 'bg-slate-800 text-slate-100'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        มืด
                      </button>
                    </div>
                  </div>

                  {format === 'pdf' && (
                    <div className="space-y-1">
                      <div className="text-[11px] text-slate-400">แนวหน้ากระดาษ A4</div>
                      <div className="grid grid-cols-2 rounded-lg border border-slate-800 bg-[#0B1120] p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setOrientation('portrait')}
                          className={`rounded-md py-1 font-medium transition-colors ${
                            orientation === 'portrait'
                              ? 'bg-sky-500/25 text-sky-200'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          แนวตั้ง
                        </button>
                        <button
                          type="button"
                          onClick={() => setOrientation('landscape')}
                          className={`rounded-md py-1 font-medium transition-colors ${
                            orientation === 'landscape'
                              ? 'bg-sky-500/25 text-sky-200'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          แนวนอน
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeCover}
                    onChange={(e) => setIncludeCover(e.target.checked)}
                    className="h-3.5 w-3.5 accent-sky-500 rounded cursor-pointer"
                  />
                  <span>รวมหน้าปก (Cover Page)</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeToc}
                    onChange={(e) => setIncludeToc(e.target.checked)}
                    className="h-3.5 w-3.5 accent-sky-500 rounded cursor-pointer"
                  />
                  <span>สร้างสารบัญอัตโนมัติ (TOC)</span>
                </label>
              </div>
            </div>

            {/* Progress & Status Banner */}
            {progress && (
              <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-sky-200">
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                    <span className="truncate">{progress.label}</span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] shrink-0">
                    {progress.current}/{progress.total}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-sky-400 transition-all duration-200"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((progress.current / Math.max(progress.total, 1)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {statusMessage && (
              <div
                className={`rounded-xl border px-3 py-2.5 text-xs flex items-start gap-2 ${
                  statusMessage.type === 'ok'
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                }`}
              >
                {statusMessage.type === 'ok' ? (
                  <Check className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Sparkles className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <span className="leading-relaxed">{statusMessage.text}</span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Sticky Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#090E1B] px-4 sm:px-5 py-3 shrink-0">
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            เลือกไว้ {selectedFiles.length} บท
            {totalDiagrams > 0 ? ` · ${totalDiagrams} แผนภาพ SVG` : ''}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              ปิด
            </button>
            <button
              type="button"
              disabled={selectedFiles.length === 0 || isExporting}
              onClick={handleRunExport}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-45 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : format === 'pdf' ? (
                <FileDown className="h-3.5 w-3.5" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span>
                {isExporting
                  ? 'กำลังสร้างเอกสารรวมเล่ม...'
                  : `สร้างและดาวน์โหลด (${FORMAT_OPTIONS.find((f) => f.id === format)?.ext})`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

function pickDefaultDocsAndVisuals(files: ProjectFile[]): string[] {
  const priorityOrder: Record<BookChapterKind, number> = {
    markdown: 0,
    svg: 1,
    html: 2,
    code: 3,
  };
  const docsAndVisuals = files
    .filter((f) => classifyBookFile(f) !== 'code')
    .sort((a, b) => priorityOrder[classifyBookFile(a)] - priorityOrder[classifyBookFile(b)]);

  if (docsAndVisuals.length > 0) return docsAndVisuals.map((f) => f.id);
  return files.slice(0, 6).map((f) => f.id);
}
