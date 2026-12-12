import { useCallback, useEffect, useRef } from 'react';
import { useFileExpansion } from '../../context/ReviewDisplayContext';

/** One expansion owner for header actions and viewed changes from either panel. */
export function useFileSectionExpansion(
  filePath: string,
  isViewed: boolean,
  controlledExpanded?: boolean,
  onToggleExpanded?: (filePath: string, origin?: HTMLElement) => void
) {
  // A per-file read, so another file's toggle never re-renders this section.
  const { expanded: stored, setExpanded } = useFileExpansion(filePath);
  const expanded = controlledExpanded ?? stored;
  const changeExpanded = useCallback(
    (next: boolean, origin?: HTMLElement) => {
      if (expanded === next) return;
      if (onToggleExpanded) onToggleExpanded(filePath, origin);
      else setExpanded(filePath, next);
    },
    [expanded, onToggleExpanded, filePath, setExpanded]
  );
  const previouslyViewed = useRef(false);
  useEffect(() => {
    if (previouslyViewed.current !== isViewed) changeExpanded(!isViewed);
    previouslyViewed.current = isViewed;
  }, [isViewed, changeExpanded]);
  return { expanded, changeExpanded };
}
