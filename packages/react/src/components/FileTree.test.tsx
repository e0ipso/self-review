import { ReviewTestProviders } from '../ReviewTestProviders';
import { testDiffFile } from '../test-helpers';
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';

import FileTree from './FileTree';
import { DiffNavigationProvider } from '../context/DiffNavigationContext';
import { GuideProvider } from '../context/GuideContext';

const file: DiffFile = testDiffFile('src/foo.ts');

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
      <ReviewTestProviders initialFiles={[file, deleted]}>
        <DiffNavigationProvider>
          <FileTree />
        </DiffNavigationProvider>
      </ReviewTestProviders>
    );

    fireEvent.change(screen.getByTestId('file-search'), { target: { value: 'removed' } });

    expect(screen.queryByTestId('file-entry-src/removed.ts')).not.toBeNull();
    expect(screen.queryByTestId('file-entry-src/foo.ts')).toBeNull();
  });
});

describe('FileTree source list', () => {
  const files: DiffFile[] = ['a.ts', 'b.ts', 'c.ts'].map(path => testDiffFile(path));

  function renderList() {
    render(
      <ReviewTestProviders initialFiles={files}>
        <DiffNavigationProvider>
          <FileTree />
        </DiffNavigationProvider>
      </ReviewTestProviders>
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

describe('FileTree guide chapters', () => {
  const guide: GuideLoadPayload = {
    overview: 'Two chapters.',
    groups: [
      {
        name: 'Core',
        implicit: false,
        slices: [{ path: 'a.ts', notes: [] }],
      },
      {
        name: 'Docs',
        implicit: false,
        slices: [{ path: 'b.ts', notes: [] }],
      },
    ],
  };

  function renderGuided() {
    render(
      <GuideProvider initialGuide={guide}>
        <ReviewTestProviders initialFiles={['a.ts', 'b.ts'].map(path => testDiffFile(path))}>
          <DiffNavigationProvider>
            <FileTree />
          </DiffNavigationProvider>
        </ReviewTestProviders>
      </GuideProvider>
    );
  }

  /** The chapter on stage rings its station with a halo in its color. */
  function hasHalo(name: string): boolean {
    const group = screen.getByTestId(`guide-group-${name}`);
    return group.querySelector('[class*="outline-guide-"]') !== null;
  }

  it('marks the chapter on stage with a halo and moves it with the stage', () => {
    renderGuided();
    expect([hasHalo('Core'), hasHalo('Docs')]).toEqual([true, false]);
    expect(screen.getByTestId('guide-group-Core').getAttribute('aria-current')).toBe('step');

    fireEvent.click(screen.getByText('Docs'));

    expect([hasHalo('Core'), hasHalo('Docs')]).toEqual([false, true]);
    expect(screen.getByTestId('guide-group-Docs').getAttribute('aria-current')).toBe('step');
    // The old accent bar is gone.
    expect(document.querySelector('[class*="before:bg-tint"]')).toBeNull();
  });

  it('keeps the lens off the chapter headers', () => {
    renderGuided();
    // No file is selected yet, so nothing in the list carries the lens.
    expect(document.querySelectorAll('.glass-lens')).toHaveLength(0);
  });
});
