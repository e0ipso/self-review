import React, { type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../lib/utils';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: ReactNode;
  /** Secondary text under the title. */
  children?: ReactNode;
  /** Small push buttons, the default action last. */
  actions?: ReactNode;
  role?: 'alert' | 'status';
  className?: string;
  'data-testid'?: string;
}

/** Centered placeholder for empty, failed and unavailable content: glyph, title, detail, actions. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  actions,
  role,
  className,
  'data-testid': testId,
}: EmptyStateProps) {
  return (
    <div
      role={role}
      data-testid={testId}
      className={cn('flex h-full flex-1 items-center justify-center p-8 text-label', className)}
    >
      <div className='flex max-w-md flex-col items-center gap-2 text-center'>
        {Icon && <Icon aria-hidden='true' className='mb-1 size-8 text-label-tertiary' />}
        <h2 className='text-title text-label'>{title}</h2>
        {children && <div className='text-body text-label-secondary'>{children}</div>}
        {actions && <div className='mt-2 flex flex-wrap justify-center gap-2'>{actions}</div>}
      </div>
    </div>
  );
}

/** Indeterminate progress, announced once by its label. Static under reduced motion. */
export function LoadingState({
  label,
  showLabel = false,
  className,
}: {
  label: string;
  /** Show the label under the indicator, for waits that can take a while. */
  showLabel?: boolean;
  className?: string;
}) {
  return (
    <div
      role='status'
      aria-label={label}
      className={cn('flex h-full flex-1 flex-col items-center justify-center gap-3', className)}
    >
      <svg
        aria-hidden='true'
        className='size-6 animate-spin text-label-secondary motion-reduce:animate-none'
        viewBox='0 0 24 24'
        fill='none'
      >
        <circle
          cx='12'
          cy='12'
          r='9'
          stroke='currentColor'
          strokeOpacity='0.25'
          strokeWidth='2.5'
        />
        <path
          d='M21 12a9 9 0 0 0-9-9'
          stroke='currentColor'
          strokeWidth='2.5'
          strokeLinecap='round'
        />
      </svg>
      {showLabel && <p className='text-body text-label-secondary'>{label}</p>}
    </div>
  );
}
