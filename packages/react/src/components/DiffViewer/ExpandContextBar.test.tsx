import React from 'react';
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ExpandContextBar from './ExpandContextBar';
import HunkHeader from './HunkHeader';

it('is a borderless band whose expand controls are capsules', () => {
  const onExpand = vi.fn();
  const { container } = render(
    <ExpandContextBar position='between' hunkIndex={1} gapSize={40} onExpand={onExpand} />
  );
  const bar = container.querySelector<HTMLElement>('.expand-context-bar')!;
  expect(bar.className).not.toMatch(/\bborder-y\b/);
  const buttons = [
    screen.getByRole('button', { name: 'Expand up' }),
    screen.getByRole('button', { name: 'Expand down' }),
    screen.getByRole('button', { name: 'Show all hidden lines' }),
  ];
  for (const button of buttons) {
    expect(button.className).toMatch(/\brounded-full\b/);
    expect(button.className).toMatch(/\bbg-glass-control\b/);
    expect(button.className).not.toMatch(/\btext-label-secondary\b/);
  }
  fireEvent.click(buttons[0]);
  expect(onExpand).toHaveBeenCalledWith('up', 1, 'between');
});

it('keeps the hunk heading on the quiet band without borders', () => {
  const { container } = render(<HunkHeader header='@@ -1,3 +1,4 @@ fn' />);
  const heading = container.querySelector<HTMLElement>('.hunk-header')!;
  expect(heading.textContent).toBe('@@ -1,3 +1,4 @@ fn');
  expect(heading.className).not.toMatch(/\bborder-y\b/);
  expect(heading.className).toMatch(/\bbg-diff-hunk\b/);
});
