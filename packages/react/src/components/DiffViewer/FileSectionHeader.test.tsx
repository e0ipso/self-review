import React from 'react';
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FileSectionHeader } from './FileSectionHeader';
import { installBrowserApiStubs } from '../../test-helpers';
installBrowserApiStubs();

it('shows the comment count and wires every header action', () => {
  const onToggle = vi.fn();
  const onViewedToggle = vi.fn();
  const onAddFileComment = vi.fn();
  const onRenderViewModeChange = vi.fn();
  render(
    <FileSectionHeader
      file={{ oldPath: '', newPath: 'a.md', changeType: 'added', hunks: [], isBinary: false }}
      filePath='a.md'
      expanded
      isViewed={false}
      isPreviewable
      renderViewMode='raw'
      bodyId='body'
      commentCount={2}
      onToggle={onToggle}
      onViewedToggle={onViewedToggle}
      onAddFileComment={onAddFileComment}
      onRenderViewModeChange={onRenderViewModeChange}
    />
  );
  expect(screen.getByText('2')).toBeTruthy();
  const disclosure = screen.getByRole('button', { name: 'Collapse a.md' });
  expect(disclosure.getAttribute('aria-controls')).toBe('body');
  fireEvent.click(disclosure);
  expect(onToggle).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByTestId('viewed-a.md'));
  expect(onViewedToggle).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByTestId('add-file-comment-a.md'));
  expect(onAddFileComment).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Rendered view' }));
  expect(onRenderViewModeChange).toHaveBeenCalledWith('rendered');
  expect(onToggle).toHaveBeenCalledTimes(1);
});
