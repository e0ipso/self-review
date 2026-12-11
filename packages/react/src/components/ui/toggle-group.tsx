import * as React from 'react';
import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import { Toggle } from '@base-ui/react/toggle';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

// A macOS segmented control: a recessed track with the selected segment
// raised. Both variants render the same control; `outline` is kept for callers.
const toggleGroupItemVariants = cva(
  'focus-ring inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sm text-label transition-colors duration-150 ease-out not-data-[pressed]:hover:bg-control-hover disabled:pointer-events-none disabled:opacity-50 data-[pressed]:bg-control-selected data-[pressed]:shadow-control [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: '',
        outline: '',
      },
      size: {
        default: 'h-6 min-w-6 px-2.5 text-body [&_svg]:size-4',
        sm: 'h-5 min-w-5 px-2 text-callout [&_svg]:size-3.5',
        lg: 'h-7 min-w-7 px-3 text-body [&_svg]:size-4',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const ToggleGroupContext = React.createContext<VariantProps<typeof toggleGroupItemVariants>>({
  size: 'default',
  variant: 'default',
});

interface ToggleGroupProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue'> {
  type?: 'single';
  variant?: VariantProps<typeof toggleGroupItemVariants>['variant'];
  size?: VariantProps<typeof toggleGroupItemVariants>['size'];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
}

const ToggleGroup = React.forwardRef<HTMLDivElement, ToggleGroupProps>(
  (
    {
      className,
      type: _type,
      variant,
      size,
      value,
      defaultValue,
      onValueChange,
      children,
      ...props
    },
    ref
  ) => {
    const baseValue = value != null ? (value ? [value] : []) : undefined;
    const baseDefaultValue = defaultValue ? [defaultValue] : undefined;

    const handleValueChange = React.useCallback(
      (newValue: string[]) => {
        if (onValueChange) {
          onValueChange(newValue[0] || '');
        }
      },
      [onValueChange]
    );

    return (
      <BaseToggleGroup
        ref={ref}
        multiple={false}
        value={baseValue}
        defaultValue={baseDefaultValue}
        onValueChange={handleValueChange}
        className={cn(
          'box-content inline-flex items-center gap-0.5 rounded-md border border-control-border bg-window p-0.5',
          className
        )}
        {...props}
      >
        <ToggleGroupContext.Provider value={{ variant, size }}>
          {children}
        </ToggleGroupContext.Provider>
      </BaseToggleGroup>
    );
  }
);
ToggleGroup.displayName = 'ToggleGroup';

interface ToggleGroupItemProps
  extends
    Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'value'>,
    VariantProps<typeof toggleGroupItemVariants> {
  value: string;
}

const ToggleGroupItem = React.forwardRef<HTMLButtonElement, ToggleGroupItemProps>(
  ({ className, children, variant, size, ...props }, ref) => {
    const context = React.useContext(ToggleGroupContext);
    return (
      <Toggle
        ref={ref}
        className={cn(
          toggleGroupItemVariants({
            variant: variant || context.variant,
            size: size || context.size,
          }),
          className
        )}
        {...props}
      >
        {children}
      </Toggle>
    );
  }
);
ToggleGroupItem.displayName = 'ToggleGroupItem';

export { ToggleGroup, ToggleGroupItem };
