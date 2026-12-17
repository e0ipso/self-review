import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GLASS_PROFILES,
  LiquidGlass,
  detectGlassSupport,
  normalMap,
  resolveGlassMode,
} from './liquid-glass';

/** A `CSS.supports` that accepts any value for the named properties, as browsers parse `url()`. */
function cssAccepting(...properties: string[]) {
  return { supports: (property: string) => properties.includes(property) };
}

interface Emulation {
  /** Chromium: backdrop filters plus `navigator.userAgentData`. */
  chromium?: boolean;
  /** Whether `backdrop-filter` parses at all. */
  backdropFilter?: boolean;
  reducedTransparency?: boolean;
  reducedMotion?: boolean;
}

function emulate({
  chromium = false,
  backdropFilter = true,
  reducedTransparency = false,
  reducedMotion = false,
}: Emulation) {
  vi.stubGlobal('CSS', cssAccepting(...(backdropFilter ? ['backdrop-filter'] : [])));
  if (chromium) {
    Object.defineProperty(navigator, 'userAgentData', {
      value: { brands: [] },
      configurable: true,
    });
  }
  const matching = new Set<string>();
  if (reducedTransparency) matching.add('(prefers-reduced-transparency: reduce)');
  if (reducedMotion) matching.add('(prefers-reduced-motion: reduce)');
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
    matches: matching.has(query),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));
}

/** jsdom has no canvas or layout: a 2D context, a data URL and a measured size stand in. */
function emulateCanvas(size = { width: 222, height: 60 }) {
  const context = {
    createImageData: vi.fn((width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    })),
    putImageData: vi.fn(),
  };
  const getContext = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(context as unknown as CanvasRenderingContext2D);
  const toDataURL = vi
    .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
    .mockReturnValue('data:image/png;base64,TUFQ');
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => size.width);
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(() => size.height);
  const observers: ResizeObserverCallback[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: ResizeObserverCallback) {
        observers.push(callback);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  const resize = (width: number, height: number) => {
    size.width = width;
    size.height = height;
    act(() => observers.forEach(callback => callback([], {} as ResizeObserver)));
  };
  return { context, getContext, toDataURL, resize };
}

function layers(container: HTMLElement) {
  const glass = container.firstElementChild as HTMLElement;
  return {
    glass,
    optic: glass.querySelector<HTMLElement>('.liquid-glass-optic')!,
    edge: glass.querySelector<HTMLElement>('.liquid-glass-edge')!,
    filter: glass.querySelector('filter'),
  };
}

const opticFilter = (optic: HTMLElement) => optic.style.getPropertyValue('--liquid-glass-filter');

afterEach(() => {
  vi.unstubAllGlobals();
  delete (navigator as { userAgentData?: unknown }).userAgentData;
});

describe('detectGlassSupport', () => {
  it('reports SVG backdrop filters only in Chromium', () => {
    expect(
      detectGlassSupport({
        css: cssAccepting('backdrop-filter'),
        navigator: { userAgentData: {} },
      })
    ).toBe('svg');
  });

  it('reports a blur where url() parses but the browser is not Chromium', () => {
    expect(detectGlassSupport({ css: cssAccepting('backdrop-filter'), navigator: {} })).toBe(
      'blur'
    );
    expect(
      detectGlassSupport({ css: cssAccepting('-webkit-backdrop-filter'), navigator: {} })
    ).toBe('blur');
  });

  it('reports nothing without backdrop filters or the CSS API', () => {
    expect(detectGlassSupport({ css: cssAccepting(), navigator: { userAgentData: {} } })).toBe(
      'none'
    );
    expect(detectGlassSupport({ css: undefined, navigator: { userAgentData: {} } })).toBe('none');
  });
});

describe('resolveGlassMode', () => {
  it.each([
    ['svg', false, 'meniscus'],
    ['blur', false, 'frosted'],
    ['none', false, 'solid'],
    ['svg', true, 'solid'],
    ['blur', true, 'solid'],
  ] as const)('maps %s support (reduced transparency: %s) to %s', (support, reduced, mode) => {
    expect(resolveGlassMode(support, reduced)).toBe(mode);
  });
});

describe('normalMap', () => {
  const pixel = (map: ReturnType<typeof normalMap>, x: number, y: number) =>
    Array.from(map.data.slice((y * map.width + x) * 4, (y * map.width + x) * 4 + 4));

  it('renders at half the surface size', () => {
    const map = normalMap(222, 60, 30, GLASS_PROFILES.dock);
    expect([map.width, map.height]).toEqual([111, 30]);
    expect(map.data).toHaveLength(111 * 30 * 4);
  });

  it('leaves the center undisplaced and bends the bezel toward the inside', () => {
    const map = normalMap(222, 60, 30, GLASS_PROFILES.dock);
    const middle = Math.floor(map.height / 2);
    expect(pixel(map, Math.floor(map.width / 2), middle)).toEqual([128, 128, 128, 255]);

    const [left] = pixel(map, 0, middle);
    const [right] = pixel(map, map.width - 1, middle);
    expect(left).toBeGreaterThan(160);
    expect(right).toBeLessThan(96);
    expect(Math.abs(left - 128 - (128 - right))).toBeLessThanOrEqual(1);

    const top = pixel(map, Math.floor(map.width / 2), 0)[1];
    const bottom = pixel(map, Math.floor(map.width / 2), map.height - 1)[1];
    expect(top).toBeGreaterThan(160);
    expect(bottom).toBeLessThan(96);
  });

  it('copes with square corners and an oversized radius', () => {
    expect(() => normalMap(40, 40, 0, GLASS_PROFILES.sheet)).not.toThrow();
    const capsule = normalMap(100, 20, 9999, GLASS_PROFILES.dock);
    expect(Array.from(capsule.data).every(Number.isFinite)).toBe(true);
  });
});

describe('LiquidGlass', () => {
  it('renders its content inside the requested landmark and forwards the ref', () => {
    emulate({});
    const ref = React.createRef<HTMLElement>();
    render(
      <LiquidGlass ref={ref} as='nav' aria-label='Chapters' className='absolute bottom-4'>
        <button type='button'>Next</button>
      </LiquidGlass>
    );
    const nav = screen.getByRole('navigation', { name: 'Chapters' });
    expect(ref.current).toBe(nav);
    expect(nav.className).toContain('absolute');
    expect(nav.className).not.toContain('relative');
    expect(screen.getByRole('button', { name: 'Next' }).closest('nav')).toBe(nav);
  });

  it('paints the underlay first, under the glass layers', () => {
    emulate({});
    render(
      <LiquidGlass as='aside' aria-label='Files' underlay={<div data-testid='light' />}>
        <p>Content</p>
      </LiquidGlass>
    );
    const layers = [...screen.getByRole('complementary', { name: 'Files' }).children];
    const order = (selector: string) => layers.findIndex(layer => layer.matches(selector));
    expect(order('[data-testid="light"]')).toBeLessThan(order('.liquid-glass-optic'));
    expect(order('.liquid-glass-tint')).toBeLessThan(order('p'));
  });

  it('uses the frosted fallback where SVG backdrop filters do not render', () => {
    emulate({ chromium: false });
    const { container } = render(<LiquidGlass />);
    const { glass, optic, filter } = layers(container);
    expect(glass.dataset.glass).toBe('frosted');
    expect(opticFilter(optic)).toBe('var(--sr-glass-frosted-filter)');
    expect(filter).toBeNull();
  });

  it('is opaque where backdrop filters are unsupported', () => {
    emulate({ chromium: true, backdropFilter: false });
    const { container } = render(<LiquidGlass />);
    const { glass, optic } = layers(container);
    expect(glass.dataset.glass).toBe('solid');
    expect(opticFilter(optic)).toBe('none');
  });

  it('is opaque under reduced transparency and builds no map', () => {
    emulate({ chromium: true, reducedTransparency: true });
    const { getContext } = emulateCanvas();
    const { container } = render(<LiquidGlass />);
    const { glass, optic, filter } = layers(container);
    expect(glass.dataset.glass).toBe('solid');
    expect(opticFilter(optic)).toBe('none');
    expect(filter).toBeNull();
    expect(getContext).not.toHaveBeenCalled();
  });

  it('blurs, then displaces the backdrop through a two-primitive filter in Chromium', () => {
    emulate({ chromium: true });
    const { context } = emulateCanvas({ width: 222, height: 60 });
    const { container } = render(<LiquidGlass variant='dock' />);
    const { glass, optic, filter } = layers(container);

    expect(glass.dataset.glass).toBe('meniscus');
    expect(filter).not.toBeNull();
    expect(Array.from(filter!.children, child => child.localName)).toEqual([
      'feImage',
      'feDisplacementMap',
    ]);
    expect(filter!.querySelector('feImage')!.getAttribute('href')).toBe(
      'data:image/png;base64,TUFQ'
    );
    expect(context.createImageData).toHaveBeenCalledWith(111, 30);
    expect(opticFilter(optic)).toMatch(
      new RegExp(`^blur\\(${GLASS_PROFILES.dock.blur}px\\) url\\("#${filter!.id}"\\) `)
    );
  });

  it('gives every surface its own filter', () => {
    emulate({ chromium: true });
    emulateCanvas();
    const { container } = render(
      <>
        <LiquidGlass variant='dock' />
        <LiquidGlass variant='sheet' />
      </>
    );
    const ids = Array.from(container.querySelectorAll('filter'), filter => filter.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });

  it('rebuilds the map only when the surface changes size', () => {
    emulate({ chromium: true });
    const { context, toDataURL, resize } = emulateCanvas({ width: 222, height: 60 });
    render(<LiquidGlass />);
    expect(toDataURL).toHaveBeenCalledTimes(1);

    resize(222, 60);
    expect(toDataURL).toHaveBeenCalledTimes(1);

    resize(300, 60);
    expect(toDataURL).toHaveBeenCalledTimes(2);
    expect(context.createImageData).toHaveBeenLastCalledWith(150, 30);
  });

  it('falls back to the frosted glass when no 2D canvas is available', () => {
    emulate({ chromium: true });
    const { getContext } = emulateCanvas();
    getContext.mockReturnValue(null);
    const { container } = render(<LiquidGlass />);
    const { glass, optic } = layers(container);
    expect(glass.dataset.glass).toBe('frosted');
    expect(opticFilter(optic)).toBe('var(--sr-glass-frosted-filter)');
  });

  it('drops the backdrop filter while inactive and restores it without a rebuild', () => {
    emulate({ chromium: true });
    const { toDataURL } = emulateCanvas();
    const { container, rerender } = render(<LiquidGlass variant='sheet' active={false} />);
    const { glass, optic } = layers(container);
    expect(glass.dataset.active).toBe('false');
    expect(opticFilter(optic)).toBe('none');

    rerender(<LiquidGlass variant='sheet' active />);
    expect(opticFilter(optic)).toMatch(/^blur\(5\.5px\) url\("#/);
    expect(toDataURL).toHaveBeenCalledTimes(1);
  });

  it('drops the frosted backdrop filter while inactive', () => {
    emulate({ chromium: false });
    const { container } = render(<LiquidGlass active={false} />);
    expect(opticFilter(layers(container).optic)).toBe('none');
  });

  describe("variant='sidebar'", () => {
    it('frosts instead of refracting where SVG backdrop filters render, and builds no map', () => {
      emulate({ chromium: true });
      const { getContext } = emulateCanvas();
      const { container } = render(<LiquidGlass variant='sidebar' as='aside' />);
      const { glass, optic, filter } = layers(container);
      expect(glass.dataset.variant).toBe('sidebar');
      expect(glass.dataset.glass).toBe('frosted');
      expect(opticFilter(optic)).toBe('var(--sr-glass-frosted-filter)');
      expect(filter).toBeNull();
      expect(container.querySelector('.liquid-glass-defs')).toBeNull();
      expect(getContext).not.toHaveBeenCalled();
    });

    it('frosts where only a blur renders', () => {
      emulate({ chromium: false });
      const { container } = render(<LiquidGlass variant='sidebar' />);
      expect(layers(container).glass.dataset.glass).toBe('frosted');
    });

    it('is opaque under reduced transparency', () => {
      emulate({ chromium: true, reducedTransparency: true });
      const { getContext } = emulateCanvas();
      const { container } = render(<LiquidGlass variant='sidebar' />);
      const { glass, optic, filter } = layers(container);
      expect(glass.dataset.glass).toBe('solid');
      expect(opticFilter(optic)).toBe('none');
      expect(filter).toBeNull();
      expect(getContext).not.toHaveBeenCalled();
    });

    it('is opaque where backdrop filters are unsupported', () => {
      emulate({ chromium: true, backdropFilter: false });
      const { container } = render(<LiquidGlass variant='sidebar' />);
      expect(layers(container).glass.dataset.glass).toBe('solid');
    });
  });

  describe("variant='composer'", () => {
    it('frosts instead of refracting where SVG backdrop filters render, and builds no map', () => {
      emulate({ chromium: true });
      const { getContext } = emulateCanvas();
      const { container } = render(<LiquidGlass variant='composer' />);
      const { glass, optic, filter } = layers(container);
      expect(glass.dataset.variant).toBe('composer');
      expect(glass.dataset.glass).toBe('frosted');
      expect(opticFilter(optic)).toBe('var(--sr-glass-frosted-filter)');
      expect(filter).toBeNull();
      expect(getContext).not.toHaveBeenCalled();
    });

    it('is opaque under reduced transparency', () => {
      emulate({ chromium: true, reducedTransparency: true });
      const { getContext } = emulateCanvas();
      const { container } = render(<LiquidGlass variant='composer' />);
      const { glass, optic } = layers(container);
      expect(glass.dataset.glass).toBe('solid');
      expect(opticFilter(optic)).toBe('none');
      expect(getContext).not.toHaveBeenCalled();
    });

    it('is opaque where backdrop filters are unsupported', () => {
      emulate({ chromium: true, backdropFilter: false });
      const { container } = render(<LiquidGlass variant='composer' />);
      expect(layers(container).glass.dataset.glass).toBe('solid');
    });
  });

  describe('pointer glint', () => {
    function hover(glass: HTMLElement, clientX: number, clientY: number) {
      glass.dispatchEvent(new MouseEvent('pointermove', { clientX, clientY, bubbles: true }));
    }

    function setup(emulation: Emulation) {
      emulate(emulation);
      const frames: FrameRequestCallback[] = [];
      const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
        frames.push(callback);
        return frames.length;
      });
      const { container } = render(<LiquidGlass />);
      const { glass, edge } = layers(container);
      vi.spyOn(glass, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        top: 0,
        width: 200,
        height: 60,
      } as DOMRect);
      return { glass, edge, frames, request };
    }

    it('turns the rim highlight toward the pointer once per frame', () => {
      const { glass, edge, frames } = setup({});
      hover(glass, 200, 30);
      hover(glass, 100, 0);
      expect(frames).toHaveLength(1);
      expect(edge.style.getPropertyValue('--glint')).toBe('');

      act(() => frames[0](0));
      expect(edge.style.getPropertyValue('--glint')).toBe('-180.0deg');

      glass.dispatchEvent(new MouseEvent('pointerleave'));
      expect(edge.style.getPropertyValue('--glint')).toBe('');
    });

    it('stays still under reduced motion', () => {
      const { glass, edge, request } = setup({ reducedMotion: true });
      hover(glass, 100, 0);
      expect(request).not.toHaveBeenCalled();
      expect(edge.style.getPropertyValue('--glint')).toBe('');
    });
  });
});
