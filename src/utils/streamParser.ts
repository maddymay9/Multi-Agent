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

function parseAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(attrString)) !== null) {
    attrs[m[1].toLowerCase()] = (m[2] ?? m[3] ?? '').trim();
  }
  return attrs;
}

function stripWrappingCodeFence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```$/);
  if (match) return match[1];
  return text.replace(/^\r?\n/, '').replace(/\r?\n$/, '');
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

/**
 * Incrementally parses tag-based streaming output (<message>, <decision>, <file_op>)
 * while remaining completely resilient to unfinished tags mid-stream or plain Markdown fallback.
 */
export function parseStreamingOutput(
  rawText: string,
  fallbackSpeaker: { speaker: string; role: string },
  isComplete = false
): ParsedStreamState {
  const hasMessageOpen = /<message\b/i.test(rawText);
  const decisions = parseDecisionBlocks(rawText);
  const fileOps = parseFileOpBlocks(rawText);

  if (hasMessageOpen) {
    const messages: Array<AIMessageItem & { isStreaming: boolean }> = [];
    const openRegex = /<message([^>]*)>/gi;
    let match: RegExpExecArray | null;

    while ((match = openRegex.exec(rawText)) !== null) {
      const attrs = parseAttributes(match[1] || '');
      const speaker = attrs.speaker || fallbackSpeaker.speaker;
      const role = attrs.role || fallbackSpeaker.role;
      const contentStart = match.index + match[0].length;
      const remaining = rawText.slice(contentStart);

      const closeIdx = remaining.search(/<\/message>/i);
      if (closeIdx !== -1) {
        const body = remaining.slice(0, closeIdx).trim();
        if (body) {
          messages.push({ speaker, role, content: body, isStreaming: false });
        }
        openRegex.lastIndex = contentStart + closeIdx + '</message>'.length;
      } else {
        // Still streaming this message! Strip any partial trailing `<` tag fragment cleanly
        const partialBody = remaining
          .replace(/<(?:\/m(?:e(?:s(?:s(?:a(?:g(?:e)?)?)?)?)?)?)?$/i, '')
          .trimStart();
        messages.push({
          speaker,
          role,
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
  // Strip any completed or in-progress <decision> / <file_op> blocks from visible chat prose
  let cleanProse = rawText
    .replace(/<decision[\s\S]*?<\/decision>/gi, '')
    .replace(/<file_op[\s\S]*?<\/file_op>/gi, '');

  // Hide unfinished <file_op or <decision tag at tail while streaming
  if (!isComplete) {
    cleanProse = cleanProse
      .replace(/<file_op[\s\S]*$/i, '')
      .replace(/<decision[\s\S]*$/i, '');
  }

  const trimmedProse = cleanProse.trim();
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
