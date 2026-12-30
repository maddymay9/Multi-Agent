export type UIPreviewKind = 'html' | 'svg' | 'jsx';

export interface PreviewBundleFile {
  filename: string;
  content: string;
}

export interface BundledAssetInfo {
  filename: string;
  kind: 'css' | 'js' | 'jsx' | 'json';
  reason: 'linked' | 'import' | 'sibling';
}

export interface BuildPreviewOptions {
  /** Active file path/name used as the base for resolving relative links/imports */
  entryFilename?: string;
  /** Other files in the active chat/team project to auto-bundle into the preview */
  projectFiles?: PreviewBundleFile[];
  /** Whether to enable Multi-File Live Preview bundling (default true when projectFiles provided) */
  enableBundling?: boolean;
  /** Whether to auto-attach unlinked sibling CSS/JS files in the same folder when HTML has no explicit link/script (default true) */
  autoLinkSiblings?: boolean;
}

export interface PreviewBundleResult {
  srcDoc: string;
  bundledFiles: BundledAssetInfo[];
  missingRefs: string[];
}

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

export interface PreviewRuntimeError {
  message: string;
  line?: number;
  col?: number;
  kind: 'runtime' | 'promise' | 'console' | 'babel';
}

// ---------------------------------------------------------------------------
// Path Resolution & Multi-File Bundle Helpers
// ---------------------------------------------------------------------------

function normalizePath(raw: string): string {
  const cleaned = raw
    .replace(/\\/g, '/')
    .split(/[?#]/)[0]
    .trim()
    .replace(/^\/+/, '');
  const parts = cleaned.split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join('/');
}

function getDirname(filename: string): string {
  const norm = normalizePath(filename);
  const idx = norm.lastIndexOf('/');
  return idx >= 0 ? norm.slice(0, idx) : '';
}

function getBasename(filename: string): string {
  const norm = normalizePath(filename);
  const idx = norm.lastIndexOf('/');
  return idx >= 0 ? norm.slice(idx + 1) : norm;
}

function isExternalRef(ref: string): boolean {
  const t = ref.trim();
  return (
    !t ||
    /^(?:https?:)?\/\//i.test(t) ||
    /^(?:data:|blob:|mailto:|tel:|javascript:|#)/i.test(t)
  );
}

function classifyAssetKind(filename: string): 'css' | 'js' | 'jsx' | 'json' {
  const ext = filename.toLowerCase().split('.').pop() || '';
  if (ext === 'css') return 'css';
  if (ext === 'json') return 'json';
  if (ext === 'jsx' || ext === 'tsx') return 'jsx';
  return 'js';
}

function resolveProjectFile(
  baseFilename: string,
  rawRef: string,
  projectFiles: PreviewBundleFile[],
  tryJsExtensions = false
): PreviewBundleFile | null {
  if (isExternalRef(rawRef)) return null;
  const cleanedRef = rawRef.split(/[?#]/)[0].trim();
  if (!cleanedRef) return null;

  const baseDir = getDirname(baseFilename);
  const candidateRel = cleanedRef.startsWith('/')
    ? normalizePath(cleanedRef)
    : normalizePath(baseDir ? `${baseDir}/${cleanedRef}` : cleanedRef);

  const candidates = [candidateRel];
  if (tryJsExtensions && !/\.[a-z0-9]+$/i.test(candidateRel)) {
    candidates.push(
      `${candidateRel}.tsx`,
      `${candidateRel}.ts`,
      `${candidateRel}.jsx`,
      `${candidateRel}.js`,
      `${candidateRel}.json`,
      `${candidateRel}/index.tsx`,
      `${candidateRel}/index.ts`,
      `${candidateRel}/index.jsx`,
      `${candidateRel}/index.js`
    );
  }

  const byNorm = new Map<string, PreviewBundleFile>();
  const byLower = new Map<string, PreviewBundleFile>();
  for (const f of projectFiles) {
    const n = normalizePath(f.filename);
    byNorm.set(n, f);
    byLower.set(n.toLowerCase(), f);
  }

  for (const c of candidates) {
    const exact = byNorm.get(c) || byLower.get(c.toLowerCase());
    if (exact) return exact;
  }

  // Unique basename fallback (handles AI writing href="styles.css" while file is in src/styles.css)
  const targetBase = getBasename(candidateRel).toLowerCase();
  const baseMatches = projectFiles.filter((f) => {
    const bn = getBasename(f.filename).toLowerCase();
    if (bn === targetBase) return true;
    if (tryJsExtensions && !/\.[a-z0-9]+$/i.test(targetBase)) {
      return (
        bn === `${targetBase}.tsx` ||
        bn === `${targetBase}.ts` ||
        bn === `${targetBase}.jsx` ||
        bn === `${targetBase}.js` ||
        bn === `${targetBase}.json`
      );
    }
    return false;
  });

  if (baseMatches.length === 1) {
    return baseMatches[0];
  }

  return null;
}

/**
 * When viewing a `.css` or `.js` asset in Workbench Preview mode, finds a matching
 * HTML entry file in the project so the user can preview the full bundled UI live.
 */
export function findLinkedHtmlEntryForAsset<T extends PreviewBundleFile>(
  assetFilename: string,
  projectFiles: T[]
): T | null {
  const ext = assetFilename.toLowerCase().split('.').pop() || '';
  if (ext !== 'css' && ext !== 'js') return null;

  const htmlFiles = projectFiles.filter((f) => /\.html?$/i.test(f.filename));
  if (htmlFiles.length === 0) return null;

  const assetNorm = normalizePath(assetFilename).toLowerCase();
  const assetBase = getBasename(assetFilename).toLowerCase();
  const assetDir = getDirname(assetFilename).toLowerCase();

  // 1. Prefer an HTML file that explicitly links/scripts this asset
  for (const html of htmlFiles) {
    const refs: string[] = [];
    const linkMatches = html.content.matchAll(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/gi);
    for (const m of linkMatches) refs.push(m[1]);
    const scriptMatches = html.content.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi);
    for (const m of scriptMatches) refs.push(m[1]);

    for (const ref of refs) {
      const resolved = resolveProjectFile(html.filename, ref, projectFiles, false);
      if (resolved && normalizePath(resolved.filename).toLowerCase() === assetNorm) {
        return html;
      }
      if (getBasename(ref).toLowerCase() === assetBase) {
        return html;
      }
    }
  }

  // 2. Prefer index.html in the same folder
  const sameDirIndex = htmlFiles.find(
    (f) =>
      getDirname(f.filename).toLowerCase() === assetDir &&
      /^index\.html?$/i.test(getBasename(f.filename))
  );
  if (sameDirIndex) return sameDirIndex;

  // 3. Any HTML in the same folder
  const sameDirHtml = htmlFiles.find(
    (f) => getDirname(f.filename).toLowerCase() === assetDir
  );
  if (sameDirHtml) return sameDirHtml;

  // 4. Root index.html fallback
  const rootIndex = htmlFiles.find((f) => /^index\.html?$/i.test(getBasename(f.filename)));
  return rootIndex || htmlFiles[0] || null;
}

function resolveCssImports(
  cssFilename: string,
  cssContent: string,
  projectFiles: PreviewBundleFile[],
  seen: Set<string>,
  bundled: BundledAssetInfo[],
  missingRefs: string[],
  depth = 0
): string {
  if (depth > 5) return cssContent;
  return cssContent.replace(
    /@import\s+(?:url\(\s*)?['"]([^'"]+)['"]\s*\)?\s*;/gi,
    (fullMatch, ref: string) => {
      if (isExternalRef(ref)) return fullMatch;
      const target = resolveProjectFile(cssFilename, ref, projectFiles, false);
      if (!target) {
        if (!missingRefs.includes(ref)) missingRefs.push(ref);
        return `/* [Studio Bundle] Missing CSS import: ${ref} */`;
      }
      const norm = normalizePath(target.filename).toLowerCase();
      if (seen.has(norm)) return `/* [Studio Bundle] Already included: ${target.filename} */`;
      seen.add(norm);
      bundled.push({ filename: target.filename, kind: 'css', reason: 'import' });
      const nested = resolveCssImports(
        target.filename,
        target.content,
        projectFiles,
        seen,
        bundled,
        missingRefs,
        depth + 1
      );
      return `/* --- bundled: ${target.filename} --- */\n${nested}`;
    }
  );
}

function escapeStyleContent(css: string): string {
  return css.replace(/<\/style>/gi, '<\\/style>');
}

function escapeScriptContent(js: string): string {
  return js.replace(/<\/script>/gi, '<\\/script>');
}

function parseTagAttr(tag: string, attrName: string): string | null {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  if (!m) return null;
  return (m[1] ?? m[2] ?? m[3] ?? '').trim();
}

const CONVENTIONAL_SIBLING_JS = new Set([
  'app.js',
  'main.js',
  'script.js',
  'scripts.js',
  'index.js',
]);

function bundleHtmlWithProjectFiles(
  rawHtml: string,
  entryFilename: string,
  projectFiles: PreviewBundleFile[],
  autoLinkSiblings: boolean
): {
  html: string;
  bundledFiles: BundledAssetInfo[];
  missingRefs: string[];
  needsBabel: boolean;
} {
  const bundledFiles: BundledAssetInfo[] = [];
  const missingRefs: string[] = [];
  const seenFiles = new Set<string>([normalizePath(entryFilename).toLowerCase()]);
  let needsBabel = false;
  let explicitCssLinks = 0;
  let explicitJsScripts = 0;

  let html = rawHtml;

  // 1. Inline local <link rel="stylesheet" href="...">
  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    const rel = (parseTagAttr(tag, 'rel') || '').toLowerCase();
    const href = parseTagAttr(tag, 'href');
    if (!href || (rel && !rel.includes('stylesheet'))) return tag;
    if (!rel && !/\.css(?:[?#]|$)/i.test(href)) return tag;
    if (isExternalRef(href)) return tag;

    explicitCssLinks += 1;
    const target = resolveProjectFile(entryFilename, href, projectFiles, false);
    if (!target) {
      if (!missingRefs.includes(href)) missingRefs.push(href);
      return `<!-- [Studio Bundle] Missing stylesheet: ${href} -->`;
    }
    const norm = normalizePath(target.filename).toLowerCase();
    if (!seenFiles.has(norm)) {
      seenFiles.add(norm);
      bundledFiles.push({ filename: target.filename, kind: 'css', reason: 'linked' });
    }
    const resolvedCss = resolveCssImports(
      target.filename,
      target.content,
      projectFiles,
      seenFiles,
      bundledFiles,
      missingRefs
    );
    return `<style data-bundled-from="${target.filename.replace(/"/g, '&quot;')}">\n${escapeStyleContent(
      resolvedCss
    )}\n</style>`;
  });

  // 2. Inline local <script ... src="..."></script>
  html = html.replace(/<script\b([^>]*)>[\s\S]*?<\/script>/gi, (fullTag, attrs: string) => {
    const src = parseTagAttr(`<script ${attrs}>`, 'src');
    if (!src || isExternalRef(src)) return fullTag;

    explicitJsScripts += 1;
    const target = resolveProjectFile(entryFilename, src, projectFiles, true);
    if (!target) {
      if (!missingRefs.includes(src)) missingRefs.push(src);
      return `<!-- [Studio Bundle] Missing script: ${src} -->`;
    }
    const norm = normalizePath(target.filename).toLowerCase();
    const kind = classifyAssetKind(target.filename);
    if (!seenFiles.has(norm)) {
      seenFiles.add(norm);
      bundledFiles.push({ filename: target.filename, kind, reason: 'linked' });
    }

    const typeAttr = (parseTagAttr(`<script ${attrs}>`, 'type') || '').toLowerCase();
    const isJsxTarget = kind === 'jsx' || typeAttr === 'text/babel';
    if (isJsxTarget) {
      needsBabel = true;
      return `<script type="text/babel" data-presets="react,typescript" data-bundled-from="${target.filename.replace(
        /"/g,
        '&quot;'
      )}">\n${escapeScriptContent(target.content)}\n</script>`;
    }

    const typeMarkup = typeAttr === 'module' ? ' type="module"' : '';
    return `<script${typeMarkup} data-bundled-from="${target.filename.replace(
      /"/g,
      '&quot;'
    )}">\n${escapeScriptContent(target.content)}\n</script>`;
  });

  // 3. Optional smart sibling auto-link when HTML omitted explicit <link>/<script>
  if (autoLinkSiblings && projectFiles.length > 0) {
    const entryDir = getDirname(entryFilename).toLowerCase();

    const extraStyles: string[] = [];
    if (explicitCssLinks === 0) {
      for (const file of projectFiles) {
        const norm = normalizePath(file.filename).toLowerCase();
        if (seenFiles.has(norm)) continue;
        if (!/\.css$/i.test(file.filename)) continue;
        if (getDirname(file.filename).toLowerCase() !== entryDir) continue;
        seenFiles.add(norm);
        bundledFiles.push({ filename: file.filename, kind: 'css', reason: 'sibling' });
        const resolvedCss = resolveCssImports(
          file.filename,
          file.content,
          projectFiles,
          seenFiles,
          bundledFiles,
          missingRefs
        );
        extraStyles.push(
          `<style data-bundled-from="${file.filename.replace(/"/g, '&quot;')}" data-bundle-reason="sibling">\n${escapeStyleContent(
            resolvedCss
          )}\n</style>`
        );
      }
    }

    const extraScripts: string[] = [];
    if (explicitJsScripts === 0) {
      for (const file of projectFiles) {
        const norm = normalizePath(file.filename).toLowerCase();
        if (seenFiles.has(norm)) continue;
        if (!/\.js$/i.test(file.filename)) continue;
        if (getDirname(file.filename).toLowerCase() !== entryDir) continue;
        if (!CONVENTIONAL_SIBLING_JS.has(getBasename(file.filename).toLowerCase())) continue;
        seenFiles.add(norm);
        bundledFiles.push({ filename: file.filename, kind: 'js', reason: 'sibling' });
        extraScripts.push(
          `<script data-bundled-from="${file.filename.replace(/"/g, '&quot;')}" data-bundle-reason="sibling">\n${escapeScriptContent(
            file.content
          )}\n</script>`
        );
      }
    }

    if (extraStyles.length > 0) {
      const styleBlock = extraStyles.join('\n');
      if (/<\/head>/i.test(html)) {
        html = html.replace(/<\/head>/i, `${styleBlock}\n</head>`);
      } else {
        html = `${styleBlock}\n${html}`;
      }
    }

    if (extraScripts.length > 0) {
      const scriptBlock = extraScripts.join('\n');
      if (/<\/body>/i.test(html)) {
        html = html.replace(/<\/body>/i, `${scriptBlock}\n</body>`);
      } else {
        html = `${html}\n${scriptBlock}`;
      }
    }
  }

  return { html, bundledFiles, missingRefs, needsBabel };
}

// ---------------------------------------------------------------------------
// Error Catcher & Interactive Picker / Style Inspector Runtime Scripts
// ---------------------------------------------------------------------------

const PREVIEW_ERROR_SCRIPT = `
<script>
(function() {
  function reportPreviewErr(message, kind, line, col) {
    var msg = String(message || 'Unknown preview error').slice(0, 600);
    try {
      window.parent.postMessage({
        type: '__studio_preview_error',
        error: {
          message: msg,
          kind: kind || 'runtime',
          line: typeof line === 'number' && line > 0 ? line : undefined,
          col: typeof col === 'number' && col > 0 ? col : undefined
        }
      }, '*');
    } catch (_) {}
  }

  window.__studioReportPreviewError = reportPreviewErr;

  window.addEventListener('error', function (e) {
    var msg = (e && (e.message || (e.error && e.error.message))) || String((e && e.error) || 'Runtime error');
    var kind = /babel|syntaxerror|unexpected token/i.test(msg) ? 'babel' : 'runtime';
    reportPreviewErr(msg, kind, e && e.lineno, e && e.colno);
  });

  window.addEventListener('unhandledrejection', function (e) {
    var reason = e && e.reason;
    var msg = (reason && (reason.message || String(reason))) || 'Unhandled Promise Rejection';
    reportPreviewErr(msg, 'promise');
  });

  var origConsoleError = console.error;
  console.error = function () {
    try {
      var parts = Array.prototype.slice.call(arguments).map(function (a) {
        if (a instanceof Error) return a.message || String(a);
        if (typeof a === 'object' && a !== null) {
          try { return JSON.stringify(a).slice(0, 240); } catch (_) { return String(a); }
        }
        return String(a);
      });
      var joined = parts.join(' ').trim();
      if (joined && !/cdn\\.tailwindcss\\.com should not be used in production/i.test(joined)) {
        reportPreviewErr(joined, 'console');
      }
    } catch (_) {}
    if (origConsoleError) {
      return origConsoleError.apply(console, arguments);
    }
  };
})();
</script>`;

function buildHtmlSrcDoc(
  code: string,
  canvasBg: 'dark' | 'light',
  options?: BuildPreviewOptions
): PreviewBundleResult {
  const enableBundling =
    options?.enableBundling !== false &&
    Array.isArray(options?.projectFiles) &&
    options.projectFiles.length > 0;
  const entryFilename = options?.entryFilename || 'index.html';

  let bundledFiles: BundledAssetInfo[] = [];
  let missingRefs: string[] = [];
  let workingCode = code;
  let needsBabel = false;

  if (enableBundling && options?.projectFiles) {
    const res = bundleHtmlWithProjectFiles(
      code,
      entryFilename,
      options.projectFiles,
      options.autoLinkSiblings !== false
    );
    workingCode = res.html;
    bundledFiles = res.bundledFiles;
    missingRefs = res.missingRefs;
    needsBabel = res.needsBabel;
  }

  const trimmed = workingCode.trim();
  const isFullDoc = /^<!doctype\s+html/i.test(trimmed) || /<html[\s>]/i.test(trimmed);
  const hasTailwind = /tailwindcss\.com|tailwind/i.test(trimmed);
  const hasBabel = /@babel\/standalone/i.test(trimmed);

  if (isFullDoc) {
    let doc = trimmed;
    const headExtras: string[] = [];
    if (!hasTailwind && /class=["'][^"']*(?:flex|grid|bg-|text-|p-|px-|py-|rounded)/i.test(doc)) {
      headExtras.push('<script src="https://cdn.tailwindcss.com"></script>');
    }
    if (needsBabel && !hasBabel) {
      headExtras.push('<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>');
    }
    if (headExtras.length > 0) {
      const inject = headExtras.join('\n');
      if (/<\/head>/i.test(doc)) {
        doc = doc.replace(/<\/head>/i, `${inject}\n</head>`);
      } else {
        doc = `${inject}\n${doc}`;
      }
    }
    const finalDoc = /<\/body>/i.test(doc)
      ? doc.replace(/<\/body>/i, `${PREVIEW_ERROR_SCRIPT}\n${PREVIEW_PICKER_SCRIPT}\n</body>`)
      : `${doc}\n${PREVIEW_ERROR_SCRIPT}\n${PREVIEW_PICKER_SCRIPT}`;
    return { srcDoc: finalDoc, bundledFiles, missingRefs };
  }

  const bgColor = canvasBg === 'light' ? '#f8fafc' : '#0b1120';
  const textColor = canvasBg === 'light' ? '#0f172a' : '#e2e8f0';

  const srcDoc = `<!doctype html>
<html lang="th" class="${canvasBg === 'dark' ? 'dark' : ''}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <script src="https://cdn.tailwindcss.com"></script>
  ${needsBabel ? '<script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>' : ''}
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

  return { srcDoc, bundledFiles, missingRefs };
}

function normalizeSvgForLivePreview(rawCode: string): {
  svgHtml: string;
  intrinsicWidth: number;
  intrinsicHeight: number;
} {
  let cleaned = rawCode
    .trim()
    .replace(/^```(?:svg|xml|html)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const svgMatch = cleaned.match(/<svg[\s\S]*<\/svg>/i);
  if (svgMatch) {
    cleaned = svgMatch[0];
  }

  let intrinsicWidth = 800;
  let intrinsicHeight = 600;

  const openTagMatch = cleaned.match(/^<svg\b([^>]*)>/i);
  if (openTagMatch) {
    const attrs = openTagMatch[1] || '';
    const vbMatch = attrs.match(/\bviewBox\s*=\s*["']\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i);
    const widthAttrMatch = attrs.match(/\bwidth\s*=\s*["']\s*([\d.]+)(px)?\s*["']/i);
    const heightAttrMatch = attrs.match(/\bheight\s*=\s*["']\s*([\d.]+)(px)?\s*["']/i);

    const vbW = vbMatch ? parseFloat(vbMatch[3]) : NaN;
    const vbH = vbMatch ? parseFloat(vbMatch[4]) : NaN;
    const attrW = widthAttrMatch ? parseFloat(widthAttrMatch[1]) : NaN;
    const attrH = heightAttrMatch ? parseFloat(heightAttrMatch[1]) : NaN;

    if (Number.isFinite(vbW) && vbW > 0 && Number.isFinite(vbH) && vbH > 0) {
      intrinsicWidth = Math.round(vbW);
      intrinsicHeight = Math.round(vbH);
    } else if (Number.isFinite(attrW) && attrW > 0 && Number.isFinite(attrH) && attrH > 0) {
      intrinsicWidth = Math.round(attrW);
      intrinsicHeight = Math.round(attrH);
    }

    let nextAttrs = attrs
      .replace(/\s+width\s*=\s*["'][^"']*["']/gi, '')
      .replace(/\s+height\s*=\s*["'][^"']*["']/gi, '');

    if (!/\bxmlns\s*=/i.test(nextAttrs)) {
      nextAttrs += ' xmlns="http://www.w3.org/2000/svg"';
    }
    if (!/\bviewBox\s*=/i.test(nextAttrs)) {
      nextAttrs += ` viewBox="0 0 ${intrinsicWidth} ${intrinsicHeight}"`;
    }
    nextAttrs += ` width="${intrinsicWidth}" height="${intrinsicHeight}"`;

    cleaned = `<svg${nextAttrs}>${cleaned.slice(openTagMatch[0].length)}`;
  }

  return {
    svgHtml: cleaned,
    intrinsicWidth,
    intrinsicHeight,
  };
}

function buildSvgSrcDoc(code: string, canvasBg: 'dark' | 'light'): PreviewBundleResult {
  const bg =
    canvasBg === 'light'
      ? 'background-color:#f8fafc;background-image:radial-gradient(#cbd5e1 1px,transparent 1px);background-size:16px 16px;'
      : 'background-color:#0b1120;background-image:radial-gradient(#1e293b 1px,transparent 1px);background-size:16px 16px;';

  const { svgHtml, intrinsicWidth, intrinsicHeight } = normalizeSvgForLivePreview(code);
  const maxStageWidth = Math.min(Math.max(intrinsicWidth, 320), 1600);
  const aspectRatio = `${intrinsicWidth} / ${intrinsicHeight}`;

  const srcDoc = `<!doctype html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      min-height: 100vh;
      overflow: auto;
      ${bg}
    }
    body {
      padding: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .svg-stage {
      width: 100%;
      max-width: ${maxStageWidth}px;
      margin: auto;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .svg-stage > svg {
      width: 100%;
      max-width: 100%;
      height: auto;
      aspect-ratio: ${aspectRatio};
      max-height: calc(100vh - 32px);
      display: block;
      flex-shrink: 0;
    }
  </style>
</head>
<body>
<div class="svg-stage">
${svgHtml}
</div>
${PREVIEW_ERROR_SCRIPT}
${PREVIEW_PICKER_SCRIPT}
</body>
</html>`;

  return { srcDoc, bundledFiles: [], missingRefs: [] };
}

// ---------------------------------------------------------------------------
// React JSX / TSX Single & Multi-File Bundler
// ---------------------------------------------------------------------------

function extractLocalImportSpecs(code: string): string[] {
  const specs: string[] = [];
  const fromRe = /^\s*import\s+(?:type\s+)?[\s\S]*?\s+from\s+['"]([^'"]+)['"]\s*;?/gm;
  const bareRe = /^\s*import\s+['"]([^'"]+)['"]\s*;?/gm;
  for (const m of code.matchAll(fromRe)) {
    const spec = m[1];
    if (spec.startsWith('./') || spec.startsWith('../') || spec.startsWith('/')) {
      specs.push(spec);
    }
  }
  for (const m of code.matchAll(bareRe)) {
    const spec = m[1];
    if (spec.startsWith('./') || spec.startsWith('../') || spec.startsWith('/')) {
      specs.push(spec);
    }
  }
  return specs;
}

function collectJsxDependencyGraph(
  entryFilename: string,
  entryCode: string,
  projectFiles: PreviewBundleFile[]
): {
  modules: Record<string, string>;
  cssBlocks: Array<{ filename: string; content: string }>;
  bundledFiles: BundledAssetInfo[];
  missingRefs: string[];
} {
  const entryNorm = normalizePath(entryFilename || 'App.tsx');
  const modules: Record<string, string> = { [entryNorm]: entryCode };
  const cssBlocks: Array<{ filename: string; content: string }> = [];
  const bundledFiles: BundledAssetInfo[] = [];
  const missingRefs: string[] = [];
  const visited = new Set<string>([entryNorm.toLowerCase()]);

  const walk = (currentFile: string, currentCode: string, depth: number) => {
    if (depth > 8) return;
    const specs = extractLocalImportSpecs(currentCode);
    for (const spec of specs) {
      const target = resolveProjectFile(currentFile, spec, projectFiles, true);
      if (!target) {
        if (!missingRefs.includes(spec)) missingRefs.push(spec);
        continue;
      }
      const norm = normalizePath(target.filename);
      const lower = norm.toLowerCase();
      if (visited.has(lower)) continue;
      visited.add(lower);

      const kind = classifyAssetKind(target.filename);
      bundledFiles.push({ filename: target.filename, kind, reason: 'import' });

      if (kind === 'css') {
        const resolvedCss = resolveCssImports(
          target.filename,
          target.content,
          projectFiles,
          visited,
          bundledFiles,
          missingRefs
        );
        cssBlocks.push({ filename: target.filename, content: resolvedCss });
      } else {
        modules[norm] = target.content;
        if (kind !== 'json') {
          walk(norm, target.content, depth + 1);
        }
      }
    }
  };

  walk(entryNorm, entryCode, 0);

  return { modules, cssBlocks, bundledFiles, missingRefs };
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
      const msg = 'ไม่พบ React Component หลักสำหรับแสดงผล (แนะนำให้ export default Component)';
      if (window.__studioReportPreviewError) window.__studioReportPreviewError(msg, 'runtime');
      rootEl.innerHTML = '<div style="padding:16px;color:#fbbf24;font:13px monospace;">' + msg + '</div>';
      return;
    }
    const root = ReactDOM.createRoot(rootEl);
    root.render(React.createElement(Target));
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    if (window.__studioReportPreviewError) window.__studioReportPreviewError(msg, 'runtime');
    rootEl.innerHTML = '<pre style="padding:16px;color:#fecaca;background:#2a1215;border:1px solid #f43f5e66;border-radius:10px;white-space:pre-wrap;font:12px/1.5 monospace;">' + msg + '</pre>';
  }
})();`;
}

function buildMultiFileJsxSrcDoc(
  entryFilename: string,
  modules: Record<string, string>,
  cssBlocks: Array<{ filename: string; content: string }>,
  canvasBg: 'dark' | 'light'
): string {
  const bgColor = canvasBg === 'light' ? '#f8fafc' : '#0b1120';
  const textColor = canvasBg === 'light' ? '#0f172a' : '#e2e8f0';
  const entryNorm = normalizePath(entryFilename || 'App.tsx');

  const cssMarkup = cssBlocks
    .map(
      (b) =>
        `<style data-bundled-from="${b.filename.replace(/"/g, '&quot;')}">\n${escapeStyleContent(
          b.content
        )}\n</style>`
    )
    .join('\n');

  const safeModulesJson = JSON.stringify(modules).replace(/<\/script>/gi, '<\\/script>');
  const safeEntryJson = JSON.stringify(entryNorm);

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
  ${cssMarkup}
</head>
<body>
  <div id="root"><div style="color:#94a3b8;font-size:12px;">กำลังโหลด Multi-File React Preview...</div></div>
  ${PREVIEW_ERROR_SCRIPT}
  <script>
  (function() {
    var MODULES = ${safeModulesJson};
    var ENTRY = ${safeEntryJson};
    var CACHE = {};

    function normPath(p) {
      var parts = String(p || '').replace(/\\\\/g, '/').replace(/^\\/+/, '').split('/');
      var stack = [];
      for (var i = 0; i < parts.length; i++) {
        var seg = parts[i];
        if (!seg || seg === '.') continue;
        if (seg === '..') stack.pop();
        else stack.push(seg);
      }
      return stack.join('/');
    }

    function dirOf(p) {
      var idx = p.lastIndexOf('/');
      return idx >= 0 ? p.slice(0, idx) : '';
    }

    var LOWER_INDEX = {};
    Object.keys(MODULES).forEach(function(k) {
      LOWER_INDEX[k.toLowerCase()] = k;
    });

    function resolveKey(fromFile, spec) {
      var baseDir = dirOf(fromFile);
      var raw = spec.charAt(0) === '/' ? normPath(spec) : normPath(baseDir ? baseDir + '/' + spec : spec);
      var tries = [
        raw,
        raw + '.tsx', raw + '.ts', raw + '.jsx', raw + '.js', raw + '.json',
        raw + '/index.tsx', raw + '/index.ts', raw + '/index.jsx', raw + '/index.js'
      ];
      for (var i = 0; i < tries.length; i++) {
        var k = LOWER_INDEX[tries[i].toLowerCase()];
        if (k) return k;
      }
      return null;
    }

    // Lightweight icon proxy so lucide-react imports never crash preview
    var lucideProxy = new Proxy({}, {
      get: function(_t, prop) {
        if (prop === '__esModule') return true;
        return function FallbackIcon(props) {
          var cls = (props && props.className) || 'w-4 h-4';
          return React.createElement('svg', {
            className: cls,
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 2,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            'data-icon': String(prop)
          }, React.createElement('circle', { cx: 12, cy: 12, r: 9 }));
        };
      }
    });

    function loadModule(key) {
      if (CACHE[key]) return CACHE[key].exports;
      var src = MODULES[key];
      if (typeof src !== 'string') {
        throw new Error('ไม่พบโมดูล ' + key);
      }
      var mod = { exports: {} };
      CACHE[key] = mod;

      if (/\\.json$/i.test(key)) {
        mod.exports = JSON.parse(src);
        return mod.exports;
      }

      var localRequire = function(spec) {
        if (spec === 'react') {
          return Object.assign({ __esModule: true, default: React }, React);
        }
        if (spec === 'react-dom' || spec === 'react-dom/client') {
          return Object.assign({ __esModule: true, default: ReactDOM }, ReactDOM);
        }
        if (spec === 'lucide-react') {
          return lucideProxy;
        }
        if (/\\.css$/i.test(spec)) {
          return {};
        }
        if (spec.indexOf('./') === 0 || spec.indexOf('../') === 0 || spec.indexOf('/') === 0) {
          var resolved = resolveKey(key, spec);
          if (!resolved) {
            throw new Error('ไม่พบไฟล์ที่ import "' + spec + '" จาก ' + key);
          }
          return loadModule(resolved);
        }
        return {};
      };

      var transformed = Babel.transform(src, {
        filename: key,
        presets: [
          ['env', { modules: 'commonjs' }],
          'react',
          'typescript'
        ]
      }).code;

      var fn = new Function(
        'module', 'exports', 'require', 'React', 'ReactDOM',
        'const { useState, useEffect, useMemo, useRef, useCallback, useReducer, useContext, createContext, Fragment } = React;\n' +
        transformed
      );
      fn(mod, mod.exports, localRequire, React, ReactDOM);
      return mod.exports;
    }

    try {
      var rootEl = document.getElementById('root');
      var entryExports = loadModule(ENTRY);
      var Target = entryExports && (entryExports.default || entryExports);
      if (typeof Target !== 'function' && entryExports && typeof entryExports === 'object') {
        var keys = Object.keys(entryExports);
        for (var i = 0; i < keys.length; i++) {
          if (/^[A-Z]/.test(keys[i]) && typeof entryExports[keys[i]] === 'function') {
            Target = entryExports[keys[i]];
            break;
          }
        }
      }
      if (typeof Target !== 'function') {
        var msg = 'ไม่พบ React Component หลักสำหรับแสดงผล (แนะนำให้ export default Component)';
        if (window.__studioReportPreviewError) window.__studioReportPreviewError(msg, 'runtime');
        rootEl.innerHTML = '<div style="padding:16px;color:#fbbf24;font:13px monospace;">' + msg + '</div>';
        return;
      }
      var root = ReactDOM.createRoot(rootEl);
      root.render(React.createElement(Target));
    } catch (err) {
      var errMsg = err && err.message ? err.message : String(err);
      var errKind = /babel|syntaxerror|unexpected token/i.test(errMsg) ? 'babel' : 'runtime';
      if (window.__studioReportPreviewError) window.__studioReportPreviewError(errMsg, errKind);
      var rootNode = document.getElementById('root');
      if (rootNode) {
        rootNode.innerHTML = '<pre style="padding:16px;color:#fecaca;background:#2a1215;border:1px solid #f43f5e66;border-radius:10px;white-space:pre-wrap;font:12px/1.5 monospace;">' + errMsg.replace(/</g, '&lt;') + '</pre>';
      }
    }
  })();
  </script>
  ${PREVIEW_PICKER_SCRIPT}
</body>
</html>`;
}

function buildJsxSrcDoc(
  code: string,
  canvasBg: 'dark' | 'light',
  options?: BuildPreviewOptions
): PreviewBundleResult {
  const enableBundling =
    options?.enableBundling !== false &&
    Array.isArray(options?.projectFiles) &&
    options.projectFiles.length > 0;
  const entryFilename = options?.entryFilename || 'App.tsx';

  if (enableBundling && options?.projectFiles) {
    const graph = collectJsxDependencyGraph(entryFilename, code, options.projectFiles);
    const hasLocalModules = Object.keys(graph.modules).length > 1;
    const hasLocalCss = graph.cssBlocks.length > 0;

    if (hasLocalModules) {
      return {
        srcDoc: buildMultiFileJsxSrcDoc(entryFilename, graph.modules, graph.cssBlocks, canvasBg),
        bundledFiles: graph.bundledFiles,
        missingRefs: graph.missingRefs,
      };
    }

    if (hasLocalCss || graph.missingRefs.length > 0) {
      const cssMarkup = graph.cssBlocks
        .map(
          (b) =>
            `<style data-bundled-from="${b.filename.replace(/"/g, '&quot;')}">\n${escapeStyleContent(
              b.content
            )}\n</style>`
        )
        .join('\n');
      const base = buildSingleFileJsxSrcDoc(code, canvasBg, cssMarkup);
      return {
        srcDoc: base,
        bundledFiles: graph.bundledFiles,
        missingRefs: graph.missingRefs,
      };
    }
  }

  return {
    srcDoc: buildSingleFileJsxSrcDoc(code, canvasBg, ''),
    bundledFiles: [],
    missingRefs: [],
  };
}

function buildSingleFileJsxSrcDoc(
  code: string,
  canvasBg: 'dark' | 'light',
  extraHeadCss: string
): string {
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
  ${extraHeadCss}
</head>
<body>
  <div id="root"><div style="color:#94a3b8;font-size:12px;">กำลังเรนเดอร์ React UI Preview...</div></div>
  ${PREVIEW_ERROR_SCRIPT}
  <script>
    const { useState, useEffect, useMemo, useRef, useCallback, useReducer, useContext, createContext, Fragment } = React;
  </script>
  <script type="text/babel" data-presets="react,typescript">
${safeScript}
  </script>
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

  function rgbToHex(rgb) {
    if (!rgb || rgb === 'transparent' || rgb === 'rgba(0, 0, 0, 0)') return '';
    var m = String(rgb).match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/i);
    if (!m) return '';
    var r = Number(m[1]).toString(16).padStart(2, '0');
    var g = Number(m[2]).toString(16).padStart(2, '0');
    var b = Number(m[3]).toString(16).padStart(2, '0');
    return '#' + r + g + b;
  }

  function readComputedStyle(el) {
    try {
      var cs = window.getComputedStyle(el);
      return {
        color: rgbToHex(cs.color) || '#e2e8f0',
        backgroundColor: rgbToHex(cs.backgroundColor) || '',
        fontSizePx: Math.round(parseFloat(cs.fontSize) || 14),
        paddingPx: Math.round(parseFloat(cs.paddingTop) || 0),
        borderRadiusPx: Math.round(parseFloat(cs.borderRadius) || 0),
        fontWeight: String(cs.fontWeight || '400')
      };
    } catch (_) {
      return undefined;
    }
  }

  var savedInlineStyle = null;

  document.addEventListener('click', function(e) {
    if (!enabled) return;
    var el = e.target;
    if (isOverlay(el)) return;
    e.preventDefault();
    e.stopPropagation();
    ensureOverlays();
    if (lastLockedEl && savedInlineStyle !== null) {
      lastLockedEl.setAttribute('style', savedInlineStyle);
    }
    lastLockedEl = el;
    savedInlineStyle = el.getAttribute('style') || '';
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
        height: Math.round(rect.height),
        computedStyle: readComputedStyle(el)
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
      if (lastLockedEl && savedInlineStyle !== null) {
        lastLockedEl.setAttribute('style', savedInlineStyle);
      }
      lastLockedEl = null;
      savedInlineStyle = null;
      if (lockedBox) lockedBox.style.display = 'none';
    } else if (data.type === '__studio_style_preview' && lastLockedEl) {
      if (data.reset) {
        lastLockedEl.setAttribute('style', savedInlineStyle || '');
      } else if (data.styles && typeof data.styles === 'object') {
        var st = data.styles;
        if (st.color) lastLockedEl.style.color = st.color;
        if (st.backgroundColor) lastLockedEl.style.backgroundColor = st.backgroundColor;
        if (typeof st.fontSizePx === 'number') lastLockedEl.style.fontSize = st.fontSizePx + 'px';
        if (typeof st.paddingPx === 'number') lastLockedEl.style.padding = st.paddingPx + 'px';
        if (typeof st.borderRadiusPx === 'number') lastLockedEl.style.borderRadius = st.borderRadiusPx + 'px';
      }
      refreshLockedBox();
    }
  });
})();
</script>
`;

export function buildSandboxedBundle(
  kind: UIPreviewKind,
  code: string,
  canvasBg: 'dark' | 'light' = 'dark',
  options?: BuildPreviewOptions
): PreviewBundleResult {
  if (kind === 'svg') return buildSvgSrcDoc(code, canvasBg);
  if (kind === 'jsx') return buildJsxSrcDoc(code, canvasBg, options);
  return buildHtmlSrcDoc(code, canvasBg, options);
}

export function buildSandboxedSrcDoc(
  kind: UIPreviewKind,
  code: string,
  canvasBg: 'dark' | 'light' = 'dark',
  options?: BuildPreviewOptions
): string {
  return buildSandboxedBundle(kind, code, canvasBg, options).srcDoc;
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
