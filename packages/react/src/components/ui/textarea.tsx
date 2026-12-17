import * as React from 'react';
import { cn } from '../../lib/utils';
import { fieldVariants, type FieldVariantProps } from './input';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>, FieldVariantProps {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, variant, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'focus-ring flex min-h-16 w-full rounded-md border px-2 py-1.5 text-body text-label disabled:cursor-not-allowed disabled:opacity-50',
          fieldVariants({ variant }),
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = 'Textarea';

export { Textarea };
