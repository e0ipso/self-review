import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Switch } from './switch';

it('toggles as a named switch and reports the new state', () => {
  const change = vi.fn();
  render(<Switch aria-label='Wrap lines' onCheckedChange={change} />);
  const control = screen.getByRole('switch', { name: 'Wrap lines' });
  expect(control.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(control);
  expect(change).toHaveBeenCalledWith(true, expect.anything());
  expect(control.getAttribute('aria-checked')).toBe('true');
});
