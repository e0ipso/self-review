import React, { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AppConfig, DiffFile, GuideLoadPayload } from '@self-review/types';
import { serializeReview } from '@self-review/core';
import type { ReviewAdapter } from '../../adapter';
import { ReviewPanel, type ReviewPanelHandle } from '../../ReviewPanel';
import { useGuide, type GuideContextValue } from '../../context/GuideContext';
import { testDiffFile, testHunkRows } from '../../test-helpers';
import { guideNoteDomId } from './GuideNoteRow';

// New lines a=5 b=6 c=7 d=8 e=9; then old f=20 x=21 h=22, new f=21 y=22 h=23.
const top = testHunkRows('@@ -5,4 +5,5 @@', [' a', ' b', '+c', ' d', ' e']);
const second = testHunkRows('@@ -20,3 +21,3 @@', [' f', '-x', '+y', ' h']);
const retry = testDiffFile('src/retry.ts', { hunks: [top, second] });
const addedId = '0:src/retry.ts:new:7';
const guide: GuideLoadPayload = {
  groups: [
    {
      name: 'Retry policy',
      implicit: false,
      slices: [
        {
          path: 'src/retry.ts',
          notes: [
            { line: 7, side: 'new', text: 'Adds <b>c</b>.', check: 'Check *c* twice' },
            { line: 21, side: 'old', text: 'Removes x.' },
            { line: 99, side: 'new', text: 'A stale note.' },
          ],
        },
      ],
    },
  ],
};
// The first hunk with the four lines above it, as git returns it for a larger context.
const expanded = testHunkRows('@@ -1,8 +1,9 @@', [
  ' 1',
  ' 2',
  ' 3',
  ' 4',
  ' a',
  ' b',
  '+c',
  ' d',
  ' e',
]);

afterEach(cleanup);
beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

async function renderNotes({
  diffView = 'unified',
  adapter = {},
}: { diffView?: AppConfig['diffView']; adapter?: Partial<ReviewAdapter> } = {}) {
  let guideState!: GuideContextValue;
  function Probe() {
    guideState = useGuide();
    return null;
  }
  const files: DiffFile[] = [retry];
  const handle = createRef<ReviewPanelHandle>();
  render(
    <ReviewPanel
      ref={handle}
      initialConfig={{ diffView }}
      adapter={{
        loadDiff: async () => ({
          files,
          source: { type: 'git', gitDiffArgs: '', repository: '/repo' },
        }),
        onGuideLoad: receive => {
          receive(guide);
          return () => {};
        },
        ...adapter,
      }}
    >
      <Probe />
    </ReviewPanel>
  );
  await screen.findByTestId('guide-chapter-stage');
  return { guide: () => guideState, handle };
}

const notes = () => [...document.querySelectorAll<HTMLElement>('[data-guide-note]')];
const note = (text: string) => screen.getByText(text).closest<HTMLElement>('[data-guide-note]')!;
/** The source line of the unified row, or the lines of the split row, before a note. */
function lineBefore(element: HTMLElement) {
  const row = element.previousElementSibling as HTMLElement;
  return [row, ...row.querySelectorAll<HTMLElement>('[data-line-number]')]
    .filter(cell => cell.dataset.lineNumber)
    .map(cell => `${cell.dataset.lineSide}:${cell.dataset.lineNumber}`);
}

it('places each note after its anchored line in the unified view', async () => {
  await renderNotes();

  expect(notes().map(element => element.dataset.guideNote)).toEqual([
    '0:src/retry.ts:new:99',
    addedId,
    '0:src/retry.ts:old:21',
  ]);
  expect(lineBefore(note('Adds <b>c</b>.'))).toEqual(['new:7']);
  expect(lineBefore(note('Removes x.'))).toEqual(['old:21']);
  // Plain text: the markup stays literal.
  expect(note('Adds <b>c</b>.').querySelector('b')).toBeNull();
  expect(screen.getByText('Check *c* twice').querySelector('em')).toBeNull();
});

it('shows a note whose line the slice does not show at the top of the slice', async () => {
  await renderNotes();

  const stale = note('A stale note.');
  expect(stale.textContent).toContain('Line 99 is not shown here');
  const section = screen.getByTestId('file-section-src/retry.ts');
  const firstHunk = section.querySelector('[data-raw-hunk]')!;
  expect(stale.compareDocumentPosition(firstHunk) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(note('Adds <b>c</b>.').textContent).not.toContain('is not shown here');
});

it('places each note after the split row that shows its line', async () => {
  await renderNotes({ diffView: 'split' });

  const added = note('Adds <b>c</b>.');
  expect((added.previousElementSibling as HTMLElement).dataset.rawRow).toBe('split');
  expect(lineBefore(added)).toEqual(['new:7']);
  // The deletion shares its split row with the addition that replaces it.
  expect(lineBefore(note('Removes x.'))).toEqual(['old:21', 'new:22']);
});

it('keeps a note on its line after context expansion shifts the hunk', async () => {
  const expandContext = vi.fn(async () => ({ hunks: [expanded, second], totalLines: 30 }));
  await renderNotes({ adapter: { expandContext } });

  const section = screen.getByTestId('file-section-src/retry.ts');
  fireEvent.click(within(section).getByText('Show 4 hidden lines'));
  await waitFor(() => expect(within(section).getAllByText('1').length).toBeGreaterThan(0));
  expect(expandContext).toHaveBeenCalledOnce();

  expect(lineBefore(note('Adds <b>c</b>.'))).toEqual(['new:7']);
  expect(lineBefore(note('Removes x.'))).toEqual(['old:21']);
});

it('toggles a check in guide state only, outside the review and its XML', async () => {
  const { guide: guideState, handle } = await renderNotes();
  const stateBefore = handle.current!.getReviewState();
  const serialize = () =>
    serializeReview(
      { ...handle.current!.getReviewState(), timestamp: stateBefore.timestamp },
      '/repo/review.xml',
      { validateSchema: () => ({ valid: true }), reportDiagnostic: () => {} }
    );
  const xmlBefore = (await serialize()).xml;

  const check = screen.getByRole('checkbox', { name: 'Check *c* twice' });
  expect(check.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(check);
  expect(check.getAttribute('aria-checked')).toBe('true');
  expect([...guideState().checkedCheckIds]).toEqual([addedId]);

  const stateAfter = handle.current!.getReviewState();
  expect({ ...stateAfter, timestamp: '' }).toEqual({ ...stateBefore, timestamp: '' });
  expect((await serialize()).xml).toBe(xmlBefore);

  fireEvent.click(check);
  expect(guideState().checkedCheckIds.size).toBe(0);
});

it('keeps review shortcuts off while the check has focus', async () => {
  const { guide: guideState } = await renderNotes();
  const scroller = document.querySelector<HTMLElement>('[data-scroll-container="diff"]')!;
  scroller.scrollBy = vi.fn();
  const prose = screen.getByText('Adds <b>c</b>.');
  fireEvent.pointerDown(prose);
  // The note's prose is no control: shortcuts still work there.
  fireEvent.keyDown(prose, { key: 'j' });
  expect(scroller.scrollBy).toHaveBeenCalledOnce();

  const check = screen.getByRole('checkbox', { name: 'Check *c* twice' });
  check.focus();
  expect(document.activeElement).toBe(check);
  fireEvent.keyDown(check, { key: 'j' });
  // Enter and Space belong to the checkbox: they toggle the check and nothing else.
  fireEvent.keyDown(check, { key: 'Enter' });
  expect([...guideState().checkedCheckIds]).toEqual([addedId]);
  fireEvent.keyDown(check, { key: ' ' });
  fireEvent.keyUp(check, { key: ' ' });
  expect(guideState().checkedCheckIds.size).toBe(0);
  expect(scroller.scrollBy).toHaveBeenCalledOnce();
});

it('gives each note row a stable DOM id from its note id', async () => {
  await renderNotes();

  const added = note('Adds <b>c</b>.');
  expect(added.id).toBe(guideNoteDomId(addedId));
  expect(document.getElementById(guideNoteDomId(addedId))).toBe(added);
  expect(guideNoteDomId('0:src/my file.ts:new:7#1')).not.toMatch(/\s/);
});

it('shows no notes in flat mode', async () => {
  const { guide: guideState } = await renderNotes();
  expect(notes()).toHaveLength(3);

  act(() => guideState().setMode('flat'));
  expect(screen.queryByTestId('guide-chapter-stage')).toBeNull();
  expect(screen.getByTestId('file-section-src/retry.ts')).toBeTruthy();
  expect(notes()).toHaveLength(0);
});
