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
      return doc.replace(/<\/body>/i, `${PREVIEW_ERROR_SCRIPT}\n${PREVIEW_PICKER_SCRIPT}\n</body>`);
    }
    return `${doc}\n${PREVIEW_ERROR_SCRIPT}\n${PREVIEW_PICKER_SCRIPT}`;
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
${PREVIEW_PICKER_SCRIPT}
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
${PREVIEW_PICKER_SCRIPT}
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
  ${PREVIEW_PICKER_SCRIPT}
</body>
</html>`;
}

const PREVIEW_PICKER_SCRIPT = `
<script>
(function() {
  var enabled = false;
  var hoverBox = null;
  var hoverLabel = null;
  var lockedBox = null;
  var lastLockedEl = null;

  function ensureOverlays() {
    if (!hoverBox) {
      hoverBox = document.createElement('div');
      hoverBox.setAttribute('data-studio-picker-ui', '1');
      hoverBox.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483645;border:2px solid #38bdf8;background:rgba(56,189,248,0.14);border-radius:4px;display:none;transition:all 60ms ease-out;';
      document.documentElement.appendChild(hoverBox);
    }
    if (!hoverLabel) {
      hoverLabel = document.createElement('div');
      hoverLabel.setAttribute('data-studio-picker-ui', '1');
      hoverLabel.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;background:#0284c7;color:#f8fafc;font:600 11px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;padding:3px 7px;border-radius:4px;display:none;white-space:nowrap;box-shadow:0 4px 12px rgba(2,6,23,0.45);';
      document.documentElement.appendChild(hoverLabel);
    }
    if (!lockedBox) {
      lockedBox = document.createElement('div');
      lockedBox.setAttribute('data-studio-picker-ui', '1');
      lockedBox.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #34d399;background:rgba(52,211,153,0.12);border-radius:4px;display:none;box-shadow:0 0 0 2px rgba(16,185,129,0.25);';
      document.documentElement.appendChild(lockedBox);
    }
  }

  function isOverlay(el) {
    return !el || el === document.documentElement || el === document.body ||
      (el.getAttribute && el.getAttribute('data-studio-picker-ui') === '1');
  }

  function getClassString(el) {
    if (!el || !el.className) return '';
    if (typeof el.className === 'string') return el.className.trim();
    if (typeof el.className.baseVal === 'string') return el.className.baseVal.trim();
    return '';
  }

  function buildSelector(el) {
    if (!el || !el.tagName) return 'element';
    var parts = [];
    var cur = el;
    var depth = 0;
    while (cur && cur.nodeType === 1 && cur !== document.body && cur !== document.documentElement && depth < 3) {
      var tag = cur.tagName.toLowerCase();
      var seg = tag;
      if (cur.id) {
        seg += '#' + cur.id;
        parts.unshift(seg);
        break;
      }
      var cls = getClassString(cur).split(/\\s+/).filter(Boolean).slice(0, 2);
      if (cls.length) seg += '.' + cls.join('.');
      parts.unshift(seg);
      cur = cur.parentElement;
      depth++;
    }
    return parts.join(' > ') || el.tagName.toLowerCase();
  }

  function placeBox(box, rect) {
    box.style.left = rect.left + 'px';
    box.style.top = rect.top + 'px';
    box.style.width = Math.max(rect.width, 4) + 'px';
    box.style.height = Math.max(rect.height, 4) + 'px';
    box.style.display = 'block';
  }

  function highlightHover(el) {
    if (!enabled || isOverlay(el)) {
      if (hoverBox) hoverBox.style.display = 'none';
      if (hoverLabel) hoverLabel.style.display = 'none';
      return;
    }
    ensureOverlays();
    var rect = el.getBoundingClientRect();
    placeBox(hoverBox, rect);
    var tag = el.tagName.toLowerCase();
    var idPart = el.id ? '#' + el.id : '';
    var clsArr = getClassString(el).split(/\\s+/).filter(Boolean).slice(0, 2);
    var clsPart = clsArr.length ? '.' + clsArr.join('.') : '';
    hoverLabel.textContent = tag + idPart + clsPart + ' · ' + Math.round(rect.width) + 'x' + Math.round(rect.height);
    var topPos = rect.top > 28 ? rect.top - 24 : Math.min(window.innerHeight - 24, rect.bottom + 4);
    hoverLabel.style.left = Math.max(4, Math.min(rect.left, window.innerWidth - 220)) + 'px';
    hoverLabel.style.top = Math.max(4, topPos) + 'px';
    hoverLabel.style.display = 'block';
  }

  function refreshLockedBox() {
    if (lastLockedEl && lockedBox && document.contains(lastLockedEl)) {
      placeBox(lockedBox, lastLockedEl.getBoundingClientRect());
    }
  }

  document.addEventListener('mousemove', function(e) {
    if (!enabled) return;
    highlightHover(e.target);
  }, true);

  document.addEventListener('click', function(e) {
    if (!enabled) return;
    var el = e.target;
    if (isOverlay(el)) return;
    e.preventDefault();
    e.stopPropagation();
    ensureOverlays();
    lastLockedEl = el;
    var rect = el.getBoundingClientRect();
    placeBox(lockedBox, rect);
    var rawHtml = (el.outerHTML || '').replace(/\\s+/g, ' ').trim();
    if (rawHtml.length > 850) rawHtml = rawHtml.slice(0, 850) + '...';
    var txt = ((el.innerText || el.textContent || '') + '').replace(/\\s+/g, ' ').trim().slice(0, 140);
    window.parent.postMessage({
      type: '__studio_picker_selected',
      element: {
        tagName: el.tagName.toLowerCase(),
        selector: buildSelector(el),
        id: el.id || '',
        className: getClassString(el),
        textPreview: txt,
        outerHtml: rawHtml,
        width: Math.round(rect.width),
        height: Math.round(rect.height)
      }
    }, '*');
  }, true);

  window.addEventListener('scroll', refreshLockedBox, true);
  window.addEventListener('resize', refreshLockedBox);

  window.addEventListener('message', function(e) {
    var data = e && e.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === '__studio_picker_toggle') {
      enabled = Boolean(data.enabled);
      document.documentElement.style.cursor = enabled ? 'crosshair' : '';
      if (!enabled) {
        if (hoverBox) hoverBox.style.display = 'none';
        if (hoverLabel) hoverLabel.style.display = 'none';
      }
    } else if (data.type === '__studio_picker_clear') {
      lastLockedEl = null;
      if (lockedBox) lockedBox.style.display = 'none';
    }
  });
})();
</script>
`;

export function buildSandboxedSrcDoc(
  kind: UIPreviewKind,
  code: string,
  canvasBg: 'dark' | 'light' = 'dark'
): string {
  if (kind === 'svg') return buildSvgSrcDoc(code, canvasBg);
  if (kind === 'jsx') return buildJsxSrcDoc(code, canvasBg);
  return buildHtmlSrcDoc(code, canvasBg);
}

/**
 * Best-effort line locator that finds where a visually picked element appears in source code
 * (by id, distinctive text preview, or className tokens).
 */
export function locatePickedElementLines(
  sourceCode: string,
  picked: { id?: string; textPreview?: string; className?: string; tagName?: string }
): { startLine: number; endLine: number } {
  const lines = sourceCode.split('\n');
  const findIdx = (needle: string): number => {
    if (!needle || needle.length < 2) return -1;
    const lower = needle.toLowerCase();
    return lines.findIndex((ln) => ln.toLowerCase().includes(lower));
  };

  let hit = -1;
  if (picked.id) {
    hit = findIdx(`id="${picked.id}"`);
    if (hit < 0) hit = findIdx(`id='${picked.id}'`);
  }
  if (hit < 0 && picked.textPreview && picked.textPreview.length >= 3) {
    const snippet = picked.textPreview.slice(0, 32);
    hit = findIdx(snippet);
  }
  if (hit < 0 && picked.className) {
    const tokens = picked.className
      .split(/\s+/)
      .filter((t) => t.length >= 5)
      .slice(0, 3);
    if (tokens.length >= 2) {
      hit = lines.findIndex((ln) => tokens.every((t) => ln.includes(t)));
    } else if (tokens.length === 1) {
      hit = findIdx(tokens[0]);
    }
  }
  if (hit < 0 && picked.tagName) {
    hit = findIdx(`<${picked.tagName}`);
  }

  if (hit < 0) {
    return { startLine: 1, endLine: Math.min(lines.length, 1) };
  }
  const startLine = hit + 1;
  const endLine = Math.min(lines.length, startLine + 4);
  return { startLine, endLine };
}
