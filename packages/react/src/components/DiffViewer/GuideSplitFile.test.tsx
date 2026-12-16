import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';
import { ReviewPanel } from '../../ReviewPanel';
import { useGuide, type GuideContextValue } from '../../context/GuideContext';
import { testDiffFile, testHunkRows } from '../../test-helpers';

// src/retry.ts has three hunks: chapter 1 owns the first, chapter 2 the second, and
// the third, which no slice claims, falls to Everything else.
const retry = testDiffFile('src/retry.ts', {
  hunks: [
    testHunkRows('@@ -5,4 +5,5 @@', [' a', ' b', '+c', ' d', ' e']),
    testHunkRows('@@ -20,3 +21,4 @@', [' f', '+g', ' h', ' i']),
    testHunkRows('@@ -40,2 +42,3 @@', [' j', '+k', ' l']),
  ],
});
const client = testDiffFile('src/client.ts', {
  hunks: [testHunkRows('@@ -1,1 +1,2 @@', [' client', '+call'])],
});
const guide: GuideLoadPayload = {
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

const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

async function renderStage() {
  let guideState!: GuideContextValue;
  function Probe() {
    guideState = useGuide();
    return null;
  }
  const files: DiffFile[] = [retry, client];
  render(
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
      }}
    >
      <Probe />
    </ReviewPanel>
  );
  await screen.findByTestId('guide-chapter-stage');
  return () => guideState;
}

const stage = () => screen.getByTestId('guide-chapter-stage');
const heading = () => within(stage()).getByRole('heading', { level: 2 }).textContent;
const section = (path: string) => within(stage()).getByTestId(`file-section-${path}`);
const header = (path: string) => within(stage()).getByTestId(`file-header-${path}`);
const shownCode = (path: string) => [
  ...new Set([...section(path).querySelectorAll('code')].map(node => node.textContent)),
];
const markers = (path: string) =>
  within(section(path))
    .queryAllByTestId('guide-chapter-marker')
    .map(marker => marker.textContent);
const peekButton = (path: string) =>
  within(header(path)).getByRole('button', { name: /Show full file|Chapter excerpt/ });

it('labels a split file and links to the other chapters that show it', async () => {
  await renderStage();
  expect(heading()).toBe('Retry policy');

  const retryHeader = header('src/retry.ts');
  expect(retryHeader.textContent).toContain('Partial file');
  const links = within(retryHeader).getAllByRole('button', { name: /^Also in / });
  expect(links.map(link => link.textContent)).toEqual([
    'Also in Callers',
    'Also in Everything else',
  ]);
  // No git plumbing: neither hunk numbers nor hunk headers in the header.
  expect(retryHeader.textContent).not.toMatch(/@@|hunk/i);

  // A file the chapter shows whole gets neither the label nor the toggle.
  expect(header('src/client.ts').textContent).not.toContain('Partial file');
  expect(within(header('src/client.ts')).queryByRole('button', { name: /Show full file/ })).toBe(
    null
  );

  scrollIntoView.mockClear();
  fireEvent.click(links[0]);
  expect(heading()).toBe('Callers');
  expect(scrollIntoView.mock.contexts).toEqual([section('src/retry.ts')]);
  expect(shownCode('src/retry.ts')).toEqual(['f', 'g', 'h', 'i']);
  expect(
    within(header('src/retry.ts'))
      .getAllByRole('button', { name: /^Also in / })
      .map(link => link.textContent)
  ).toEqual(['Also in Retry policy', 'Also in Everything else']);
});

it('reveals the rest of the file under chapter markers, per chapter and file', async () => {
  const guideState = await renderStage();
  expect(shownCode('src/retry.ts')).toEqual(['a', 'b', 'c', 'd', 'e']);
  expect(markers('src/retry.ts')).toEqual([]);
  expect(peekButton('src/retry.ts').textContent).toBe('Show full file');
  expect(peekButton('src/retry.ts').getAttribute('aria-pressed')).toBe('false');

  fireEvent.click(peekButton('src/retry.ts'));
  expect(guideState().isPeekExpanded(0, 'src/retry.ts')).toBe(true);
  expect(peekButton('src/retry.ts').textContent).toBe('Chapter excerpt');
  expect(peekButton('src/retry.ts').getAttribute('aria-pressed')).toBe('true');
  expect(header('src/retry.ts').textContent).toContain('Full file');
  expect(shownCode('src/retry.ts')).toEqual([
    'a',
    'b',
    'c',
    'd',
    'e',
    'f',
    'g',
    'h',
    'i',
    'j',
    'k',
    'l',
  ]);
  expect(markers('src/retry.ts')).toEqual([
    'Retry policy (this chapter)',
    'Callers',
    'Everything else',
  ]);
  expect(section('src/retry.ts').textContent).not.toMatch(/hunk/i);

  // The other chapter's own toggle is independent.
  fireEvent.click(
    within(section('src/retry.ts')).getByRole('button', { name: 'Go to chapter Callers' })
  );
  expect(heading()).toBe('Callers');
  expect(shownCode('src/retry.ts')).toEqual(['f', 'g', 'h', 'i']);
  expect(peekButton('src/retry.ts').getAttribute('aria-pressed')).toBe('false');

  act(() => guideState().setActiveChapterIndex(0));
  expect(shownCode('src/retry.ts')).toContain('k');
  fireEvent.click(peekButton('src/retry.ts'));
  expect(shownCode('src/retry.ts')).toEqual(['a', 'b', 'c', 'd', 'e']);
  expect(markers('src/retry.ts')).toEqual([]);
});

it('keeps comments and viewed state working on revealed lines', async () => {
  await renderStage();
  fireEvent.click(peekButton('src/retry.ts'));

  const retrySection = section('src/retry.ts');
  fireEvent.click(within(retrySection).getByRole('button', { name: 'Comment on new line 22' }));
  expect(within(retrySection).getByTestId('comment-input').textContent).toContain(
    'Comment on line 22'
  );

  const viewed = within(header('src/retry.ts')).getByTestId('viewed-src/retry.ts');
  expect(viewed.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(viewed);
  expect(
    within(header('src/retry.ts')).getByTestId('viewed-src/retry.ts').getAttribute('aria-pressed')
  ).toBe('true');
});
