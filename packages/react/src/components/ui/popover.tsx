import * as React from 'react';
import { Popover as PopoverPrimitive } from '@base-ui/react/popover';
import { cn } from '../../lib/utils';
import { usePortalContainer } from '../../context/ConfigContext';

const Popover = PopoverPrimitive.Root;
const PopoverTitle = PopoverPrimitive.Title;

export interface PopoverTriggerProps extends Omit<
  PopoverPrimitive.Trigger.Props,
  'children' | 'render'
> {
  /** The trigger control; it keeps its own role and name. */
  children: React.ReactElement;
}

/** Renders its child as the trigger, merging the given props and ref into it. */
const PopoverTrigger = React.forwardRef<HTMLButtonElement, PopoverTriggerProps>(
  ({ children, ...props }, ref) => (
    <PopoverPrimitive.Trigger ref={ref} {...props} render={children} />
  )
);
PopoverTrigger.displayName = 'PopoverTrigger';

const PopoverContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    side?: 'top' | 'right' | 'bottom' | 'left';
    align?: 'start' | 'center' | 'end';
    sideOffset?: number;
  }
>(({ className, side = 'bottom', align = 'center', sideOffset = 6, ...props }, ref) => {
  const portalContainer = usePortalContainer();
  return (
    <PopoverPrimitive.Portal container={portalContainer}>
      <PopoverPrimitive.Positioner
        side={side}
        align={align}
        sideOffset={sideOffset}
        className='z-50'
      >
        <PopoverPrimitive.Popup
          ref={ref}
          className={cn(
            'z-50 rounded-lg border border-separator bg-popover p-3 text-body text-label shadow-popover outline-none transition-opacity duration-150 ease-out data-[ending-style]:opacity-0 data-[starting-style]:opacity-0',
            className
          )}
          {...props}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
});
PopoverContent.displayName = 'PopoverContent';

export { Popover, PopoverTrigger, PopoverContent, PopoverTitle };
