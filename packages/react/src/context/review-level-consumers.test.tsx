import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { DiffFile, ReviewComment } from '@self-review/types';
import { ReviewTestProviders } from '../ReviewTestProviders';
import { useUnsavedReviewWork } from '../hooks/useUnsavedReviewWork';
import { useReview } from './ReviewContext';
import { useDeletionUndoOffer, useOptionalDeletionUndo } from './DeletionUndoContext';
import { useCommentDisclosure } from './ReviewDisplayContext';

const files: DiffFile[] = [
  { oldPath: 'a.ts', newPath: 'a.ts', changeType: 'modified', isBinary: false, hunks: [] },
];
const reviewLevel = (id: string): ReviewComment => ({
  id,
  filePath: '',
  lineRange: null,
  body: id,
  category: 'note',
  suggestion: null,
});

function mount(initialComments: ReviewComment[] = []) {
  return renderHook(
    () => ({
      review: useReview(),
      unsaved: useUnsavedReviewWork(),
      deletion: useOptionalDeletionUndo()!,
      offer: useDeletionUndoOffer()!,
      disclosure: useCommentDisclosure(),
    }),
    {
      wrapper: ({ children }) => (
        <ReviewTestProviders initialFiles={files} initialComments={initialComments}>
          {children}
        </ReviewTestProviders>
      ),
    }
  );
}

it('counts a review with only a review-level comment as unsaved work', () => {
  const { result } = mount();
  expect(result.current.unsaved).toBe(false);
  act(() => result.current.review.addComment('', null, 'overall', 'note', null));
  expect(result.current.unsaved).toBe(true);
  const [added] = result.current.review.reviewLevelComments;
  act(() => result.current.review.deleteComment(added.id));
  expect(result.current.unsaved).toBe(true);
});

it('counts a resumed review-level comment as unsaved work', () => {
  const { result } = mount([reviewLevel('resumed')]);
  expect(result.current.unsaved).toBe(true);
});

it('restores a deleted review-level comment at its position', () => {
  const first = reviewLevel('first');
  const second = reviewLevel('second');
  const third = reviewLevel('third');
  const { result } = mount([first, second, third]);
  act(() => result.current.deletion.deleteComment(second));
  expect(result.current.review.reviewLevelComments.map(c => c.id)).toEqual(['first', 'third']);
  expect(result.current.offer.deleted).toBe('comment');
  act(() => result.current.offer.undo());
  expect(result.current.review.reviewLevelComments.map(c => c.id)).toEqual([
    'first',
    'second',
    'third',
  ]);
});

it('restores a deleted reply on a review-level comment at its position', () => {
  const { result } = mount([reviewLevel('thread')]);
  act(() => result.current.review.addReply('thread', 'one'));
  act(() => result.current.review.addReply('thread', 'two'));
  const [one, two] = result.current.review.reviewLevelComments[0].replies!;
  act(() => result.current.deletion.deleteReply('thread', one));
  act(() => result.current.offer.undo());
  expect(result.current.review.reviewLevelComments[0].replies).toEqual([one, two]);
});

it('includes review-level threads in the collapse-all state', () => {
  const { result } = mount([reviewLevel('thread')]);
  expect(result.current.disclosure.allCollapsed).toBe(false);
  act(() => result.current.disclosure.setCollapsed('thread', true));
  expect(result.current.disclosure.allCollapsed).toBe(true);
});
