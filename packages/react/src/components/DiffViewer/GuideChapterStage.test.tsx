import React from 'react';
import axe from 'axe-core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';
import type { ReviewAdapter } from '../../adapter';
import { ReviewPanel } from '../../ReviewPanel';
import { useGuide, type GuideContextValue } from '../../context/GuideContext';
import { testDiffFile, testHunkRows } from '../../test-helpers';

// src/retry.ts has two hunks: a change at new line 7 and one at new line 22.
const top = testHunkRows('@@ -5,4 +5,5 @@', [' a', ' b', '+c', ' d', ' e']);
const middle = testHunkRows('@@ -20,3 +21,4 @@', [' f', '+g', ' h', ' i']);
const retry = testDiffFile('src/retry.ts', { hunks: [top, middle] });
const client = testDiffFile('src/client.ts', {
  hunks: [testHunkRows('@@ -1,1 +1,2 @@', [' client', '+call'])],
});
const readme = testDiffFile('README.md', {
  hunks: [testHunkRows('@@ -1,1 +1,2 @@', [' # Title', '+More'])],
});
const guide: GuideLoadPayload = {
  groups: [
    {
      name: 'Retry policy',
      rationale: 'Read the policy before its callers.',
      implicit: false,
      slices: [
        { path: 'src/retry.ts', newLines: { start: 1, end: 10 }, notes: [] },
        { path: 'src/client.ts', notes: [] },
      ],
    },
    { name: 'Callers', implicit: false, slices: [{ path: 'src/retry.ts', notes: [] }] },
  ],
};
// Both hunks with every line between them, as git returns them for a large context.
const between = Array.from({ length: 11 }, (_, index) => ` line ${index + 9}`);
const merged = testHunkRows('@@ -1,22 +1,24 @@', [
  ...[' 1', ' 2', ' 3', ' 4'],
  ...[' a', ' b', '+c', ' d', ' e'],
  ...between,
  ...[' f', '+g', ' h', ' i'],
]);

const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

async function renderStage(extra: Partial<ReviewAdapter> = {}) {
  let guideState!: GuideContextValue;
  function Probe() {
    guideState = useGuide();
    return null;
  }
  const files: DiffFile[] = [retry, client, readme];
  const view = render(
    <ReviewPanel
      adapter={{
        loadDiff: async () => ({
          files,
          source: { type: 'git', gitDiffArgs: '', repository: '/repo' },
        }),
        onGuideLoad: receive => {
          receive(guide);
          return () => {};
        },
        ...extra,
      }}
    >
      <Probe />
    </ReviewPanel>
  );
  await screen.findByTestId('guide-chapter-stage');
  return Object.assign(() => guideState, { container: view.container });
}

const stage = () => screen.getByTestId('guide-chapter-stage');
const stageHeading = () => within(stage()).getByRole('heading', { level: 2 });
const stagePaths = () =>
  within(stage())
    .queryAllByTestId(/^file-section-/)
    .map(section => section.dataset.filePath);
/** The distinct source lines a file section shows. */
const shownCode = (path: string) => [
  ...new Set(
    [...within(stage()).getByTestId(`file-section-${path}`).querySelectorAll('code')].map(
      node => node.textContent
    )
  ),
];

it('shows one chapter at a time under its header and moves on from the footer', async () => {
  const guideState = await renderStage();

  expect(stageHeading().textContent).toBe('Retry policy');
  const header = within(stage()).getByTestId('guide-chapter-header');
  expect(header.textContent).toContain('1 of 3');
  expect(header.textContent).toContain('Read the policy before its callers.');
  expect(stagePaths()).toEqual(['src/retry.ts', 'src/client.ts']);
  // Only the hunk the chapter owns.
  expect(shownCode('src/retry.ts')).toEqual(['a', 'b', 'c', 'd', 'e']);
  expect(screen.queryByTestId('guide-overview')).toBeNull();
  expect(screen.queryByTestId('guide-route-hud')).toBeNull();

  const footer = within(stage()).getByTestId('guide-chapter-footer');
  expect(footer.textContent).toContain('Chapter 1 of 3');
  fireEvent.click(within(footer).getByRole('button', { name: 'Next chapter: Callers' }));

  expect(stageHeading().textContent).toBe('Callers');
  expect(document.activeElement).toBe(stageHeading());
  expect(stagePaths()).toEqual(['src/retry.ts']);
  expect(shownCode('src/retry.ts')).toEqual(['f', 'g', 'h', 'i']);

  fireEvent.click(within(stage()).getByRole('button', { name: 'Next chapter: Everything else' }));
  expect(stageHeading().textContent).toBe('Everything else');
  expect(stagePaths()).toEqual(['README.md']);
  expect(within(stage()).getByTestId('guide-chapter-footer').textContent).toContain(
    'Chapter 3 of 3'
  );
  expect(guideState().journeyTab).toBeNull();
  fireEvent.click(within(stage()).getByRole('button', { name: 'Back to Journey' }));
  expect(guideState().journeyTab).toBe('journey');
});

it('clamps an out-of-range chapter and leaves Flat mode unchanged', async () => {
  const guideState = await renderStage();
  act(() => guideState().setActiveChapterIndex(9));
  expect(stageHeading().textContent).toBe('Everything else');

  act(() => guideState().setMode('flat'));
  expect(screen.queryByTestId('guide-chapter-stage')).toBeNull();
  const viewer = screen.getByTestId('diff-viewer');
  expect(within(viewer).queryByRole('heading', { level: 2 })).toBeNull();
  expect(
    within(viewer)
      .getAllByTestId(/^file-section-/)
      .map(section => section.dataset.filePath)
  ).toEqual(['src/retry.ts', 'src/client.ts', 'README.md']);
  const retryCode = [
    ...within(viewer).getByTestId('file-section-src/retry.ts').querySelectorAll('code'),
  ].map(node => node.textContent);
  expect(new Set(retryCode)).toEqual(new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']));
});

it('keeps every chapter on its own hunks after context expansion merges them', async () => {
  const expandContext = vi.fn(async () => ({ hunks: [merged], totalLines: 30 }));
  await renderStage({ expandContext });

  const retrySection = within(stage()).getByTestId('file-section-src/retry.ts');
  fireEvent.click(within(retrySection).getByText('Show 4 hidden lines'));
  await waitFor(() => expect(shownCode('src/retry.ts')).toContain('1'));
  expect(expandContext).toHaveBeenCalledOnce();

  // The chapter's range now meets the merged hunk, but its hunk set is unchanged.
  expect(stageHeading().textContent).toBe('Retry policy');
  expect(within(stage()).getByTestId('guide-chapter-header').textContent).toContain('1 of 3');
  expect(shownCode('src/retry.ts')).toContain('c');
  expect(shownCode('src/retry.ts')).not.toContain('g');

  fireEvent.click(within(stage()).getByRole('button', { name: 'Next chapter: Callers' }));
  expect(shownCode('src/retry.ts')).toContain('g');
  expect(shownCode('src/retry.ts')).not.toContain('c');
});

it('activates chapters and the files in them from the sidebar', async () => {
  const { container } = await renderStage();
  const tree = screen.getByTestId('file-tree');
  const chapterRow = (name: string) => within(tree).getByRole('treeitem', { name });
  expect(chapterRow('Retry policy').getAttribute('aria-current')).toBe('step');
  expect(chapterRow('Callers').getAttribute('aria-current')).toBeNull();
  // Each chapter lists its slices, so a split file is listed under both chapters.
  expect(within(chapterRow('Retry policy')).getByTestId('file-entry-src/retry.ts')).toBeTruthy();
  expect(within(chapterRow('Callers')).getByTestId('file-entry-src/retry.ts')).toBeTruthy();

  fireEvent.click(within(chapterRow('Callers')).getByText('Callers'));
  expect(stageHeading().textContent).toBe('Callers');
  expect(document.activeElement).toBe(stageHeading());
  expect(chapterRow('Callers').getAttribute('aria-current')).toBe('step');
  expect(chapterRow('Retry policy').getAttribute('aria-current')).toBeNull();

  // From the keyboard: Enter on a chapter row.
  chapterRow('Retry policy').focus();
  fireEvent.keyDown(chapterRow('Retry policy'), { key: 'Enter' });
  expect(stageHeading().textContent).toBe('Retry policy');

  // A file in another chapter: that chapter comes on stage, scrolled to the file.
  const entry = within(tree).getByTestId('file-entry-README.md');
  entry.focus();
  scrollIntoView.mockClear();
  fireEvent.click(entry);
  expect(stageHeading().textContent).toBe('Everything else');
  const section = within(stage()).getByTestId('file-section-README.md');
  expect(scrollIntoView.mock.contexts).toEqual([section]);
  // The reader stays in the sidebar.
  expect(document.activeElement).toBe(entry);

  fireEvent.click(within(chapterRow('Callers')).getByTestId('file-entry-src/retry.ts'));
  expect(stageHeading().textContent).toBe('Callers');

  const results = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  expect(results.violations.map(violation => violation.id)).toEqual([]);
});

it('keeps viewed state and line comments working on stage', async () => {
  await renderStage();
  const tree = screen.getByTestId('file-tree');
  const progress = () => within(tree).getByRole('treeitem', { name: 'Retry policy' });
  expect(progress().textContent).toContain('0 of 2 viewed');
  fireEvent.click(within(stage()).getByTestId('viewed-src/client.ts'));
  expect(progress().textContent).toContain('1 of 2 viewed');

  const retrySection = within(stage()).getByTestId('file-section-src/retry.ts');
  fireEvent.click(within(retrySection).getByRole('button', { name: 'Comment on new line 7' }));
  expect(within(retrySection).getByTestId('comment-input').textContent).toContain(
    'Comment on line 7'
  );
});
