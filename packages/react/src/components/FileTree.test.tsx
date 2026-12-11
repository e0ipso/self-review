import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { DiffFile, OutputPathInfo } from '@self-review/types';

import { installBrowserApiStubs } from '../test-helpers';

installBrowserApiStubs();

import FileTree from './FileTree';
import { ConfigProvider, useConfig } from '../context/ConfigContext';
import { ReviewProvider } from '../context/ReviewContext';
import { DiffNavigationProvider } from '../context/DiffNavigationContext';
import { ReviewAdapterProvider } from '../context/ReviewAdapterContext';
import type { ReviewAdapter } from '../adapter';

const file: DiffFile = {
  oldPath: 'src/foo.ts',
  newPath: 'src/foo.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [],
};

function ConfigProbe() {
  const { config } = useConfig();
  return <div data-testid='probe-diff-view'>{config.diffView}</div>;
}

function renderStandalone(initialDiffView: 'split' | 'unified' = 'split') {
  return render(
    <ConfigProvider initialConfig={{ diffView: initialDiffView }}>
      <ReviewProvider initialFiles={[file]}>
        <DiffNavigationProvider>
          <FileTree />
          <ConfigProbe />
        </DiffNavigationProvider>
      </ReviewProvider>
    </ConfigProvider>
  );
}

describe('FileTree view-mode toggle', () => {
  it('renders both view-mode toggle items in the file tree header', () => {
    renderStandalone();
    expect(screen.queryByTestId('view-mode-split')).not.toBeNull();
    expect(screen.queryByTestId('view-mode-unified')).not.toBeNull();
  });

  it('marks the split item as active when config.diffView is "split"', () => {
    renderStandalone('split');
    expect(screen.getByTestId('view-mode-split').hasAttribute('data-pressed')).toBe(true);
    expect(screen.getByTestId('view-mode-unified').hasAttribute('data-pressed')).toBe(false);
  });

  it('dispatches updateConfig({ diffView: "unified" }) when the unified item is clicked', () => {
    renderStandalone('split');
    expect(screen.getByTestId('probe-diff-view').textContent).toBe('split');
    fireEvent.click(screen.getByTestId('view-mode-unified'));
    expect(screen.getByTestId('probe-diff-view').textContent).toBe('unified');
  });
});

const outputPath: OutputPathInfo = {
  resolvedOutputPath: '/repo/review.xml',
  outputPathWritable: true,
};

const loadDiff: ReviewAdapter['loadDiff'] = async () => ({
  files: [file],
  source: { type: 'directory', sourcePath: '/repo' },
});

function renderWithAdapter(adapter: ReviewAdapter) {
  return render(
    <ReviewAdapterProvider adapter={adapter}>
      <ConfigProvider initialOutputPath={outputPath}>
        <ReviewProvider initialFiles={[file]}>
          <DiffNavigationProvider>
            <FileTree />
          </DiffNavigationProvider>
        </ReviewProvider>
      </ConfigProvider>
    </ReviewAdapterProvider>
  );
}

describe('FileTree output path footer', () => {
  it('hides the change button for an adapter without changeOutputPath', () => {
    renderWithAdapter({ loadDiff });
    expect(screen.getByText('Output:')).not.toBeNull();
    expect(screen.queryByText('Change...')).toBeNull();
  });

  it('shows the change button when the adapter implements changeOutputPath', () => {
    renderWithAdapter({ loadDiff, changeOutputPath: async () => null });
    expect(screen.queryByText('Change...')).not.toBeNull();
  });

  it('reports a rejected path change instead of leaking the rejection', async () => {
    renderWithAdapter({
      loadDiff,
      changeOutputPath: () => Promise.reject(new Error('dialog failed')),
    });
    fireEvent.click(screen.getByText('Change...'));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The output path could not be changed.'
    );
    expect(screen.getByText('review.xml')).not.toBeNull();
  });

  it('applies a successful path change', async () => {
    renderWithAdapter({
      loadDiff,
      changeOutputPath: async () => ({
        resolvedOutputPath: '/elsewhere/picked.xml',
        outputPathWritable: true,
      }),
    });
    fireEvent.click(screen.getByText('Change...'));
    expect(await screen.findByText('picked.xml')).not.toBeNull();
  });

  it('makes the full-path tooltip trigger reachable by keyboard', () => {
    renderWithAdapter({ loadDiff });
    const trigger = screen.getByText('review.xml').parentElement as HTMLElement;
    expect(trigger.tabIndex).toBe(0);
    // The tooltip trigger merges its id and handlers into the path element.
    expect(trigger.id).not.toBe('');
  });
});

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
});
