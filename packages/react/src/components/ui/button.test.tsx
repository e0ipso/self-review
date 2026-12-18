import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Button } from './button';

it('makes default, glass and prominent buttons capsules at every size', () => {
  render(
    <>
      <Button variant='glass'>Cancel</Button>
      <Button variant='prominent' size='sm'>
        Comment
      </Button>
      <Button variant='glass' size='icon-sm' aria-label='Attach' />
      <Button size='mini'>Start</Button>
      <Button variant='secondary'>Plain</Button>
    </>
  );
  const classes = (name: string) => screen.getByRole('button', { name }).className.split(' ');
  for (const name of ['Cancel', 'Comment', 'Attach', 'Start']) {
    expect(classes(name)).toContain('rounded-full');
    expect(classes(name)).not.toContain('rounded-md');
    expect(classes(name)).not.toContain('border');
  }
  expect(classes('Cancel')).toEqual(
    expect.arrayContaining(['bg-glass-control', 'text-label', 'h-7'])
  );
  expect(classes('Comment')).toEqual(
    expect.arrayContaining(['glass-action', 'text-tint-foreground', 'h-6'])
  );
  expect(classes('Start')).toEqual(
    expect.arrayContaining(['glass-action', 'text-tint-foreground', 'h-5.5'])
  );
  // The utility owns the fill and its states; no flat tint stays behind.
  expect(classes('Comment')).not.toContain('bg-tint');
  expect(classes('Plain')).toEqual(expect.arrayContaining(['rounded-md', 'border']));
});
