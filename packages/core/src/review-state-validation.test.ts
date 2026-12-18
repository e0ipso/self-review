import { describe, it, expect } from 'vitest';
import { runInNewContext } from 'node:vm';
import { validateReviewState, validateReviewForSerialization } from './review-state-validation';
import { ReviewXmlError } from './xml-errors';
import { createReviewSession, submitReviewState } from './review-handlers';
import { MAX_REVIEW_ATTACHMENTS } from './input-budgets';
import type { Attachment, ReviewComment, ReviewState } from './types';

function review(): ReviewState {
  return {
    timestamp: '2026-01-01T00:00:00Z',
    source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
    remoteUrl: 'https://github.com/a/b/pull/1',
    remoteBaseSha: 'a',
    remoteHeadSha: 'b',
    remoteForge: 'github',
    files: [
      {
        path: '',
        changeType: 'modified',
        viewed: false,
        comments: [
          {
            id: 'c',
            filePath: '',
            body: '00123',
            category: '',
            lineRange: { side: 'old', start: 1, end: 2 },
            suggestion: { originalCode: 'a', proposedCode: '' },
            author: 'bot',
            severity: 'critical',
            confidence: 'low',
            orphaned: true,
            remoteId: 'thread',
            attachments: [
              {
                id: 'asset',
                fileName: 'image.png',
                mediaType: 'image/png',
                data: new Uint8Array([1]).buffer,
              },
            ],
            replies: [
              {
                id: 'r',
                body: 'reply',
                author: 'me',
                remoteId: 'note',
                attachments: [
                  { id: 'a', fileName: '.self-review-assets/x.png', mediaType: 'image/png' },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

describe('validateReviewState', () => {
  it('retains supported metadata, ordering, sentinel paths, buffers and unknown extension fields', () => {
    const value = { ...review(), futureField: { retained: true } };
    const before = structuredClone(value);
    validateReviewState(value);
    expect(value).toEqual(before);
  });

  it('normalizes omitted nullable fields without dropping metadata or changing the input', () => {
    const complete = review();
    const {
      lineRange: _range,
      suggestion: _suggestion,
      ...comment
    } = complete.files[0].comments[0];
    const legacy = { ...complete, files: [{ ...complete.files[0], comments: [comment] }] };
    const validated = validateReviewState(legacy);
    expect(validated.files[0].comments[0]).toEqual({
      ...comment,
      lineRange: null,
      suggestion: null,
    });
    expect(legacy.files[0].comments[0]).not.toHaveProperty('lineRange');
    expect(validated.files[0].comments[0].attachments).toBe(comment.attachments);
    expect(validated.remoteForge).toBe('github');
  });

  it('accepts an ArrayBuffer from another realm', () => {
    const value = review();
    value.files[0].comments[0].attachments![0].data = runInNewContext(
      'new Uint8Array([1, 2]).buffer'
    ) as ArrayBuffer;
    expect(validateReviewState(value)).toBe(value);
  });

  it('rejects a detached attachment buffer with a validation error', () => {
    const value = review();
    const data = value.files[0].comments[0].attachments![0].data!;
    structuredClone(data, { transfer: [data] });
    expect(() => validateReviewState(value)).toThrow(ReviewXmlError);
  });

  it.each([
    null,
    { ...review(), timestamp: false },
    { ...review(), source: { type: 'future' } },
    { ...review(), source: { type: 'git', gitDiffArgs: [], repository: '/repo' } },
    { ...review(), files: null },
    { ...review(), files: new Array(1) },
    { ...review(), files: [{ ...review().files[0], comments: null }] },
    { ...review(), remoteForge: 'future' },
  ])('rejects malformed review structure %# with a typed error', value => {
    expect(() => validateReviewState(value)).toThrow(ReviewXmlError);
    expect(() => validateReviewState(value)).toThrow(/Invalid review state: review/);
  });

  it.each([
    { id: null },
    { body: false },
    { category: [] },
    { author: 7 },
    { severity: 'urgent' },
    { confidence: 'certain' },
    { orphaned: 'true' },
    { lineRange: { side: 'both', start: 1, end: 1 } },
    { lineRange: { side: 'new', start: '1', end: 1 } },
    { lineRange: { side: 'new', start: 1, end: Infinity } },
    { lineRange: { side: 'new', start: 3, end: 1 } },
    { lineRange: null },
    { suggestion: { originalCode: false, proposedCode: '' } },
    { attachments: [null] },
    { attachments: [{ id: 'a', fileName: 'x', mediaType: 'image/png', data: [1, 2] }] },
    { replies: [null] },
    { replies: [{ id: 'r', body: false }] },
    { replies: [{ id: 'r', body: '', attachments: 'file' }] },
  ])('rejects malformed nested values %# before replacing submitted state', patch => {
    const session = createReviewSession();
    const previous = review();
    submitReviewState(session, previous);
    const invalid: unknown = review();
    const state = invalid as ReviewState;
    Object.assign(state.files[0].comments[0], patch);
    expect(() => submitReviewState(session, state)).toThrow(ReviewXmlError);
    expect(session.reviewState).toBe(previous);
  });

  it.each([
    { type: 'git', gitDiffArgs: '', repository: '' },
    { type: 'directory', sourcePath: '/d' },
    { type: 'file', sourcePath: '/f' },
    { type: 'welcome' },
    { type: 'loading' },
  ])('accepts supported source $type', source => {
    expect(() => validateReviewState({ ...review(), source })).not.toThrow();
  });
});

describe('comment ownership', () => {
  it.each([validateReviewState, validateReviewForSerialization])(
    'rejects a comment claiming a different owner before changing aliases',
    validate => {
      const state = review();
      state.files[0].path = 'a.ts';
      state.files[0].comments[0].filePath = 'b.ts';
      const session = createReviewSession();
      const previous = review();
      submitReviewState(session, previous);
      expect(() => validate(state)).toThrowError(
        expect.objectContaining({
          code: 'invalid-state',
          message:
            'Invalid review state: review.files[0].comments[0].filePath must match its containing file path',
        })
      );
      expect(() => submitReviewState(session, state)).toThrow(ReviewXmlError);
      expect(session.reviewState).toBe(previous);
      expect(state.files[0].comments[0].filePath).toBe('b.ts');
    }
  );

  it('does not include arbitrarily large supplied paths in the ownership diagnostic', () => {
    const state = review();
    state.files[0].path = 'x'.repeat(100_000);
    state.files[0].comments[0].filePath = 'y'.repeat(100_000);
    expect(() => validateReviewState(state)).toThrowError(
      expect.objectContaining({
        code: 'invalid-state',
        details: [
          'Invalid review state: review.files[0].comments[0].filePath must match its containing file path',
        ],
      })
    );
  });

  it.each(['a.ts', '', 'new/renamed.ts', 'deleted.ts', 'café/雪😀.ts'])(
    'retains exact valid ownership and all reference aliases for %s',
    path => {
      const state = review();
      state.files[0].path = path;
      state.files[0].comments[0].filePath = path;
      state.files[0].changeType = path === 'deleted.ts' ? 'deleted' : 'renamed';
      const extended = Object.assign(state.files[0].comments[0], { extension: {} });
      expect(validateReviewState(state)).toBe(state);
      expect(validateReviewForSerialization(state)).toBe(state);
      expect(state.files[0].comments[0]).toBe(extended);
      expect(state.files[0].comments[0].replies).toBe(extended.replies);
    }
  );

  it.each(['a.ts', 'a.ts/', 'A.ts', './a.ts', 'café.ts', 'cafe\u0301.ts'])(
    'compares ownership literally for %s',
    path => {
      const state = review();
      state.files[0].path = path;
      state.files[0].comments[0].filePath = path + '/';
      expect(() => validateReviewState(state)).toThrow(ReviewXmlError);
    }
  );

  it('keeps serialization compatible with absent transient IDs and nullable defaults', () => {
    const state = review();
    const comment = state.files[0].comments[0];
    const { id: _id, lineRange: _line, suggestion: _suggestion, ...historical } = comment;
    const legacy = { ...state, files: [{ ...state.files[0], comments: [historical] }] };
    const normalized = validateReviewForSerialization(legacy as ReviewState);
    expect(normalized.files[0].comments[0]).toEqual({
      ...historical,
      lineRange: null,
      suggestion: null,
    });
    expect(normalized.files[0].comments[0].attachments).toBe(comment.attachments);
    expect(normalized.files[0].comments[0].replies).toBe(comment.replies);
    expect(legacy.files[0].comments[0]).not.toHaveProperty('lineRange');
  });
});

describe('review-level comments', () => {
  function reviewLevel(patch: Partial<ReviewComment> = {}): ReviewComment {
    return {
      id: 'rl',
      filePath: '',
      lineRange: null,
      body: 'About the change as a whole',
      category: 'design',
      suggestion: null,
      author: 'bot',
      severity: 'minor',
      confidence: 'medium',
      remoteId: 'thread-9',
      replies: [{ id: 'rl-r', body: 'reply', author: 'me' }],
      ...patch,
    };
  }

  function attachments(count: number): Attachment[] {
    return Array.from({ length: count }, (_, index) => ({
      id: `a${index}`,
      fileName: '.self-review-assets/x.png',
      mediaType: 'image/png',
    }));
  }

  it.each([validateReviewState, validateReviewForSerialization])(
    'accepts them and returns the same state',
    validate => {
      const state = { ...review(), reviewLevelComments: [reviewLevel()] };
      expect(validate(state)).toBe(state);
    }
  );

  it.each([
    [{ filePath: 'a.ts' }, 'filePath must be empty for a review-level comment'],
    [{ lineRange: { side: 'new', start: 1, end: 1 } }, 'lineRange must be null'],
    [{ suggestion: { originalCode: 'a', proposedCode: 'b' } }, 'suggestion must be null'],
    [{ body: 7 }, 'body must be a string'],
    [{ replies: [{ id: 'r', body: false }] }, 'replies[0].body must be a string'],
  ])('rejects %o with a located error', (patch, reason) => {
    const state = {
      ...review(),
      reviewLevelComments: [reviewLevel(patch as Partial<ReviewComment>)],
    };
    expect(() => validateReviewState(state)).toThrowError(
      expect.objectContaining({
        code: 'invalid-state',
        message: expect.stringContaining(`review.reviewLevelComments[0].${reason}`),
      })
    );
  });

  it('rejects a list that is not an array', () => {
    const state = { ...review(), reviewLevelComments: {} };
    expect(() => validateReviewState(state)).toThrow(
      'Invalid review state: review.reviewLevelComments must be an array'
    );
  });

  it('shares the attachment count budget with file comments', () => {
    const state = review();
    state.files[0].comments[0].attachments = attachments(1);
    state.files[0].comments[0].replies = [];
    const fits = reviewLevel({ attachments: attachments(MAX_REVIEW_ATTACHMENTS - 2) });
    fits.replies![0].attachments = attachments(1);
    expect(() => validateReviewState({ ...state, reviewLevelComments: [fits] })).not.toThrow();

    fits.replies![0].attachments = attachments(2);
    expect(() => validateReviewState({ ...state, reviewLevelComments: [fits] })).toThrow(
      `exceeds the ${MAX_REVIEW_ATTACHMENTS} attachment limit`
    );
  });

  it('defaults omitted nullable fields without touching files or the input', () => {
    const state = review();
    const { lineRange: _range, suggestion: _suggestion, ...historical } = reviewLevel();
    const legacy = { ...state, reviewLevelComments: [historical as ReviewComment] };

    const validated = validateReviewState(legacy);

    expect(validated.reviewLevelComments).toEqual([
      { ...historical, lineRange: null, suggestion: null },
    ]);
    expect(validated.reviewLevelComments![0].replies).toBe(historical.replies);
    expect(validated.files).toBe(state.files);
    expect(legacy.reviewLevelComments[0]).not.toHaveProperty('lineRange');
  });
});
