import { ReviewTestProviders } from '../../ReviewTestProviders';
import { testDiffFile, testHunkRows } from '../../test-helpers';
import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DiffFile } from '@self-review/types';
import type { ReviewAdapter } from '../../adapter';
import { ReviewAdapterProvider } from '../../context/ReviewAdapterContext';
import UnifiedView from './UnifiedView';
import SplitView from './SplitView';

afterEach(() => window.getSelection()?.removeAllRanges());

const file: DiffFile = testDiffFile('a.ts', {
  hunks: [testHunkRows('@@ -5,2 +5,2 @@', [' kept', '-removed', '+added'])],
});

function renderView(View: typeof UnifiedView) {
  const onDragStart = vi.fn();
  const writeClipboard = vi.fn(async () => {});
  const adapter = { loadDiff: vi.fn(), writeClipboard } as unknown as ReviewAdapter;
  const view = render(
    <ReviewTestProviders initialFiles={[file]}>
      <ReviewAdapterProvider adapter={adapter}>
        <View
          file={file}
          commentRange={null}
          dragState={null}
          onDragStart={onDragStart}
          onCancelComment={vi.fn()}
          onCommentSaved={vi.fn()}
        />
      </ReviewAdapterProvider>
    </ReviewTestProviders>
  );
  return { ...view, onDragStart, writeClipboard };
}

const row = (container: HTMLElement, side: 'old' | 'new', line: number) =>
  container.querySelector<HTMLElement>(`[data-line-side="${side}"][data-line-number="${line}"]`)!;

it.each([
  ['unified', UnifiedView, 1],
  ['split', SplitView, 6],
] as const)(
  'comments on and copies a %s row from its context menu',
  async (_, View, coordinate) => {
    const { container, onDragStart, writeClipboard } = renderView(View);
    fireEvent.contextMenu(row(container, 'old', 6));
    let menu = await screen.findByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map(item => item.textContent)
    ).toEqual(['Comment on old line 6', 'Copy line']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Comment on old line 6' }));
    expect(onDragStart).toHaveBeenCalledExactlyOnceWith(coordinate, 'old', true);

    fireEvent.contextMenu(row(container, 'new', 6));
    menu = await screen.findByRole('menu');
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Copy line' }));
    expect(writeClipboard).toHaveBeenCalledExactlyOnceWith('added');
  }
);

it('keeps the browser menu when text in the code is selected', () => {
  const { container } = renderView(UnifiedView);
  const code = row(container, 'new', 6).querySelector('code')!;
  const range = document.createRange();
  range.selectNodeContents(code);
  window.getSelection()!.addRange(range);
  const event = fireEvent.contextMenu(code);
  expect(event).toBe(true);
  expect(screen.queryByRole('menu')).toBeNull();
});
