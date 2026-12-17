import React from 'react';
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { FileSectionHeader } from './FileSectionHeader';
import { ConfigProvider } from '../../context/ConfigContext';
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

it('offers the header actions from a context menu', async () => {
  const onToggle = vi.fn();
  const onViewedToggle = vi.fn();
  const onAddFileComment = vi.fn();
  render(
    <ConfigProvider>
      <FileSectionHeader
        file={{ oldPath: '', newPath: 'a.ts', changeType: 'added', hunks: [], isBinary: false }}
        filePath='a.ts'
        expanded
        isViewed={false}
        isPreviewable={false}
        renderViewMode='raw'
        commentCount={0}
        onToggle={onToggle}
        onViewedToggle={onViewedToggle}
        onAddFileComment={onAddFileComment}
        onRenderViewModeChange={vi.fn()}
      />
    </ConfigProvider>
  );
  const open = async () => {
    fireEvent.contextMenu(screen.getByTestId('file-header-a.ts'));
    return screen.findByRole('menu');
  };
  let menu = await open();
  expect(
    within(menu)
      .getAllByRole('menuitem')
      .map(item => item.textContent)
  ).toEqual(['Copy file path', 'Mark as done reviewing', 'Add file comment', 'Collapse a.ts']);
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Mark as done reviewing' }));
  expect(onViewedToggle).toHaveBeenCalledTimes(1);
  menu = await open();
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Add file comment' }));
  expect(onAddFileComment).toHaveBeenCalledTimes(1);
  // Opening the menu never toggles the section the way a click on the header does.
  expect(onToggle).not.toHaveBeenCalled();
});

it('keeps the viewed toggle name fixed and reports its state with aria-pressed', () => {
  const header = (isViewed: boolean) => (
    <FileSectionHeader
      file={{ oldPath: '', newPath: 'a.ts', changeType: 'added', hunks: [], isBinary: false }}
      filePath='a.ts'
      expanded
      isViewed={isViewed}
      isPreviewable={false}
      renderViewMode='raw'
      commentCount={0}
      onToggle={vi.fn()}
      onViewedToggle={vi.fn()}
      onAddFileComment={vi.fn()}
      onRenderViewModeChange={vi.fn()}
    />
  );
  const { rerender } = render(header(false));
  const toggle = screen.getByTestId('viewed-a.ts');
  expect(screen.getByRole('button', { name: 'Done reviewing', pressed: false })).toBe(toggle);
  rerender(header(true));
  expect(screen.getByRole('button', { name: 'Done reviewing', pressed: true })).toBe(toggle);
});

it('draws the header in the glass idiom: no hard border, a tinted chip, capsule hovers', () => {
  render(
    <FileSectionHeader
      file={{
        oldPath: 'a.ts',
        newPath: 'a.ts',
        changeType: 'modified',
        hunks: [],
        isBinary: false,
      }}
      filePath='a.ts'
      expanded
      isViewed={false}
      isPreviewable={false}
      renderViewMode='raw'
      commentCount={0}
      onToggle={vi.fn()}
      onViewedToggle={vi.fn()}
      onAddFileComment={vi.fn()}
      onRenderViewModeChange={vi.fn()}
    />
  );
  const header = screen.getByTestId('file-header-a.ts');
  expect(header.className).not.toMatch(/\bborder-b\b/);
  // Opaque at rest; the glass header material only while stuck over code.
  expect(header.querySelector('.stuck\\:material-header')).not.toBeNull();
  const chip = screen.getByText('Modified');
  expect(chip.className).toMatch(/\btinted-chip\b/);
  expect(chip.className).toMatch(/\btext-status-modified\b/);
  expect(chip.className).not.toMatch(/\bbg-/);
  for (const id of ['copy-file-path-a.ts', 'viewed-a.ts', 'add-file-comment-a.ts']) {
    const button = screen.getByTestId(id);
    expect(button.className).toMatch(/\brounded-full\b/);
    expect(button.className).toMatch(/\bhover:bg-glass-control-hover\b/);
  }
});
