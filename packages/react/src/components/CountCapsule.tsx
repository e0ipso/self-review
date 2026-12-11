import React, { type HTMLAttributes } from 'react';
import { cn } from '../lib/utils';

/** Trailing count badge for source-list headers and rows. */
export function CountCapsule({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex h-4 shrink-0 items-center gap-0.5 rounded-full bg-control px-1.5 text-caption tabular-nums text-label-secondary',
        className
      )}
      {...props}
    />
  );
}
