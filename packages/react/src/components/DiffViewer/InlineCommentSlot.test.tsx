import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { InlineCommentSlot } from './InlineCommentSlot';
import type { ReviewComment } from '@self-review/types';

vi.mock('../Comments/CommentDisplay', () => ({
  default: ({
    comment,
    anchorFullyVisible,
  }: {
    comment: ReviewComment;
    anchorFullyVisible?: boolean;
  }) => (
    <div
      data-testid={`comment-${comment.id}`}
      data-anchor-fully-visible={String(anchorFullyVisible ?? true)}
    >
      {comment.body}
    </div>
  ),
}));

vi.mock('../Comments/CommentInput', () => ({
  default: ({ filePath }: { filePath: string }) => (
    <div data-testid='comment-input' data-file-path={filePath} />
  ),
}));

function makeComment(id: string): ReviewComment {
  return {
    id,
    filePath: 'src/foo.ts',
    body: `Comment ${id}`,
    category: 'general',
    lineRange: { side: 'new', start: 1, end: 1 },
    suggestion: null,
  };
}

describe('InlineCommentSlot', () => {
  it('renders nothing when no comments and no input', () => {
    const { container } = render(
      <InlineCommentSlot
        commentsToRender={[]}
        showCommentInput={false}
        commentRange={null}
        filePath='src/foo.ts'
        originalCode={undefined}
        onCancel={() => {}}
        onSaved={() => {}}
      />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders existing comments', () => {
    const comments = [makeComment('a'), makeComment('b')];
    const { getByTestId } = render(
      <InlineCommentSlot
        commentsToRender={comments}
        showCommentInput={false}
        commentRange={null}
        filePath='src/foo.ts'
        originalCode={undefined}
        onCancel={() => {}}
        onSaved={() => {}}
      />
    );
    expect(getByTestId('comment-a')).toBeTruthy();
    expect(getByTestId('comment-b')).toBeTruthy();
  });

  it('renders CommentInput when showCommentInput is true', () => {
    const { getByTestId } = render(
      <InlineCommentSlot
        commentsToRender={[]}
        showCommentInput={true}
        commentRange={{ start: 5, end: 5, side: 'new' }}
        filePath='src/foo.ts'
        originalCode={undefined}
        onCancel={() => {}}
        onSaved={() => {}}
      />
    );
    expect(getByTestId('comment-input')).toBeTruthy();
  });

  it('applies indentClass to both comment and input wrappers', () => {
    const comments = [makeComment('c')];
    const { container } = render(
      <InlineCommentSlot
        commentsToRender={comments}
        showCommentInput={true}
        commentRange={{ start: 1, end: 1, side: 'new' }}
        filePath='src/foo.ts'
        originalCode={undefined}
        onCancel={() => {}}
        onSaved={() => {}}
        indentClass='ml-[100px]'
      />
    );
    const divs = container.querySelectorAll('.ml-\\[100px\\]');
    expect(divs.length).toBeGreaterThan(0);
  });
});

describe('InlineCommentSlot anchor visibility', () => {
  it('flags a line comment whose visible code cannot be extracted as not fully visible', () => {
    const { getByTestId } = render(
      <InlineCommentSlot
        commentsToRender={[makeComment('gap'), makeComment('full')]}
        showCommentInput={false}
        commentRange={null}
        filePath='src/foo.ts'
        originalCode={undefined}
        onCancel={() => {}}
        onSaved={() => {}}
        getOriginalCodeForComment={comment => (comment.id === 'full' ? 'code' : undefined)}
      />
    );
    expect(getByTestId('comment-gap').getAttribute('data-anchor-fully-visible')).toBe('false');
    expect(getByTestId('comment-full').getAttribute('data-anchor-fully-visible')).toBe('true');
  });
});

describe('InlineCommentSlot typography', () => {
  it('insets each thread as a solid rounded card, with no hairlines around the slot', () => {
    const { getByTestId } = render(
      <InlineCommentSlot
        commentsToRender={[makeComment('a'), makeComment('b')]}
        showCommentInput={false}
        commentRange={null}
        filePath='src/foo.ts'
        originalCode={undefined}
        onCancel={() => {}}
        onSaved={() => {}}
      />
    );
    for (const id of ['comment-a', 'comment-b']) {
      const card = getByTestId(id).parentElement as HTMLElement;
      // The thread surface the guide-note distance check in styles.tokens.test.ts measures.
      expect(card.className).toMatch(/\brounded-2xl\b/);
      expect(card.className).toMatch(/\bbg-window\/60\b/);
      // Threads are content: no outline, no shadow and no glass.
      expect(card.className).not.toMatch(/\b(border|shadow|backdrop|glass)(-|\b)/);
    }
    const slot = getByTestId('comment-a').closest('.font-sans') as HTMLElement;
    expect(slot.className).not.toMatch(/\bborder(-|\b)/);
    expect(slot.className).not.toMatch(/\bdivide-/);
  });

  it('gives the composer room to float, with no band or hairlines', () => {
    const { getByTestId } = render(
      <InlineCommentSlot
        commentsToRender={[]}
        showCommentInput
        commentRange={{ side: 'new', start: 1, end: 1 }}
        filePath='src/foo.ts'
        originalCode={undefined}
        onCancel={() => {}}
        onSaved={() => {}}
      />
    );
    const slot = getByTestId('comment-input').parentElement as HTMLElement;
    expect(slot.className).toMatch(/\bpx-3\b/);
    expect(slot.className).toMatch(/\bpy-2\.5\b/);
    expect(slot.className).not.toMatch(/\b(border|bg)-/);
  });

  it('sets feedback in the system font, not the monospace font of the code around it', () => {
    const { getByTestId } = render(
      <InlineCommentSlot
        commentsToRender={[makeComment('a')]}
        showCommentInput
        commentRange={{ side: 'new', start: 1, end: 1 }}
        filePath='src/foo.ts'
        originalCode={undefined}
        onCancel={() => {}}
        onSaved={() => {}}
      />
    );
    for (const id of ['comment-a', 'comment-input']) {
      // The band around the feedback resets the font the code rows set.
      expect(getByTestId(id).parentElement?.closest('.font-sans')).not.toBeNull();
    }
  });
});
