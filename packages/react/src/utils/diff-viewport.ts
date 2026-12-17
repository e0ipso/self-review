// Geometry of the diff scroller's visible area. The toolbar and the strips under it overlay
// the top of the scroller, and the status strip its bottom. The scroller's scroll padding is
// their height; reading it back keeps one source.

function scrollPadding(container: HTMLElement, edge: 'top' | 'bottom'): number {
  const style = getComputedStyle(container);
  const padding = parseFloat(edge === 'top' ? style.scrollPaddingTop : style.scrollPaddingBottom);
  return Number.isFinite(padding) ? padding : 0;
}

/** The top of the visible diff, below the toolbar and the strips under it. */
export function diffViewportTop(container: HTMLElement): number {
  return container.getBoundingClientRect().top + scrollPadding(container, 'top');
}

/** The bottom of the visible diff, above the status strip. */
export function diffViewportBottom(container: HTMLElement): number {
  return container.getBoundingClientRect().bottom - scrollPadding(container, 'bottom');
}

/**
 * Whether an element of the diff starts under the chrome over the top or bottom of the
 * scroller, or under its own file's stuck header, where it cannot be seen or clicked.
 */
export function coveredInDiff(element: HTMLElement, top: number, container: HTMLElement): boolean {
  if (!container.contains(element)) return false;
  if (top < diffViewportTop(container) || top >= diffViewportBottom(container)) return true;
  const header = element.closest('[data-file-path]')?.querySelector('[data-file-header]');
  return !!header && !header.contains(element) && top < header.getBoundingClientRect().bottom;
}
