export type TokenType =
  | 'plain'
  | 'keyword'
  | 'string'
  | 'number'
  | 'comment'
  | 'property'
  | 'tag'
  | 'heading'
  | 'punctuation';

export interface CodeToken {
  type: TokenType;
  value: string;
}

export const TOKEN_CLASSES: Record<TokenType, string> = {
  plain: 'text-slate-200',
  keyword: 'text-violet-300 font-medium',
  string: 'text-emerald-300',
  number: 'text-amber-300',
  comment: 'text-slate-500 italic',
  property: 'text-sky-300',
  tag: 'text-rose-300',
  heading: 'text-sky-300 font-semibold',
  punctuation: 'text-slate-400',
};

const JS_KEYWORDS = new Set([
  'const',
  'let',
  'var',
  'function',
  'return',
  'if',
  'else',
  'for',
  'while',
  'switch',
  'case',
  'break',
  'continue',
  'import',
  'export',
  'from',
  'default',
  'class',
  'extends',
  'new',
  'this',
  'try',
  'catch',
  'finally',
  'throw',
  'async',
  'await',
  'true',
  'false',
  'null',
  'undefined',
  'interface',
  'type',
  'enum',
  'public',
  'private',
  'readonly',
]);

const PY_KEYWORDS = new Set([
  'def',
  'class',
  'return',
  'if',
  'elif',
  'else',
  'for',
  'while',
  'in',
  'not',
  'and',
  'or',
  'import',
  'from',
  'as',
  'with',
  'try',
  'except',
  'finally',
  'raise',
  'pass',
  'break',
  'continue',
  'lambda',
  'yield',
  'async',
  'await',
  'True',
  'False',
  'None',
  'self',
]);

export function detectLanguage(filename: string): 'json' | 'js' | 'html' | 'py' | 'md' | 'txt' {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) return 'json';
  if (
    lower.endsWith('.js') ||
    lower.endsWith('.jsx') ||
    lower.endsWith('.ts') ||
    lower.endsWith('.tsx') ||
    lower.endsWith('.css')
  ) {
    return 'js';
  }
  if (lower.endsWith('.html') || lower.endsWith('.htm') || lower.endsWith('.xml')) return 'html';
  if (lower.endsWith('.py')) return 'py';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'md';
  return 'txt';
}

export function tokenizeLine(line: string, lang: ReturnType<typeof detectLanguage>): CodeToken[] {
  if (!line) return [{ type: 'plain', value: '' }];

  if (lang === 'md') {
    if (/^\s*#{1,6}\s/.test(line)) {
      return [{ type: 'heading', value: line }];
    }
    if (/^\s*([-*+]|\d+\.)\s/.test(line)) {
      const m = line.match(/^(\s*(?:[-*+]|\d+\.)\s)(.*)$/);
      if (m) {
        return [
          { type: 'keyword', value: m[1] },
          { type: 'plain', value: m[2] },
        ];
      }
    }
    if (/^\s*```/.test(line)) {
      return [{ type: 'comment', value: line }];
    }
    if (/^\s*>/.test(line)) {
      return [{ type: 'comment', value: line }];
    }
    return [{ type: 'plain', value: line }];
  }

  if (lang === 'json') {
    const tokens: CodeToken[] = [];
    const regex = /("(?:\\.|[^"\\])*")\s*:|("(?:\\.|[^"\\])*")|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([{}\[\],:])/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: 'plain', value: line.slice(lastIndex, match.index) });
      }
      if (match[1]) {
        const colonIdx = match[0].lastIndexOf(':');
        tokens.push({ type: 'property', value: match[0].slice(0, colonIdx) });
        tokens.push({ type: 'punctuation', value: ':' });
      } else if (match[2]) {
        tokens.push({ type: 'string', value: match[2] });
      } else if (match[3]) {
        tokens.push({ type: 'keyword', value: match[3] });
      } else if (match[4]) {
        tokens.push({ type: 'number', value: match[4] });
      } else if (match[5]) {
        tokens.push({ type: 'punctuation', value: match[5] });
      }
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < line.length) {
      tokens.push({ type: 'plain', value: line.slice(lastIndex) });
    }
    return tokens;
  }

  if (lang === 'html') {
    const tokens: CodeToken[] = [];
    const regex = /(<!--.*?-->)|(<\/?[a-zA-Z0-9-]+)|(\/?\>)|([a-zA-Z-]+)(=)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: 'plain', value: line.slice(lastIndex, match.index) });
      }
      if (match[1]) {
        tokens.push({ type: 'comment', value: match[1] });
      } else if (match[2]) {
        tokens.push({ type: 'tag', value: match[2] });
      } else if (match[3]) {
        tokens.push({ type: 'tag', value: match[3] });
      } else if (match[4]) {
        tokens.push({ type: 'property', value: match[4] });
        tokens.push({ type: 'punctuation', value: match[5] });
      } else if (match[6]) {
        tokens.push({ type: 'string', value: match[6] });
      }
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < line.length) {
      tokens.push({ type: 'plain', value: line.slice(lastIndex) });
    }
    return tokens;
  }

  if (lang === 'js' || lang === 'py') {
    const keywords = lang === 'js' ? JS_KEYWORDS : PY_KEYWORDS;
    const tokens: CodeToken[] = [];
    const regex =
      lang === 'js'
        ? /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_$][A-Za-z0-9_$]*)\b/g
        : /(#.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_][A-Za-z0-9_]*)\b/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        tokens.push({ type: 'plain', value: line.slice(lastIndex, match.index) });
      }
      if (match[1]) {
        tokens.push({ type: 'comment', value: match[1] });
      } else if (match[2]) {
        tokens.push({ type: 'string', value: match[2] });
      } else if (match[3]) {
        tokens.push({ type: 'number', value: match[3] });
      } else if (match[4]) {
        tokens.push({
          type: keywords.has(match[4]) ? 'keyword' : 'plain',
          value: match[4],
        });
      }
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < line.length) {
      tokens.push({ type: 'plain', value: line.slice(lastIndex) });
    }
    return tokens;
  }

  return [{ type: 'plain', value: line }];
}
