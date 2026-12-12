import { ReviewTestProviders } from '../../ReviewTestProviders';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { searchEmojis } from '../../utils/emoji-data';
import CommentInput from './CommentInput';

it('loads the emoji index on the first trigger, then shows suggestions', async () => {
  expect(searchEmojis('sm')).toBeNull();
  render(
    <ReviewTestProviders initialFiles={[]}>
      <CommentInput filePath='a.ts' lineRange={null} onCancel={vi.fn()} />
    </ReviewTestProviders>
  );
  const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
  act(() => textarea.focus());
  fireEvent.change(textarea, { target: { value: ':sm', selectionStart: 3, selectionEnd: 3 } });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(await screen.findByRole('listbox', { name: 'Emoji suggestions' })).toBeTruthy();
  expect(searchEmojis('sm')?.length).toBeGreaterThan(0);
});
