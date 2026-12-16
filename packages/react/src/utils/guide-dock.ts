/**
 * The chapter indexes the guide dock shows as steps: all of them when they
 * fit, else `size` consecutive chapters with the active one near the middle.
 */
export function dockStepWindow(count: number, active: number, size: number): number[] {
  const shown = Math.min(count, size);
  const current = Math.min(Math.max(active, 0), Math.max(count - 1, 0));
  const start = Math.min(Math.max(current - Math.floor(shown / 2), 0), count - shown);
  return Array.from({ length: shown }, (_, offset) => start + offset);
}

/** Horizontal extent of a dock step, in px from the start of the step row. */
export interface LensSpan {
  left: number;
  right: number;
}

const SPRING_FRAMES = 40;

/** Damped spring response at time `t` (0 to 1); `delay` above 1 slows it. */
function springResponse(t: number, delay: number): number {
  const phase = (10 * t) / delay;
  return 1 - Math.exp((-8 * t) / delay) * (Math.cos(phase) + 0.8 * Math.sin(phase));
}

/**
 * Keyframes that spring the active-chapter lens from one step to another. The
 * edge in the direction of travel leads and the trailing edge follows, so the
 * lens stretches while it moves, then settles. The lens is drawn at the new
 * step's size with a left transform origin; every frame is a transform only,
 * which the compositor runs without layout or paint.
 */
export function lensSpringFrames(from: LensSpan, to: LensSpan): Keyframe[] {
  const width = to.right - to.left || 1;
  const backwards = from.left > to.left;
  return Array.from({ length: SPRING_FRAMES + 1 }, (_, frame) => {
    const t = frame / SPRING_FRAMES;
    const leading = springResponse(t, backwards ? 0.88 : 1.15);
    const trailing = springResponse(t, backwards ? 1.15 : 0.88);
    const left = from.left + (to.left - from.left) * leading;
    const right = from.right + (to.right - from.right) * trailing;
    const squash = 1 - 0.07 * Math.sin(Math.PI * t) * Math.exp(-2 * t);
    return {
      transform: `translateX(${left.toFixed(2)}px) scale(${((right - left) / width).toFixed(4)}, ${squash.toFixed(4)})`,
    };
  });
}

/** -1 for the previous chapter, 1 for the next, 0 for any other key. Right to left mirrors. */
export function chapterStepForKey(key: string, direction: 'ltr' | 'rtl'): -1 | 0 | 1 {
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return 0;
  return (key === 'ArrowRight') === (direction === 'ltr') ? 1 : -1;
}

/** Controls that use the horizontal arrow keys themselves: text editing and composite widgets. */
const ARROW_KEY_OWNERS = [
  'input',
  'textarea',
  'select',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="combobox"]',
  '[role="grid"]',
  '[role="listbox"]',
  '[role="menu"]',
  '[role="menubar"]',
  '[role="radiogroup"]',
  '[role="slider"]',
  '[role="spinbutton"]',
  '[role="tablist"]',
  '[role="textbox"]',
  '[role="tree"]',
  '[role="treegrid"]',
].join(', ');

/** Whether ← and → belong to the element, so chapter navigation must leave them alone. */
export function ownsArrowKeys(element: EventTarget | null): boolean {
  return element instanceof Element && element.closest(ARROW_KEY_OWNERS) !== null;
}
