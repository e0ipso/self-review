import React from 'react';
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SplitFilePeekToggle, SplitFileScope } from './SplitFileControls';
import type { GuideSplitEntry } from '../../utils/guide-split-file';

function entry(overrides: Partial<GuideSplitEntry> = {}): GuideSplitEntry {
  return {
    chapterIndex: 0,
    name: 'Retry policy',
    fullParts: [],
    links: [{ chapterIndex: 1, name: 'Callers' }],
    peeked: false,
    fullFileAbove: false,
    onTogglePeek: vi.fn(),
    onJump: vi.fn(),
    ...overrides,
  };
}

it('shows the split scope and the chapter links as capsules', () => {
  const split = entry();
  render(<SplitFileScope split={split} />);
  const scope = screen.getByText('Partial file');
  expect(scope.className).toMatch(/\brounded-full\b/);
  expect(scope.className).toMatch(/\bbg-glass-control\b/);
  const link = screen.getByRole('button', { name: 'Also in Callers' });
  expect(link.className).toMatch(/\brounded-full\b/);
  expect(link.className).toMatch(/\bbg-glass-control\b/);
  expect(link.className).not.toMatch(/\btext-link\b/);
  fireEvent.click(link);
  expect(split.onJump).toHaveBeenCalledWith(split.links[0]);
});

it('toggles the full file from a capsule that shows its pressed state', () => {
  const split = entry({ peeked: true });
  render(<SplitFilePeekToggle split={split} />);
  const toggle = screen.getByRole('button', { name: 'Chapter excerpt' });
  expect(toggle.getAttribute('aria-pressed')).toBe('true');
  expect(toggle.className).toMatch(/\brounded-full\b/);
  expect(toggle.className).toMatch(/\bbg-glass-control-pressed\b/);
  expect(toggle.className).not.toMatch(/\btext-link\b/);
  fireEvent.click(toggle);
  expect(split.onTogglePeek).toHaveBeenCalledTimes(1);
});
