import type { DiffFile } from '@self-review/types';

/** The path a diff entry is reviewed under: the new path, or the old one for a deletion. */
export function diffFilePath(file: Pick<DiffFile, 'newPath' | 'oldPath'>): string {
  return file.newPath || file.oldPath;
}
