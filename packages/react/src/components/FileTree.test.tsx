import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { DiffFile } from '@self-review/types';

import { installBrowserApiStubs } from '../test-helpers';

installBrowserApiStubs();

import FileTree from './FileTree';
import { ConfigProvider } from '../context/ConfigContext';
import { ReviewProvider } from '../context/ReviewContext';
import { DiffNavigationProvider } from '../context/DiffNavigationContext';

const file: DiffFile = {
  oldPath: 'src/foo.ts',
  newPath: 'src/foo.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [],
};

describe('FileTree search', () => {
  it('finds a deleted file, whose path lives only in oldPath', () => {
    const deleted: DiffFile = {
      oldPath: 'src/removed.ts',
      newPath: '',
      changeType: 'deleted',
      isBinary: false,
      hunks: [],
    };
    render(
      <ConfigProvider>
        <ReviewProvider initialFiles={[file, deleted]}>
          <DiffNavigationProvider>
            <FileTree />
          </DiffNavigationProvider>
        </ReviewProvider>
      </ConfigProvider>
    );

    fireEvent.change(screen.getByTestId('file-search'), { target: { value: 'removed' } });

    expect(screen.queryByTestId('file-entry-src/removed.ts')).not.toBeNull();
    expect(screen.queryByTestId('file-entry-src/foo.ts')).toBeNull();
  });
});

describe('FileTree source list', () => {
  const files: DiffFile[] = ['a.ts', 'b.ts', 'c.ts'].map(path => ({
    oldPath: path,
    newPath: path,
    changeType: 'modified',
    isBinary: false,
    hunks: [],
  }));

  function renderList() {
    render(
      <ConfigProvider>
        <ReviewProvider initialFiles={files}>
          <DiffNavigationProvider>
            <FileTree />
          </DiffNavigationProvider>
        </ReviewProvider>
      </ConfigProvider>
    );
    return files.map(f => screen.getByTestId(`file-entry-${f.newPath}`));
  }

  it('exposes one named tree with a single tab stop', () => {
    const rows = renderList();
    const tree = screen.getByRole('tree', { name: 'Changed files' });
    expect(screen.getAllByRole('treeitem')).toEqual(rows);
    expect(tree.contains(rows[0])).toBe(true);
    expect(rows.map(row => row.tabIndex)).toEqual([0, -1, -1]);
    expect(rows.map(row => row.getAttribute('aria-selected'))).toEqual(['false', 'false', 'false']);
    expect(screen.getByTestId('viewed-toggle-a.ts').tabIndex).toBe(-1);
    expect(rows[0].getAttribute('aria-label')).toBe('a.ts');
  });

  it('moves focus with the arrow, Home and End keys and keeps the tab stop on it', () => {
    const rows = renderList();
    rows[0].focus();
    fireEvent.keyDown(rows[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[1]);
    expect(rows.map(row => row.tabIndex)).toEqual([-1, 0, -1]);
    fireEvent.keyDown(rows[1], { key: 'End' });
    expect(document.activeElement).toBe(rows[2]);
    fireEvent.keyDown(rows[2], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[2]);
    fireEvent.keyDown(rows[2], { key: 'Home' });
    expect(document.activeElement).toBe(rows[0]);
    fireEvent.keyDown(rows[0], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(rows[0]);
  });

  it('toggles the focused file with Space', () => {
    const rows = renderList();
    rows[1].focus();
    fireEvent.keyDown(rows[1], { key: ' ' });
    expect(screen.getByTestId('viewed-toggle-b.ts').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('viewed-toggle-a.ts').getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps the viewed toggle name fixed and reports its state with aria-pressed', () => {
    const rows = renderList();
    const toggle = screen.getByTestId('viewed-toggle-b.ts');
    expect(toggle.getAttribute('aria-label')).toBe('Done reviewing: b.ts');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    rows[1].focus();
    fireEvent.keyDown(rows[1], { key: ' ' });
    expect(toggle.getAttribute('aria-label')).toBe('Done reviewing: b.ts');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });

  it('enters the list from the filter field with ArrowDown', () => {
    const rows = renderList();
    fireEvent.keyDown(screen.getByTestId('file-search'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(rows[0]);
  });

  it('shows the number of changed files next to the section header', () => {
    renderList();
    const heading = screen.getByText('Changed files');
    expect(heading.nextElementSibling?.textContent).toBe('3');
  });

  it('shows how many files the filter leaves out of the total', () => {
    renderList();
    const count = screen.getByTestId('file-count');
    fireEvent.change(screen.getByTestId('file-search'), { target: { value: 'B.TS' } });
    expect(count.textContent).toBe('1 of 3');
    fireEvent.change(screen.getByTestId('file-search'), { target: { value: '' } });
    expect(count.textContent).toBe('3');
  });
});
