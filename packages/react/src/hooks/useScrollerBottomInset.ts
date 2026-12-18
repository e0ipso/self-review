import { useLayoutEffect, type RefObject } from 'react';

/**
 * Publishes the dock row's height on the diff scroller as `--sr-dock-inset`,
 * the bottom scroll margin of focusable diff content (styles.css), so focus
 * never rests under the dock. A scroll padding would also cover the sticky
 * dock itself, and focusing a dock control would then scroll to the row's
 * place in flow. The row sits in flow at the end of the diff, so the last
 * lines scroll clear of it.
 */
export function useScrollerBottomInset(layerRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const layer = layerRef.current;
    const scroller = layer?.closest<HTMLElement>('[data-scroll-container="diff"]');
    if (!layer || !scroller) return;
    const measure = () => {
      scroller.style.setProperty('--sr-dock-inset', `${layer.offsetHeight}px`);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(layer);
    return () => {
      observer?.disconnect();
      scroller.style.removeProperty('--sr-dock-inset');
    };
  }, [layerRef]);
}
