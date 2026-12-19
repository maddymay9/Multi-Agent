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
