import { testDiffFile, testHunkRows } from '../test-helpers';
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';

import FileTree from '../components/FileTree';
import Toolbar from '../components/Toolbar';
import { ConfigProvider } from './ConfigContext';
import { ReviewProvider } from './ReviewContext';
import { DiffNavigationProvider } from './DiffNavigationContext';
import { GuideProvider } from './GuideContext';

function makeFile(path: string): DiffFile {
  return testDiffFile(path);
}

const files = [makeFile('README.md'), makeFile('src/auth/login.ts'), makeFile('src/config.ts')];

const guide: GuideLoadPayload = {
  overview: 'Start with the core change.',
  groups: [
    {
      name: 'Core change',
      rationale: 'Where the behavior changes',
      implicit: false,
      slices: [
        { path: 'src/config.ts', description: 'adds the knobs', notes: [] },
        { path: 'src/auth/login.ts', description: 'uses the knobs', notes: [] },
      ],
    },
    {
      name: 'Everything else',
      implicit: true,
      slices: [{ path: 'README.md', notes: [] }],
    },
  ],
};

function renderWithGuide(guidePayload?: GuideLoadPayload, diff = files) {
  return render(
    <ConfigProvider>
      <GuideProvider initialGuide={guidePayload}>
        <ReviewProvider initialFiles={diff}>
          <DiffNavigationProvider>
            <Toolbar />
            <FileTree />
          </DiffNavigationProvider>
        </ReviewProvider>
      </GuideProvider>
    </ConfigProvider>
  );
}

function displayedFileOrder(): string[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>('[data-testid="file-tree"] [data-file-path]')
  ).map(el => el.getAttribute('data-file-path')!);
}

describe('Guided/Flat toggle', () => {
  it('hides the toggle when no guide is loaded', () => {
    renderWithGuide(undefined);
    expect(screen.queryByTestId('guide-mode-guided')).toBeNull();
    expect(screen.queryByTestId('guide-mode-flat')).toBeNull();
  });

  it('defaults to Guided when a guide is present: headers, rationale, and guide order', () => {
    renderWithGuide(guide);
    expect(screen.getByTestId('guide-mode-guided').hasAttribute('data-pressed')).toBe(true);
    expect(screen.queryByTestId('guide-group-Core change')).not.toBeNull();
    expect(screen.getByTestId('guide-group-Core change').textContent).toContain(
      'Where the behavior changes'
    );
    // Implicit group labeled with its payload name, rendered last.
    expect(screen.queryByTestId('guide-group-Everything else')).not.toBeNull();
    expect(displayedFileOrder()).toEqual(['src/config.ts', 'src/auth/login.ts', 'README.md']);
    // Per-file one-liner from the guide on the tree entry.
    expect(screen.getByTestId('guide-file-description-src/config.ts').textContent).toBe(
      'adds the knobs'
    );
  });

  it('switching to Flat restores the flat order with no group headers or one-liners', () => {
    renderWithGuide(guide);
    fireEvent.click(screen.getByTestId('guide-mode-flat'));
    expect(screen.queryByTestId('guide-group-Core change')).toBeNull();
    expect(screen.queryByTestId('guide-group-Everything else')).toBeNull();
    expect(screen.queryByTestId('guide-file-description-src/config.ts')).toBeNull();
    expect(displayedFileOrder()).toEqual(['README.md', 'src/auth/login.ts', 'src/config.ts']);
  });

  it('viewed state is keyed by path and survives mode switches', () => {
    renderWithGuide(guide);
    fireEvent.click(screen.getByTestId('viewed-toggle-src/config.ts'));
    // Switch to flat and back — the same path stays viewed.
    fireEvent.click(screen.getByTestId('guide-mode-flat'));
    fireEvent.click(screen.getByTestId('guide-mode-guided'));
    const toggle = screen.getByTestId('viewed-toggle-src/config.ts');
    // CircleCheck renders when viewed; CircleDashed otherwise.
    expect(toggle.innerHTML).toContain('circle-check');
  });

  it('lists a file split across chapters under each chapter that owns part of it', () => {
    const retry = testDiffFile('src/retry.ts', {
      hunks: [
        testHunkRows('@@ -1,1 +1,2 @@', [' a', '+b']),
        testHunkRows('@@ -40,1 +41,2 @@', [' c', '+d']),
      ],
    });
    renderWithGuide(
      {
        groups: [
          {
            name: 'Wrapper',
            rationale: 'The new helper',
            implicit: false,
            slices: [
              {
                path: 'src/retry.ts',
                newLines: { start: 1, end: 2 },
                description: 'adds the helper',
                notes: [],
              },
            ],
          },
          {
            name: 'Callers',
            rationale: 'Who uses it',
            implicit: false,
            slices: [{ path: 'src/retry.ts', description: 'calls the helper', notes: [] }],
          },
        ],
      },
      [retry]
    );
    expect(displayedFileOrder()).toEqual(['src/retry.ts', 'src/retry.ts']);
    expect(
      screen.getAllByTestId('guide-file-description-src/retry.ts').map(node => node.textContent)
    ).toEqual(['adds the helper', 'calls the helper']);
    expect(screen.getByTestId('guide-group-Callers')).not.toBeNull();
  });

  it('search filters within groups and hides emptied groups', () => {
    renderWithGuide(guide);
    fireEvent.change(screen.getByTestId('file-search'), {
      target: { value: 'login' },
    });
    expect(displayedFileOrder()).toEqual(['src/auth/login.ts']);
    expect(screen.queryByTestId('guide-group-Core change')).not.toBeNull();
    expect(screen.queryByTestId('guide-group-Everything else')).toBeNull();
  });
});

it('keeps the guide context value stable when the provider re-renders without a change', async () => {
  const { useGuide } = await import('./GuideContext');
  const values: unknown[] = [];
  function Probe() {
    values.push(useGuide());
    return null;
  }
  const tree = (tick: number) => (
    <GuideProvider>
      <span>{tick}</span>
      <Probe />
    </GuideProvider>
  );
  const view = render(tree(1));
  view.rerender(tree(2));
  expect(values.length).toBeGreaterThanOrEqual(2);
  expect(values.at(-1)).toBe(values[0]);
});
