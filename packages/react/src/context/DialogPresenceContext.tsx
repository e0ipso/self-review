import React, { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';

/** Counts the open dialogs, so overlapping dialogs keep the signal until the last one closes. */
function createDialogPresenceStore() {
  let open = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(listener => listener());
  return {
    isOpen: () => open > 0,
    register() {
      open += 1;
      emit();
      let registered = true;
      return () => {
        if (!registered) return;
        registered = false;
        open -= 1;
        emit();
      };
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
type DialogPresenceStore = ReturnType<typeof createDialogPresenceStore>;

const DialogPresenceContext = createContext<DialogPresenceStore | null>(null);

export function DialogPresenceProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(createDialogPresenceStore);
  return <DialogPresenceContext.Provider value={store}>{children}</DialogPresenceContext.Provider>;
}

/** Marks a dialog open while the calling component is mounted. Without a provider it does nothing. */
export function useDialogPresence() {
  const store = useContext(DialogPresenceContext);
  useEffect(() => store?.register(), [store]);
}

const emptySubscribe = () => () => {};
const getClosed = () => false;

/** True while any dialog is open. Without a provider no dialog reports itself. */
export function useDialogOpen(): boolean {
  const store = useContext(DialogPresenceContext);
  return useSyncExternalStore(
    store?.subscribe ?? emptySubscribe,
    store?.isOpen ?? getClosed,
    store?.isOpen ?? getClosed
  );
}
