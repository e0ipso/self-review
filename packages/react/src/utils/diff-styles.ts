import type { DiffFile, DiffLine } from '@self-review/types';

export function getLineBg(line: DiffLine | null): string {
  if (!line) return '';
  if (line.type === 'addition') return 'bg-diff-add';
  if (line.type === 'deletion') return 'bg-diff-del';
  return '';
}

export function getGutterBg(line: DiffLine | null): string {
  if (!line) return 'bg-window/60';
  if (line.type === 'addition') return 'bg-diff-add-gutter';
  if (line.type === 'deletion') return 'bg-diff-del-gutter';
  return 'bg-window/60';
}

export function getFileStats(file: DiffFile): { additions: number; deletions: number } {
  let additions = 0;
  let deletions = 0;
  for (const hunk of file.hunks) {
    for (const line of hunk.lines) {
      if (line.type === 'addition') additions++;
      if (line.type === 'deletion') deletions++;
    }
  }
  return { additions, deletions };
}

export function getChangeTypeInfo(changeType: DiffFile['changeType']): {
  label: string;
  className: string;
} {
  switch (changeType) {
    case 'added':
      return { label: 'A', className: 'bg-status-added/12 text-status-added' };
    case 'modified':
      return { label: 'M', className: 'bg-status-modified/12 text-status-modified' };
    case 'deleted':
      return { label: 'D', className: 'bg-status-deleted/12 text-status-deleted' };
    case 'renamed':
      return { label: 'R', className: 'bg-status-renamed/12 text-status-renamed' };
    case 'copied':
      return { label: 'C', className: 'bg-status-copied/12 text-status-copied' };
    default:
      return { label: '?', className: '' };
  }
}
