import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

// macOS push-button roles. `default` is the one accent-filled button of a
// view; `secondary` is the plain push button; `destructive` keeps the push
// button and turns its label red; `ghost` is a borderless toolbar button.
const buttonVariants = cva(
  'focus-ring inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-medium transition-colors duration-150 ease-out disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-tint text-tint-foreground shadow-control active:brightness-90',
        secondary:
          'border border-control-border bg-control text-label shadow-control hover:bg-control-hover active:bg-control-active',
        destructive:
          'border border-control-border bg-control text-danger shadow-control hover:bg-control-hover active:bg-control-active',
        ghost: 'text-label hover:bg-control-hover active:bg-control-active',
        link: 'cursor-pointer text-link underline-offset-4 hover:underline',
        /** Same push button as `secondary`; kept for existing callers. */
        outline:
          'border border-control-border bg-control text-label shadow-control hover:bg-control-hover active:bg-control-active',
      },
      size: {
        default: 'h-7 rounded-md px-3 text-body [&_svg]:size-4',
        sm: 'h-6 rounded-md px-2.5 text-callout [&_svg]:size-3.5',
        mini: 'h-5.5 rounded-sm px-2 text-caption [&_svg]:size-3',
        icon: 'size-7 rounded-md [&_svg]:size-4',
        'icon-sm': 'size-6 rounded-md [&_svg]:size-3.5',
        /** Large push button; kept for existing callers. */
        lg: 'h-8 rounded-md px-4 text-body [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
