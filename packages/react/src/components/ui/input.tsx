import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

// `default` is the outlined text field. `glass` is the borderless field of
// glass surfaces: a quiet translucent fill, identified by its placeholder and
// the 3:1 focus ring. Its transparent border keeps the geometry and still
// turns red when the field is invalid.
const fieldVariants = cva('', {
  variants: {
    variant: {
      default: 'border-control-border bg-content placeholder:text-label-secondary',
      glass: 'border-transparent bg-glass-control placeholder:text-glass-label-secondary',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

type FieldVariantProps = VariantProps<typeof fieldVariants>;

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>, FieldVariantProps {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'focus-ring flex h-7 w-full min-w-0 rounded-md border px-2 text-body text-label transition-colors file:border-0 file:bg-transparent file:text-body file:font-medium file:text-label aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-50',
          fieldVariants({ variant }),
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input, fieldVariants, type FieldVariantProps };
