import {
  AIFileOperation,
  AppliedFileOp,
  PatchFailure,
  ProjectFile,
} from '../types';

export interface FileEngineResult {
  nextFiles: ProjectFile[];
  appliedOps: AppliedFileOp[];
  focusFileId: string | null;
}

function normalizeFilename(raw: string): string {
  return raw.trim().replace(/^\.\//, '').replace(/^\/+/, '');
}

function findScopedFileIndex(
  files: ProjectFile[],
  filename: string,
  targetSessionId?: string | null
): number {
  const normTarget = normalizeFilename(filename).toLowerCase();
  // 1. Prefer an existing file explicitly scoped to this chat session
  if (targetSessionId) {
    const scopedIdx = files.findIndex(
      (f) =>
        f.sessionId === targetSessionId &&
        normalizeFilename(f.filename).toLowerCase() === normTarget
    );
    if (scopedIdx >= 0) return scopedIdx;
  }
  // 2. Fallback to a shared team-wide file (sessionId null/undefined)
  const sharedIdx = files.findIndex(
    (f) =>
      !f.sessionId &&
      normalizeFilename(f.filename).toLowerCase() === normTarget
  );
  if (sharedIdx >= 0) return sharedIdx;

  // 3. When no targetSessionId specified (legacy), match any file
  if (!targetSessionId) {
    return files.findIndex(
      (f) => normalizeFilename(f.filename).toLowerCase() === normTarget
    );
  }
  return -1;
}

/**
 * Applies AI file_operations cleanly while preserving full version history and per-chat file isolation.
 * Never mutates files scoped to a different chat session.
 * Never crashes on unmatched patch targets—records PatchFailure entries for user recovery.
 */
export function applyAIFileOperations(
  existingFiles: ProjectFile[],
  operations: AIFileOperation[],
  authorLabel: string,
  options?: { targetSessionId?: string | null }
): FileEngineResult {
  if (!operations || operations.length === 0) {
    return { nextFiles: existingFiles, appliedOps: [], focusFileId: null };
  }

  const targetSessionId = options?.targetSessionId ?? null;
  const nextFiles = existingFiles.map((f) => ({
    ...f,
    versions: [...f.versions],
  }));
  const appliedOps: AppliedFileOp[] = [];
  let focusFileId: string | null = null;

  for (const op of operations) {
    const filename = normalizeFilename(op.filename || '');
    if (!filename) continue;

    const summary = op.summary?.trim() || `${op.action} ${filename}`;
    const existingIdx = findScopedFileIndex(nextFiles, filename, targetSessionId);
    const now = Date.now();

    if (op.action === 'create' || op.action === 'overwrite') {
      const nextContent = typeof op.content === 'string' ? op.content : '';
      if (existingIdx >= 0) {
        const file = nextFiles[existingIdx];
        const nextVersion =
          file.versions.length > 0
            ? file.versions[file.versions.length - 1].version + 1
            : 1;
        file.content = nextContent;
        file.updatedAt = now;
        file.versions.push({
          version: nextVersion,
          content: nextContent,
          timestamp: now,
          summary,
          author: authorLabel,
        });
        focusFileId = file.id;
        appliedOps.push({
          fileId: file.id,
          filename: file.filename,
          action: op.action,
          summary,
          version: nextVersion,
          status: 'applied',
          failures: [],
        });
      } else {
        const newFile: ProjectFile = {
          id: `file-${now}-${Math.random().toString(36).slice(2, 7)}`,
          filename,
          content: nextContent,
          updatedAt: now,
          sessionId: targetSessionId,
          versions: [
            {
              version: 1,
              content: nextContent,
              timestamp: now,
              summary,
              author: authorLabel,
            },
          ],
        };
        nextFiles.push(newFile);
        focusFileId = newFile.id;
        appliedOps.push({
          fileId: newFile.id,
          filename,
          action: 'create',
          summary,
          version: 1,
          status: 'applied',
          failures: [],
        });
      }
      continue;
    }

    // Handle patch operation
    if (op.action === 'patch') {
      const patches = Array.isArray(op.patches) ? op.patches : [];

      if (existingIdx < 0) {
        if (typeof op.content === 'string' && op.content.length > 0) {
          const newFile: ProjectFile = {
            id: `file-${now}-${Math.random().toString(36).slice(2, 7)}`,
            filename,
            content: op.content,
            updatedAt: now,
            sessionId: targetSessionId,
            versions: [
              {
                version: 1,
                content: op.content,
                timestamp: now,
                summary,
                author: authorLabel,
              },
            ],
          };
          nextFiles.push(newFile);
          focusFileId = newFile.id;
          appliedOps.push({
            fileId: newFile.id,
            filename,
            action: 'create',
            summary,
            version: 1,
            status: 'applied',
            failures: [],
          });
        } else {
          const failures: PatchFailure[] =
            patches.length > 0
              ? patches.map((p) => ({
                  filename,
                  summary,
                  target: p.target || '',
                  replacement: p.replacement || '',
                  reason: `ไม่พบไฟล์ "${filename}" ในโปรเจค`,
                }))
              : [
                  {
                    filename,
                    summary,
                    target: '',
                    replacement: '',
                    reason: `ไม่พบไฟล์ "${filename}" และไม่มีเนื้อหาสำหรับสร้างไฟล์ใหม่`,
                  },
                ];
          appliedOps.push({
            filename,
            action: 'patch',
            summary,
            version: 0,
            status: 'failed',
            failures,
          });
        }
        continue;
      }

      const file = nextFiles[existingIdx];
      let updatedContent = file.content;
      const failures: PatchFailure[] = [];
      let appliedCount = 0;

      for (const patch of patches) {
        const target = patch.target ?? '';
        const replacement = patch.replacement ?? '';

        if (!target) {
          failures.push({
            filename: file.filename,
            summary,
            target,
            replacement,
            reason: 'ข้อความ target ว่างเปล่า ไม่สามารถระบุตำแหน่งที่จะแก้ได้',
          });
          continue;
        }

        const exactIndex = updatedContent.indexOf(target);
        if (exactIndex !== -1) {
          updatedContent =
            updatedContent.slice(0, exactIndex) +
            replacement +
            updatedContent.slice(exactIndex + target.length);
          appliedCount++;
        } else {
          const normalizedContent = updatedContent.replace(/\r\n/g, '\n');
          const normalizedTarget = target.replace(/\r\n/g, '\n');
          const normIdx = normalizedContent.indexOf(normalizedTarget);
          if (normIdx !== -1) {
            updatedContent =
              normalizedContent.slice(0, normIdx) +
              replacement.replace(/\r\n/g, '\n') +
              normalizedContent.slice(normIdx + normalizedTarget.length);
            appliedCount++;
          } else {
            failures.push({
              filename: file.filename,
              summary,
              target,
              replacement,
              reason: 'ไม่พบข้อความเดิมที่ตรงกันเป๊ะในไฟล์ (อาจมีการแก้ไขไฟล์ไปก่อนหน้านี้)',
            });
          }
        }
      }

      if (appliedCount > 0) {
        const nextVersion =
          file.versions.length > 0
            ? file.versions[file.versions.length - 1].version + 1
            : 1;
        file.content = updatedContent;
        file.updatedAt = now;
        file.versions.push({
          version: nextVersion,
          content: updatedContent,
          timestamp: now,
          summary,
          author: authorLabel,
        });
        focusFileId = file.id;
        appliedOps.push({
          fileId: file.id,
          filename: file.filename,
          action: 'patch',
          summary,
          version: nextVersion,
          status: failures.length > 0 ? 'partial' : 'applied',
          failures,
        });
      } else {
        appliedOps.push({
          fileId: file.id,
          filename: file.filename,
          action: 'patch',
          summary,
          version:
            file.versions.length > 0
              ? file.versions[file.versions.length - 1].version
              : 1,
          status: 'failed',
          failures:
            failures.length > 0
              ? failures
              : [
                  {
                    filename: file.filename,
                    summary,
                    target: '',
                    replacement: '',
                    reason: 'AI ส่งคำสั่ง patch โดยไม่มีรายการ patches ที่ใช้งานได้',
                  },
                ],
        });
      }
    }
  }

  return { nextFiles, appliedOps, focusFileId };
}

/**
 * Computes the old and proposed content for a PendingFileProposal so the user
 * can inspect a real red/green diff before clicking Accept or Reject.
 */
export function previewProposalContent(
  existingFiles: ProjectFile[],
  proposal: {
    filename: string;
    action: 'create' | 'overwrite' | 'patch';
    content?: string;
    patches?: Array<{ target: string; replacement: string }>;
  },
  targetSessionId?: string | null
): { oldContent: string; proposedContent: string; isNewFile: boolean } {
  const existingIdx = findScopedFileIndex(existingFiles, proposal.filename, targetSessionId);
  const existing = existingIdx >= 0 ? existingFiles[existingIdx] : undefined;
  const oldContent = existing?.content ?? '';

  if (proposal.action === 'create' || proposal.action === 'overwrite') {
    return {
      oldContent,
      proposedContent: proposal.content ?? '',
      isNewFile: !existing,
    };
  }

  // Patch simulation
  let nextContent = oldContent;
  const patches = Array.isArray(proposal.patches) ? proposal.patches : [];
  for (const p of patches) {
    if (!p.target) continue;
    const idx = nextContent.indexOf(p.target);
    if (idx !== -1) {
      nextContent =
        nextContent.slice(0, idx) + p.replacement + nextContent.slice(idx + p.target.length);
    } else {
      const normC = nextContent.replace(/\r\n/g, '\n');
      const normT = p.target.replace(/\r\n/g, '\n');
      const nIdx = normC.indexOf(normT);
      if (nIdx !== -1) {
        nextContent =
          normC.slice(0, nIdx) +
          p.replacement.replace(/\r\n/g, '\n') +
          normC.slice(nIdx + normT.length);
      }
    }
  }
  return {
    oldContent,
    proposedContent: nextContent,
    isNewFile: !existing,
  };
}

