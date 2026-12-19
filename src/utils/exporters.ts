import JSZip from 'jszip';
import {
  ChatSession,
  MeetingMinutesData,
  ProjectBibleItem,
  ProjectFile,
} from '../types';
import { buildFileOutline, isLargeFile } from './largeFileEngine';

export function triggerTextDownload(filename: string, content: string, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadProjectAsZip(teamName: string, files: ProjectFile[]): Promise<void> {
  const zip = new JSZip();
  for (const file of files) {
    const cleanPath = file.filename.replace(/^\/+/, '').trim() || `file_${file.id}.txt`;
    zip.file(cleanPath, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = teamName.toLowerCase().replace(/[^a-z0-9ก-๙]+/g, '-').replace(/^-|-$/g, '') || 'project';
  const dateStr = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${slug}-workbench-${dateStr}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildChatMarkdown(params: {
  teamName: string;
  session: ChatSession;
  bible: ProjectBibleItem[];
  files: ProjectFile[];
  includeBible: boolean;
  includeFileIndex: boolean;
  aiHandoffMode?: boolean;
}): string {
  const { teamName, session, bible, files, includeBible, includeFileIndex, aiHandoffMode } = params;
  const lines: string[] = [];

  if (aiHandoffMode) {
    lines.push(`# AI Implementation Handoff Pack — ${session.title}`);
    lines.push('');
    lines.push(
      `> เอกสารนี้สร้างจาก **Multi-Agent AI Studio** เพื่อส่งต่อให้ AI เขียนโค้ด/แก้ไขไฟล์ (เช่น Cursor, Claude, ChatGPT, Codex) ลงมือปรับปรุงโปรเจกต์ตามแผนที่ทีมระดมสมองและตกลงกันไว้`
    );
    lines.push('');
    lines.push(`- **ทีมระดมสมอง:** ${teamName}`);
    lines.push(`- **วันที่ส่งออก:** ${new Date().toLocaleString('th-TH')}`);
    lines.push(`- **จำนวนข้อความ:** ${session.messages.filter((m) => m.senderType !== 'system').length}`);
    lines.push('');
    lines.push(`## คำสั่งสำหรับ AI ผู้รับงานต่อ`);
    lines.push(
      `โปรดอ่าน **Project Bible**, **รายการไฟล์และตำแหน่งโครงสร้าง**, และ **บทสนทนา/ข้อสรุปด้านล่าง** ให้ครบก่อนลงมือแก้โค้ด โดยเฉพาะไฟล์ที่มีขนาดใหญ่ ให้แก้ไขแบบเจาะจงบรรทัด/ฟังก์ชันตามแผนโดยไม่ลบส่วนอื่นที่ทำงานปกติอยู่แล้ว`
    );
    lines.push('');
  } else {
    lines.push(`# ${session.title}`);
    lines.push(`**Team:** ${teamName} · **Exported:** ${new Date().toLocaleString('th-TH')}`);
    lines.push('');
  }

  const enabledBible = bible.filter((b) => b.enabled);
  if (includeBible && enabledBible.length > 0) {
    lines.push(`## Project Bible (ข้อสรุปและกฎหลัก)`);
    for (const item of enabledBible) {
      lines.push(`### [${item.category.toUpperCase()}] ${item.title}`);
      lines.push(item.content);
      lines.push('');
    }
  }

  if (includeFileIndex && files.length > 0) {
    lines.push(`## Workbench Files & Structural Map (${files.length} ไฟล์)`);
    for (const f of files) {
      const lineCount = f.content.split('\n').length;
      const ver = f.versions[f.versions.length - 1]?.version ?? 1;
      lines.push(
        `- \`${f.filename}\` — v${ver} (${lineCount.toLocaleString()} lines · ${f.content.length.toLocaleString()} chars${
          isLargeFile(f.content) ? ' · Large File' : ''
        })`
      );
      if (aiHandoffMode && isLargeFile(f.content)) {
        const outline = buildFileOutline(f.filename, f.content, 20);
        if (outline.length > 0) {
          outline.forEach((o) => lines.push(`  - L${o.line}: ${o.label}`));
        }
      }
    }
    lines.push('');
  }

  lines.push(`## บทสนทนาและการตัดสินใจ (Transcript)`);
  lines.push('');

  for (const msg of session.messages) {
    if (msg.senderType === 'system') continue;
    const time = new Date(msg.timestamp).toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const header =
      msg.senderType === 'user'
        ? `### คุณ (Director) · ${time}`
        : `### ${msg.speaker}${msg.role ? ` (${msg.role})` : ''} · ${time}`;
    lines.push(header);

    if (msg.replyTo) {
      lines.push(`> ตอบกลับ **${msg.replyTo.speaker}**: "${msg.replyTo.excerpt}"`);
      lines.push('');
    }
    if (msg.snippetRef) {
      lines.push(
        `> อ้างอิงไฟล์ \`${msg.snippetRef.filename}\` (L${msg.snippetRef.startLine}–L${msg.snippetRef.endLine})`
      );
      lines.push('```');
      lines.push(msg.snippetRef.text);
      lines.push('```');
      lines.push('');
    }

    lines.push(msg.content);
    lines.push('');

    if (msg.decisions && msg.decisions.length > 0) {
      for (const dec of msg.decisions) {
        lines.push(`#### Decision Card: ${dec.title}`);
        for (const opt of dec.options) {
          const chosenMark = dec.chosenOptionId === opt.id ? ' ✅ [CHOSEN]' : '';
          lines.push(`- **[${opt.id}] ${opt.label}**${chosenMark}`);
          if (opt.pros.length > 0) lines.push(`  - ข้อดี: ${opt.pros.join('; ')}`);
          if (opt.cons.length > 0) lines.push(`  - ข้อเสีย: ${opt.cons.join('; ')}`);
        }
        lines.push('');
      }
    }

    if (msg.proposals && msg.proposals.length > 0) {
      lines.push(`#### File Proposals`);
      for (const prop of msg.proposals) {
        lines.push(`- \`${prop.filename}\` (${prop.action}, status: ${prop.status}): ${prop.summary}`);
        if (prop.patches && prop.patches.length > 0) {
          prop.patches.forEach((p, idx) => {
            lines.push(`  - Patch #${idx + 1}:`);
            lines.push('```diff');
            p.target.split('\n').forEach((l) => lines.push(`- ${l}`));
            p.replacement.split('\n').forEach((l) => lines.push(`+ ${l}`));
            lines.push('```');
          });
        }
      }
      lines.push('');
    }
  }

  return lines.join('\n');
}

export function buildChatPlainText(params: {
  teamName: string;
  session: ChatSession;
  bible: ProjectBibleItem[];
  includeBible: boolean;
}): string {
  const md = buildChatMarkdown({
    teamName: params.teamName,
    session: params.session,
    bible: params.bible,
    files: [],
    includeBible: params.includeBible,
    includeFileIndex: false,
    aiHandoffMode: false,
  });
  return md
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

export function buildMeetingMinutesMarkdown(minutes: MeetingMinutesData): string {
  const lines: string[] = [
    `# Meeting Minutes — ${minutes.sessionTitle}`,
    `**Team:** ${minutes.teamName} · **Generated:** ${new Date(minutes.createdAt).toLocaleString('th-TH')}`,
    '',
    `## ภาพรวม (Overview)`,
    minutes.overview,
    '',
    `## ข้อตกลงร่วม (Consensus)`,
    ...(minutes.consensus.length > 0
      ? minutes.consensus.map((c) => `- **${c.title}**: ${c.detail}`)
      : ['- (ยังไม่มีข้อตกลงที่ปิดจบ)']),
    '',
    `## ข้อขัดแย้งที่ยังค้าง (Open Disagreements)`,
    ...(minutes.disagreements.length > 0
      ? minutes.disagreements.map((c) => `- **${c.title}**: ${c.detail}`)
      : ['- (ไม่มีประเด็นขัดแย้งค้างอยู่)']),
    '',
    `## ความเสี่ยง (Risks)`,
    ...(minutes.risks.length > 0
      ? minutes.risks.map((c) => `- **${c.title}**: ${c.detail}`)
      : ['- (ไม่พบความเสี่ยงเด่น)']),
    '',
    `## Action Items`,
    ...(minutes.actionItems.length > 0
      ? minutes.actionItems.map(
          (a) => `- [ ] **${a.title}**${a.owner ? ` (@${a.owner})` : ''}: ${a.detail}`
        )
      : ['- (ไม่มี Action Item)']),
    '',
  ];
  return lines.join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a clean print-to-PDF document using a hidden sandboxed iframe (zero window.open usage).
 */
export function exportChatAsPdfPrint(params: {
  title: string;
  markdownContent: string;
}) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const htmlLines = params.markdownContent
    .split('\n')
    .map((line) => {
      if (line.startsWith('# ')) return `<h1>${escapeHtml(line.slice(2))}</h1>`;
      if (line.startsWith('## ')) return `<h2>${escapeHtml(line.slice(3))}</h2>`;
      if (line.startsWith('### ')) return `<h3>${escapeHtml(line.slice(4))}</h3>`;
      if (line.startsWith('> ')) return `<blockquote>${escapeHtml(line.slice(2))}</blockquote>`;
      if (line.trim() === '') return '<div class="sp"></div>';
      return `<p>${escapeHtml(line)}</p>`;
    })
    .join('\n');

  const doc = iframe.contentDocument;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    body { font-family: 'Noto Sans Thai', system-ui, -apple-system, sans-serif; color: #0f172a; line-height: 1.65; max-width: 820px; margin: 24px auto; padding: 0 18px; font-size: 13px; }
    h1 { font-size: 20px; border-bottom: 2px solid #0284c7; padding-bottom: 6px; margin-bottom: 12px; }
    h2 { font-size: 16px; color: #0369a1; margin-top: 22px; margin-bottom: 8px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
    h3 { font-size: 14px; color: #1e293b; margin-top: 16px; margin-bottom: 4px; }
    p { margin: 4px 0; white-space: pre-wrap; word-break: break-word; }
    blockquote { margin: 8px 0; padding: 6px 12px; border-left: 3px solid #0284c7; background: #f1f5f9; color: #334155; }
    .sp { height: 6px; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>${htmlLines}</body>
</html>`);
  doc.close();

  window.setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  }, 250);
}
