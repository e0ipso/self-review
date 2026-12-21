import { ReviewTestProviders } from '../../ReviewTestProviders';
import { testDiffFile, testHunkRows } from '../../test-helpers';
import React from 'react';
import { fireEvent, render, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { DiffFile } from '@self-review/types';
import type { GuideHunkPart } from '../../../../core/src/guide-chapters';
import UnifiedView from './UnifiedView';
import SplitView from './SplitView';

const file: DiffFile = testDiffFile('a.txt', {
  hunks: [
    testHunkRows('@@ -3,1 +3,2 @@', [' a0', '+a1']),
    testHunkRows('@@ -10,1 +11,2 @@', [' b0', '+b1']),
    testHunkRows('@@ -20,1 +22,2 @@', [' c0', '+c1']),
  ],
});

function renderParts(View: typeof UnifiedView, shown: DiffFile, hunkParts: GuideHunkPart[]) {
  const expand = vi.fn();
  const { container } = render(
    <ReviewTestProviders initialFiles={[shown]}>
      <View
        file={shown}
        hunkParts={hunkParts}
        commentRange={null}
        dragState={null}
        onDragStart={vi.fn()}
        onCancelComment={vi.fn()}
        onCommentSaved={vi.fn()}
        isExpandable
        onExpandContext={expand}
        totalLines={40}
      />
    </ReviewTestProviders>
  );
  const unique = (values: (string | null)[]) => [...new Set(values)];
  return {
    expand,
    source: unique([...container.querySelectorAll('code')].map(node => node.textContent)),
    headers: [...container.querySelectorAll('.hunk-header')].map(node => node.textContent),
    bars: [...container.querySelectorAll<HTMLElement>('.expand-context-bar')],
  };
}

it.each([UnifiedView, SplitView])(
  'renders only the given hunks and offers expansion only where no other hunk lies between',
  View => {
    const { expand, source, headers, bars } = renderParts(View, file, [
      { hunkIndex: 0, start: 0, end: 2 },
      { hunkIndex: 2, start: 0, end: 2 },
    ]);
    expect(source).toEqual(['a0', 'a1', 'c0', 'c1']);
    expect(headers).toEqual(['@@ -3,1 +3,2 @@', '@@ -20,1 +22,2 @@']);
    // The gap above the last hunk borders the hidden middle hunk, so it has no controls.
    expect(bars).toHaveLength(2);
    bars.forEach(bar => fireEvent.click(within(bar).getByText(/^Show \d+ hidden lines$/)));
    expect(expand.mock.calls).toEqual([
      ['all', 0, 'top'],
      ['all', 2, 'bottom'],
    ]);
  }
);

it.each([UnifiedView, SplitView])(
  'starts a part cut from a merged hunk with its own header and no expansion above it',
  View => {
    const merged = testDiffFile('a.txt', {
      hunks: [testHunkRows('@@ -1,6 +1,8 @@', [' a', '+b', ' c', ' d', ' e', ' f', '+g', ' h'])],
    });
    const { source, headers, bars } = renderParts(View, merged, [
      { hunkIndex: 0, start: 4, end: 8 },
    ]);
    expect(source).toEqual(['e', 'f', 'g', 'h']);
    expect(headers).toEqual(['@@ -4,3 +5,4 @@']);
    // Only the trailing gap after the file's last hunk.
    expect(bars).toHaveLength(1);
  }
);
