import * as React from 'react';
import { ContextMenu as ContextMenuPrimitive } from '@base-ui/react/context-menu';
import { Menu as MenuPrimitive } from '@base-ui/react/menu';
import { usePortalContainer } from '../../context/ConfigContext';
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  menuPopupClassName,
} from './dropdown-menu';

// Context menus share the dropdown popup, items and separators. Two entry
// points differ only in how they attach:
// - ContextMenu + ContextMenuTrigger: one menu over one large region, such as
//   the file list, which reads the right-clicked row itself.
// - ContextMenuArea: one menu per repeated region (file headers, comments),
//   mounted only while open so long lists pay nothing for it.
const ContextMenu = ContextMenuPrimitive.Root;
const ContextMenuTrigger = ContextMenuPrimitive.Trigger;
const ContextMenuContent = DropdownMenuContent;
const ContextMenuItem = DropdownMenuItem;
const ContextMenuSeparator = DropdownMenuSeparator;

type Point = { x: number; y: number };

export interface ContextMenuAreaProps {
  /** The region element. Its props and children stay as given; only `onContextMenu` is added. */
  render: React.ReactElement<React.HTMLAttributes<HTMLElement>>;
  /** Menu items, rendered only while the menu is open. */
  menu: React.ReactNode;
  children?: React.ReactNode;
}

/**
 * A secondary-click menu over a region. Nothing but an event handler exists
 * until the menu opens. The keyboard context-menu key opens it at the focused
 * element.
 */
function ContextMenuArea({ render, menu, children }: ContextMenuAreaProps) {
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
            <MenuPrimitive.Positioner anchor={anchor} side='bottom' align='start' className='z-50'>
              <MenuPrimitive.Popup className={menuPopupClassName}>{menu}</MenuPrimitive.Popup>
            </MenuPrimitive.Positioner>
          </MenuPrimitive.Portal>
        </MenuPrimitive.Root>
      )}
    </>
  );
}

export {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuArea,
};
