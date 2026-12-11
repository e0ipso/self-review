import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { DiffFile } from '@self-review/types';
import { installBrowserApiStubs } from '../test-helpers';

installBrowserApiStubs();

import FileTree from './FileTree';
import { ConfigProvider } from '../context/ConfigContext';
import { ReviewProvider } from '../context/ReviewContext';
import { DiffNavigationProvider } from '../context/DiffNavigationContext';
import { ReviewAdapterProvider } from '../context/ReviewAdapterContext';
import type { ReviewAdapter } from '../adapter';

const files: DiffFile[] = ['src/a.ts', 'src/b.ts'].map(path => ({
  oldPath: path,
  newPath: path,
  changeType: 'modified',
  isBinary: false,
  hunks: [],
}));

function renderTree(writeClipboard: ReviewAdapter['writeClipboard'] = vi.fn(async () => {})) {
  const adapter: ReviewAdapter = {
    loadDiff: async () => ({ files, source: { type: 'directory', sourcePath: '/repo' } }),
    writeClipboard,
  };
  render(
    <ReviewAdapterProvider adapter={adapter}>
      <ConfigProvider>
        <ReviewProvider initialFiles={files}>
          <DiffNavigationProvider>
            <FileTree />
          </DiffNavigationProvider>
        </ReviewProvider>
      </ConfigProvider>
    </ReviewAdapterProvider>
  );
  return writeClipboard;
}

function openMenu(path: string) {
  fireEvent.contextMenu(screen.getByTestId(`file-entry-${path}`));
  return screen.findByRole('menu');
}

describe('FileTree row context menu', () => {
  it('offers the row actions for the right-clicked file', async () => {
    renderTree();
    await openMenu('src/b.ts');
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual([
      'Copy file path',
      'Mark as done reviewing',
      'Add file comment',
      'Collapse',
    ]);
    expect(screen.getByTestId('file-entry-src/b.ts').hasAttribute('data-menu-target')).toBe(true);
    expect(screen.getByTestId('file-entry-src/a.ts').hasAttribute('data-menu-target')).toBe(false);
  });

  it('marks the file viewed', async () => {
    renderTree();
    await openMenu('src/b.ts');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Mark as done reviewing' }));
    await waitFor(() =>
      expect(screen.getByTestId('viewed-toggle-src/b.ts').getAttribute('aria-pressed')).toBe('true')
    );
    expect(screen.getByTestId('viewed-toggle-src/a.ts').getAttribute('aria-pressed')).toBe('false');
  });

  it('copies the path through the host clipboard', async () => {
    const writeClipboard = renderTree();
    await openMenu('src/a.ts');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy file path' }));
    await waitFor(() => expect(writeClipboard).toHaveBeenCalledWith('src/a.ts'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('reports a failed copy', async () => {
    renderTree(vi.fn(() => Promise.reject(new Error('denied'))));
    await openMenu('src/a.ts');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy file path' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The path could not be copied. Try again or copy it manually.'
    );
  });

  it('disables the file comment when the diff has no section for the file', async () => {
    renderTree();
    await openMenu('src/a.ts');
    expect(
      screen.getByRole('menuitem', { name: 'Add file comment' }).getAttribute('aria-disabled')
    ).toBe('true');
  });

  it('opens no menu outside the rows', () => {
    renderTree();
    fireEvent.contextMenu(screen.getByRole('tree'));
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
