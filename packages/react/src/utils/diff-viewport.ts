/**
 * Geometry of the diff scroller's visible area. The toolbar and the strips under it overlay
 * the scroller, whose `scroll-padding-top` is their height; reading it back keeps one source.
 */
export function diffViewportTop(container: HTMLElement): number {
  const padding = parseFloat(getComputedStyle(container).scrollPaddingTop);
  return container.getBoundingClientRect().top + (Number.isFinite(padding) ? padding : 0);
}

/**
 * Whether an element of the diff starts under the chrome over the scroller or under its own
 * file's stuck header, where it cannot be seen or clicked.
 */
export function coveredInDiff(element: HTMLElement, top: number, container: HTMLElement): boolean {
  if (!container.contains(element)) return false;
  if (top < diffViewportTop(container)) return true;
  const header = element.closest('[data-file-path]')?.querySelector('[data-file-header]');
  return !!header && !header.contains(element) && top < header.getBoundingClientRect().bottom;
}
