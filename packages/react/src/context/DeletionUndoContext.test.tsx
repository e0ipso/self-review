import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { DiffFile, DiffLoadPayload, ReviewComment } from '@self-review/types';
import { ConfigProvider } from './ConfigContext';
import { ReviewProvider, useReview, type ReviewContextValue } from './ReviewContext';
import { ReviewAdapterProvider } from './ReviewAdapterContext';
import CommentDisplay from '../components/Comments/CommentDisplay';
import { DeletionUndoNotice } from '../components/DeletionUndoNotice';
import { UNDO_WINDOW_MS } from './DeletionUndoContext';
import { installBrowserApiStubs } from '../test-helpers';

installBrowserApiStubs();
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const file: DiffFile = {
  oldPath: 'a.ts',
  newPath: 'a.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [],
};
const comment = (id: string, replies: ReviewComment['replies'] = []): ReviewComment => ({
  id,
  filePath: 'a.ts',
  lineRange: null,
  body: `Body ${id}`,
  category: 'bug',
  suggestion: null,
  replies,
});

function Threads() {
  const review = useReview();
  return (
    <>
      {review.files[0]?.comments.map(item => (
        <CommentDisplay key={item.id} comment={item} />
      ))}
      <DeletionUndoNotice />
    </>
  );
}

function renderThreads(initial: ReviewComment[]) {
  return render(
    <ConfigProvider>
      <ReviewProvider
        initialFiles={[file]}
        initialSource={{ type: 'directory', sourcePath: '/r' }}
        initialComments={initial}
      >
        <Threads />
      </ReviewProvider>
    </ConfigProvider>
  );
}

const order = () =>
  screen.queryAllByTestId(/^comment-c\d$/).map(element => element.getAttribute('data-testid'));

it('restores a deleted thread at its position until the offer expires', () => {
  vi.useFakeTimers();
  renderThreads([comment('c1'), comment('c2'), comment('c3')]);
  const second = screen.getByTestId('comment-c2');
  fireEvent.click(within(second).getByRole('button', { name: 'Delete' }));
  expect(order()).toEqual(['comment-c1', 'comment-c3']);
  expect(screen.getByText('Comment deleted.')).toBeTruthy();
  fireEvent.click(screen.getByTestId('deletion-undo-btn'));
  expect(order()).toEqual(['comment-c1', 'comment-c2', 'comment-c3']);
  expect(screen.queryByText('Comment deleted.')).toBeNull();

  fireEvent.click(within(screen.getByTestId('comment-c3')).getByRole('button', { name: 'Delete' }));
  act(() => vi.advanceTimersByTime(UNDO_WINDOW_MS));
  expect(screen.queryByTestId('deletion-undo-btn')).toBeNull();
  expect(order()).toEqual(['comment-c1', 'comment-c2']);
});

it('restores a deleted reply in thread order', () => {
  renderThreads([
    comment('c1', [
      { id: 'r1', body: 'First reply' },
      { id: 'r2', body: 'Second reply' },
    ]),
  ]);
  fireEvent.click(screen.getByTestId('delete-reply-btn-r1'));
  expect(screen.queryByText('First reply')).toBeNull();
  expect(screen.getByText('Reply deleted.')).toBeTruthy();
  fireEvent.click(screen.getByTestId('deletion-undo-btn'));
  const replies = screen.getAllByTestId(/^reply-r\d$/).map(node => node.dataset.testid);
  expect(replies).toEqual(['reply-r1', 'reply-r2']);
});

it('drops the offer when the review is replaced', async () => {
  let push!: (payload: DiffLoadPayload) => void;
  const adapter = {
    loadDiff: async () => ({
      files: [file],
      source: { type: 'directory' as const, sourcePath: '/r' },
    }),
    onDiffLoad: (callback: typeof push) => {
      push = callback;
      return () => {};
    },
  };
  let review!: ReviewContextValue;
  function Capture() {
    review = useReview();
    return null;
  }
  render(
    <ReviewAdapterProvider adapter={adapter}>
      <ConfigProvider>
        <ReviewProvider>
          <Threads />
          <Capture />
        </ReviewProvider>
      </ConfigProvider>
    </ReviewAdapterProvider>
  );
  await act(async () => {});
  act(() => review.addComment('a.ts', null, 'Doomed', 'bug', null));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(screen.getByTestId('deletion-undo-btn')).toBeTruthy();
  await act(async () =>
    push({ files: [file], source: { type: 'directory', sourcePath: '/replacement' } })
  );
  expect(screen.queryByTestId('deletion-undo-btn')).toBeNull();
});

it('keeps the provider data-only: nothing renders without a notice', () => {
  render(
    <ConfigProvider>
      <ReviewProvider
        initialFiles={[file]}
        initialSource={{ type: 'directory', sourcePath: '/r' }}
        initialComments={[comment('c1')]}
      >
        {threadsOnly()}
      </ReviewProvider>
    </ConfigProvider>
  );
  fireEvent.click(within(screen.getByTestId('comment-c1')).getByRole('button', { name: 'Delete' }));
  expect(screen.queryByTestId('deletion-undo')).toBeNull();
});

function threadsOnly() {
  function Only() {
    const review = useReview();
    return (
      <>
        {review.files[0]?.comments.map(item => (
          <CommentDisplay key={item.id} comment={item} />
        ))}
      </>
    );
  }
  return <Only />;
}

describe('undo shortcut', () => {
  const undoKey = (target: Element = document.body) =>
    fireEvent.keyDown(target, { key: 'z', ctrlKey: true });

  it('restores the last delete with Ctrl+Z outside text fields', () => {
    renderThreads([comment('c1'), comment('c2')]);
    fireEvent.click(
      within(screen.getByTestId('comment-c1')).getByRole('button', { name: 'Delete' })
    );
    expect(order()).toEqual(['comment-c2']);
    const event = undoKey();
    expect(event).toBe(false);
    expect(order()).toEqual(['comment-c1', 'comment-c2']);
    expect(screen.queryByTestId('deletion-undo-btn')).toBeNull();
    // Without an offer the key stays with the page.
    expect(undoKey()).toBe(true);
  });

  it('leaves Ctrl+Z to a focused text field', () => {
    renderThreads([comment('c1')]);
    fireEvent.click(
      within(screen.getByTestId('comment-c1')).getByRole('button', { name: 'Delete' })
    );
    const input = document.createElement('textarea');
    document.querySelector('.self-review')!.append(input);
    input.focus();
    expect(undoKey(input)).toBe(true);
    expect(order()).toEqual([]);
    input.remove();
  });

  it('ignores other modifier combinations', () => {
    renderThreads([comment('c1')]);
    fireEvent.click(
      within(screen.getByTestId('comment-c1')).getByRole('button', { name: 'Delete' })
    );
    fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true, shiftKey: true });
    fireEvent.keyDown(document.body, { key: 'z' });
    expect(order()).toEqual([]);
  });

  it('names the restore button Undo and shows the shortcut', () => {
    renderThreads([comment('c1')]);
    fireEvent.click(
      within(screen.getByTestId('comment-c1')).getByRole('button', { name: 'Delete' })
    );
    const button = screen.getByRole('button', { name: 'Undo' });
    expect(button.getAttribute('aria-keyshortcuts')).toBe('Control+Z');
    expect(button.textContent).toContain('Ctrl+Z');
  });
});
