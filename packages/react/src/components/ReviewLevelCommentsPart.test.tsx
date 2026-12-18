import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ReviewComment } from '@self-review/types';
import { ReviewPanel } from '../ReviewPanel';
import Toolbar from './Toolbar';
import { useReviewCommands, useReviewLevelComments } from '../context/ReviewContext';
import type { ReviewCommands } from '../context/review-commands';
import { buttonVariants } from './ui/button';
import { cn } from '../lib/utils';
import { testDiffFile, testHunkRows } from '../test-helpers';

const retry = testDiffFile('src/retry.ts', {
  hunks: [testHunkRows('@@ -5,4 +5,5 @@', [' a', ' b', '+c', ' d', ' e'])],
});

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

async function renderReview() {
  const probe = {} as { commands: ReviewCommands; reviewLevel: readonly ReviewComment[] };
  function Probe() {
    probe.commands = useReviewCommands();
    probe.reviewLevel = useReviewLevelComments();
    return null;
  }
  render(
    <ReviewPanel
      adapter={{
        loadDiff: async () => ({
          files: [retry],
          source: { type: 'git', gitDiffArgs: '', repository: '/repo' },
        }),
      }}
    >
      <Toolbar onFinishReview={() => {}} />
      <Probe />
    </ReviewPanel>
  );
  await screen.findByRole('button', { name: /^Review comments/ });
  return probe;
}

const openSheet = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Review comments/ }));
  return screen.getByTestId('review-comments-sheet-review');
};
const closeSheet = () =>
  fireEvent.click(
    within(screen.getByTestId('review-comments-sheet')).getByRole('button', { name: 'Close' })
  );
const finishReviewVariant = () => {
  const { className } = screen.getByTestId('finish-review-btn');
  return className === cn(buttonVariants({ variant: 'glass' })) ? 'glass' : 'prominent';
};

it('adds a review-level comment from the sheet with no line or suggestion', async () => {
  const probe = await renderReview();
  const part = openSheet();
  expect(within(part).getByTestId('review-comments-sheet-empty')).toBeTruthy();

  fireEvent.click(within(part).getByTestId('review-comments-sheet-add-btn'));
  const composer = within(part).getByTestId('review-comments-sheet-composer');
  expect(within(composer).queryByTestId('sheet-add-suggestion-btn')).toBeNull();
  fireEvent.change(within(composer).getByRole('textbox'), {
    target: { value: 'Overall the retry policy is sound.' },
  });
  fireEvent.click(within(composer).getByTestId('sheet-add-comment-btn'));

  expect(probe.reviewLevel).toMatchObject([
    { filePath: '', lineRange: null, body: 'Overall the retry policy is sound.', suggestion: null },
  ]);
  expect(within(part).getByTestId(`sheet-comment-${probe.reviewLevel[0].id}`)).toBeTruthy();
  expect(within(part).queryByTestId('review-comments-sheet-composer')).toBeNull();
  expect(document.activeElement).toBe(within(part).getByTestId('review-comments-sheet-add-btn'));
  expect(screen.getByTestId('file-section-src/retry.ts').textContent).not.toContain(
    'Overall the retry'
  );
});

it('replies to, edits and deletes a review-level thread in the sheet, with undo', async () => {
  const probe = await renderReview();
  act(() => probe.commands.addComment('', null, 'First pass', 'note', null));
  const part = openSheet();
  const id = probe.reviewLevel[0].id;

  fireEvent.click(within(part).getByTestId(`sheet-reply-btn-${id}`));
  const reply = within(part).getByTestId('sheet-reply-input');
  fireEvent.change(within(reply).getByRole('textbox'), { target: { value: 'Agreed' } });
  fireEvent.click(within(reply).getByTestId('sheet-add-reply-btn'));
  expect(probe.reviewLevel[0].replies?.map(r => r.body)).toEqual(['Agreed']);
  expect(within(part).getByTestId(`sheet-thread-${id}`).textContent).toContain('Agreed');

  fireEvent.click(within(within(part).getByTestId(`sheet-comment-${id}`)).getByText('Edit'));
  const editor = within(part).getByTestId('sheet-comment-input');
  fireEvent.change(within(editor).getByRole('textbox'), { target: { value: 'Second pass' } });
  fireEvent.click(within(editor).getByTestId('sheet-add-comment-btn'));
  expect(probe.reviewLevel[0].body).toBe('Second pass');
  expect(probe.reviewLevel[0].replies).toHaveLength(1);

  fireEvent.click(within(within(part).getByTestId(`sheet-comment-${id}`)).getByText('Delete'));
  expect(probe.reviewLevel).toHaveLength(0);
  expect(within(part).getByTestId('review-comments-sheet-empty')).toBeTruthy();

  fireEvent.click(screen.getByTestId('deletion-undo-btn'));
  expect(probe.reviewLevel.map(c => c.body)).toEqual(['Second pass']);
  expect(within(part).getByTestId(`sheet-comment-${id}`)).toBeTruthy();
});

it('counts a reply composer in the closed sheet as hidden', async () => {
  const probe = await renderReview();
  act(() => probe.commands.addComment('', null, 'Thread', 'note', null));
  const part = openSheet();
  fireEvent.click(within(part).getByTestId(`sheet-reply-btn-${probe.reviewLevel[0].id}`));
  expect(finishReviewVariant()).toBe('glass');

  closeSheet();
  expect(finishReviewVariant()).toBe('prominent');
  openSheet();
  expect(finishReviewVariant()).toBe('glass');
});
