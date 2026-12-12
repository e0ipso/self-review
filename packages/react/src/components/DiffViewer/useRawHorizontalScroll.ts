import { useLayoutEffect, type RefObject } from 'react';
import type { DiffFile } from '@self-review/types';

interface Pane {
  key: string;
  scrollbar: HTMLElement;
  position: number;
  visible: Set<HTMLElement>;
  widths: Map<HTMLElement, number>;
}

const cellSelector = '[data-raw-scroll-cell]';

export function rawScrollWidthProperty(pane: string) {
  return `--sr-raw-${pane}-width`;
}

function syncCell(cell: HTMLElement, pane: Pane, applied: WeakMap<HTMLElement, number>) {
  if (cell.scrollLeft !== pane.position) cell.scrollLeft = pane.position;
  // A short line clamps to its own maximum. That clamp must not move the rest of the pane.
  applied.set(cell, cell.scrollLeft);
}

/** Native scrolling keeps offscreen source reachable by browser Find and text selection. */
export function useRawHorizontalScroll(
  ref: RefObject<HTMLDivElement | null>,
  hunks: DiffFile['hunks'],
  wordWrap: boolean
) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || wordWrap) return;

    const panes = new Map<string, Pane>();
    for (const scrollbar of root.querySelectorAll<HTMLElement>('[data-raw-scrollbar]')) {
      const key = scrollbar.dataset.rawScrollbar!;
      panes.set(key, {
        key,
        scrollbar,
        position: scrollbar.scrollLeft,
        visible: new Set(),
        widths: new Map(),
      });
    }

    const applied = new WeakMap<HTMLElement, number>();
    const getPane = (element: HTMLElement) =>
      panes.get(element.dataset.rawScrollCell ?? element.dataset.rawScrollbar ?? '');

    const updateTrack = (pane: Pane) => {
      const { scrollbar, widths } = pane;
      let widest = 0;
      for (const width of widths.values()) widest = Math.max(widest, width);
      // The scrollbar and the invisible spacers on short lines share this width.
      root.style.setProperty(rawScrollWidthProperty(pane.key), `${widest}px`);
      const hasOverflow = widest > scrollbar.clientWidth;
      scrollbar.tabIndex = hasOverflow ? 0 : -1;
      scrollbar.setAttribute('aria-hidden', String(!hasOverflow));
    };

    // Measure real glyphs, including syntax weight and variable-width fallbacks, only on resize.
    const sizes = new ResizeObserver(entries => {
      const changed = new Set<Pane>();
      for (const entry of entries) {
        const element = entry.target as HTMLElement;
        const cell = element.parentElement;
        const pane = getPane(element) ?? (cell && getPane(cell));
        if (!pane) continue;
        if (cell && element !== pane.scrollbar) {
          pane.widths.set(cell, Math.ceil(entry.borderBoxSize[0].inlineSize));
          // A skipped row may only acquire its overflow after it enters the viewport.
          if (pane.visible.has(cell)) syncCell(cell, pane, applied);
        }
        changed.add(pane);
      }
      for (const pane of changed) updateTrack(pane);
    });

    const visibility = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          const cell = entry.target as HTMLElement;
          const pane = getPane(cell);
          if (!pane) continue;
          if (entry.isIntersecting) {
            pane.visible.add(cell);
            syncCell(cell, pane, applied);
          } else {
            pane.visible.delete(cell);
          }
        }
      },
      { root: root.closest('[data-scroll-container="diff"]') }
    );

    for (const pane of panes.values()) sizes.observe(pane.scrollbar);
    for (const cell of root.querySelectorAll<HTMLElement>(cellSelector)) {
      sizes.observe(cell.firstElementChild!);
      visibility.observe(cell);
    }

    function onScroll(event: Event) {
      const element = event.target as HTMLElement;
      const pane = getPane(element);
      if (!pane) return;
      const position = element.scrollLeft;
      if (applied.get(element) === position) return;
      // Browser Find can scroll a cell before its width is reported.
      if (element !== pane.scrollbar && position > pane.scrollbar.scrollLeft) {
        const code = element.firstElementChild as HTMLElement;
        pane.widths.set(element, code.offsetWidth);
        updateTrack(pane);
      }
      pane.position = position;
      if (element !== pane.scrollbar) syncCell(pane.scrollbar, pane, applied);
      applied.set(element, position);
      for (const cell of pane.visible) {
        if (cell !== element) syncCell(cell, pane, applied);
      }
    }

    function onWheel(event: WheelEvent) {
      if (event.ctrlKey || event.defaultPrevented) return;
      const delta = event.deltaX || (event.shiftKey ? event.deltaY : 0);
      if (!delta || (!event.shiftKey && Math.abs(event.deltaY) > Math.abs(delta))) return;
      const element = (event.target as Element).closest<HTMLElement>(cellSelector);
      const pane = element && getPane(element);
      if (!pane) return;
      const scrollbar = pane.scrollbar;
      const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scrollbar.clientWidth : 1;
      const before = scrollbar.scrollLeft;
      scrollbar.scrollLeft += delta * scale;
      if (scrollbar.scrollLeft !== before) event.preventDefault();
    }

    root.addEventListener('scroll', onScroll, true);
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      root.removeEventListener('scroll', onScroll, true);
      root.removeEventListener('wheel', onWheel);
      sizes.disconnect();
      visibility.disconnect();
      if (root.querySelector('[data-raw-scrollbar]') === null) {
        for (const { key } of panes.values())
          root.style.removeProperty(rawScrollWidthProperty(key));
      }
    };
  }, [ref, hunks, wordWrap]);
}
