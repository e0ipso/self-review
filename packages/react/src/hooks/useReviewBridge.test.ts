import { renderHook } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { useReviewBridge, type ReviewHandle } from './useReviewBridge';

// Mock useReview
vi.mock('../context/ReviewContext', () => ({
  useReview: vi.fn(),
  useReviewSaveTransaction: () => ({ begin: vi.fn() }),
}));

import { useReview } from '../context/ReviewContext';

const mockDiffSource = { type: 'git' as const, args: [] };

function makeFile(comments: any[]) {
  return { newPath: 'file.ts', comments, hunks: [], changeType: 'modified' } as any;
}

function mockReview(files: any[], reviewLevelComments: any[] = []) {
  vi.mocked(useReview).mockReturnValue({
    files,
    reviewLevelComments,
    diffSource: mockDiffSource,
  } as any);
}

describe('useReviewBridge', () => {
  beforeEach(() => {
    vi.mocked(useReview).mockReset();
  });

  it('calls onReviewChange with flat comments when files change', () => {
    const comment = { id: '1', body: 'hi' } as any;
    mockReview([makeFile([comment])]);

    const onReviewChange = vi.fn();
    const ref = React.createRef<ReviewHandle>();
    renderHook(() => useReviewBridge(ref, onReviewChange));

    expect(onReviewChange).toHaveBeenCalledWith([comment]);
  });

  it('does not throw when onReviewChange is undefined', () => {
    mockReview([makeFile([])]);
    const ref = React.createRef<ReviewHandle>();
    expect(() => renderHook(() => useReviewBridge(ref, undefined))).not.toThrow();
  });

  it('ref handle getReviewState returns current files and source', () => {
    const file = makeFile([]);
    mockReview([file]);
    const ref = React.createRef<ReviewHandle>();
    renderHook(() => useReviewBridge(ref, undefined));

    const state = ref.current?.getReviewState();
    expect(state?.files).toEqual([file]);
    expect(state?.source).toEqual(mockDiffSource);
    expect(typeof state?.timestamp).toBe('string');
  });

  it('calls onReviewChange with empty array when files have no comments', () => {
    mockReview([makeFile([])]);

    const onReviewChange = vi.fn();
    const ref = React.createRef<ReviewHandle>();
    renderHook(() => useReviewBridge(ref, onReviewChange));

    expect(onReviewChange).toHaveBeenCalledWith([]);
  });

  it('does not re-fire onReviewChange when files change but comments stay the same', () => {
    const comment = { id: '1', body: 'hi' } as any;
    mockReview([makeFile([comment])]);

    const onReviewChange = vi.fn();
    const ref = React.createRef<ReviewHandle>();
    const { rerender } = renderHook(() => useReviewBridge(ref, onReviewChange));

    expect(onReviewChange).toHaveBeenCalledTimes(1);

    // Simulate a files reference change (e.g., viewed flag toggle) with same comments
    mockReview([{ ...makeFile([comment]), viewed: true }]);
    rerender();

    // Should still be 1 — not re-fired
    expect(onReviewChange).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['added', [], [{ id: 'reply-1', body: 'new reply' }]],
    [
      'edited',
      [{ id: 'reply-1', body: 'original reply' }],
      [{ id: 'reply-1', body: 'edited reply' }],
    ],
    ['deleted', [{ id: 'reply-1', body: 'reply to remove' }], []],
  ])('re-fires onReviewChange when a reply is %s', (_change, initialReplies, nextReplies) => {
    const initialComment = {
      id: '1',
      body: 'hi',
      replies: initialReplies,
    } as any;
    mockReview([makeFile([initialComment])]);

    const onReviewChange = vi.fn();
    const ref = React.createRef<ReviewHandle>();
    const { rerender } = renderHook(() => useReviewBridge(ref, onReviewChange));

    const changedComment = { ...initialComment, replies: nextReplies };
    mockReview([makeFile([changedComment])]);
    rerender();

    expect(onReviewChange).toHaveBeenCalledTimes(2);
    expect(onReviewChange).toHaveBeenLastCalledWith([changedComment]);
  });

  it('flattens comments from multiple files', () => {
    const comment1 = { id: '1', body: 'first' } as any;
    const comment2 = { id: '2', body: 'second' } as any;
    mockReview([makeFile([comment1]), makeFile([comment2])]);

    const onReviewChange = vi.fn();
    const ref = React.createRef<ReviewHandle>();
    renderHook(() => useReviewBridge(ref, onReviewChange));

    expect(onReviewChange).toHaveBeenCalledWith([comment1, comment2]);
  });

  it('puts review-level comments first in notifications and in the ref state', () => {
    const fileComment = { id: '1', body: 'file' } as any;
    const overall = { id: '2', filePath: '', body: 'overall' } as any;
    mockReview([makeFile([fileComment])]);
    const onReviewChange = vi.fn();
    const ref = React.createRef<ReviewHandle>();
    const { rerender } = renderHook(() => useReviewBridge(ref, onReviewChange));
    expect('reviewLevelComments' in ref.current!.getReviewState()).toBe(false);

    mockReview([makeFile([fileComment])], [overall]);
    rerender();

    expect(onReviewChange).toHaveBeenLastCalledWith([overall, fileComment]);
    expect(ref.current?.getReviewState().reviewLevelComments).toEqual([overall]);
  });
});
