import React from 'react';
import { ReviewDisplayProvider } from '../../context/ReviewDisplayContext';
function render(ui: React.ReactElement) {
  return testingRender(ui, {
    wrapper: ({ children }) => (
      <ReviewDisplayProvider files={[]} reviewFiles={[]} isLargePayload={false}>
        {children}
      </ReviewDisplayProvider>
    ),
  });
}

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render as testingRender, within } from '@testing-library/react';
import type { ReviewComment, Reply } from '@self-review/types';
import CommentDisplay from './CommentDisplay';

const mocks = vi.hoisted(() => ({
  deleteComment: vi.fn(),
  deleteReply: vi.fn(),
  categories: [] as Array<{ name: string; description: string; color: string }>,
}));

vi.mock('../../context/ReviewContext', () => ({
  useOptionalApplySession: () => null,
  useOptionalSnapshotKey: () => '',
  useReview: () => ({ deleteComment: mocks.deleteComment, deleteReply: mocks.deleteReply }),
  useReviewCommands: () => ({
    deleteComment: mocks.deleteComment,
    deleteReply: mocks.deleteReply,
  }),
  useOptionalReview: () => null,
}));

vi.mock('../../context/ConfigContext', () => ({
  useCategories: () => mocks.categories,
  usePortalContainer: () => document.body,
}));

vi.mock('./CommentInput', () => ({
  default: ({ originalCode }: { originalCode?: string }) => (
    <div data-testid='comment-input' data-original-code={originalCode ?? ''} />
  ),
}));

// Stubbed to keep the MDEditor stack out of this test. The prop surface is
// asserted through the data attributes below.
vi.mock('./ReplyInput', () => ({
  default: ({
    commentId,
    existingReply,
    onCancel,
  }: {
    commentId: string;
    existingReply?: Reply;
    onCancel: () => void;
  }) => (
    <div
      data-testid='reply-input'
      data-comment-id={commentId}
      data-existing-reply-id={existingReply?.id ?? ''}
    >
      <button data-testid='stub-cancel-reply' onClick={onCancel}>
        cancel
      </button>
    </div>
  ),
}));

function makeComment(overrides: Partial<ReviewComment> = {}): ReviewComment {
  return {
    id: 'c1',
    filePath: 'src/foo.ts',
    lineRange: { side: 'new', start: 3, end: 3 },
    body: 'Root finding',
    category: 'bug',
    suggestion: null,
    ...overrides,
  };
}

const replies: Reply[] = [
  { id: 'r1', body: 'First turn', author: 'claude-opus-5' },
  { id: 'r2', body: 'Second turn' },
  { id: 'r3', body: 'Third turn', author: 'gpt' },
];

describe('CommentDisplay threads', () => {
  beforeEach(() => {
    mocks.deleteComment.mockReset();
    mocks.deleteReply.mockReset();
  });

  it('keeps unknown signal values from a newer host visible without crashing', () => {
    const comment = {
      ...makeComment(),
      severity: 'future',
      confidence: 'future',
    } as unknown as ReviewComment;
    const { getAllByText } = render(<CommentDisplay comment={comment} />);
    expect(getAllByText('future')).toHaveLength(2);
  });

  it('renders replies as direct children of the thread, in array order', () => {
    const { getByTestId, container } = render(
      <CommentDisplay comment={makeComment({ replies })} />
    );

    const thread = getByTestId('thread-c1');
    expect(thread).toBeTruthy();

    const rendered = Array.from(
      container.querySelectorAll('[data-testid^="thread-"] > [data-testid^="reply-"]')
    ).map(el => el.getAttribute('data-testid'));
    expect(rendered).toEqual(['reply-r1', 'reply-r2', 'reply-r3']);

    expect(within(thread).getByTestId('reply-r1').textContent).toContain('First turn');
  });

  it('attributes authored replies to their author and unauthored ones to "You"', () => {
    const { getByTestId } = render(<CommentDisplay comment={makeComment({ replies })} />);

    expect(getByTestId('reply-r1').textContent).toContain('claude-opus-5');
    expect(getByTestId('reply-r2').textContent).toContain('You');
    expect(getByTestId('reply-r2').textContent).not.toContain('claude-opus-5');
  });

  it('offers the thread actions from a context menu on the comment header', async () => {
    const { getByText, findByRole, getByTestId } = render(
      <CommentDisplay comment={makeComment()} />
    );
    fireEvent.contextMenu(getByText('You'));
    const menu = await findByRole('menu');
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map(item => item.textContent)
    ).toEqual(['Edit', 'Reply', 'Collapse', 'Delete']);
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Reply' }));
    expect(getByTestId('reply-input')).toBeTruthy();
  });

  it('renders no thread container when the comment has no replies', () => {
    const { queryByTestId } = render(<CommentDisplay comment={makeComment()} />);
    expect(queryByTestId('thread-c1')).toBeNull();
  });

  it.each([
    ['authored', 'claude-opus-5'],
    ['unauthored', undefined],
  ])('offers Reply on an %s comment', (_label, author) => {
    const { getByTestId } = render(<CommentDisplay comment={makeComment({ author })} />);
    expect(getByTestId('reply-btn-c1')).toBeTruthy();
  });

  it('mounts the reply composer on Reply and unmounts it on Cancel', () => {
    const { getByTestId, queryByTestId } = render(<CommentDisplay comment={makeComment()} />);

    expect(queryByTestId('reply-input')).toBeNull();
    fireEvent.click(getByTestId('reply-btn-c1'));

    const input = getByTestId('reply-input');
    expect(input.getAttribute('data-comment-id')).toBe('c1');
    expect(input.getAttribute('data-existing-reply-id')).toBe('');
    expect(queryByTestId('reply-btn-c1')).toBeNull();

    fireEvent.click(getByTestId('stub-cancel-reply'));
    expect(queryByTestId('reply-input')).toBeNull();
    expect(getByTestId('reply-btn-c1')).toBeTruthy();
  });

  it('swaps a reply for a prefilled composer on Edit, with no author gating', () => {
    const { getByTestId, queryByTestId } = render(
      <CommentDisplay comment={makeComment({ replies })} />
    );

    fireEvent.click(getByTestId('edit-reply-btn-r1'));

    const input = getByTestId('reply-input');
    expect(input.getAttribute('data-comment-id')).toBe('c1');
    expect(input.getAttribute('data-existing-reply-id')).toBe('r1');
    expect(queryByTestId('reply-r1')).toBeNull();
    // Siblings are untouched.
    expect(getByTestId('reply-r2')).toBeTruthy();
  });

  it('deletes any reply regardless of author', () => {
    const { getByTestId } = render(<CommentDisplay comment={makeComment({ replies })} />);

    fireEvent.click(getByTestId('delete-reply-btn-r1'));
    expect(mocks.deleteReply).toHaveBeenCalledWith('c1', 'r1');

    fireEvent.click(getByTestId('delete-reply-btn-r2'));
    expect(mocks.deleteReply).toHaveBeenCalledWith('c1', 'r2');
  });

  it('hides the thread and the Reply action when the comment is collapsed', () => {
    const { getByTestId, queryByTestId } = render(
      <CommentDisplay comment={makeComment({ replies })} />
    );

    fireEvent.click(getByTestId('comment-collapse-toggle-c1'));

    expect(queryByTestId('thread-c1')?.closest('[hidden]')).toBeTruthy();
    expect(queryByTestId('reply-r1')?.closest('[hidden]')).toBeTruthy();
    expect(queryByTestId('reply-btn-c1')?.closest('[hidden]')).toBeTruthy();
  });

  it('hides the thread on the review toggle-all-comments event', () => {
    const { queryByTestId } = render(<CommentDisplay comment={makeComment({ replies })} />);

    fireEvent(
      document.querySelector('[data-review-display-root]')!,
      new CustomEvent('toggle-all-comments', { detail: { collapsed: true } })
    );

    expect(queryByTestId('thread-c1')?.closest('[hidden]')).toBeTruthy();
    expect(queryByTestId('reply-btn-c1')?.closest('[hidden]')).toBeTruthy();
  });

  it('gives replies no category, severity or confidence badges', () => {
    const { getByTestId } = render(
      <CommentDisplay
        comment={makeComment({
          replies,
          severity: 'major',
          confidence: 'high',
        })}
      />
    );

    const thread = getByTestId('thread-c1');
    expect(thread.querySelector('.category-badge')).toBeNull();
    expect(thread.querySelector('[data-testid^="comment-severity-"]')).toBeNull();
    expect(thread.querySelector('[data-testid^="comment-confidence-"]')).toBeNull();
  });
});

describe('CommentDisplay anchor visibility', () => {
  const imported = makeComment({
    lineRange: { side: 'new', start: 2, end: 12 },
    suggestion: { originalCode: 'line 2\n...\nline 12', proposedCode: 'fixed' },
  });

  it('marks a range that is not fully visible and edits against the recorded original', () => {
    const view = render(<CommentDisplay comment={imported} anchorFullyVisible={false} />);

    expect(view.getByTestId('comment-anchor-partial')).toBeTruthy();

    fireEvent.click(view.getByRole('button', { name: 'Edit' }));
    expect(view.getByTestId('comment-input').getAttribute('data-original-code')).toBe(
      'line 2\n...\nline 12'
    );
  });

  it('shows no marker for a fully visible range', () => {
    const view = render(<CommentDisplay comment={imported} originalCode='visible' />);
    expect(view.queryByTestId('comment-anchor-partial')).toBeNull();
  });
});

describe('CommentDisplay glass idiom', () => {
  const capsule = /\brounded-full\b.*|.*\brounded-full\b/;

  it('shows a configured category as a tinted chip with no outline', () => {
    mocks.categories = [{ name: 'bug', description: 'A defect', color: '#e5484d' }];
    try {
      const { container } = render(<CommentDisplay comment={makeComment()} />);
      const chip = container.querySelector<HTMLElement>('.category-badge');
      expect(chip?.className).toMatch(/\btinted-chip\b/);
      expect(chip?.className).toMatch(/\btext-label\b/);
      expect(chip?.className).toMatch(/\bborder-transparent\b/);
      expect(chip?.style.getPropertyValue('--sr-chip-color')).toBe('#e5484d');
      expect(chip?.style.borderColor).toBe('');
      expect(chip?.style.backgroundColor).toBe('');
    } finally {
      mocks.categories = [];
    }
  });

  it('separates replies with space and an inset divider, not full-width hairlines', () => {
    const { getByTestId } = render(<CommentDisplay comment={makeComment({ replies })} />);
    expect(getByTestId('thread-c1').className).not.toMatch(/(^|\s)border-t\b/);
    for (const id of ['reply-r1', 'reply-r2', 'reply-r3']) {
      expect(getByTestId(id).className).not.toMatch(/\bborder-/);
    }
  });

  it('gives the reply composer area no hard border', () => {
    const { getByTestId } = render(<CommentDisplay comment={makeComment()} />);
    fireEvent.click(getByTestId('reply-btn-c1'));
    expect(getByTestId('reply-input').parentElement?.className).not.toMatch(/\bborder-/);
  });

  it('makes Reply, Edit and Delete glass capsules', () => {
    const { getByTestId, getByRole } = render(
      <CommentDisplay comment={makeComment({ replies })} />
    );
    for (const button of [
      getByTestId('reply-btn-c1'),
      getByRole('button', { name: 'Edit' }),
      getByRole('button', { name: 'Delete' }),
      getByTestId('edit-reply-btn-r1'),
      getByTestId('delete-reply-btn-r1'),
    ]) {
      expect(button.className).toMatch(capsule);
      expect(button.className).toMatch(/\bbg-glass-control\b/);
      expect(button.className).not.toMatch(/\btext-label-secondary\b/);
    }
  });
});
