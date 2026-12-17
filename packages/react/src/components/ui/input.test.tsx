import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Input } from './input';
import { Textarea } from './textarea';

it('renders borderless glass fields on the capsule fill and keeps the outlined default', () => {
  render(
    <>
      <Input variant='glass' aria-label='Glass input' aria-invalid />
      <Textarea variant='glass' aria-label='Glass textarea' />
      <Input aria-label='Plain input' />
      <Textarea aria-label='Plain textarea' />
    </>
  );
  const classes = (name: string) => screen.getByLabelText(name).className.split(' ');
  for (const name of ['Glass input', 'Glass textarea']) {
    expect(classes(name)).toEqual(
      expect.arrayContaining([
        'focus-ring',
        'border-transparent',
        'bg-glass-control',
        'placeholder:text-glass-label-secondary',
      ])
    );
    expect(classes(name)).not.toContain('border-control-border');
  }
  // An invalid glass field still shows the danger boundary.
  expect(classes('Glass input')).toContain('aria-invalid:border-danger');
  for (const name of ['Plain input', 'Plain textarea']) {
    expect(classes(name)).toEqual(expect.arrayContaining(['border-control-border', 'bg-content']));
  }
});
