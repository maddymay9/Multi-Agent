import { ProjectFile } from '../types';

/** Threshold above which a file switches to Smart Outline + Line-Range / Agentic Read mode */
export const LARGE_FILE_CHAR_THRESHOLD = 28000;
export const LARGE_FILE_LINE_THRESHOLD = 450;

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

    if (!isLargeFile(file.content)) {
      return `=== FILE: ${file.filename} (v${ver} · ${totalLines} lines) ===\n${file.content}\n=== END FILE: ${file.filename} ===`;
    }

    hasLargeFiles = true;
    const outline = buildFileOutline(file.filename, file.content, 60);
    const outlineText =
      outline.length > 0
        ? outline.map((e) => `  L${e.line}: ${e.label}`).join('\n')
        : '  (ไม่พบหัวข้ออัตโนมัติ — ใช้ <search_file> หรือ <read_range> เพื่อตรวจดู)';
    const headSample = sliceFileLines(file.content, 1, 35, 35).numberedText;

    return [
      `=== LARGE FILE (OUTLINE MODE): ${file.filename} (v${ver} · ${totalLines.toLocaleString()} lines · ${file.content.length.toLocaleString()} chars) ===`,
      `[ไฟล์นี้มีขนาดใหญ่ ระบบส่งเฉพาะสารบัญและตัวอย่างต้นไฟล์เพื่อประหยัดโควต้า Token]`,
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

export function extractAgentFileInspectRequests(rawText: string): AgentFileInspectRequest[] {
  const requests: AgentFileInspectRequest[] = [];

  const readRegex =
    /<read_range\s+[^>]*file="([^"]+)"[^>]*start="(\d+)"[^>]*end="(\d+)"[^>]*\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = readRegex.exec(rawText)) !== null) {
    requests.push({
      type: 'read_range',
      file: m[1].trim(),
      start: Number(m[2]),
      end: Number(m[3]),
    });
  }

  const searchRegex =
    /<search_file\s+[^>]*file="([^"]+)"[^>]*query="([^"]+)"[^>]*\/?>/gi;
  while ((m = searchRegex.exec(rawText)) !== null) {
    requests.push({
      type: 'search_file',
      file: m[1].trim(),
      query: m[2].trim(),
    });
  }

  return requests.slice(0, 4);
}

export function fulfillAgentFileInspectRequests(
  requests: AgentFileInspectRequest[],
  files: ProjectFile[]
): string {
  const chunks: string[] = [];

  for (const req of requests) {
    const target = files.find(
      (f) =>
        f.filename.toLowerCase() === req.file.toLowerCase() ||
        f.filename.toLowerCase().endsWith(`/${req.file.toLowerCase()}`)
    );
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
      const hits = searchInFile(target.content, req.query, false, 20);
      if (hits.length === 0) {
        chunks.push(`--- SEARCH_FILE: ${target.filename} query="${req.query}" -> ไม่พบผลลัพธ์ ---`);
      } else {
        const hitLines = hits.map((h) => `  L${h.line}: ${h.preview}`).join('\n');
        // Also attach ±15 lines around first match for instant context
        const firstCtx = sliceFileLines(
          target.content,
          Math.max(1, hits[0].line - 15),
          hits[0].line + 25,
          45
        );
        chunks.push(
          `--- SEARCH_FILE: ${target.filename} query="${req.query}" (พบ ${hits.length} จุด) ---\n${hitLines}\n\nบริบทรอบจุดแรก (L${firstCtx.start}–L${firstCtx.end}):\n${firstCtx.numberedText}`
        );
      }
    }
  }

  return chunks.join('\n\n');
}
