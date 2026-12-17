import * as React from 'react';
import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import { Toggle } from '@base-ui/react/toggle';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

// A macOS segmented control: a recessed track with an outlined selection.
// The track adds a 1 px border and 1 px padding around 24 px (or
// 20 px) segments, so the control is as tall as a regular (or small) push
// button: 28 px (or 24 px). Segment corners stay concentric with the track.
// The glass appearance is a borderless capsule track on the capsule fill with
// 2 px padding, so it keeps the same heights; the `glass-lens` marks the
// selected segment, and its `control-border` keeps a 3:1 boundary against the
// track.
const toggleGroupVariants = cva('inline-flex items-center gap-0.5', {
  variants: {
    appearance: {
      default: 'rounded-md border border-control-border bg-window p-px',
      glass: 'rounded-full bg-glass-control p-0.5',
    },
  },
  defaultVariants: {
    appearance: 'default',
  },
});

const toggleGroupItemVariants = cva(
  'focus-ring inline-flex items-center justify-center gap-1.5 whitespace-nowrap border border-transparent text-label transition-colors duration-150 ease-out disabled:pointer-events-none disabled:opacity-50 data-[pressed]:border-control-border [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      size: {
        default: 'h-6 min-w-6 px-2.5 text-body [&_svg]:size-4',
        sm: 'h-5 min-w-5 px-2 text-callout [&_svg]:size-3.5',
      },
      appearance: {
        default:
          'rounded-sm not-data-[pressed]:hover:bg-control-hover data-[pressed]:bg-control-selected',
        glass: 'rounded-full not-data-[pressed]:hover:bg-glass-control-hover',
      },
    },
    defaultVariants: {
      size: 'default',
      appearance: 'default',
    },
  }
);

type ToggleGroupSize = VariantProps<typeof toggleGroupItemVariants>['size'];
type ToggleGroupAppearance = VariantProps<typeof toggleGroupVariants>['appearance'];

interface ToggleGroupStyle {
  size: ToggleGroupSize;
  appearance: ToggleGroupAppearance;
}

const ToggleGroupStyleContext = React.createContext<ToggleGroupStyle>({
  size: 'default',
  appearance: 'default',
});

/** Single selection with a scalar value; an empty string means no segment is selected. */
interface ToggleGroupProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'defaultValue'> {
  size?: ToggleGroupSize;
  /** `glass` is the capsule control of glass surfaces, with the lens on the selection. */
  appearance?: ToggleGroupAppearance;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
}

const ToggleGroup = React.forwardRef<HTMLDivElement, ToggleGroupProps>(
  (
    {
      className,
      size = 'default',
      appearance = 'default',
      value,
      defaultValue,
      onValueChange,
      children,
      ...props
    },
    ref
  ) => {
    const style = React.useMemo(() => ({ size, appearance }), [size, appearance]);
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
        className={cn(toggleGroupVariants({ appearance }), className)}
        {...props}
      >
        <ToggleGroupStyleContext.Provider value={style}>
          {children}
        </ToggleGroupStyleContext.Provider>
      </BaseToggleGroup>
    );
  }
);
ToggleGroup.displayName = 'ToggleGroup';

/** A segment. Its size and appearance follow the group, so every segment of a control matches. */
interface ToggleGroupItemProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'value'
> {
  value: string;
}

const ToggleGroupItem = React.forwardRef<HTMLButtonElement, ToggleGroupItemProps>(
  ({ className, children, ...props }, ref) => {
    const { size, appearance } = React.useContext(ToggleGroupStyleContext);
    return (
      <Toggle
        ref={ref}
        className={state =>
          cn(
            toggleGroupItemVariants({ size, appearance }),
            appearance === 'glass' && state.pressed && 'glass-lens',
            className
          )
        }
        {...props}
      >
        {children}
      </Toggle>
    );
  }
);
ToggleGroupItem.displayName = 'ToggleGroupItem';

export { ToggleGroup, ToggleGroupItem };
