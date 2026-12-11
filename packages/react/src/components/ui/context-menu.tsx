import { ContextMenu as ContextMenuPrimitive } from '@base-ui/react/context-menu';
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from './dropdown-menu';

// A context menu shares the menu popup, items and separators; only the root and
// the right-click trigger area differ.
const ContextMenu = ContextMenuPrimitive.Root;
const ContextMenuTrigger = ContextMenuPrimitive.Trigger;
const ContextMenuContent = DropdownMenuContent;
const ContextMenuItem = DropdownMenuItem;
const ContextMenuSeparator = DropdownMenuSeparator;

export {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
};
