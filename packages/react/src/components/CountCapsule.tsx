import React, { type ReactNode } from 'react';
import { cn } from '../lib/utils';

/** Trailing count badge for source-list headers and rows. */
export function CountCapsule({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-4 shrink-0 items-center gap-0.5 rounded-full bg-control px-1.5 text-caption tabular-nums text-label-secondary',
        className
      )}
    >
      {children}
    </span>
  );
}
