import { ChatMessage, ProjectBibleItem, ProjectFile } from '../types';
import { formatSmartFilesContext } from './largeFileEngine';

/**
 * Lightweight client-side token estimator calibrated for Thai + English + Code.
 * Thai characters tokenize at roughly ~1.3–1.8 chars/token, Latin/code at ~3.8 chars/token.
 */
export function estimateTextTokens(text: string): number {
  if (!text) return 0;
  let thaiChars = 0;
  let otherChars = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0x0e00 && code <= 0x0e7f) {
      thaiChars++;
    } else {
      otherChars++;
    }
  }
  return Math.ceil(thaiChars / 1.6 + otherChars / 3.8);
}

export interface ContextTokenBreakdown {
  historyTokens: number;
  filesTokens: number;
  bibleTokens: number;
  systemTokens: number;
  totalTokens: number;
}

export function estimateWorkspaceContextTokens(params: {
  messages: ChatMessage[];
  selectedFiles: ProjectFile[];
  bible: ProjectBibleItem[];
  memberCount: number;
}): ContextTokenBreakdown {
  const recentText = params.messages
    .filter((m) => m.senderType !== 'system' && !m.isError)
    .slice(-24)
    .map((m) => `${m.speaker}: ${m.content}${m.snippetRef ? m.snippetRef.text : ''}`)
    .join('\n');

  const filesText =
    params.selectedFiles.length > 0
      ? formatSmartFilesContext(params.selectedFiles).text
      : '';

  const bibleText = params.bible
    .filter((b) => b.enabled)
    .map((b) => `${b.title}: ${b.content}`)
    .join('\n');

  const historyTokens = estimateTextTokens(recentText);
  const filesTokens = estimateTextTokens(filesText);
  const bibleTokens = estimateTextTokens(bibleText);
  const systemTokens = 550 + params.memberCount * 110;

  return {
    historyTokens,
    filesTokens,
    bibleTokens,
    systemTokens,
    totalTokens: historyTokens + filesTokens + bibleTokens + systemTokens,
  };
}

export function formatTokenCount(tokens: number): string {
  if (tokens >= 1000) {
    return `${(tokens / 1000).toFixed(1)}k`;
  }
  return String(tokens);
}
