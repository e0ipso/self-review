import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ConfigProvider } from '../../context/ConfigContext';
import { ReviewProvider } from '../../context/ReviewContext';
import { installBrowserApiStubs } from '../../test-helpers';
import { searchEmojis } from '../../utils/emoji-data';
import CommentInput from './CommentInput';

installBrowserApiStubs();

it('loads the emoji index on the first trigger, then shows suggestions', async () => {
  expect(searchEmojis('sm')).toBeNull();
  render(
    <ConfigProvider>
      <ReviewProvider initialFiles={[]}>
        <CommentInput filePath='a.ts' lineRange={null} onCancel={vi.fn()} />
      </ReviewProvider>
    </ConfigProvider>
  );
  const textarea = screen.getByRole('textbox') as HTMLTextAreaElement;
  act(() => textarea.focus());
  fireEvent.change(textarea, { target: { value: ':sm', selectionStart: 3, selectionEnd: 3 } });
  expect(screen.queryByRole('listbox')).toBeNull();
  expect(await screen.findByRole('listbox', { name: 'Emoji suggestions' })).toBeTruthy();
  expect(searchEmojis('sm')?.length).toBeGreaterThan(0);
});
