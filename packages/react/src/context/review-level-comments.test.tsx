import React, { createRef, forwardRef } from 'react';
import { act, render, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { Attachment, DiffFile, ReviewComment } from '@self-review/types';
import { ReviewTestProviders } from '../ReviewTestProviders';
import { useReviewState } from '../hooks/useReviewState';
import { type ReviewHandle, useReviewBridge } from '../hooks/useReviewBridge';
import {
  useReview,
  useReviewLevelComments,
  useReviewSaveTransaction,
  type ReviewContextValue,
} from './ReviewContext';

const files: DiffFile[] = [
  { oldPath: 'a.ts', newPath: 'a.ts', changeType: 'modified', isBinary: false, hunks: [] },
];
const source = { type: 'directory' as const, sourcePath: '/a' };
const attachments: Attachment[] = [{ id: 'shot', fileName: 'shot.png', mediaType: 'image/png' }];
const inline: ReviewComment = {
  id: 'inline',
  filePath: 'a.ts',
  lineRange: null,
  body: 'file note',
  category: 'note',
  suggestion: null,
};

function mount(initialComments: ReviewComment[] = []) {
  const live: { current: ReviewContextValue | null } = { current: null };
  const listed: { current: ReviewComment[] | null } = { current: null };
  const save: { current: ReturnType<typeof useReviewSaveTransaction> | null } = { current: null };
  const handle = createRef<ReviewHandle>();
  const onReviewChange = vi.fn();
  const Probe = forwardRef<ReviewHandle>(function Probe(_props, ref) {
    live.current = useReview();
    listed.current = useReviewLevelComments();
    save.current = useReviewSaveTransaction();
    useReviewBridge(ref, onReviewChange);
    return null;
  });
  render(
    <ReviewTestProviders
      initialFiles={files}
      initialSource={source}
      initialComments={initialComments}
    >
      <Probe ref={handle} />
    </ReviewTestProviders>
  );
  return { ctx: () => live.current!, listed: () => listed.current!, save, handle, onReviewChange };
}

it('adds, replies to, edits, deletes and restores a review-level comment outside every file', () => {
  const { ctx, listed } = mount([inline]);
  const before = ctx().files;
  act(() =>
    ctx().addComment(
      '',
      { side: 'new', start: 1, end: 1 },
      'overall',
      'note',
      { originalCode: 'a', proposedCode: 'b' },
      attachments
    )
  );
  const [added] = ctx().reviewLevelComments;
  // A review-level location has no line and no suggestion, whatever the caller passed.
  expect(added).toMatchObject({ filePath: '', lineRange: null, suggestion: null, attachments });
  expect(listed()).toBe(ctx().reviewLevelComments);
  expect(ctx().files).toBe(before);
  expect(ctx().diffFiles.map(file => file.newPath)).toEqual(['a.ts']);

  act(() => ctx().addReply(added.id, 'first reply', 'me'));
  const replyId = ctx().reviewLevelComments[0].replies![0].id;
  act(() => ctx().updateReply(added.id, replyId, { body: 'edited reply' }));
  act(() =>
    ctx().editComment(added.id, {
      body: 'edited',
      filePath: 'a.ts',
      lineRange: { side: 'new', start: 2, end: 2 },
    })
  );
  expect(ctx().reviewLevelComments[0]).toMatchObject({
    id: added.id,
    filePath: '',
    lineRange: null,
    body: 'edited',
    replies: [{ id: replyId, body: 'edited reply', author: 'me' }],
  });
  const reply = ctx().reviewLevelComments[0].replies![0];
  act(() => ctx().deleteReply(added.id, replyId));
  expect(ctx().reviewLevelComments[0].replies).toEqual([]);
  act(() => ctx().restoreReply(added.id, reply, 0));
  expect(ctx().reviewLevelComments[0].replies).toEqual([reply]);

  const thread = ctx().reviewLevelComments[0];
  act(() => ctx().deleteComment(added.id));
  expect(ctx().reviewLevelComments).toEqual([]);
  act(() => ctx().restoreComment(thread, 0));
  expect(ctx().reviewLevelComments).toEqual([thread]);
  // File edits and review-level edits never touch each other's state.
  expect(ctx().files).toBe(before);
  const list = ctx().reviewLevelComments;
  act(() => ctx().editComment('inline', { body: 'file edit' }));
  expect(ctx().reviewLevelComments).toBe(list);
  expect(ctx().files[0].comments[0].body).toBe('file edit');
});

it('submits and reports review-level comments ahead of file comments', () => {
  const { ctx, save, handle, onReviewChange } = mount([inline]);
  expect('reviewLevelComments' in handle.current!.getReviewState()).toBe(false);

  act(() => ctx().addComment('', null, 'overall', 'note', null));
  const [added] = ctx().reviewLevelComments;
  expect(onReviewChange).toHaveBeenLastCalledWith([added, inline]);
  expect(handle.current!.getReviewState().reviewLevelComments).toEqual([added]);

  const snapshot = save.current!.begin();
  expect(snapshot.state.reviewLevelComments).toEqual([added]);
  expect(snapshot.state.files).toBe(ctx().files);
  // A save owns the review: review-level edits wait for it like file edits do.
  act(() => ctx().deleteComment(added.id));
  expect(ctx().reviewLevelComments).toEqual([added]);
  snapshot.unlock();
});

it('keeps review-level comments in the standalone hook too', () => {
  const { result } = renderHook(() => useReviewState());
  act(() => result.current.addComment('', null, 'overall', 'note', null));
  expect(result.current.files).toEqual([]);
  expect(result.current.reviewLevelComments).toMatchObject([{ filePath: '', body: 'overall' }]);
  const id = result.current.reviewLevelComments[0].id;
  act(() => result.current.addReply(id, 'reply'));
  expect(result.current.reviewLevelComments[0].replies?.map(reply => reply.body)).toEqual([
    'reply',
  ]);
  act(() => result.current.deleteComment(id));
  expect(result.current.reviewLevelComments).toEqual([]);
});
