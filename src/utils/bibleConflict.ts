import { AIBibleUpsert, BibleConflictItem, ProjectBibleItem } from '../types';

const NEGATIVE_DIRECTIVES = [
  'ห้าม',
  'ไม่ต้อง',
  'อย่า',
  'ไม่ใช้',
  'ไม่เอา',
  'งด',
  'never',
  'do not',
  "don't",
  'forbid',
  'ban',
  'avoid',
  'no ',
];

const POSITIVE_DIRECTIVES = [
  'ต้อง',
  'บังคับ',
  'เสมอ',
  'จำเป็น',
  'ให้ใช้',
  'must',
  'always',
  'require',
  'strictly',
  'only',
];

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[.,:;!?()[\]{}"'`~•\-_/\\]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenizeKeywords(text: string): Set<string> {
  const norm = normalizeText(text);
  const words = norm.split(' ').filter((w) => w.length >= 2);
  const tokens = new Set<string>();
  for (const w of words) {
    tokens.add(w);
    // Add Thai character 4-grams so Thai phrases without spaces still match cleanly
    if (/[\u0E00-\u0E7F]/.test(w) && w.length >= 6) {
      for (let i = 0; i <= w.length - 4; i += 2) {
        tokens.add(w.slice(i, i + 4));
      }
    }
  }
  return tokens;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const t of a) {
    if (b.has(t)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function extractNumbers(text: string): string[] {
  return Array.from(new Set(text.match(/\b\d+(?:\.\d+)?%?\b/g) || []));
}

function hasAnyPhrase(text: string, list: string[]): boolean {
  const lower = text.toLowerCase();
  return list.some((p) => lower.includes(p));
}

function detectPairConflict(
  existing: ProjectBibleItem,
  incoming: Pick<AIBibleUpsert, 'title' | 'content' | 'category'>
): { reason: string; severity: 'high' | 'medium' } | null {
  const existTitle = normalizeText(existing.title);
  const incTitle = normalizeText(incoming.title);
  const existContent = normalizeText(existing.content);
  const incContent = normalizeText(incoming.content);

  // Identical content -> not a conflict
  if (existTitle === incTitle && existContent === incContent) {
    return null;
  }

  // 1. Exact same title with different content
  if (existTitle === incTitle && existContent !== incContent) {
    // Minor pure append is still worth confirming so important rules aren't silently altered
    return {
      severity: 'high',
      reason: 'หัวข้อตรงกับกฎเดิม แต่เนื้อหามีการเปลี่ยนแปลงจากที่บันทึกไว้',
    };
  }

  const existTokens = tokenizeKeywords(`${existing.title} ${existing.content}`);
  const incTokens = tokenizeKeywords(`${incoming.title} ${incoming.content}`);
  const titleSim = jaccardSimilarity(
    tokenizeKeywords(existing.title),
    tokenizeKeywords(incoming.title)
  );
  const fullSim = jaccardSimilarity(existTokens, incTokens);

  if (titleSim < 0.25 && fullSim < 0.24) {
    return null;
  }

  const existHasNeg = hasAnyPhrase(existing.content, NEGATIVE_DIRECTIVES);
  const incHasNeg = hasAnyPhrase(incoming.content, NEGATIVE_DIRECTIVES);
  const existHasPos = hasAnyPhrase(existing.content, POSITIVE_DIRECTIVES);
  const incHasPos = hasAnyPhrase(incoming.content, POSITIVE_DIRECTIVES);

  // 2. Opposing directive polarity on overlapping topic
  if (
    (existHasNeg && incHasPos && !incHasNeg) ||
    (incHasNeg && existHasPos && !existHasNeg)
  ) {
    return {
      severity: 'high',
      reason: 'พบคำสั่งหรือข้อห้ามที่อาจสวนทางกับกฎเดิมในเรื่องเดียวกัน',
    };
  }

  // 3. Conflicting numeric constraints on overlapping topic
  const existNums = extractNumbers(existing.content);
  const incNums = extractNumbers(incoming.content);
  if (
    existNums.length > 0 &&
    incNums.length > 0 &&
    existNums.join(',') !== incNums.join(',') &&
    (titleSim >= 0.3 || fullSim >= 0.3)
  ) {
    return {
      severity: 'high',
      reason: `พบตัวเลข/ค่าจำกัดไม่ตรงกัน (เดิม: ${existNums.slice(0, 3).join(', ')} · ใหม่: ${incNums.slice(0, 3).join(', ')})`,
    };
  }

  // 4. High overlap in same category
  if (existing.category === incoming.category && (titleSim >= 0.5 || fullSim >= 0.42)) {
    return {
      severity: 'medium',
      reason: 'หัวข้อและเนื้อหาใกล้เคียงหรือซ้ำซ้อนกับกฎเดิมในหมวดเดียวกัน',
    };
  }

  return null;
}

export function detectBibleUpsertConflicts(
  existingItems: ProjectBibleItem[],
  incomingList: AIBibleUpsert[]
): {
  safeUpserts: AIBibleUpsert[];
  conflicts: BibleConflictItem[];
  skippedDuplicates: number;
} {
  const safeUpserts: AIBibleUpsert[] = [];
  const conflicts: BibleConflictItem[] = [];
  let skippedDuplicates = 0;

  const enabledItems = existingItems.filter((item) => item.enabled);

  for (const incoming of incomingList) {
    const cleanTitle = incoming.title.trim();
    const cleanContent = incoming.content.trim();
    if (!cleanTitle || !cleanContent) continue;

    const exactDuplicate = existingItems.some(
      (ex) =>
        normalizeText(ex.title) === normalizeText(cleanTitle) &&
        normalizeText(ex.content) === normalizeText(cleanContent)
    );
    if (exactDuplicate) {
      skippedDuplicates += 1;
      continue;
    }

    let matchedConflict: BibleConflictItem | null = null;
    for (const existing of enabledItems) {
      const result = detectPairConflict(existing, {
        title: cleanTitle,
        content: cleanContent,
        category: incoming.category,
      });
      if (result) {
        matchedConflict = {
          id: `bconf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          existingItem: existing,
          incoming: {
            ...incoming,
            title: cleanTitle,
            content: cleanContent,
          },
          reason: result.reason,
          severity: result.severity,
        };
        if (result.severity === 'high') break;
      }
    }

    if (matchedConflict) {
      conflicts.push(matchedConflict);
    } else {
      safeUpserts.push({
        ...incoming,
        title: cleanTitle,
        content: cleanContent,
      });
    }
  }

  return { safeUpserts, conflicts, skippedDuplicates };
}

export interface ExistingBibleAuditIssue {
  id: string;
  itemA: ProjectBibleItem;
  itemB: ProjectBibleItem;
  reason: string;
  severity: 'high' | 'medium';
}

export function auditExistingBibleConflicts(
  items: ProjectBibleItem[]
): ExistingBibleAuditIssue[] {
  const enabled = items.filter((b) => b.enabled);
  const issues: ExistingBibleAuditIssue[] = [];

  for (let i = 0; i < enabled.length; i++) {
    for (let j = i + 1; j < enabled.length; j++) {
      const a = enabled[i];
      const b = enabled[j];
      const hit = detectPairConflict(a, {
        title: b.title,
        content: b.content,
        category: b.category,
      });
      if (hit) {
        issues.push({
          id: `${a.id}__${b.id}`,
          itemA: a,
          itemB: b,
          reason: hit.reason,
          severity: hit.severity,
        });
      }
    }
  }

  return issues.sort((x, y) => (x.severity === y.severity ? 0 : x.severity === 'high' ? -1 : 1));
}
