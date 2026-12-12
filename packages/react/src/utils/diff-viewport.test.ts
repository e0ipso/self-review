import { afterEach, describe, expect, it, vi } from 'vitest';
import { coveredInDiff, diffViewportTop } from './diff-viewport';

// jsdom performs no layout: each element gets the box its role would have in the window.
function box(element: Element, top: number, height: number) {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    top,
    bottom: top + height,
    left: 0,
    right: 800,
    width: 800,
    height,
  } as DOMRect);
}

/** A diff scroller at the window top, under 52 px of chrome, holding one file section. */
function diff() {
  document.body.innerHTML = `
    <div data-scroll-container="diff" style="scroll-padding-top: 52px">
      <div data-file-path="a.ts">
        <div data-file-header><button data-hint-action="toggle-viewed"></button></div>
        <div data-line-type="added" data-line-number="1" data-line-side="new"></div>
      </div>
    </div>
    <button id="outside"></button>`;
  const container = document.querySelector<HTMLElement>('[data-scroll-container]')!;
  box(container, 0, 700);
  return {
    container,
    header: container.querySelector<HTMLElement>('[data-file-header]')!,
    control: container.querySelector<HTMLElement>('[data-hint-action]')!,
    line: container.querySelector<HTMLElement>('[data-line-type]')!,
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('diff viewport', () => {
  it('starts below the chrome given as scroll padding', () => {
    expect(diffViewportTop(diff().container)).toBe(52);
  });

  it('covers a line under the chrome', () => {
    const { container, header, line } = diff();
    box(header, -200, 40);
    expect(coveredInDiff(line, 30, container)).toBe(true);
    expect(coveredInDiff(line, 52, container)).toBe(false);
  });

  it('covers a line under its own stuck header, but not the header controls', () => {
    const { container, header, control, line } = diff();
    box(header, 52, 40);
    expect(coveredInDiff(line, 70, container)).toBe(true);
    expect(coveredInDiff(line, 92, container)).toBe(false);
    expect(coveredInDiff(control, 58, container)).toBe(false);
  });

  it('leaves elements outside the diff alone', () => {
    const { container } = diff();
    expect(coveredInDiff(document.getElementById('outside')!, 10, container)).toBe(false);
  });
});
