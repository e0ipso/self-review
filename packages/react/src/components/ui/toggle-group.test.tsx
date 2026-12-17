import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ToggleGroup, ToggleGroupItem } from './toggle-group';

// The scalar wrapper is single selection only, so it takes no selection `type`.
// @ts-expect-error A scalar value/callback cannot represent multiple selections.
const multiple = <ToggleGroup type='multiple' />;
// @ts-expect-error Single selection is the only mode; there is nothing to choose.
const single = <ToggleGroup type='single' />;
void multiple;
void single;

const items = (
  <>
    <ToggleGroupItem value='one'>One</ToggleGroupItem>
    <ToggleGroupItem value='two'>Two</ToggleGroupItem>
    <ToggleGroupItem value='three' disabled>
      Three
    </ToggleGroupItem>
  </>
);
it('preserves uncontrolled defaults, scalar changes, clear, disabled items and forwarded refs', () => {
  const change = vi.fn();
  const ref = React.createRef<HTMLDivElement>();
  render(
    <ToggleGroup ref={ref} defaultValue='one' onValueChange={change} aria-label='Choices'>
      {items}
    </ToggleGroup>
  );
  expect(ref.current?.getAttribute('aria-label')).toBe('Choices');
  expect(ref.current?.hasAttribute('type')).toBe(false);
  const one = screen.getByRole('button', { name: 'One' });
  const two = screen.getByRole('button', { name: 'Two' });
  expect(one.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(two);
  expect(change).toHaveBeenLastCalledWith('two');
  expect(one.getAttribute('aria-pressed')).toBe('false');
  expect(two.getAttribute('aria-pressed')).toBe('true');
  fireEvent.click(two);
  expect(change).toHaveBeenLastCalledWith('');
  expect(two.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Three' }));
  expect(change).toHaveBeenCalledTimes(2);
});
it('preserves controlled selection, keyboard focus and group disabling', async () => {
  const change = vi.fn();
  const view = render(
    <ToggleGroup value='one' onValueChange={change}>
      {items}
    </ToggleGroup>
  );
  const one = screen.getByRole('button', { name: 'One' });
  const two = screen.getByRole('button', { name: 'Two' });
  act(() => one.focus());
  fireEvent.keyDown(one, { key: 'ArrowRight' });
  await waitFor(() => expect(document.activeElement).toBe(two));
  // jsdom does not synthesize the browser's native button click after Enter.
  fireEvent.keyDown(two, { key: 'Enter' });
  fireEvent.click(two, { detail: 0 });
  expect(change).toHaveBeenLastCalledWith('two');
  expect(one.getAttribute('aria-pressed')).toBe('true');
  expect(two.getAttribute('aria-pressed')).toBe('false');
  view.rerender(
    <ToggleGroup value='two' onValueChange={change}>
      {items}
    </ToggleGroup>
  );
  expect(two.getAttribute('aria-pressed')).toBe('true');
  view.rerender(
    <ToggleGroup value='' onValueChange={change} disabled>
      {items}
    </ToggleGroup>
  );
  expect(two.getAttribute('aria-pressed')).toBe('false');
  fireEvent.click(one);
  expect(change).toHaveBeenCalledTimes(1);
});
it('sizes every segment from the group so the control matches push-button heights', () => {
  render(
    <>
      <ToggleGroup aria-label='Regular'>{items}</ToggleGroup>
      <ToggleGroup aria-label='Small' size='sm'>
        <ToggleGroupItem value='small'>Small</ToggleGroupItem>
      </ToggleGroup>
    </>
  );
  // A 1 px border and 1 px padding around the segments: 24 + 4 = 28 (h-7), 20 + 4 = 24 (h-6).
  const track = screen.getByRole('group', { name: 'Regular' });
  expect(track.className.split(' ')).toEqual(expect.arrayContaining(['border', 'p-px']));
  expect(track.className).not.toMatch(/\bbox-content\b|\bp-0\.5\b/);
  expect(screen.getByRole('button', { name: 'One' }).className.split(' ')).toContain('h-6');
  expect(screen.getByRole('button', { name: 'Small' }).className.split(' ')).toContain('h-5');
});
it('marks the selected segment of a glass control with the lens and keeps push-button heights', () => {
  render(
    <>
      <ToggleGroup aria-label='Glass' appearance='glass' defaultValue='one'>
        {items}
      </ToggleGroup>
      <ToggleGroup aria-label='Small glass' appearance='glass' size='sm'>
        <ToggleGroupItem value='small'>Small</ToggleGroupItem>
      </ToggleGroup>
    </>
  );
  // 2 px padding around 24 px (or 20 px) segments: 28 px (h-7) or 24 px (h-6), with no border.
  const track = screen.getByRole('group', { name: 'Glass' });
  expect(track.className.split(' ')).toEqual(
    expect.arrayContaining(['rounded-full', 'bg-glass-control', 'p-0.5'])
  );
  expect(track.className).not.toMatch(/\bborder\b/);
  const one = screen.getByRole('button', { name: 'One' });
  const two = screen.getByRole('button', { name: 'Two' });
  expect(one.className.split(' ')).toEqual(expect.arrayContaining(['glass-lens', 'h-6']));
  expect(two.className.split(' ')).not.toContain('glass-lens');
  fireEvent.click(two);
  expect(two.className.split(' ')).toContain('glass-lens');
  expect(one.className.split(' ')).not.toContain('glass-lens');
  expect(screen.getByRole('button', { name: 'Small' }).className.split(' ')).toContain('h-5');
});
it('keeps the lens off the outlined control', () => {
  render(
    <ToggleGroup aria-label='Outlined' defaultValue='one'>
      {items}
    </ToggleGroup>
  );
  expect(screen.getByRole('button', { name: 'One' }).className.split(' ')).not.toContain(
    'glass-lens'
  );
});
