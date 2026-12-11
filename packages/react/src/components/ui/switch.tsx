import * as React from 'react';
import { Switch as SwitchPrimitive } from '@base-ui/react/switch';
import { cn } from '../../lib/utils';

// A macOS switch: a capsule track, accent-filled when on, with a white knob.
const Switch = React.forwardRef<
  HTMLElement,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root> & { size?: 'default' | 'sm' }
>(({ className, size = 'default', ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      'focus-ring peer inline-flex shrink-0 items-center rounded-full border border-control-border bg-control-active p-px transition-colors duration-150 ease-out data-[checked]:border-tint data-[checked]:bg-tint data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50',
      size === 'sm' ? 'h-4 w-6.5' : 'h-5.5 w-9.5',
      className
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb
      className={cn(
        'pointer-events-none block rounded-full bg-tint-foreground shadow-control transition-transform duration-150 ease-out',
        size === 'sm'
          ? 'size-3 data-[checked]:translate-x-2.5 rtl:data-[checked]:-translate-x-2.5'
          : 'size-4.5 data-[checked]:translate-x-4 rtl:data-[checked]:-translate-x-4'
      )}
    />
  </SwitchPrimitive.Root>
));
Switch.displayName = 'Switch';

export { Switch };
