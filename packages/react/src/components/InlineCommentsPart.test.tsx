import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DiffFile, DiffHunk, GuideLoadPayload, ReviewComment } from '@self-review/types';
import type { ReviewAdapter } from '../adapter';
import { ReviewPanel } from '../ReviewPanel';
import { useReviewCommands, useReviewFiles } from '../context/ReviewContext';
import { useConfig } from '../context/ConfigContext';
import type { ReviewCommands } from '../context/review-commands';
import { testDiffFile, testHunk, testHunkRows } from '../test-helpers';

// New lines 5 to 9: a, b, c (added), d, e.
const retry = testDiffFile('src/retry.ts', {
  hunks: [testHunkRows('@@ -5,4 +5,5 @@', [' a', ' b', '+c', ' d', ' e'])],
});
// An added Markdown file opens as a rendered preview, which has no line rows.
const docs = testDiffFile('docs/guide.md', {
  changeType: 'added',
  hunks: [testHunkRows('@@ -0,0 +1,2 @@', ['+# Guide', '+Read me'])],
});
const client = testDiffFile('src/client.ts', {
  hunks: [testHunkRows('@@ -1,1 +1,2 @@', [' client', '+call'])],
});

const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

interface Probe {
  commands: ReviewCommands;
  comments: (path: string) => readonly ReviewComment[];
  updateConfig: ReturnType<typeof useConfig>['updateConfig'];
}

async function renderReview(
  files: DiffFile[],
  { guide, ...adapter }: Partial<ReviewAdapter> & { guide?: GuideLoadPayload } = {}
) {
  const probe = {} as Probe;
  function Read() {
    probe.commands = useReviewCommands();
    probe.updateConfig = useConfig().updateConfig;
    const reviewFiles = useReviewFiles();
    probe.comments = path => reviewFiles.find(file => file.path === path)?.comments ?? [];
    return null;
  }
  render(
    <ReviewPanel
      adapter={{
        loadDiff: async () => ({
          files,
          source: { type: 'git', gitDiffArgs: '', repository: '/repo' },
        }),
        ...(guide && {
          onGuideLoad: (receive: (payload: GuideLoadPayload) => void) => {
            receive(guide);
            return () => {};
          },
        }),
        ...adapter,
      }}
    >
      <Read />
    </ReviewPanel>
  );
  await screen.findByTestId(guide ? 'guide-chapter-stage' : `file-section-${files[0].newPath}`);
  return probe;
}

const addComment = (
  probe: Probe,
  path: string,
  lines: [number, number] | null,
  body: string,
  side: 'old' | 'new' = 'new'
) => {
  act(() =>
    probe.commands.addComment(
      path,
      lines && { side, start: lines[0], end: lines[1] },
      body,
      'note',
      null
    )
  );
  return probe.comments(path).find(comment => comment.body === body)!;
};

const sheet = () => screen.queryByRole('region', { name: 'Review comments' });
const inlinePart = () => {
  if (!sheet()) fireEvent.click(screen.getByRole('button', { name: /^Review comments/ }));
  return screen.getByTestId('review-comments-sheet-inline');
};
const jump = (name: string) => fireEvent.click(within(inlinePart()).getByRole('button', { name }));
const section = (path: string) => screen.getByTestId(`file-section-${path}`);
const lineRow = (path: string, line: number) =>
  section(path).querySelector<HTMLElement>(`[data-line-side="new"][data-line-number="${line}"]`);
const fileToggle = (path: string) =>
  within(screen.getByTestId(`file-header-${path}`)).getByRole('button', {
    name: new RegExp(`^(Expand|Collapse) ${path}$`),
  });
const expectLineShown = (path: string, line: number) => {
  const row = lineRow(path, line)!;
  expect(row).not.toBeNull();
  expect(scrollIntoView.mock.contexts.at(-1)).toBe(row);
  expect(document.activeElement).toBe(within(row).getByTestId(`comment-icon-new-${line}`));
};

it('lists inline threads by file in diff order, each with a link to its location', async () => {
  const probe = await renderReview([retry, docs, client]);
  addComment(probe, 'src/client.ts', [2, 2], 'Call site');
  addComment(probe, 'src/retry.ts', [8, 9], 'Range');
  addComment(probe, 'src/retry.ts', [40, 40], 'Gone from the diff');
  addComment(probe, 'src/retry.ts', null, 'Whole file');
  addComment(probe, 'src/retry.ts', [7, 7], 'Single line');
  act(() => probe.commands.addComment('', null, 'Review level', 'note', null));

  const part = inlinePart();
  expect(
    within(part)
      .getAllByRole('heading', { level: 4 })
      .map(h => h.textContent)
  ).toEqual(['src/retry.ts', 'src/client.ts']);
  expect(part.textContent).not.toContain('Review level');
  const links = within(part)
    .getAllByRole('button', { name: /^Go to/ })
    .map(link => [link.textContent, link.getAttribute('aria-label')]);
  expect(links).toEqual([
    ['file', 'Go to file src/retry.ts'],
    ['line 7', 'Go to line 7 in src/retry.ts'],
    ['lines 8–9', 'Go to lines 8–9 in src/retry.ts'],
    ['line 40', 'Go to line 40 in src/retry.ts'],
    ['line 2', 'Go to line 2 in src/client.ts'],
  ]);
});

it('keeps test ids unique for a thread in the diff and the sheet, and offers Apply only in the diff', async () => {
  const probe = await renderReview([retry], { applySuggestion: vi.fn() });
  act(() =>
    probe.commands.addComment('src/retry.ts', { side: 'new', start: 8, end: 9 }, 'Rename', 'note', {
      originalCode: 'd\ne',
      proposedCode: 'D\nE',
    })
  );
  const { id } = probe.comments('src/retry.ts')[0];
  const inSheet = within(inlinePart()).getByTestId(`sheet-comment-${id}`);
  const inDiff = within(section('src/retry.ts')).getByTestId(`comment-${id}`);
  expect(screen.getAllByTestId(`comment-${id}`)).toEqual([inDiff]);
  expect(within(inDiff).getByTestId('suggestion-apply')).toBeTruthy();
  expect(within(inSheet).getByTestId('sheet-suggestion-block')).toBeTruthy();
  expect(within(inSheet).queryByTestId('sheet-suggestion-apply')).toBeNull();
});

it('closes the sheet and expands a collapsed file to show the line', async () => {
  const probe = await renderReview([retry, client]);
  addComment(probe, 'src/retry.ts', [7, 7], 'Single line');
  addComment(probe, 'src/retry.ts', null, 'Whole file');
  fireEvent.click(fileToggle('src/retry.ts'));
  expect(fileToggle('src/retry.ts').getAttribute('aria-expanded')).toBe('false');

  jump('Go to line 7 in src/retry.ts');
  expect(sheet()).toBeNull();
  expect(fileToggle('src/retry.ts').getAttribute('aria-expanded')).toBe('true');
  expectLineShown('src/retry.ts', 7);

  // A file comment goes to its file.
  fireEvent.click(fileToggle('src/retry.ts'));
  jump('Go to file src/retry.ts');
  expect(sheet()).toBeNull();
  expect(fileToggle('src/retry.ts').getAttribute('aria-expanded')).toBe('true');
  expect(scrollIntoView.mock.contexts).toContain(section('src/retry.ts'));
  expect(document.activeElement).toBe(fileToggle('src/retry.ts'));
});

it('switches a rendered preview to its raw lines to show the line', async () => {
  const probe = await renderReview([retry, docs]);
  addComment(probe, 'docs/guide.md', [2, 2], 'Wording');
  const header = screen.getByTestId('file-header-docs/guide.md');
  expect(
    within(header).getByRole('button', { name: 'Rendered view' }).getAttribute('aria-pressed')
  ).toBe('true');
  expect(lineRow('docs/guide.md', 2)).toBeNull();

  jump('Go to line 2 in docs/guide.md');
  expect(
    within(header).getByRole('button', { name: 'Raw view' }).getAttribute('aria-pressed')
  ).toBe('true');
  expectLineShown('docs/guide.md', 2);
});

it('keeps threads on files Show New Files hides, and shows the file again on a jump', async () => {
  const fresh = testDiffFile('src/fresh.ts', {
    changeType: 'added',
    isUntracked: true,
    hunks: [testHunkRows('@@ -0,0 +1,2 @@', ['+one', '+two'])],
  });
  const probe = await renderReview([retry, fresh]);
  addComment(probe, 'src/fresh.ts', [2, 2], 'New file');
  act(() => probe.updateConfig({ showUntracked: false }));
  expect(screen.queryByTestId('file-section-src/fresh.ts')).toBeNull();
  expect(screen.getByTestId('review-comments-button').getAttribute('aria-label')).toBe(
    'Review comments: 1 comment'
  );
  expect(screen.getByTestId('review-stats').textContent).toBe('1');

  jump('Go to line 2 in src/fresh.ts');
  expect(sheet()).toBeNull();
  expectLineShown('src/fresh.ts', 2);
});

it('shows an old-side line of an unchanged row in Unified view', async () => {
  const probe = await renderReview([retry]);
  act(() => probe.updateConfig({ diffView: 'unified' }));
  // Old line 7 is the unchanged row "d", new line 8.
  addComment(probe, 'src/retry.ts', [7, 7], 'Old side', 'old');

  jump('Go to line 7 in src/retry.ts');
  const row = lineRow('src/retry.ts', 8)!;
  expect(scrollIntoView.mock.contexts.at(-1)).toBe(row);
  expect(document.activeElement).toBe(within(row).getByTestId('comment-icon-old-7'));
});

// src/retry.ts is split: chapter 1 shows its first hunk, chapter 2 its second.
const split = testDiffFile('src/retry.ts', {
  hunks: [
    testHunkRows('@@ -5,4 +5,5 @@', [' a', ' b', '+c', ' d', ' e']),
    testHunkRows('@@ -20,3 +21,4 @@', [' f', '+g', ' h', ' i']),
  ],
});
const splitGuide: GuideLoadPayload = {
  groups: [
    {
      name: 'Retry policy',
      implicit: false,
      slices: [
        { path: 'src/retry.ts', newLines: { start: 1, end: 10 }, notes: [] },
        { path: 'src/client.ts', notes: [] },
      ],
    },
    {
      name: 'Callers',
      implicit: false,
      slices: [{ path: 'src/retry.ts', newLines: { start: 21, end: 24 }, notes: [] }],
    },
  ],
};
const chapterHeading = () =>
  within(screen.getByTestId('guide-chapter-stage')).getByRole('heading', { level: 2 }).textContent;

it('brings the chapter that shows the line on stage, even for a viewed file', async () => {
  const probe = await renderReview([split, client], { guide: splitGuide });
  addComment(probe, 'src/retry.ts', [22, 22], 'Second hunk');
  fireEvent.click(screen.getByTestId('viewed-src/retry.ts'));
  expect(chapterHeading()).toBe('Retry policy');
  expect(lineRow('src/retry.ts', 22)).toBeNull();

  jump('Go to line 22 in src/retry.ts');
  expect(sheet()).toBeNull();
  expect(chapterHeading()).toBe('Callers');
  expect(fileToggle('src/retry.ts').getAttribute('aria-expanded')).toBe('true');
  expectLineShown('src/retry.ts', 22);
});

it('waits for lazily loaded hunks before showing the line', async () => {
  let resolve!: (hunks: DiffHunk[]) => void;
  const loadFileContent = vi.fn(
    () =>
      new Promise<DiffHunk[]>(done => {
        resolve = done;
      })
  );
  const lazy: DiffFile = { ...testDiffFile('lazy.txt'), contentLoaded: false };
  const probe = await renderReview([lazy], {
    loadDiff: async () => ({
      files: [lazy],
      source: { type: 'git', gitDiffArgs: '', repository: '/repo' },
      isLargePayload: true,
    }),
    reads: { loadFileContent },
  });
  addComment(probe, 'lazy.txt', [2, 2], 'Loaded later');
  expect(fileToggle('lazy.txt').getAttribute('aria-expanded')).toBe('false');

  jump('Go to line 2 in lazy.txt');
  expect(sheet()).toBeNull();
  await waitFor(() => expect(loadFileContent).toHaveBeenCalled());
  expect(lineRow('lazy.txt', 2)).toBeNull();

  await act(async () =>
    resolve([
      testHunk('@@ -1,1 +1,2 @@', [
        { type: 'context', oldLineNumber: 1, newLineNumber: 1, content: 'one' },
        { type: 'addition', oldLineNumber: null, newLineNumber: 2, content: 'two' },
      ]),
    ])
  );
  expectLineShown('lazy.txt', 2);
});

it('moves to the chapter that shows the line once lazily loaded hunks arrive', async () => {
  let resolve!: (hunks: DiffHunk[]) => void;
  const loadFileContent = vi.fn(
    () =>
      new Promise<DiffHunk[]>(done => {
        resolve = done;
      })
  );
  const lazy: DiffFile = { ...split, hunks: [], contentLoaded: false };
  const probe = await renderReview([lazy, client], {
    guide: splitGuide,
    loadDiff: async () => ({
      files: [lazy, client],
      source: { type: 'git', gitDiffArgs: '', repository: '/repo' },
      isLargePayload: true,
    }),
    reads: { loadFileContent },
  });
  addComment(probe, 'src/retry.ts', [22, 22], 'Second hunk');
  // Until its hunks load, each chapter of the file shows it whole.
  expect(chapterHeading()).toBe('Retry policy');

  jump('Go to line 22 in src/retry.ts');
  await waitFor(() => expect(loadFileContent).toHaveBeenCalled());
  await act(async () => resolve(split.hunks));
  expect(chapterHeading()).toBe('Callers');
  expectLineShown('src/retry.ts', 22);
});

it('goes to the section that shows the full file of a chapter with two slices of it', async () => {
  const three = testDiffFile('src/retry.ts', {
    hunks: [...split.hunks, testHunkRows('@@ -40,2 +42,3 @@', [' j', '+k', ' l'])],
  });
  // Retry policy shows the first and second hunks as two slices; Callers shows the third.
  const probe = await renderReview([three, client], {
    guide: {
      groups: [
        {
          name: 'Retry policy',
          implicit: false,
          slices: [
            { path: 'src/retry.ts', newLines: { start: 1, end: 10 }, notes: [] },
            { path: 'src/client.ts', notes: [] },
            { path: 'src/retry.ts', newLines: { start: 21, end: 24 }, notes: [] },
          ],
        },
        {
          name: 'Callers',
          implicit: false,
          slices: [{ path: 'src/retry.ts', newLines: { start: 42, end: 44 }, notes: [] }],
        },
      ],
    },
  });
  addComment(probe, 'src/retry.ts', [22, 22], 'Second slice');
  const retrySections = () => screen.getAllByTestId('file-section-src/retry.ts');
  fireEvent.click(within(retrySections()[0]).getByRole('button', { name: 'Show full file' }));

  jump('Go to line 22 in src/retry.ts');
  const row = retrySections()[0].querySelector<HTMLElement>(
    '[data-line-side="new"][data-line-number="22"]'
  )!;
  expect(scrollIntoView.mock.contexts.at(-1)).toBe(row);
  expect(document.activeElement).toBe(within(row).getByTestId('comment-icon-new-22'));
});
