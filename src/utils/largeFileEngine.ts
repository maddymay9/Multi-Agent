import { ProjectFile } from '../types';

/** Threshold above which AI switches to Smart Outline + Autonomous Search/Read mode (saves tokens) */
export const LARGE_FILE_CHAR_THRESHOLD = 28000;
export const LARGE_FILE_LINE_THRESHOLD = 450;

/** Higher threshold above which the UI Code Editor auto-switches to Virtualized DOM mode */
export const EDITOR_VIRTUAL_CHAR_THRESHOLD = 85000;
export const EDITOR_VIRTUAL_LINE_THRESHOLD = 1500;

export interface OutlineEntry {
  line: number;
  label: string;
  kind: 'heading' | 'symbol' | 'key' | 'section';
}

export function isLargeFile(content: string): boolean {
  if (content.length >= LARGE_FILE_CHAR_THRESHOLD) return true;
  let newlineCount = 0;
  for (let i = 0; i < content.length; i++) {
    if (content.charCodeAt(i) === 10) {
      newlineCount++;
      if (newlineCount >= LARGE_FILE_LINE_THRESHOLD) return true;
    }
  }
  return false;
}

export function isEditorVirtualFile(content: string): boolean {
  if (content.length >= EDITOR_VIRTUAL_CHAR_THRESHOLD) return true;
  let newlineCount = 0;
  for (let i = 0; i < content.length; i++) {
    if (content.charCodeAt(i) === 10) {
      newlineCount++;
      if (newlineCount >= EDITOR_VIRTUAL_LINE_THRESHOLD) return true;
    }
  }
  return false;
}

/**
 * Extracts a zero-token local outline of any large file (headings, JS/TS/Py symbols, JSON keys, or periodic checkpoints).
 */
export function buildFileOutline(filename: string, content: string, maxEntries = 80): OutlineEntry[] {
  const lines = content.split('\n');
  const lower = filename.toLowerCase();
  const entries: OutlineEntry[] = [];

  for (let i = 0; i < lines.length && entries.length < maxEntries; i++) {
    const line = lines[i];
    const lineNo = i + 1;

    if (lower.endsWith('.md') || lower.endsWith('.markdown') || lower.endsWith('.txt')) {
      const m = line.match(/^(#{1,4})\s+(.+)$/);
      if (m) {
        entries.push({ line: lineNo, label: `${m[1]} ${m[2].trim().slice(0, 72)}`, kind: 'heading' });
      }
      continue;
    }

    if (lower.endsWith('.json')) {
      const m = line.match(/^\s{0,4}"([^"]{1,60})"\s*:\s*(\{|\[|"|\d|true|false)/);
      if (m) {
        entries.push({ line: lineNo, label: `"${m[1]}"`, kind: 'key' });
      }
      continue;
    }

    // Code files (JS, TS, PY, HTML, CSS, etc.)
    const codeMatch = line.match(
      /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?(function|class|interface|type|const|let|def|struct|enum|section|main|article)\s+([A-Za-z0-9_$]+)/
    );
    if (codeMatch) {
      const trimmed = line.trim();
      if (
        codeMatch[1] !== 'const' ||
        trimmed.includes('=>') ||
        trimmed.includes('function') ||
        trimmed.includes('= {') ||
        trimmed.includes('= [')
      ) {
        entries.push({
          line: lineNo,
          label: `${codeMatch[1]} ${codeMatch[2]}`,
          kind: 'symbol',
        });
      }
      continue;
    }

    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      const htmlMatch = line.match(/<(section|header|main|footer|script|style|div\s+id="[^"]+")/i);
      if (htmlMatch) {
        entries.push({ line: lineNo, label: line.trim().slice(0, 70), kind: 'section' });
      }
    }
  }

  // Fallback periodic checkpoints if file is huge prose/raw data with few symbols
  if (entries.length < 5 && lines.length > 100) {
    const step = Math.max(100, Math.ceil(lines.length / 25));
    for (let i = 0; i < lines.length; i += step) {
      const preview = lines[i].trim().slice(0, 64) || '(blank line)';
      entries.push({ line: i + 1, label: preview, kind: 'section' });
    }
  }

  return entries;
}

export function sliceFileLines(
  content: string,
  startLine: number,
  endLine: number,
  maxLines = 260
): { start: number; end: number; totalLines: number; numberedText: string } {
  const lines = content.split('\n');
  const totalLines = lines.length;
  const safeStart = Math.max(1, Math.min(startLine, totalLines));
  const safeEnd = Math.max(safeStart, Math.min(endLine, safeStart + maxLines - 1, totalLines));

  const slice = lines
    .slice(safeStart - 1, safeEnd)
    .map((text, idx) => `${safeStart + idx} | ${text}`)
    .join('\n');

  return {
    start: safeStart,
    end: safeEnd,
    totalLines,
    numberedText: slice,
  };
}

export interface FileSearchMatch {
  line: number;
  preview: string;
}

export function searchInFile(
  content: string,
  query: string,
  useRegex = false,
  maxMatches = 40
): FileSearchMatch[] {
  if (!query.trim()) return [];
  const lines = content.split('\n');
  const matches: FileSearchMatch[] = [];

  let regex: RegExp | null = null;
  if (useRegex) {
    try {
      regex = new RegExp(query, 'i');
    } catch {
      return [];
    }
  }
  const lowerQuery = query.toLowerCase();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const hit = regex ? regex.test(line) : line.toLowerCase().includes(lowerQuery);
    if (hit) {
      matches.push({
        line: i + 1,
        preview: line.trim().slice(0, 140),
      });
      if (matches.length >= maxMatches) break;
    }
  }

  return matches;
}

export function shouldSendFileAsOutline(file: ProjectFile): boolean {
  if (file.aiReadMode === 'full') return false;
  if (file.aiReadMode === 'outline') return true;
  return isLargeFile(file.content);
}

export function formatSmartFilesContext(files: ProjectFile[]): {
  text: string;
  hasLargeFiles: boolean;
} {
  if (files.length === 0) {
    return { text: '(ยังไม่มีไฟล์ในโปรเจคนี้)', hasLargeFiles: false };
  }

  let hasLargeFiles = false;
  const blocks = files.map((file) => {
    const ver = file.versions[file.versions.length - 1]?.version ?? 1;
    const totalLines = file.content.split('\n').length;
    const useOutline = shouldSendFileAsOutline(file);

    if (!useOutline) {
      const forcedTag = file.aiReadMode === 'full' ? ' · บังคับอ่านเต็ม' : '';
      return `=== FILE: ${file.filename} (v${ver} · ${totalLines} lines${forcedTag}) ===\n${file.content}\n=== END FILE: ${file.filename} ===`;
    }

    hasLargeFiles = true;
    const outline = buildFileOutline(file.filename, file.content, 60);
    const outlineText =
      outline.length > 0
        ? outline.map((e) => `  L${e.line}: ${e.label}`).join('\n')
        : '  (ไม่พบหัวข้ออัตโนมัติ — ใช้ <search_file> หรือ <read_range> เพื่อตรวจดู)';
    const headSample = sliceFileLines(file.content, 1, 35, 35).numberedText;
    const modeNote =
      file.aiReadMode === 'outline'
        ? '[ผู้ใช้ตั้งค่าโหมดเฉพาะสารบัญเพื่อประหยัดโควต้า Token — ใช้ <search_file> หรือ <read_range> เพื่อเจาะอ่านเฉพาะส่วนที่ต้องการ]'
        : '[ไฟล์นี้มีขนาดใหญ่ ระบบส่งเฉพาะสารบัญและตัวอย่างต้นไฟล์เพื่อประหยัดโควต้า Token]';

    return [
      `=== LARGE FILE (OUTLINE MODE): ${file.filename} (v${ver} · ${totalLines.toLocaleString()} lines · ${file.content.length.toLocaleString()} chars) ===`,
      modeNote,
      `โครงสร้าง/สารบัญ:`,
      outlineText,
      `ตัวอย่างบรรทัด 1–35:`,
      headSample,
      `วิธีอ่านเพิ่มเติม: หากจำเป็นต้องเห็นโค้ด/เนื้อหาบางช่วงก่อนตอบหรือแก้ ให้ส่งแท็ก:`,
      `  <read_range file="${file.filename}" start="100" end="260" />`,
      `  หรือ <search_file file="${file.filename}" query="คำค้นหา" />`,
      `กฎสำคัญสำหรับไฟล์ใหญ่: ห้ามใช้ action="overwrite" เขียนทับทั้งไฟล์ ให้ใช้ action="patch" เฉพาะจุด หรือเขียนแผนแก้ไขละเอียดระบุเลขบรรทัดแทน`,
      `=== END LARGE FILE: ${file.filename} ===`,
    ].join('\n');
  });

  return {
    text: blocks.join('\n\n'),
    hasLargeFiles,
  };
}

export interface AgentFileInspectRequest {
  type: 'read_range' | 'search_file';
  file: string;
  start?: number;
  end?: number;
  query?: string;
}

function parseTagAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRegex.exec(attrString)) !== null) {
    attrs[m[1].toLowerCase()] = (m[2] ?? m[3] ?? '').trim();
  }
  return attrs;
}

export function extractAgentFileInspectRequests(rawText: string): AgentFileInspectRequest[] {
  const requests: AgentFileInspectRequest[] = [];
  const seen = new Set<string>();

  const tagRegex = /<(read_range|search_file)\b([^>]*?)\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(rawText)) !== null) {
    const tag = m[1].toLowerCase();
    const attrs = parseTagAttributes(m[2] || '');
    const file = attrs.file || attrs.filename || attrs.path || '';
    if (!file) continue;

    if (tag === 'read_range') {
      const start = Number(attrs.start ?? attrs.from ?? attrs.line);
      const end = Number(attrs.end ?? attrs.to ?? (Number.isFinite(start) ? start + 140 : NaN));
      if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
      const key = `read:${file.toLowerCase()}:${start}:${end}`;
      if (seen.has(key)) continue;
      seen.add(key);
      requests.push({ type: 'read_range', file, start, end });
    } else if (tag === 'search_file') {
      const query = attrs.query || attrs.q || attrs.keyword || '';
      if (!query) continue;
      const key = `search:${file.toLowerCase()}:${query.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      requests.push({ type: 'search_file', file, query });
    }
  }

  return requests.slice(0, 6);
}

/**
 * Finds the end line of a Markdown section starting at `headingLine` (1-indexed),
 * stopping right before the next heading of the same or higher level (capped at `maxLines`).
 */
function findMarkdownSectionEnd(lines: string[], headingLine: number, maxLines = 120): number {
  const startIdx = headingLine - 1;
  const headingMatch = lines[startIdx]?.match(/^(#{1,6})\s+/);
  if (!headingMatch) return Math.min(lines.length, headingLine + 35);
  const level = headingMatch[1].length;
  const hardLimit = Math.min(lines.length, headingLine + maxLines - 1);
  for (let i = startIdx + 1; i < hardLimit; i++) {
    const nextHeading = lines[i].match(/^(#{1,6})\s+/);
    if (nextHeading && nextHeading[1].length <= level) {
      return i; // 1-indexed line right before the next heading
    }
  }
  return hardLimit;
}

export function fulfillAgentFileInspectRequests(
  requests: AgentFileInspectRequest[],
  files: ProjectFile[]
): string {
  const chunks: string[] = [];

  for (const req of requests) {
    const normalizedReq = req.file.toLowerCase();
    const target =
      files.find(
        (f) =>
          f.filename.toLowerCase() === normalizedReq ||
          f.filename.toLowerCase().endsWith(`/${normalizedReq}`)
      ) ||
      files.find((f) => f.filename.toLowerCase().includes(normalizedReq));

    if (!target) {
      chunks.push(`[ไม่พบไฟล์ "${req.file}" ใน Workbench]`);
      continue;
    }

    if (req.type === 'read_range' && typeof req.start === 'number' && typeof req.end === 'number') {
      const sliced = sliceFileLines(target.content, req.start, req.end, 220);
      chunks.push(
        `--- READ_RANGE: ${target.filename} (L${sliced.start}–L${sliced.end} of ${sliced.totalLines}) ---\n${sliced.numberedText}`
      );
    } else if (req.type === 'search_file' && req.query) {
      const hits = searchInFile(target.content, req.query, false, 25);
      if (hits.length === 0) {
        chunks.push(`--- SEARCH_FILE: ${target.filename} query="${req.query}" -> ไม่พบผลลัพธ์ ---`);
      } else {
        const lines = target.content.split('\n');
        const hitLines = hits.map((h) => `  L${h.line}: ${h.preview}`).join('\n');

        // Prioritize Markdown heading hits & body hits (skip short TOC lines near the top if body hits exist)
        const headingHits = hits.filter((h) => /^#{1,6}\s+/.test(lines[h.line - 1] || ''));
        const bodyHits = hits.filter(
          (h) => h.line > 40 && !/^\s*\d+\.\s+/.test(lines[h.line - 1] || '')
        );
        const prioritized = [
          ...headingHits,
          ...bodyHits,
          ...hits,
        ];

        const excerpts: string[] = [];
        const coveredRanges: Array<{ start: number; end: number }> = [];

        for (const h of prioritized) {
          if (excerpts.length >= 3) break;
          if (coveredRanges.some((r) => h.line >= r.start && h.line <= r.end)) continue;

          const isHeading = /^#{1,6}\s+/.test(lines[h.line - 1] || '');
          const start = isHeading ? h.line : Math.max(1, h.line - 12);
          const end = isHeading
            ? findMarkdownSectionEnd(lines, h.line, 110)
            : Math.min(lines.length, h.line + 24);
          const sliced = sliceFileLines(target.content, start, end, 110);
          coveredRanges.push({ start: sliced.start, end: sliced.end });
          excerpts.push(
            `ช่วงบริบท (L${sliced.start}–L${sliced.end}):\n${sliced.numberedText}`
          );
        }

        chunks.push(
          `--- SEARCH_FILE: ${target.filename} query="${req.query}" (พบ ${hits.length} จุด) ---\n${hitLines}\n\n${excerpts.join('\n\n')}`
        );
      }
    }
  }

  return chunks.join('\n\n');
}
