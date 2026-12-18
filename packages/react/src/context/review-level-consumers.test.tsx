import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import type { DiffFile, ReviewComment } from '@self-review/types';
import { ReviewTestProviders } from '../ReviewTestProviders';
import { useUnsavedReviewWork } from '../hooks/useUnsavedReviewWork';
import { useReview, useReviewSaveTransaction } from './ReviewContext';
import { useDeletionUndoOffer, useOptionalDeletionUndo } from './DeletionUndoContext';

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
      save: useReviewSaveTransaction(),
      unsaved: useUnsavedReviewWork(),
      deletion: useOptionalDeletionUndo()!,
      offer: useDeletionUndoOffer()!,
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

it('keeps a review-level comment out of the files, saves it and counts it as unsaved work', () => {
  const { result } = mount();
  const before = result.current.review.files;
  expect(result.current.unsaved).toBe(false);
  act(() =>
    result.current.review.addComment('', { side: 'new', start: 1, end: 1 }, 'overall', 'note', {
      originalCode: 'a',
      proposedCode: 'b',
    })
  );
  const [added] = result.current.review.reviewLevelComments;
  // A review-level comment has no line and no suggestion, whatever the caller passed.
  expect(added).toMatchObject({ filePath: '', lineRange: null, suggestion: null });
  expect(result.current.review.files).toBe(before);
  expect(result.current.unsaved).toBe(true);

  const snapshot = result.current.save.begin();
  expect(snapshot.state.reviewLevelComments).toEqual([added]);
  snapshot.unlock();
  act(() => result.current.review.deleteComment(added.id));
  expect(result.current.unsaved).toBe(true);
  expect(mount([reviewLevel('resumed')]).result.current.unsaved).toBe(true);
});

it('restores a deleted review-level comment or reply at its position', () => {
  const { result } = mount([reviewLevel('first'), reviewLevel('second'), reviewLevel('third')]);
  const ids = () => result.current.review.reviewLevelComments.map(c => c.id);
  act(() => result.current.deletion.deleteComment(result.current.review.reviewLevelComments[1]));
  expect(ids()).toEqual(['first', 'third']);
  act(() => result.current.offer.undo());
  expect(ids()).toEqual(['first', 'second', 'third']);

  act(() => result.current.review.addReply('first', 'one'));
  act(() => result.current.review.addReply('first', 'two'));
  const [one, two] = result.current.review.reviewLevelComments[0].replies!;
  act(() => result.current.deletion.deleteReply('first', one));
  act(() => result.current.offer.undo());
  expect(result.current.review.reviewLevelComments[0].replies).toEqual([one, two]);
});
