import { useLayoutEffect, useRef, type FocusEvent, type KeyboardEvent } from 'react';

const gutterSelector = 'button[data-comment-side]';

/** One Tab stop per raw file. Native Tab still visits hunk and feedback controls in DOM order. */
export function useLineCommentNavigation() {
  const ref = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLButtonElement | null>(null);

  function setActive(button: HTMLButtonElement) {
    if (active.current) active.current.tabIndex = -1;
    active.current = button;
    button.tabIndex = 0;
  }

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || root.contains(active.current)) return;
    const first = root.querySelector<HTMLButtonElement>(gutterSelector);
    if (first) setActive(first);
  });

  function onFocus(event: FocusEvent<HTMLDivElement>) {
    const button = event.target.closest<HTMLButtonElement>(gutterSelector);
    if (button && event.currentTarget.contains(button)) setActive(button);
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const { key, altKey, ctrlKey, metaKey, shiftKey, currentTarget, target } = event;
    if (event.defaultPrevented || altKey || ctrlKey || metaKey || shiftKey) return;
    if (!(target instanceof HTMLButtonElement) || !target.matches(gutterSelector)) return;
    if (!currentTarget.contains(target)) return;

    const row = target.closest('[data-raw-row]');
    if (!row) return;
    const side = target.dataset.commentSide;
    const sameSide = `${gutterSelector}[data-comment-side="${side}"]`;
    let next: HTMLButtonElement | null | undefined;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const direction = getComputedStyle(target).direction;
      const nextSide = (key === 'ArrowRight') === (direction !== 'rtl') ? 'new' : 'old';
      next = row.querySelector<HTMLButtonElement>(
        `${gutterSelector}[data-comment-side="${nextSide}"]`
      );
    } else if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
      const forward = key === 'ArrowDown' || key === 'Home';
      const walker = document.createTreeWalker(currentTarget, NodeFilter.SHOW_ELEMENT, node => {
        const element = node as Element;
        if (element.hasAttribute('data-raw-row')) return NodeFilter.FILTER_ACCEPT;
        return element.hasAttribute('data-raw-hunk')
          ? NodeFilter.FILTER_SKIP
          : NodeFilter.FILTER_REJECT;
      });
      if (key !== 'Home' && key !== 'End') walker.currentNode = row;
      const advance = () => (forward ? walker.nextNode() : walker.previousNode()) as Element | null;
      let candidate = key === 'End' ? (walker.lastChild() as Element | null) : advance();
      while (candidate) {
        next =
          candidate.querySelector<HTMLButtonElement>(sameSide) ??
          (candidate.getAttribute('data-raw-row') === 'unified'
            ? candidate.querySelector<HTMLButtonElement>(gutterSelector)
            : null);
        if (next) break;
        candidate = advance();
      }
    } else {
      return;
    }

    event.preventDefault();
    if (next && next !== target) {
      next.focus({ preventScroll: true });
      next.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
  }

  return { ref, onFocus, onKeyDown };
}
