import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

it('renders its child as the trigger with forwarded props, handlers and ref', () => {
  const ref = React.createRef<HTMLButtonElement>();
  const childClick = vi.fn();
  const triggerClick = vi.fn();
  render(
    <Popover>
      <PopoverTrigger ref={ref} data-testid='trigger' onClick={triggerClick}>
        <button type='button' aria-label='Shortcuts' onClick={childClick} />
      </PopoverTrigger>
      <PopoverContent>Panel</PopoverContent>
    </Popover>
  );
  const trigger = screen.getByRole('button', { name: 'Shortcuts' });
  expect(ref.current).toBe(trigger);
  expect(trigger.getAttribute('data-testid')).toBe('trigger');
  fireEvent.click(trigger);
  expect(childClick).toHaveBeenCalledTimes(1);
  expect(triggerClick).toHaveBeenCalledTimes(1);
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
});
