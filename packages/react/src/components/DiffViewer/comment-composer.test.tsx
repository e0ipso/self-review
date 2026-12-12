import { ReviewTestProviders } from '../../ReviewTestProviders';
import { testDiffFile, testHunkRows } from '../../test-helpers';
import React from 'react';
import { it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { DiffFile } from '@self-review/types';
import FileSection from './FileSection';
const file: DiffFile = testDiffFile('a.ts', {
  hunks: [testHunkRows('@@ -1 +1 @@', [' context'])],
});
function Tree({ mode, collapsed = false }: { mode: 'split' | 'unified'; collapsed?: boolean }) {
  const [expanded, setExpanded] = React.useState(!collapsed);
  return (
    <ReviewTestProviders initialFiles={[file]}>
      <FileSection
        file={file}
        viewMode={mode}
        expanded={expanded}
        onToggleExpanded={() => setExpanded(previous => !previous)}
      />
    </ReviewTestProviders>
  );
}
it('opens and focuses the file composer when its section was collapsed', () => {
  render(<Tree mode='unified' collapsed />);
  fireEvent.click(screen.getByTestId('add-file-comment-a.ts'));
  const textarea = screen.getByTestId('comment-input').querySelector('textarea');
  expect(textarea).not.toBeNull();
  expect(document.activeElement).toBe(textarea);
});
it.each(['split', 'unified'] as const)(
  'opens an old-side context comment from the %s keyboard gutter',
  mode => {
    render(<Tree mode={mode} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Comment on old line 1' }), {
      key: 'Enter',
    });
    expect(screen.getAllByTestId('comment-input')).toHaveLength(1);
    expect(document.activeElement).toBe(
      screen.getByTestId('comment-input').querySelector('textarea')
    );
  }
);
