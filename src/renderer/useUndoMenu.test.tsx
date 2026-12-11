import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DiffFile, ReviewComment, UndoCommand } from '../shared/types';
import { ConfigProvider } from '../../packages/react/src/context/ConfigContext';
import { ReviewProvider, useReview } from '../../packages/react/src/context/ReviewContext';
import CommentDisplay from '../../packages/react/src/components/Comments/CommentDisplay';
import { installBrowserApiStubs } from '../../packages/react/src/test-helpers';
import { useUndoMenu } from './useUndoMenu';

installBrowserApiStubs();
afterEach(() => vi.restoreAllMocks());

const file: DiffFile = {
  oldPath: 'a.ts',
  newPath: 'a.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [],
};
const comment: ReviewComment = {
  id: 'c1',
  filePath: 'a.ts',
  lineRange: null,
  body: 'Body',
  category: 'bug',
  suggestion: null,
  replies: [{ id: 'r1', body: 'A reply' }],
};

function setup() {
  let send: ((command: UndoCommand) => void) | undefined;
  const api = {
    setUndoState: vi.fn(),
    onUndoCommand: vi.fn((callback: (command: UndoCommand) => void) => {
      send = callback;
      return () => {
        send = undefined;
      };
    }),
  };
  function Host() {
    useUndoMenu(api);
    const review = useReview();
    return (
      <>
        {review.files[0]?.comments.map(item => (
          <CommentDisplay key={item.id} comment={item} />
        ))}
      </>
    );
  }
  const view = render(
    <ConfigProvider>
      <ReviewProvider
        initialFiles={[file]}
        initialSource={{ type: 'directory', sourcePath: '/r' }}
        initialComments={[comment]}
      >
        <Host />
      </ReviewProvider>
    </ConfigProvider>
  );
  return {
    api,
    view,
    send: (command: UndoCommand) => act(() => send!(command)),
    subscribed: () => send !== undefined,
  };
}

const deleteThread = () =>
  fireEvent.click(within(screen.getByTestId('comment-c1')).getByRole('button', { name: 'Delete' }));

it('mirrors what Undo can restore and restores it from the menu', () => {
  const { api, send } = setup();
  expect(api.setUndoState).toHaveBeenLastCalledWith({ deleted: null });
  fireEvent.click(screen.getByTestId('delete-reply-btn-r1'));
  expect(api.setUndoState).toHaveBeenLastCalledWith({ deleted: 'reply' });
  deleteThread();
  expect(api.setUndoState).toHaveBeenLastCalledWith({ deleted: 'comment' });
  send('restore');
  expect(screen.getByTestId('comment-c1')).toBeTruthy();
  expect(api.setUndoState).toHaveBeenLastCalledWith({ deleted: null });
});

it('gives the shortcut to a focused text field as text undo', () => {
  const { send } = setup();
  deleteThread();
  const execCommand = vi.fn(() => true);
  Object.defineProperty(document, 'execCommand', { value: execCommand, configurable: true });
  const input = document.createElement('input');
  document.body.append(input);
  input.focus();
  send('shortcut');
  expect(execCommand).toHaveBeenCalledWith('undo');
  expect(screen.queryByTestId('comment-c1')).toBeNull();
  // A click names the deletion, so it restores even while a field has focus.
  send('restore');
  expect(screen.getByTestId('comment-c1')).toBeTruthy();
  input.remove();
});

it('restores from the shortcut outside text fields, once', () => {
  const { send } = setup();
  deleteThread();
  send('shortcut');
  send('shortcut');
  expect(screen.getAllByTestId('comment-c1')).toHaveLength(1);
});

it('clears the native item and unsubscribes when the review closes', () => {
  const { api, view, subscribed } = setup();
  deleteThread();
  view.unmount();
  expect(api.setUndoState).toHaveBeenLastCalledWith({ deleted: null });
  expect(subscribed()).toBe(false);
});
