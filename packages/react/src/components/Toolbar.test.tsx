import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { DiffFile, DiffSource } from '@self-review/types';
import { installBrowserApiStubs } from '../test-helpers';

installBrowserApiStubs();

import Toolbar from './Toolbar';
import { ConfigProvider, useConfig } from '../context/ConfigContext';
import { ReviewProvider } from '../context/ReviewContext';
import { DiffNavigationProvider } from '../context/DiffNavigationContext';

const file: DiffFile = {
  oldPath: 'src/foo.ts',
  newPath: 'src/foo.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [],
};

function ConfigProbe() {
  const { config } = useConfig();
  return (
    <div data-testid='probe'>
      {config.diffView} {String(config.wordWrap)} {String(config.showUntracked)}
    </div>
  );
}

function renderToolbar(
  initialDiffView: 'split' | 'unified' = 'split',
  source: DiffSource = { type: 'git', gitDiffArgs: 'main..HEAD', repository: '/work/app' }
) {
  return render(
    <ConfigProvider initialConfig={{ diffView: initialDiffView, wordWrap: true }}>
      <ReviewProvider initialFiles={[file]} initialSource={source}>
        <DiffNavigationProvider>
          <Toolbar onFinishReview={() => {}} />
          <ConfigProbe />
        </DiffNavigationProvider>
      </ReviewProvider>
    </ConfigProvider>
  );
}

describe('Toolbar view controls', () => {
  it('marks the configured diff view in the segmented control', () => {
    renderToolbar('split');
    expect(screen.getByTestId('view-mode-split').hasAttribute('data-pressed')).toBe(true);
    expect(screen.getByTestId('view-mode-unified').hasAttribute('data-pressed')).toBe(false);
    expect(screen.getByRole('button', { name: 'Unified view' })).toBeTruthy();
  });

  it('switches to the unified view', () => {
    renderToolbar('split');
    fireEvent.click(screen.getByTestId('view-mode-unified'));
    expect(screen.getByTestId('probe').textContent).toContain('unified');
  });

  it('keeps the active diff view when its segment is pressed again', () => {
    renderToolbar('split');
    const split = screen.getByTestId('view-mode-split');
    fireEvent.click(split);
    expect(split.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('probe').textContent).toContain('split');
  });

  it('keeps one label per toggle and reports its state with aria-pressed', () => {
    renderToolbar();
    const wrap = screen.getByRole('button', { name: 'Wrap Lines' });
    expect(wrap.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(wrap);
    expect(screen.getByRole('button', { name: 'Wrap Lines' }).getAttribute('aria-pressed')).toBe(
      'false'
    );
    expect(screen.getByTestId('probe').textContent).toContain('false');

    const comments = screen.getByTestId('collapse-all-comments-btn');
    expect(comments.getAttribute('aria-label')).toBe('Collapse Comments');
    expect(comments.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(comments);
    const collapsed = screen.getByTestId('expand-all-comments-btn');
    expect(collapsed.getAttribute('aria-label')).toBe('Collapse Comments');
    expect(collapsed.getAttribute('aria-pressed')).toBe('true');
  });

  it('offers New Files only for git reviews', () => {
    renderToolbar();
    expect(screen.getByTestId('toggle-untracked-btn').getAttribute('aria-pressed')).toBeTruthy();
  });

  it('hides New Files outside git reviews', () => {
    renderToolbar('split', { type: 'directory', sourcePath: '/work/generated' });
    expect(screen.queryByTestId('toggle-untracked-btn')).toBeNull();
  });
});

describe('Toolbar title', () => {
  it('names the repository and shows the git command as the subtitle', () => {
    renderToolbar();
    const title = screen.getByTestId('review-title');
    expect(title.textContent).toContain('app');
    expect(title.textContent).toContain('git diff main..HEAD');
  });

  it('shows the reviewed directory', () => {
    renderToolbar('split', { type: 'directory', sourcePath: '/work/generated' });
    expect(screen.getByTestId('toolbar').textContent).toContain('Directory: /work/generated');
  });
});

describe('Toolbar appearance pop-up', () => {
  it('keeps the theme options reachable from the pop-up', async () => {
    renderToolbar();
    fireEvent.click(screen.getByRole('button', { name: 'Appearance' }));
    const dark = await screen.findByTestId('theme-option-dark');
    fireEvent.click(dark);
    expect(document.querySelector('.self-review')!.classList.contains('dark')).toBe(true);
  });
});
