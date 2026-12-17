import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ConfigProvider } from '../../context/ConfigContext';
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

it('floats its panel on the glass overlay material, not on the flat popover fill', async () => {
  render(
    <ConfigProvider>
      <Popover>
        <PopoverTrigger>
          <button type='button'>Open</button>
        </PopoverTrigger>
        <PopoverContent data-testid='panel'>Panel</PopoverContent>
      </Popover>
    </ConfigProvider>
  );
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  const classes = (await screen.findByTestId('panel')).className.split(' ');
  expect(classes).toEqual(expect.arrayContaining(['glass-overlay', 'text-glass-label']));
  for (const flat of ['bg-popover', 'border', 'shadow-popover', 'text-label']) {
    expect(classes).not.toContain(flat);
  }
});
