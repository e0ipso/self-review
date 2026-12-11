import * as React from 'react';
import { Menu as MenuPrimitive } from '@base-ui/react/menu';
import { cn } from '../../lib/utils';
import { usePortalContainer } from '../../context/ConfigContext';

type Point = { x: number; y: number };

export interface ContextMenuAreaProps {
  /** The region element. Its props and children stay as given; only `onContextMenu` is added. */
  render: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
  /** Menu items, rendered only while the menu is open. */
  menu: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * A secondary-click menu over a region, in the same popover style as
 * DropdownMenu. Nothing but an event handler exists until the menu opens, so
 * a long list of file headers or comments pays nothing for it. The keyboard
 * context-menu key opens it at the focused element.
 */
export function ContextMenuArea({ render, menu, children }: ContextMenuAreaProps) {
  const [point, setPoint] = React.useState<Point | null>(null);
  const portalContainer = usePortalContainer();
  const onContextMenu = (event: React.MouseEvent<HTMLElement>) => {
    render.props.onContextMenu?.(event);
    if (event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    // The keyboard menu key reports no pointer position.
    if (event.clientX === 0 && event.clientY === 0) {
      const rect = (event.target as Element).getBoundingClientRect();
      setPoint({ x: rect.left, y: rect.bottom });
    } else setPoint({ x: event.clientX, y: event.clientY });
  };
  const anchor = React.useMemo(
    () =>
      point && {
        getBoundingClientRect: () =>
          DOMRect.fromRect({ x: point.x, y: point.y, width: 0, height: 0 }),
      },
    [point]
  );

  return (
    <>
      {React.cloneElement(render, { onContextMenu }, children)}
      {anchor && (
        <MenuPrimitive.Root
          open
          onOpenChange={open => {
            if (!open) setPoint(null);
          }}
        >
          <MenuPrimitive.Portal container={portalContainer}>
            <MenuPrimitive.Positioner anchor={anchor} side='bottom' align='start'>
              <MenuPrimitive.Popup className='z-50 min-w-44 overflow-hidden rounded-lg border border-separator bg-popover p-1 text-label shadow-popover outline-none'>
                {menu}
              </MenuPrimitive.Popup>
            </MenuPrimitive.Positioner>
          </MenuPrimitive.Portal>
        </MenuPrimitive.Root>
      )}
    </>
  );
}

export const ContextMenuItem = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof MenuPrimitive.Item> & {
    /** The macOS destructive role: a red label until highlighted. */
    destructive?: boolean;
  }
>(({ className, destructive, ...props }, ref) => (
  <MenuPrimitive.Item
    ref={ref}
    className={cn(
      'relative flex h-6 select-none items-center gap-2 rounded-sm px-2 text-body outline-none data-[highlighted]:bg-selection data-[highlighted]:text-selection-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&>svg]:size-3.5 [&>svg]:shrink-0',
      destructive && 'text-danger',
      className
    )}
    {...props}
  />
));
ContextMenuItem.displayName = 'ContextMenuItem';

export const ContextMenuSeparator = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<typeof MenuPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <MenuPrimitive.Separator
    ref={ref}
    className={cn('mx-2 my-1 h-px bg-separator', className)}
    {...props}
  />
));
ContextMenuSeparator.displayName = 'ContextMenuSeparator';
