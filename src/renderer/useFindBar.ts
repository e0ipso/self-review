import { useCallback, useState } from 'react';

/**
 * Find bar state. `show` opens the bar or, when it is open, focuses its field again and selects
 * the query, as ⌘F does in macOS apps; only Escape or the close button closes it.
 */
export function useFindBar() {
  // 0 while closed; each request to show the bar counts up, so an open bar can refocus.
  const [focusRequest, setFocusRequest] = useState(0);
  const show = useCallback(() => setFocusRequest(count => count + 1), []);
  const close = useCallback(() => setFocusRequest(0), []);
  return { isOpen: focusRequest > 0, focusRequest, show, close };
}

export type FindBarState = ReturnType<typeof useFindBar>;
