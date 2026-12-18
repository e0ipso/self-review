import { testDiffFile } from '../test-helpers';
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { DiffFile, OutputPathInfo, ReviewComment } from '@self-review/types';
import StatusBar from './StatusBar';
import { ConfigProvider } from '../context/ConfigContext';
import { ReviewProvider } from '../context/ReviewContext';
import { DiffNavigationProvider } from '../context/DiffNavigationContext';
import { ReviewAdapterProvider } from '../context/ReviewAdapterContext';
import { PlatformProvider, type ReviewPlatform } from '../context/PlatformContext';
import type { ReviewAdapter } from '../adapter';

const file: DiffFile = testDiffFile('src/foo.ts');

const outputPath: OutputPathInfo = {
  resolvedOutputPath: '/repo/review.xml',
  outputPathWritable: true,
};

const loadDiff: ReviewAdapter['loadDiff'] = async () => ({
  files: [file],
  source: { type: 'directory', sourcePath: '/repo' },
});

function renderStatusBar(
  adapter: ReviewAdapter,
  output: OutputPathInfo = outputPath,
  platform: ReviewPlatform = 'web',
  initialComments: ReviewComment[] = []
) {
  return render(
    <PlatformProvider platform={platform}>
      <ReviewAdapterProvider adapter={adapter}>
        <ConfigProvider initialOutputPath={output}>
          <ReviewProvider initialFiles={[file]} initialComments={initialComments}>
            <DiffNavigationProvider>
              <StatusBar saveStatus={<span>Host save state</span>} />
            </DiffNavigationProvider>
          </ReviewProvider>
        </ConfigProvider>
      </ReviewAdapterProvider>
    </PlatformProvider>
  );
}

describe('StatusBar output path', () => {
  it('hides the change button for an adapter without changeOutputPath', () => {
    renderStatusBar({ loadDiff });
    expect(screen.getByText('Output:')).not.toBeNull();
    expect(screen.queryByText('Change…')).toBeNull();
  });

  it('shows the change button when the adapter implements changeOutputPath', () => {
    renderStatusBar({ loadDiff, changeOutputPath: async () => null });
    expect(screen.queryByText('Change…')).not.toBeNull();
  });

  it('reports a rejected path change instead of leaking the rejection', async () => {
    renderStatusBar({
      loadDiff,
      changeOutputPath: () => Promise.reject(new Error('dialog failed')),
    });
    fireEvent.click(screen.getByText('Change…'));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The output path could not be changed.'
    );
    expect(screen.getByText('review.xml')).not.toBeNull();
  });

  it('applies a successful path change', async () => {
    renderStatusBar({
      loadDiff,
      changeOutputPath: async () => ({
        resolvedOutputPath: '/elsewhere/picked.xml',
        outputPathWritable: true,
      }),
    });
    fireEvent.click(screen.getByText('Change…'));
    expect(await screen.findByText('picked.xml')).not.toBeNull();
  });

  it('makes the full-path tooltip trigger reachable by keyboard', () => {
    renderStatusBar({ loadDiff });
    const trigger = screen.getByText('review.xml').parentElement as HTMLElement;
    expect(trigger.tabIndex).toBe(0);
    // The tooltip trigger merges its id and handlers into the path element.
    expect(trigger.id).not.toBe('');
  });

  it('names an unwritable output path', () => {
    renderStatusBar({ loadDiff }, { ...outputPath, outputPathWritable: false });
    expect(screen.getByText('Path not writable')).toBeTruthy();
  });
});

describe('StatusBar status', () => {
  it('shows file totals, review progress and the host save state', () => {
    renderStatusBar({ loadDiff });
    expect(screen.getByTestId('diff-stats').textContent).toContain('1 file changed');
    expect(screen.getByTestId('review-progress').textContent).toBe('0/1');
    expect(screen.getByText('Host save state')).toBeTruthy();
  });

  it('counts review-level comments in the comment total', () => {
    const comment = (id: string, filePath: string): ReviewComment => ({
      id,
      filePath,
      lineRange: null,
      body: id,
      category: 'note',
      suggestion: null,
    });
    renderStatusBar({ loadDiff }, outputPath, 'web', [
      comment('overall', ''),
      comment('second', ''),
      comment('inline', 'src/foo.ts'),
    ]);
    expect(screen.getByTestId('review-stats').textContent).toBe('3');
  });

  it('shows the comment total of a review with only review-level comments', () => {
    renderStatusBar({ loadDiff }, outputPath, 'web', [
      {
        id: 'overall',
        filePath: '',
        lineRange: null,
        body: 'x',
        category: 'note',
        suggestion: null,
      },
    ]);
    expect(screen.getByTestId('review-stats').textContent).toBe('1');
  });

  it.each([
    ['darwin', '⌘F'],
    ['linux', 'Ctrl+F'],
  ] as const)('lists the %s find shortcut in the shortcut popover', async (platform, keys) => {
    renderStatusBar({ loadDiff }, outputPath, platform);
    fireEvent.click(screen.getByRole('button', { name: 'Show keyboard shortcuts' }));
    expect(await screen.findByText(keys)).toBeTruthy();
  });
});
