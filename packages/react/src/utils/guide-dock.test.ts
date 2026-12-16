import { afterEach, describe, expect, it } from 'vitest';
import { chapterStepForKey, dockStepWindow, lensSpringFrames, ownsArrowKeys } from './guide-dock';

describe('dockStepWindow', () => {
  it('shows every chapter when they fit', () => {
    expect(dockStepWindow(4, 2, 5)).toEqual([0, 1, 2, 3]);
    expect(dockStepWindow(1, 0, 5)).toEqual([0]);
    expect(dockStepWindow(0, 0, 5)).toEqual([]);
  });

  it('slides a fixed-size window that keeps the active chapter near its middle', () => {
    expect(dockStepWindow(9, 0, 5)).toEqual([0, 1, 2, 3, 4]);
    expect(dockStepWindow(9, 2, 5)).toEqual([0, 1, 2, 3, 4]);
    expect(dockStepWindow(9, 3, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(dockStepWindow(9, 7, 5)).toEqual([4, 5, 6, 7, 8]);
    expect(dockStepWindow(9, 8, 5)).toEqual([4, 5, 6, 7, 8]);
  });

  it('clamps an active index outside the chapter list', () => {
    expect(dockStepWindow(9, 40, 5)).toEqual([4, 5, 6, 7, 8]);
    expect(dockStepWindow(9, -3, 5)).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('lensSpringFrames', () => {
  const parse = (transform: string) => {
    const match = /translateX\((-?[\d.]+)px\) scale\((-?[\d.]+), (-?[\d.]+)\)/.exec(transform);
    if (!match) throw new Error(`unexpected transform ${transform}`);
    return { x: Number(match[1]), scaleX: Number(match[2]), scaleY: Number(match[3]) };
  };

  it('starts on the previous step and settles on the new one', () => {
    const frames = lensSpringFrames({ left: 10, right: 40 }, { left: 100, right: 180 });
    const first = parse(String(frames[0].transform));
    const last = parse(String(frames[frames.length - 1].transform));
    expect(first.x).toBeCloseTo(10, 5);
    // The lens is drawn at the new width, so the first frame shrinks it to the old one.
    expect(first.scaleX).toBeCloseTo(30 / 80, 5);
    expect(first.scaleY).toBeCloseTo(1, 5);
    expect(last.x).toBeCloseTo(100, 0);
    expect(last.scaleX).toBeCloseTo(1, 2);
    expect(last.scaleY).toBeCloseTo(1, 2);
  });

  it('stretches while it travels, leading with the edge in the direction of travel', () => {
    const forward = lensSpringFrames({ left: 0, right: 40 }, { left: 200, right: 240 });
    const back = lensSpringFrames({ left: 200, right: 240 }, { left: 0, right: 40 });
    const middle = (frames: Keyframe[]) => parse(String(frames[6].transform));
    expect(middle(forward).scaleX).toBeGreaterThan(1);
    expect(middle(back).scaleX).toBeGreaterThan(1);
    expect(middle(forward).scaleY).toBeLessThan(1);
  });
});

describe('chapterStepForKey', () => {
  it('maps the arrow keys to previous and next, mirrored right to left', () => {
    expect(chapterStepForKey('ArrowLeft', 'ltr')).toBe(-1);
    expect(chapterStepForKey('ArrowRight', 'ltr')).toBe(1);
    expect(chapterStepForKey('ArrowLeft', 'rtl')).toBe(1);
    expect(chapterStepForKey('ArrowRight', 'rtl')).toBe(-1);
    expect(chapterStepForKey('ArrowUp', 'ltr')).toBe(0);
    expect(chapterStepForKey('j', 'ltr')).toBe(0);
  });
});

describe('ownsArrowKeys', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const element = (html: string) => {
    document.body.innerHTML = html;
    return document.querySelector('[data-target]');
  };

  it.each([
    ['a text field', '<input data-target>'],
    ['a text area', '<textarea data-target></textarea>'],
    ['a select', '<select data-target><option>a</option></select>'],
    ['editable content', '<div contenteditable="true"><p data-target>x</p></div>'],
    ['a menu item', '<div role="menu"><div role="menuitem" data-target>a</div></div>'],
    ['a slider', '<div role="slider" data-target></div>'],
    ['a tab', '<div role="tablist"><button role="tab" data-target>a</button></div>'],
  ])('leaves arrows to %s', (_name, html) => {
    expect(ownsArrowKeys(element(html))).toBe(true);
  });

  it.each([
    ['a button', '<button data-target>a</button>'],
    ['a heading', '<h2 tabindex="-1" data-target>a</h2>'],
    ['the document body', '<p data-target>a</p>'],
    ['non-editable content', '<div contenteditable="false"><p data-target>x</p></div>'],
  ])('takes arrows on %s', (_name, html) => {
    expect(ownsArrowKeys(element(html))).toBe(false);
  });

  it('takes arrows with nothing to inspect', () => {
    expect(ownsArrowKeys(null)).toBe(false);
  });
});
