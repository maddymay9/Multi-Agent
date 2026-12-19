import {
  AIFileOperation,
  AIMessageItem,
  DecisionCardData,
  DecisionOption,
  DecisionVote,
  PatchItem,
} from '../types';

export interface ParsedStreamState {
  messages: Array<AIMessageItem & { isStreaming: boolean }>;
  fileOps: AIFileOperation[];
  decisions: DecisionCardData[];
  hasStructuredTags: boolean;
}

export interface KnownSpeakerHint {
  name: string;
  role: string;
}

function parseAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  // Support quoted ("...", '...') and unquoted (speaker=Dev) attributes
  const regex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(attrString)) !== null) {
    attrs[m[1].toLowerCase()] = (m[2] ?? m[3] ?? m[4] ?? '').trim();
  }
  return attrs;
}

function stripWrappingCodeFence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (match) return match[1];
  return text.replace(/^\r?\n/, '').replace(/\r?\n$/, '');
}

function unwrapOuterXmlFence(rawText: string): string {
  const trimmed = rawText.trim();
  const xmlFence = trimmed.match(/^```(?:xml|html|markdown|md)?\r?\n([\s\S]*?)(?:\r?\n```)?$/i);
  if (xmlFence && /<(?:message|speaker|agent|turn)\b/i.test(xmlFence[1])) {
    return xmlFence[1];
  }
  return rawText;
}

function resolveSpeakerFromHints(
  rawSpeaker: string,
  rawRole: string,
  fallbackSpeaker: { speaker: string; role: string },
  knownMembers?: KnownSpeakerHint[]
): { speaker: string; role: string } {
  const cleanName = rawSpeaker.trim();
  const cleanRole = rawRole.trim();

  if (knownMembers && knownMembers.length > 0 && cleanName) {
    const lower = cleanName.toLowerCase();
    // Exact name match
    const exact = knownMembers.find((m) => m.name.toLowerCase() === lower);
    if (exact) return { speaker: exact.name, role: cleanRole || exact.role };

    // Prefix / contained match (e.g., "Kira (Lead Designer)" -> "Kira")
    const sorted = [...knownMembers].sort((a, b) => b.name.length - a.name.length);
    const byName = sorted.find(
      (m) =>
        lower.startsWith(m.name.toLowerCase()) ||
        lower.includes(`(${m.name.toLowerCase()})`) ||
        new RegExp(`\\b${m.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(cleanName)
    );
    if (byName) return { speaker: byName.name, role: cleanRole || byName.role };

    // Role match (e.g., "Red Team" -> member whose role contains Red Team / QA / Critic)
    if (/red\s*team|critic|skeptic|qa/i.test(cleanName)) {
      const critic = knownMembers.find((m) =>
        /red\s*team|critic|skeptic|qa|playtest|review/i.test(m.role)
      );
      if (critic) return { speaker: critic.name, role: cleanRole || critic.role };
    }
  }

  return {
    speaker: cleanName || fallbackSpeaker.speaker,
    role: cleanRole || fallbackSpeaker.role,
  };
}

function stripNonChatStructuredBlocks(text: string, isComplete: boolean): string {
  let clean = text
    .replace(/<decision[\s\S]*?<\/decision>/gi, '')
    .replace(/<file_op[\s\S]*?<\/file_op>/gi, '')
    .replace(/<\/?(?:message|speaker|agent|turn)[^>]*>/gi, '');

  if (!isComplete) {
    clean = clean
      .replace(/<file_op[\s\S]*$/i, '')
      .replace(/<decision[\s\S]*$/i, '')
      .replace(/<(?:\/?(?:message|speaker|agent|turn)?)?$/i, '');
  }
  return clean;
}

function parseDecisionBlocks(raw: string): DecisionCardData[] {
  const decisions: DecisionCardData[] = [];
  const decisionRegex = /<decision([^>]*)>([\s\S]*?)<\/decision>/gi;
  let dMatch: RegExpExecArray | null;
  let dIdx = 0;

  while ((dMatch = decisionRegex.exec(raw)) !== null) {
    const attrs = parseAttributes(dMatch[1] || '');
    const inner = dMatch[2] || '';
    const title = attrs.title || 'เปรียบเทียบทางเลือกของทีม';

    const summaryMatch = inner.match(/<summary>([\s\S]*?)<\/summary>/i);
    const summary = summaryMatch ? summaryMatch[1].trim() : attrs.summary;

    const options: DecisionOption[] = [];
    const optRegex = /<option([^>]*)>([\s\S]*?)<\/option>/gi;
    let oMatch: RegExpExecArray | null;
    let oIdx = 0;

    while ((oMatch = optRegex.exec(inner)) !== null) {
      const oAttrs = parseAttributes(oMatch[1] || '');
      const oBody = oMatch[2] || '';
      const id = oAttrs.id || String.fromCharCode(65 + oIdx);
      const label = oAttrs.label || oAttrs.name || `แนวทาง ${id}`;

      const prosMatch = oBody.match(/<pros>([\s\S]*?)<\/pros>/i);
      const consMatch = oBody.match(/<cons>([\s\S]*?)<\/cons>/i);
      const riskMatch = oBody.match(/<risk>([\s\S]*?)<\/risk>/i);

      const splitItems = (val?: string) =>
        val
          ? val
              .split(/\||\n|•|;/)
              .map((s) => s.replace(/^[-*]\s*/, '').trim())
              .filter(Boolean)
          : [];

      const votes: DecisionVote[] = [];
      const voteRegex = /<vote([^>]*)>([\s\S]*?)<\/vote>/gi;
      let vMatch: RegExpExecArray | null;
      while ((vMatch = voteRegex.exec(oBody)) !== null) {
        const vAttrs = parseAttributes(vMatch[1] || '');
        votes.push({
          speaker: vAttrs.speaker || 'Member',
          reason: (vMatch[2] || '').trim(),
        });
      }

      options.push({
        id,
        label,
        pros: splitItems(prosMatch?.[1]),
        cons: splitItems(consMatch?.[1]),
        risk: riskMatch?.[1]?.trim(),
        votes,
      });
      oIdx++;
    }

    if (options.length > 0) {
      decisions.push({
        id: `decision-${Date.now()}-${dIdx}`,
        title,
        summary,
        options,
      });
      dIdx++;
    }
  }

  return decisions;
}

function parseFileOpBlocks(raw: string): AIFileOperation[] {
  const fileOps: AIFileOperation[] = [];
  const fileOpRegex = /<file_op([^>]*)>([\s\S]*?)<\/file_op>/gi;
  let match: RegExpExecArray | null;

  while ((match = fileOpRegex.exec(raw)) !== null) {
    const attrs = parseAttributes(match[1] || '');
    const inner = match[2] || '';
    const filename = attrs.filename || attrs.file || '';
    if (!filename) continue;

    const rawAction = (attrs.action || 'create').toLowerCase();
    const action: 'create' | 'overwrite' | 'patch' =
      rawAction === 'patch' || rawAction === 'overwrite' || rawAction === 'create'
        ? rawAction
        : 'overwrite';
    const rawMode = (attrs.mode || 'propose').toLowerCase();
    const mode: 'propose' | 'apply' = rawMode === 'apply' ? 'apply' : 'propose';
    const summary = attrs.summary || `${action} ${filename}`;

    if (action === 'patch') {
      const patches: PatchItem[] = [];
      const patchRegex = /<patch>([\s\S]*?)<\/patch>/gi;
      let pMatch: RegExpExecArray | null;
      while ((pMatch = patchRegex.exec(inner)) !== null) {
        const pBody = pMatch[1] || '';
        const targetMatch = pBody.match(/<target>([\s\S]*?)<\/target>/i);
        const replMatch = pBody.match(/<replacement>([\s\S]*?)<\/replacement>/i);
        if (targetMatch) {
          patches.push({
            target: targetMatch[1].replace(/^\r?\n/, '').replace(/\r?\n$/, ''),
            replacement: (replMatch?.[1] ?? '').replace(/^\r?\n/, '').replace(/\r?\n$/, ''),
          });
        }
      }
      fileOps.push({
        mode,
        action: 'patch',
        filename,
        summary,
        patches,
        content: patches.length === 0 ? stripWrappingCodeFence(inner) : undefined,
      });
    } else {
      fileOps.push({
        mode,
        action,
        filename,
        summary,
        content: stripWrappingCodeFence(inner),
      });
    }
  }

  return fileOps;
}

function tryParseLegacyJson(rawText: string): ParsedStreamState | null {
  const trimmed = rawText.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('```json')) return null;
  try {
    let cleaned = trimmed;
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    }
    const parsed = JSON.parse(cleaned);
    if (!parsed || !Array.isArray(parsed.messages)) return null;
    const messages = parsed.messages
      .filter((m: unknown) => Boolean(m && typeof m === 'object' && 'content' in m))
      .map((m: { speaker?: string; role?: string; content: string }) => ({
        speaker: String(m.speaker || 'Agent'),
        role: String(m.role || 'Member'),
        content: String(m.content || ''),
        isStreaming: false,
      }));
    const fileOps: AIFileOperation[] = Array.isArray(parsed.file_operations)
      ? parsed.file_operations
          .filter((op: unknown) => Boolean(op && typeof op === 'object' && 'filename' in op))
          .map((op: Record<string, unknown>) => ({
            mode: op.mode === 'apply' ? 'apply' : 'propose',
            action: (['create', 'overwrite', 'patch'].includes(String(op.action))
              ? String(op.action)
              : 'overwrite') as 'create' | 'overwrite' | 'patch',
            filename: String(op.filename),
            summary: String(op.summary || 'อัปเดตไฟล์'),
            content: typeof op.content === 'string' ? op.content : undefined,
            patches: Array.isArray(op.patches) ? (op.patches as PatchItem[]) : undefined,
          }))
      : [];
    return {
      messages,
      fileOps,
      decisions: [],
      hasStructuredTags: true,
    };
  } catch {
    return null;
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Fallback speaker-boundary splitter when a model omits <message> tags and instead writes
 * Markdown speaker headers (e.g., "### Dev (Technical Architect)", "**Mina:**", "[Rex - QA]:").
 */
function trySplitMarkdownSpeakers(
  prose: string,
  fallbackSpeaker: { speaker: string; role: string },
  knownMembers: KnownSpeakerHint[],
  isComplete: boolean
): Array<AIMessageItem & { isStreaming: boolean }> | null {
  if (!knownMembers || knownMembers.length < 2) return null;

  const sortedMembers = [...knownMembers].sort((a, b) => b.name.length - a.name.length);
  const memberNameAlternation = sortedMembers.map((m) => escapeRegExp(m.name)).join('|');
  if (!memberNameAlternation) return null;

  // Match lines that explicitly introduce a team member speaker (not inside code blocks)
  const headerRegex = new RegExp(
    `^(?:(?:#{1,4}\\s*)|(?:\\*{2})|(?:\\[))?(?:[^\\n\\w]*?)?(${memberNameAlternation})(?:\\s*(?:\\(([^)\\n]{1,50})\\)|[-–—]\\s*([^:\\]\\n*]{1,40})))?(?:\\*{2}|\\])?\\s*(?::|：)?\\s*(.*)$`,
    'i'
  );

  const lines = prose.split('\n');
  let inCodeFence = false;
  const segments: Array<{ speaker: string; role: string; lines: string[] }> = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inCodeFence = !inCodeFence;
    }

    let matchedSpeaker: { speaker: string; role: string; remainder: string } | null = null;
    if (!inCodeFence && trimmed.length > 0 && trimmed.length < 140) {
      // Only treat as speaker header if it looks like a Markdown heading, bold label, bracket label, or ends with colon
      const hasHeaderShape =
        /^#{1,4}\s+/.test(trimmed) ||
        /^\*\*[^*]+\*\*\s*[:：]?/.test(trimmed) ||
        /^\[[^\]]+\]\s*[:：]?/.test(trimmed) ||
        new RegExp(`^(${memberNameAlternation})(?:\\s*\\([^)]+\\))?\\s*[:：]`, 'i').test(trimmed);

      if (hasHeaderShape) {
        const m = trimmed.match(headerRegex);
        if (m) {
          const found = resolveSpeakerFromHints(
            m[1],
            m[2] || m[3] || '',
            fallbackSpeaker,
            knownMembers
          );
          matchedSpeaker = {
            speaker: found.speaker,
            role: found.role,
            remainder: (m[4] || '').trim(),
          };
        }
      }
    }

    if (matchedSpeaker) {
      segments.push({
        speaker: matchedSpeaker.speaker,
        role: matchedSpeaker.role,
        lines: matchedSpeaker.remainder ? [matchedSpeaker.remainder] : [],
      });
    } else {
      if (segments.length === 0) {
        segments.push({
          speaker: fallbackSpeaker.speaker,
          role: fallbackSpeaker.role,
          lines: [line],
        });
      } else {
        segments[segments.length - 1].lines.push(line);
      }
    }
  }

  const nonEmpty = segments
    .map((seg, idx) => ({
      speaker: seg.speaker,
      role: seg.role,
      content: seg.lines.join('\n').trim(),
      isStreaming: !isComplete && idx === segments.length - 1,
    }))
    .filter((s) => s.content.length > 0);

  const distinctSpeakers = new Set(nonEmpty.map((s) => s.speaker.toLowerCase()));
  if (nonEmpty.length >= 2 && distinctSpeakers.size >= 2) {
    return nonEmpty;
  }
  return null;
}

/**
 * Incrementally parses tag-based streaming output (<message>, <decision>, <file_op>)
 * while remaining completely resilient to missing closing tags, alternate speaker tags,
 * unfinished tags mid-stream, or Markdown speaker-header fallback.
 */
export function parseStreamingOutput(
  rawInput: string,
  fallbackSpeaker: { speaker: string; role: string },
  isComplete = false,
  knownMembers?: KnownSpeakerHint[]
): ParsedStreamState {
  const rawText = unwrapOuterXmlFence(rawInput);
  const openTagPattern = /<(message|speaker|agent|turn)\b([^>]*)>/gi;
  const hasMessageOpen = /<(?:message|speaker|agent|turn)\b/i.test(rawText);
  const decisions = parseDecisionBlocks(rawText);
  const fileOps = parseFileOpBlocks(rawText);

  if (hasMessageOpen) {
    const messages: Array<AIMessageItem & { isStreaming: boolean }> = [];
    let match: RegExpExecArray | null;

    while ((match = openTagPattern.exec(rawText)) !== null) {
      const tagName = match[1].toLowerCase();
      const attrs = parseAttributes(match[2] || '');
      const rawSpeakerName = attrs.speaker || attrs.name || attrs.author || '';
      const rawRole = attrs.role || attrs.title || '';
      const resolved = resolveSpeakerFromHints(
        rawSpeakerName,
        rawRole,
        fallbackSpeaker,
        knownMembers
      );

      const contentStart = match.index + match[0].length;
      const remaining = rawText.slice(contentStart);

      const closeRegex = new RegExp(`</${tagName}>`, 'i');
      const closeIdx = remaining.search(closeRegex);
      const nextOpenIdx = remaining.search(/<(?:message|speaker|agent|turn)\b/i);

      // CRITICAL: If the model forgot </message> before starting the next <message>,
      // stop at whichever boundary arrives first so speakers NEVER merge into one bubble!
      if (closeIdx !== -1 && (nextOpenIdx === -1 || closeIdx < nextOpenIdx)) {
        const body = stripNonChatStructuredBlocks(remaining.slice(0, closeIdx), true).trim();
        if (body) {
          messages.push({
            speaker: resolved.speaker,
            role: resolved.role,
            content: body,
            isStreaming: false,
          });
        }
        openTagPattern.lastIndex = contentStart + closeIdx + `</${tagName}>`.length;
      } else if (nextOpenIdx !== -1) {
        const body = stripNonChatStructuredBlocks(remaining.slice(0, nextOpenIdx), true).trim();
        if (body) {
          messages.push({
            speaker: resolved.speaker,
            role: resolved.role,
            content: body,
            isStreaming: false,
          });
        }
        openTagPattern.lastIndex = contentStart + nextOpenIdx;
      } else {
        // Still streaming this message! Strip any partial trailing `<` tag fragment cleanly
        const partialBody = stripNonChatStructuredBlocks(remaining, isComplete)
          .replace(/<(?:\/(?:m(?:e(?:s(?:s(?:a(?:g(?:e)?)?)?)?)?)?)?)?$/i, '')
          .trimStart();
        messages.push({
          speaker: resolved.speaker,
          role: resolved.role,
          content: partialBody,
          isStreaming: !isComplete,
        });
        break;
      }
    }

    return {
      messages,
      fileOps,
      decisions,
      hasStructuredTags: true,
    };
  }

  // When complete, check if model responded in legacy JSON
  if (isComplete) {
    const legacy = tryParseLegacyJson(rawText);
    if (legacy) return legacy;
  }

  // Fallback for single-agent Roundtable mode or models that write direct Markdown without <message> wrappers
  const trimmedProse = stripNonChatStructuredBlocks(rawText, isComplete).trim();
  if (trimmedProse && knownMembers && knownMembers.length >= 2) {
    const splitMarkdown = trySplitMarkdownSpeakers(
      trimmedProse,
      fallbackSpeaker,
      knownMembers,
      isComplete
    );
    if (splitMarkdown) {
      return {
        messages: splitMarkdown,
        fileOps,
        decisions,
        hasStructuredTags: false,
      };
    }
  }

  return {
    messages: trimmedProse
      ? [
          {
            speaker: fallbackSpeaker.speaker,
            role: fallbackSpeaker.role,
            content: trimmedProse,
            isStreaming: !isComplete,
          },
        ]
      : [],
    fileOps,
    decisions,
    hasStructuredTags: false,
  };
}
