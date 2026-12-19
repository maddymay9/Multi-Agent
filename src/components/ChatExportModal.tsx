import React, { useMemo, useState } from 'react';
import {
  X,
  FileDown,
  FileText,
  Printer,
  Bot,
  Copy,
  Check,
  BookMarked,
  FolderTree,
} from 'lucide-react';
import { ChatSession, ProjectBibleItem, ProjectFile } from '../types';
import {
  buildChatMarkdown,
  buildChatPlainText,
  exportChatAsPdfPrint,
  triggerTextDownload,
} from '../utils/exporters';

interface ChatExportModalProps {
  isOpen: boolean;
  teamName: string;
  session: ChatSession;
  bible: ProjectBibleItem[];
  files: ProjectFile[];
  onClose: () => void;
}

export const ChatExportModal: React.FC<ChatExportModalProps> = ({
  isOpen,
  teamName,
  session,
  bible,
  files,
  onClose,
}) => {
  const [includeBible, setIncludeBible] = useState(true);
  const [includeFileOutlines, setIncludeFileOutlines] = useState(true);
  const [copiedMode, setCopiedMode] = useState<string | null>(null);

  const handoffMarkdown = useMemo(
    () =>
      buildChatMarkdown({
        teamName,
        session,
        bible,
        files,
        includeBible,
        includeFileIndex: includeFileOutlines,
        aiHandoffMode: true,
      }),
    [teamName, session, bible, files, includeBible, includeFileOutlines]
  );

  if (!isOpen) return null;

  const safeSlug =
    session.title
      .replace(/[^a-zA-Z0-9ก-๙_-]+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 36) || 'chat-export';

  const handleDownloadMd = () => {
    const md = buildChatMarkdown({
      teamName,
      session,
      bible,
      files,
      includeBible,
      includeFileIndex: includeFileOutlines,
      aiHandoffMode: false,
    });
    triggerTextDownload(`${safeSlug}.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleDownloadHandoff = () => {
    triggerTextDownload(
      `${safeSlug}-AI-HANDOFF.md`,
      handoffMarkdown,
      'text/markdown;charset=utf-8'
    );
  };

  const handleDownloadTxt = () => {
    const txt = buildChatPlainText({ teamName, session, bible, includeBible });
    triggerTextDownload(`${safeSlug}.txt`, txt, 'text/plain;charset=utf-8');
  };

  const handlePrintPdf = () => {
    const md = buildChatMarkdown({
      teamName,
      session,
      bible,
      files,
      includeBible,
      includeFileIndex: includeFileOutlines,
      aiHandoffMode: false,
    });
    exportChatAsPdfPrint({
      title: `${session.title} — ${teamName}`,
      markdownContent: md,
    });
  };

  const handleCopyHandoff = async () => {
    try {
      await navigator.clipboard.writeText(handoffMarkdown);
      setCopiedMode('handoff');
      window.setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl max-h-[90dvh] flex flex-col rounded-xl border border-slate-800 bg-[#0F172A] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <FileDown className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                Export Chat & AI Handoff Pack
              </h2>
              <p className="text-xs text-slate-400">
                ส่งออกบทสนทนาเป็น .md / .txt / .pdf หรือสร้างแพ็กส่งต่อให้แอป AI เขียนโค้ดภายนอก
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Options */}
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 space-y-2">
            <div className="text-xs font-semibold text-slate-200">
              ข้อมูลที่ต้องการแนบไปในไฟล์ส่งออก
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeBible}
                onChange={(e) => setIncludeBible(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-sky-500"
              />
              <BookMarked className="h-3.5 w-3.5 text-amber-400" />
              <span>แนบ Project Bible ที่เปิดใช้งาน ({bible.filter((b) => b.enabled).length} รายการ)</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeFileOutlines}
                onChange={(e) => setIncludeFileOutlines(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-sky-500"
              />
              <FolderTree className="h-3.5 w-3.5 text-sky-400" />
              <span>
                แนบแผนที่โครงสร้างไฟล์ & เลขบรรทัด ({files.length} ไฟล์) — เหมาะมากสำหรับไฟล์ใหญ่ที่ต้องการให้ AI ภายนอกแก้ตามแผน
              </span>
            </label>
          </div>

          {/* Primary AI Handoff Pack Card */}
          <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-sky-200">
                  <Bot className="h-4 w-4 text-sky-400" />
                  <span>External AI Handoff Pack (.md)</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  จัดรูปแบบพร้อม Prompt นำทาง + Project Bible + โครงสร้างเลขบรรทัดไฟล์ใหญ่ + ข้อสรุปจากทีม เพื่อวางต่อใน Cursor, Claude Code, ChatGPT หรือ Gemini App ให้ลงมือแก้ไฟล์ใหญ่จริงได้ทันที
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadHandoff}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
              >
                <FileDown className="h-3.5 w-3.5" />
                <span>ดาวน์โหลด AI Handoff (.md)</span>
              </button>
              <button
                type="button"
                onClick={handleCopyHandoff}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-[#0B1120] px-3.5 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/20 transition-colors"
              >
                {copiedMode === 'handoff' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">คัดลอกลงคลิปบอร์ดแล้ว!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>คัดลอกทั้งหมดไปวางใน AI อื่น</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Standard Formats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadMd}
              className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-sky-500/40 hover:bg-slate-800/50 transition-colors"
            >
              <FileDown className="h-4 w-4 text-sky-400" />
              <div className="text-xs font-semibold text-slate-100">Markdown (.md)</div>
              <div className="text-[11px] text-slate-400">
                เก็บหัวข้อ ตาราง โค้ด และแผนภาพ Mermaid ครบ
              </div>
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-sky-500/40 hover:bg-slate-800/50 transition-colors"
            >
              <FileText className="h-4 w-4 text-emerald-400" />
              <div className="text-xs font-semibold text-slate-100">Plain Text (.txt)</div>
              <div className="text-[11px] text-slate-400">
                ข้อความล้วน อ่านง่าย เปิดได้ทุกเครื่อง
              </div>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 text-left hover:border-sky-500/40 hover:bg-slate-800/50 transition-colors"
            >
              <Printer className="h-4 w-4 text-amber-400" />
              <div className="text-xs font-semibold text-slate-100">PDF (Print Layout)</div>
              <div className="text-[11px] text-slate-400">
                จัดหน้าพิมพ์สะอาดพร้อม Save as PDF
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
