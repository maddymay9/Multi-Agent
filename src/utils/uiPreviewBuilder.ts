export type UIPreviewKind = 'html' | 'svg' | 'jsx';

const HTML_LANGS = new Set(['html', 'htm', 'html5']);
const SVG_LANGS = new Set(['svg', 'xml-svg']);
const JSX_LANGS = new Set(['jsx', 'tsx', 'react', 'react-jsx', 'react-tsx']);

/**
 * Determines whether a fenced code block (or Workbench file) can be rendered
 * as an interactive Live UI Preview.
 */
export function detectPreviewableUI(lang: string, code: string): UIPreviewKind | null {
  const norm = lang.trim().toLowerCase();
  const trimmed = code.trim();
  if (!trimmed || trimmed.length < 12) return null;

  if (SVG_LANGS.has(norm)) return 'svg';
  if (HTML_LANGS.has(norm)) return 'html';

  if (JSX_LANGS.has(norm)) {
    const looksLikeComponent =
      /<[a-zA-Z][\w.-]*[\s/>]/.test(trimmed) &&
      (/(?:export\s+default|function\s+[A-Z]|const\s+[A-Z]\w*\s*=|return\s*\(?[\s\n]*<)/.test(
        trimmed
      ) ||
        /^<[a-zA-Z]/.test(trimmed));
    return looksLikeComponent ? 'jsx' : null;
  }

  // Fallback auto-detection when code fence omitted language label
  if (!norm) {
    if (/^<svg\b[\s\S]*<\/svg>\s*$/i.test(trimmed)) return 'svg';
    if (/^<!doctype\s+html|^<html\b/i.test(trimmed)) return 'html';
  }

  return null;
}

export function detectPreviewableUIByFilename(
  filename: string,
  code: string
): UIPreviewKind | null {
  const ext = filename.toLowerCase().split('.').pop() || '';
  if (ext === 'html' || ext === 'htm') return 'html';
  if (ext === 'svg') return 'svg';
  if (ext === 'jsx' || ext === 'tsx') return detectPreviewableUI(ext, code);
  return null;
}

const PREVIEW_ERROR_SCRIPT = `
<script>
  window.addEventListener('error', function (e) {
    var box = document.getElementById('__studio_preview_err');
    if (!box) {
      box = document.createElement('div');
      box.id = '__studio_preview_err';
      box.style.cssText = 'position:fixed;bottom:10px;left:10px;right:10px;z-index:99999;background:#2a1215;color:#fecaca;border:1px solid #f43f5e88;border-radius:10px;padding:10px 12px;font:12px/1.5 ui-monospace,monospace;box-shadow:0 12px 30px rgba(0,0,0,0.45);max-height:140px;overflow:auto;';
      document.body.appendChild(box);
    }
    box.textContent = 'Preview Runtime Error: ' + (e.message || String(e.error || 'Unknown error'));
  });
</script>`;

function buildHtmlSrcDoc(code: string, canvasBg: 'dark' | 'light'): string {
  const trimmed = code.trim();
  const isFullDoc = /^<!doctype\s+html/i.test(trimmed) || /<html[\s>]/i.test(trimmed);
  const hasTailwind = /tailwindcss\.com|tailwind/i.test(trimmed);

  if (isFullDoc) {
    let doc = trimmed;
    if (!hasTailwind && /class=["'][^"']*(?:flex|grid|bg-|text-|p-|px-|py-|rounded)/i.test(doc)) {
      const twTag = '<script src="https://cdn.tailwindcss.com"></script>';
      if (/<\/head>/i.test(doc)) {
        doc = doc.replace(/<\/head>/i, `${twTag}\n</head>`);
      } else {
        doc = `${twTag}\n${doc}`;
      }
    }
    if (/<\/body>/i.test(doc)) {
      return doc.replace(/<\/body>/i, `${PREVIEW_ERROR_SCRIPT}\n</body>`);
    }
    return `${doc}\n${PREVIEW_ERROR_SCRIPT}`;
  }

  const bgColor = canvasBg === 'light' ? '#f8fafc' : '#0b1120';
  const textColor = canvasBg === 'light' ? '#0f172a' : '#e2e8f0';

  return `<!doctype html>
<html lang="th" class="${canvasBg === 'dark' ? 'dark' : ''}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background: ${bgColor};
      color: ${textColor};
      font-family: 'Noto Sans Thai', 'Inter', system-ui, -apple-system, sans-serif;
    }
    body { padding: 16px; }
  </style>
</head>
<body>
${trimmed}
${PREVIEW_ERROR_SCRIPT}
</body>
</html>`;
}

function buildSvgSrcDoc(code: string, canvasBg: 'dark' | 'light'): string {
  const bg =
    canvasBg === 'light'
      ? 'background-color:#f8fafc;background-image:radial-gradient(#cbd5e1 1px,transparent 1px);background-size:16px 16px;'
      : 'background-color:#0b1120;background-image:radial-gradient(#1e293b 1px,transparent 1px);background-size:16px 16px;';

  return `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    html, body {
      margin: 0;
      padding: 16px;
      min-height: 100vh;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      ${bg}
    }
    svg {
      max-width: 100%;
      max-height: calc(100vh - 32px);
      height: auto;
      display: block;
    }
  </style>
</head>
<body>
${code.trim()}
</body>
</html>`;
}

function prepareJsxCodeForBrowser(rawCode: string): string {
  // Strip ESM imports cleanly (React hooks are injected globally; icon placeholders fallback cleanly)
  let cleaned = rawCode
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '');

  // Handle `export default function Name` or `export default () =>` or `export default Name`
  let entryName = '__StudioPreviewComponent';

  if (/export\s+default\s+function\s+([A-Z]\w*)/.test(cleaned)) {
    const m = cleaned.match(/export\s+default\s+function\s+([A-Z]\w*)/);
    entryName = m?.[1] || entryName;
    cleaned = cleaned.replace(/export\s+default\s+function\s+/, 'function ');
  } else if (/export\s+default\s+function\s*\(/.test(cleaned)) {
    cleaned = cleaned.replace(/export\s+default\s+function\s*\(/, `function ${entryName}(`);
  } else if (/export\s+default\s+([A-Z]\w*)\s*;?/.test(cleaned)) {
    const m = cleaned.match(/export\s+default\s+([A-Z]\w*)\s*;?/);
    entryName = m?.[1] || entryName;
    cleaned = cleaned.replace(/export\s+default\s+[A-Z]\w*\s*;?/, '');
  } else if (/export\s+default\s+/.test(cleaned)) {
    cleaned = cleaned.replace(/export\s+default\s+/, `const ${entryName} = `);
  } else {
    cleaned = cleaned.replace(/^\s*export\s+(?=(?:const|let|var|function|class)\s+)/gm, '');
    const fnMatch =
      cleaned.match(/function\s+([A-Z]\w*)\s*\(/) ||
      cleaned.match(/const\s+([A-Z]\w*)\s*(?::[^=]+)?=\s*(?:\(|async\s*\()/);
    if (fnMatch) {
      entryName = fnMatch[1];
    } else if (/^\s*</.test(cleaned)) {
      cleaned = `function ${entryName}() { return (\n${cleaned}\n); }`;
    }
  }

  return `${cleaned}

;(() => {
  const rootEl = document.getElementById('root');
  try {
    const Target = typeof ${entryName} !== 'undefined' ? ${entryName} : null;
    if (!Target) {
      rootEl.innerHTML = '<div style="padding:16px;color:#fbbf24;font:13px monospace;">ไม่พบ React Component หลักสำหรับแสดงผล (แนะนำให้ export default Component)</div>';
      return;
    }
    const root = ReactDOM.createRoot(rootEl);
    root.render(React.createElement(Target));
  } catch (err) {
    rootEl.innerHTML = '<pre style="padding:16px;color:#fecaca;background:#2a1215;border:1px solid #f43f5e66;border-radius:10px;white-space:pre-wrap;font:12px/1.5 monospace;">' + (err && err.message ? err.message : String(err)) + '</pre>';
  }
})();`;
}

function buildJsxSrcDoc(code: string, canvasBg: 'dark' | 'light'): string {
  const bgColor = canvasBg === 'light' ? '#f8fafc' : '#0b1120';
  const textColor = canvasBg === 'light' ? '#0f172a' : '#e2e8f0';
  const prepared = prepareJsxCodeForBrowser(code);
  const safeScript = prepared.replace(/<\/script>/gi, '<\\/script>');

  return `<!doctype html>
<html lang="th" class="${canvasBg === 'dark' ? 'dark' : ''}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Thai:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
      background: ${bgColor};
      color: ${textColor};
      font-family: 'Noto Sans Thai', 'Inter', system-ui, -apple-system, sans-serif;
    }
    #root { padding: 16px; min-height: 100vh; }
  </style>
</head>
<body>
  <div id="root"><div style="color:#94a3b8;font-size:12px;">กำลังเรนเดอร์ React UI Preview...</div></div>
  <script>
    const { useState, useEffect, useMemo, useRef, useCallback, useReducer, useContext, createContext, Fragment } = React;
  </script>
  <script type="text/babel" data-presets="react,typescript">
${safeScript}
  </script>
  ${PREVIEW_ERROR_SCRIPT}
</body>
</html>`;
}

export function buildSandboxedSrcDoc(
  kind: UIPreviewKind,
  code: string,
  canvasBg: 'dark' | 'light' = 'dark'
): string {
  if (kind === 'svg') return buildSvgSrcDoc(code, canvasBg);
  if (kind === 'jsx') return buildJsxSrcDoc(code, canvasBg);
  return buildHtmlSrcDoc(code, canvasBg);
}
