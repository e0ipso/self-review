import * as React from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * The macOS disclosure triangle: it points to the reading direction when
 * closed and down when open, turning in 150 ms (instantly under reduced motion).
 */
export function DisclosureChevron({ open, className }: { open: boolean; className?: string }) {
  return (
    <ChevronRight
      aria-hidden='true'
      className={cn(
        'size-3.5 transition-transform duration-150 ease-out rtl:-scale-x-100',
        open && 'rotate-90 rtl:-rotate-90',
        className
      )}
    />
  );
}
