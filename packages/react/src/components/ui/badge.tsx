import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

// A small capsule. Badges serve as tooltip triggers, so they forward refs and props.
const badgeVariants = cva(
  'focus-ring inline-flex items-center rounded-full border px-1.5 text-caption font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-tint text-tint-foreground',
        secondary: 'border-transparent bg-control-active text-label',
        destructive: 'border-transparent bg-danger text-danger-foreground',
        outline: 'border-separator text-label',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant, ...props }, ref) => (
    <div ref={ref} className={cn(badgeVariants({ variant }), className)} {...props} />
  )
);
Badge.displayName = 'Badge';

export { Badge, badgeVariants };
