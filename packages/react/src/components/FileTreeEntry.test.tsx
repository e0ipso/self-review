import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FileTreeEntry, type FileTreeEntryProps } from './FileTreeEntry';
import { testDiffFile } from '../test-helpers';

function renderEntry(props: Partial<FileTreeEntryProps> = {}) {
  render(
    <FileTreeEntry
      file={testDiffFile('src/a.ts')}
      rowKey='a'
      isActive={false}
      isTabStop
      commentCount={0}
      viewed={false}
      onScrollToFile={vi.fn()}
      onToggleViewed={vi.fn()}
      {...props}
    />
  );
  return screen.getByTestId('file-entry-src/a.ts');
}

describe('FileTreeEntry', () => {
  it('marks the selected row with the glass lens', () => {
    const row = renderEntry({ isActive: true });
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(row.classList.contains('glass-lens')).toBe(true);
  });

  it('leaves the other rows clear', () => {
    const row = renderEntry();
    expect(row.getAttribute('aria-selected')).toBe('false');
    expect(row.classList.contains('glass-lens')).toBe(false);
  });

  it('draws the change type as a tinted badge without a ring', () => {
    const badge = renderEntry().querySelector('.change-type-badge');
    expect(badge?.className).toContain('bg-current/10');
    expect(badge?.className).toContain('text-status-modified');
    expect(badge?.className).not.toContain('bg-status-modified/12');
    expect(badge?.className).not.toMatch(/\bring-/);
  });
});
