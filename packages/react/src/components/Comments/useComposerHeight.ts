import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** An empty composer shows this many lines; it grows with its text up to the cap. */
export const COMPOSER_MIN_LINES = 3;
export const COMPOSER_MAX_LINES = 12;
const FALLBACK_LINE_HEIGHT = 18;
/** The editor's height before the first measurement, close to the compact size. */
const INITIAL_HEIGHT = 120;

export interface ComposerMetrics {
  /** Editor height outside the text area: toolbar, borders and the resize bar. */
  chrome: number;
  /** Height the text needs, padding included. */
  content: number;
  lineHeight: number;
  /** Vertical padding of the text area. */
  padding: number;
}

/** Editor heights for the measured text: the auto-grow height and the compact minimum. */
export function fitComposerHeight({ chrome, content, lineHeight, padding }: ComposerMetrics): {
  height: number;
  minHeight: number;
} {
  const line = lineHeight > 0 ? lineHeight : FALLBACK_LINE_HEIGHT;
  const min = chrome + padding + COMPOSER_MIN_LINES * line;
  const max = chrome + padding + COMPOSER_MAX_LINES * line;
  return { height: Math.round(Math.min(Math.max(chrome + content, min), max)), minHeight: min };
}

function measure(container: HTMLElement): ComposerMetrics | null {
  const editor = container.querySelector<HTMLElement>('.w-md-editor');
  const area = container.querySelector<HTMLElement>('.w-md-editor-content');
  const textarea = container.querySelector<HTMLTextAreaElement>('.w-md-editor-text-input');
  if (!editor || !area || !textarea) return null;
  const style = getComputedStyle(textarea);
  // The text area fills its box, so its scroll height never drops below the box. Collapse it
  // for the reading to get the height of the text alone.
  const previous = textarea.style.height;
  textarea.style.height = '0px';
  const content = textarea.scrollHeight;
  textarea.style.height = previous;
  return {
    chrome: editor.offsetHeight - area.clientHeight,
    content,
    lineHeight: parseFloat(style.lineHeight),
    padding: (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0),
  };
}

/**
 * Sizes an MDEditor like a native text view: compact when empty, growing with its text up to
 * a cap, then scrolling. Dragging the editor's resize bar hands the height to the reviewer.
 */
export function useComposerHeight(
  containerRef: RefObject<HTMLElement | null>,
  text: string
): { height: number; minHeight: number } {
  const [size, setSize] = useState({ height: INITIAL_HEIGHT, minHeight: 0 });
  const resized = useRef(false);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (resized.current || !container) return;
    const metrics = measure(container);
    if (!metrics) return;
    const next = fitComposerHeight(metrics);
    setSize(current =>
      current.height === next.height && current.minHeight === next.minHeight ? current : next
    );
  }, [containerRef, text]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const onPointerDown = (event: Event) => {
      if ((event.target as Element | null)?.closest?.('.w-md-editor-bar')) resized.current = true;
    };
    container.addEventListener('mousedown', onPointerDown, true);
    container.addEventListener('touchstart', onPointerDown, true);
    return () => {
      container.removeEventListener('mousedown', onPointerDown, true);
      container.removeEventListener('touchstart', onPointerDown, true);
    };
  }, [containerRef]);

  return size;
}
