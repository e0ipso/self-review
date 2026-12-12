import React, {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';

/** The owner returns only after expanded geometry and interactivity have committed. */
interface FileTreeOwner {
  expand: () => boolean;
  toggle: () => void;
}

function createFileTreeExpansion() {
  let owner: FileTreeOwner | null = null;
  let collapsed = false;
  const listeners = new Set<() => void>();
  return {
    register(next: FileTreeOwner) {
      owner = next;
      return () => {
        if (owner === next) owner = null;
      };
    },
    /** Undefined means a custom composition has no registered layout. */
    expand: (): boolean | undefined => owner?.expand(),
    /** Shows or hides the sidebar, for menu and toolbar commands outside the layout. */
    toggle: () => owner?.toggle(),
    /** The layout reports its panel state here; menus and window chrome read it. */
    setCollapsed(value: boolean) {
      if (value === collapsed) return;
      collapsed = value;
      listeners.forEach(listener => listener());
    },
    isCollapsed: () => collapsed,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
const FileTreeExpansionContext = createContext<ReturnType<typeof createFileTreeExpansion> | null>(
  null
);
export function FileTreeExpansionProvider({ children }: { children: ReactNode }) {
  const [operation] = useState(createFileTreeExpansion);
  return (
    <FileTreeExpansionContext.Provider value={operation}>
      {children}
    </FileTreeExpansionContext.Provider>
  );
}
export const useFileTreeExpansion = () => useContext(FileTreeExpansionContext);

const noSubscription = () => () => {};
const expanded = () => false;
/** True while the sidebar is collapsed. False without a layout. */
export function useFileTreeCollapsed(): boolean {
  const expansion = useFileTreeExpansion();
  return useSyncExternalStore(
    expansion?.subscribe ?? noSubscription,
    expansion?.isCollapsed ?? expanded,
    expansion?.isCollapsed ?? expanded
  );
}
