import * as React from 'react';
import { cn } from '../../lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'focus-ring flex h-7 w-full min-w-0 rounded-md border border-control-border bg-content px-2 text-body text-label transition-colors file:border-0 file:bg-transparent file:text-body file:font-medium file:text-label placeholder:text-label-secondary aria-invalid:border-danger disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
