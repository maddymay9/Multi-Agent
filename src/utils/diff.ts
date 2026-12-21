export interface DiffLine {
  type: 'unchanged' | 'added' | 'removed';
  oldLineNo: number | null;
  newLineNo: number | null;
  text: string;
}

export interface DiffResult {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
}

/**
 * Computes a clean line-by-line unified diff between oldText and newText.
 * Uses prefix/suffix trimming plus bounded LCS DP for fast, deterministic diffs.
 */
export function computeLineDiff(oldText: string, newText: string): DiffResult {
  const oldLines = oldText === '' ? [] : oldText.split('\n');
  const newLines = newText === '' ? [] : newText.split('\n');

  let prefix = 0;
  while (
    prefix < oldLines.length &&
    prefix < newLines.length &&
    oldLines[prefix] === newLines[prefix]
  ) {
    prefix++;
  }

  let oldEnd = oldLines.length - 1;
  let newEnd = newLines.length - 1;
  while (oldEnd >= prefix && newEnd >= prefix && oldLines[oldEnd] === newLines[newEnd]) {
    oldEnd--;
    newEnd--;
  }

  const result: DiffLine[] = [];
  let addedCount = 0;
  let removedCount = 0;

  for (let i = 0; i < prefix; i++) {
    result.push({
      type: 'unchanged',
      oldLineNo: i + 1,
      newLineNo: i + 1,
      text: oldLines[i],
    });
  }

  const midOld = oldLines.slice(prefix, oldEnd + 1);
  const midNew = newLines.slice(prefix, newEnd + 1);

  const m = midOld.length;
  const n = midNew.length;

  // Guard against extreme matrix sizes
  if (m * n > 250000) {
    for (let i = 0; i < m; i++) {
      removedCount++;
      result.push({
        type: 'removed',
        oldLineNo: prefix + i + 1,
        newLineNo: null,
        text: midOld[i],
      });
    }
    for (let j = 0; j < n; j++) {
      addedCount++;
      result.push({
        type: 'added',
        oldLineNo: null,
        newLineNo: prefix + j + 1,
        text: midNew[j],
      });
    }
  } else {
    const dp: number[][] = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        if (midOld[i] === midNew[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < m && j < n) {
      if (midOld[i] === midNew[j]) {
        result.push({
          type: 'unchanged',
          oldLineNo: prefix + i + 1,
          newLineNo: prefix + j + 1,
          text: midOld[i],
        });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        removedCount++;
        result.push({
          type: 'removed',
          oldLineNo: prefix + i + 1,
          newLineNo: null,
          text: midOld[i],
        });
        i++;
      } else {
        addedCount++;
        result.push({
          type: 'added',
          oldLineNo: null,
          newLineNo: prefix + j + 1,
          text: midNew[j],
        });
        j++;
      }
    }

    while (i < m) {
      removedCount++;
      result.push({
        type: 'removed',
        oldLineNo: prefix + i + 1,
        newLineNo: null,
        text: midOld[i],
      });
      i++;
    }

    while (j < n) {
      addedCount++;
      result.push({
        type: 'added',
        oldLineNo: null,
        newLineNo: prefix + j + 1,
        text: midNew[j],
      });
      j++;
    }
  }

  for (let s = oldEnd + 1, t = newEnd + 1; s < oldLines.length; s++, t++) {
    result.push({
      type: 'unchanged',
      oldLineNo: s + 1,
      newLineNo: t + 1,
      text: oldLines[s],
    });
  }

  return { lines: result, addedCount, removedCount };
}

export interface DiffHunk {
  id: string;
  index: number;
  /** Start index (inclusive) in full DiffResult.lines where this hunk's display begins (with context) */
  displayStartIdx: number;
  /** End index (inclusive) in full DiffResult.lines where this hunk's display ends (with context) */
  displayEndIdx: number;
  /** Exact contiguous range [changeStartIdx, changeEndIdx] of changed lines owned by this hunk */
  changeStartIdx: number;
  changeEndIdx: number;
  oldStartLine: number;
  oldLineCount: number;
  newStartLine: number;
  newLineCount: number;
  addedCount: number;
  removedCount: number;
  lines: DiffLine[];
}

export interface HunkedDiffResult {
  diff: DiffResult;
  hunks: DiffHunk[];
}

/**
 * Groups consecutive added/removed DiffLines (separated by <= contextLines * 2 unchanged lines)
 * into cleanly selectable hunks for Hunk-by-Hunk review and cherry-picking.
 */
export function computeDiffHunks(
  oldText: string,
  newText: string,
  contextLines = 3
): HunkedDiffResult {
  const diff = computeLineDiff(oldText, newText);
  const { lines } = diff;

  // Find raw change spans (contiguous non-unchanged indices)
  const rawSpans: Array<{ start: number; end: number }> = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i].type !== 'unchanged') {
      const start = i;
      while (i + 1 < lines.length && lines[i + 1].type !== 'unchanged') {
        i++;
      }
      rawSpans.push({ start, end: i });
    }
    i++;
  }

  if (rawSpans.length === 0) {
    return { diff, hunks: [] };
  }

  // Merge spans whose surrounding context overlaps or touches
  const merged: Array<{ start: number; end: number }> = [];
  for (const span of rawSpans) {
    const prev = merged[merged.length - 1];
    if (prev && span.start - prev.end - 1 <= contextLines * 2) {
      prev.end = span.end;
    } else {
      merged.push({ ...span });
    }
  }

  const hunks: DiffHunk[] = merged.map((span, idx) => {
    const displayStartIdx = Math.max(0, span.start - contextLines);
    const displayEndIdx = Math.min(lines.length - 1, span.end + contextLines);
    const slice = lines.slice(displayStartIdx, displayEndIdx + 1);

    let addedCount = 0;
    let removedCount = 0;
    let oldStartLine = 0;
    let newStartLine = 0;
    let oldLineCount = 0;
    let newLineCount = 0;

    for (const ln of slice) {
      if (ln.type === 'added') {
        addedCount++;
        newLineCount++;
        if (newStartLine === 0 && ln.newLineNo !== null) newStartLine = ln.newLineNo;
      } else if (ln.type === 'removed') {
        removedCount++;
        oldLineCount++;
        if (oldStartLine === 0 && ln.oldLineNo !== null) oldStartLine = ln.oldLineNo;
      } else {
        oldLineCount++;
        newLineCount++;
        if (oldStartLine === 0 && ln.oldLineNo !== null) oldStartLine = ln.oldLineNo;
        if (newStartLine === 0 && ln.newLineNo !== null) newStartLine = ln.newLineNo;
      }
    }

    return {
      id: `hunk-${idx + 1}`,
      index: idx,
      displayStartIdx,
      displayEndIdx,
      changeStartIdx: span.start,
      changeEndIdx: span.end,
      oldStartLine: oldStartLine || 1,
      oldLineCount,
      newStartLine: newStartLine || 1,
      newLineCount,
      addedCount,
      removedCount,
      lines: slice,
    };
  });

  return { diff, hunks };
}

/**
 * Reconstructs file content by applying ONLY the accepted hunk IDs from a HunkedDiffResult.
 * Unaccepted hunks keep their original (oldText) lines verbatim.
 */
export function applySelectedHunks(
  hunked: HunkedDiffResult,
  acceptedHunkIds: Set<string>
): string {
  const { diff, hunks } = hunked;
  if (hunks.length === 0) {
    return diff.lines
      .filter((l) => l.type !== 'added')
      .map((l) => l.text)
      .join('\n');
  }

  // Map each line index in diff.lines to the hunk that owns its change range
  const lineToHunk = new Map<number, DiffHunk>();
  for (const hunk of hunks) {
    for (let idx = hunk.changeStartIdx; idx <= hunk.changeEndIdx; idx++) {
      lineToHunk.set(idx, hunk);
    }
  }

  const outLines: string[] = [];
  for (let idx = 0; idx < diff.lines.length; idx++) {
    const line = diff.lines[idx];
    if (line.type === 'unchanged') {
      outLines.push(line.text);
      continue;
    }

    const owner = lineToHunk.get(idx);
    const accepted = owner ? acceptedHunkIds.has(owner.id) : false;

    if (accepted) {
      if (line.type === 'added') outLines.push(line.text);
    } else {
      if (line.type === 'removed') outLines.push(line.text);
    }
  }

  return outLines.join('\n');
}

