import { expect, it } from 'vitest';
import { cn } from './utils';

it('keeps a ramp size beside a text color', () => {
  expect(cn('text-body', 'text-label')).toBe('text-body text-label');
});

it('lets a later ramp size replace an earlier size', () => {
  expect(cn('text-sm text-label', 'text-caption')).toBe('text-label text-caption');
});

it('lets a later shadow token replace an earlier shadow', () => {
  expect(cn('shadow-sm', 'shadow-popover')).toBe('shadow-popover');
});
