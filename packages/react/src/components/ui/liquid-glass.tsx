import * as React from 'react';
import { cn } from '../../lib/utils';

/*
 * Clear Meniscus Liquid Glass: the material of the guide dock and sheet.
 *
 * Three decorative layers sit behind the content, each on its own compositor
 * layer: `optic` filters the backdrop, `tint` lays a translucent fill over it
 * and `edge` draws a 0.85 px specular rim. In Chromium the optic blurs the
 * backdrop first, so the displacement bends a smooth image instead of aliasing
 * monospace glyphs, then bends the bezel through one SVG filter with two
 * primitives (`feImage` + `feDisplacementMap`). The displacement texture is a
 * half-size signed-distance normal map, rebuilt only when the surface changes
 * size. Other browsers parse `url()` in `backdrop-filter` but do not render
 * it, and get the frosted fallback; reduced transparency gets an opaque
 * surface. The colors and the fallback filter are the `--sr-glass-*` tokens in
 * styles.css.
 *
 * The `sidebar` and `composer` variants are the regular (frosted) glass. They
 * never refract: the HIG asks for the regular variant on text-heavy surfaces,
 * their backdrops are flat (the window, a comment slot), and a displacement
 * map would be rebuilt on every frame of a separator drag or a growing draft.
 */

export type LiquidGlassVariant = 'dock' | 'sheet' | 'sidebar' | 'composer';
/** What the browser can render behind the surface. */
export type GlassSupport = 'svg' | 'blur' | 'none';
export type GlassMode = 'meniscus' | 'frosted' | 'solid';

export interface GlassProfile {
  /** Width of the refracting rim, in px. */
  bezel: number;
  /** Thickness of the lens: how far light bends at the rim, in px. */
  depth: number;
  /** Backdrop blur before the displacement, in px. */
  blur: number;
  saturate: number;
}

export const GLASS_PROFILES: Record<LiquidGlassVariant, GlassProfile> = {
  dock: { bezel: 6.5, depth: 6, blur: 2.2, saturate: 1.85 },
  sheet: { bezel: 8.5, depth: 7.5, blur: 5.5, saturate: 1.8 },
  // Never refract, so the bezel and depth are unused.
  sidebar: { bezel: 0, depth: 0, blur: 0, saturate: 1 },
  composer: { bezel: 0, depth: 0, blur: 0, saturate: 1 },
};

/** Variants that never refract: they frost where other variants would bend the backdrop. */
const FROSTED_ONLY: ReadonlySet<LiquidGlassVariant> = new Set(['sidebar', 'composer']);

interface GlassEnvironment {
  css?: { supports(property: string, value: string): boolean };
  navigator?: object;
}

/**
 * `CSS.supports('backdrop-filter', 'url(#x)')` is true in Safari and Firefox, which do not
 * render SVG filters in a backdrop filter. `navigator.userAgentData` exists only in Chromium
 * (secure contexts, which loopback and Electron pages are), so it marks the engine that does.
 */
export function detectGlassSupport(
  environment: GlassEnvironment = {
    css: globalThis.CSS,
    navigator: globalThis.navigator,
  }
): GlassSupport {
  const { css, navigator } = environment;
  if (typeof css?.supports !== 'function') return 'none';
  const blur =
    css.supports('backdrop-filter', 'blur(1px)') ||
    css.supports('-webkit-backdrop-filter', 'blur(1px)');
  if (!blur) return 'none';
  const svg = css.supports('backdrop-filter', 'url(#x)') && 'userAgentData' in (navigator ?? {});
  return svg ? 'svg' : 'blur';
}

export function resolveGlassMode(support: GlassSupport, reducedTransparency: boolean): GlassMode {
  if (reducedTransparency || support === 'none') return 'solid';
  return support === 'svg' ? 'meniscus' : 'frosted';
}

/** The largest offset the texture encodes, in px: the `feDisplacementMap` scale. */
function displacementScale(profile: GlassProfile): number {
  return Math.max(1, profile.depth * 1.85);
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const smoothstep = (value: number) => clamp(value) ** 2 * (3 - 2 * clamp(value));

export interface NormalMap {
  width: number;
  height: number;
  /** RGBA pixels: R and G hold the inverse ray offset around 128; B and A are constant. */
  data: Uint8ClampedArray;
}

/**
 * The displacement texture of a rounded rectangle at half its size; the filter scales it back
 * up with bilinear smoothing. A ray entering the rim refracts (index 1.49) and travels inward,
 * so the folded image of what lies just outside shows in the bezel. The centre stays clear,
 * with a faint magnification toward the rim.
 */
export function normalMap(
  width: number,
  height: number,
  radius: number,
  profile: GlassProfile
): NormalMap {
  const columns = Math.max(1, Math.round(width * 0.5));
  const rows = Math.max(1, Math.round(height * 0.5));
  const corner = Math.max(0, Math.min(width / 2, height / 2, radius));
  const { bezel, depth } = profile;
  const spread = displacementScale(profile);
  const data = new Uint8ClampedArray(columns * rows * 4);
  for (let row = 0; row < rows; row++) {
    const y = ((row + 0.5) * height) / rows - height / 2;
    const qy = Math.abs(y) - height / 2 + corner;
    const b = Math.max(0, qy);
    for (let column = 0; column < columns; column++) {
      const x = ((column + 0.5) * width) / columns - width / 2;
      const qx = Math.abs(x) - width / 2 + corner;
      const a = Math.max(0, qx);
      const norm = Math.hypot(a, b);
      // Distance inward from the rounded edge.
      const inset = corner - norm - Math.min(0, Math.max(qx, qy));
      const nx = Math.sign(x) * (norm ? a / norm : Number(qx > qy));
      const ny = Math.sign(y) * (norm ? b / norm : Number(qy >= qx));
      const slope = clamp(1 - inset / bezel);
      const rise = Math.sqrt(1 - slope * slope);
      const incidence = Math.atan2(slope, rise);
      const transmitted = Math.asin(slope / 1.49);
      const travel = depth * (0.86 + 0.14 * rise) * Math.tan(incidence - transmitted);
      const crown = (1 - ((x * 2) / width) ** 2) * (1 - ((y * 2) / height) ** 2);
      const zoom = (1 - smoothstep(inset / (bezel * 1.35))) * 0.014;
      const offset = (row * columns + column) * 4;
      data[offset] = Math.round(255 * (0.5 - (nx * travel + x * zoom * (1 + crown)) / spread));
      data[offset + 1] = Math.round(
        255 * (0.5 - (ny * travel * (0.86 + 0.24 * crown) + y * zoom) / spread)
      );
      data[offset + 2] = 128;
      data[offset + 3] = 255;
    }
  }
  return { width: columns, height: rows, data };
}

/** The rim highlight's gradient angle for a pointer over the surface, in degrees. */
function glintAngle(rect: DOMRect, clientX: number, clientY: number): number {
  const x = (clientX - rect.left) / rect.width - 0.5;
  const y = (clientY - rect.top) / rect.height - 0.5;
  return (Math.atan2(y, x) * 180) / Math.PI - 90;
}

/** The used corner radius in px; percentages resolve against the shorter side. */
function cornerRadius(element: HTMLElement, width: number, height: number): number {
  const value = getComputedStyle(element).borderTopLeftRadius;
  const radius = parseFloat(value);
  if (!Number.isFinite(radius)) return 0;
  return value.trim().endsWith('%') ? (radius / 100) * Math.min(width, height) : radius;
}

function useMediaQuery(query: string): boolean {
  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const list = window.matchMedia?.(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    [query]
  );
  return React.useSyncExternalStore(subscribe, () => window.matchMedia?.(query).matches ?? false);
}

/** Paints the displacement texture into the filter, and again whenever the surface resizes. */
function useDisplacementMap(
  enabled: boolean,
  profile: GlassProfile,
  refs: {
    surface: React.RefObject<HTMLElement | null>;
    filter: React.RefObject<SVGFilterElement | null>;
    image: React.RefObject<SVGFEImageElement | null>;
  }
): 'pending' | 'ready' | 'failed' {
  const [state, setState] = React.useState<'pending' | 'ready' | 'failed'>('pending');
  const { surface: surfaceRef, filter: filterRef, image: imageRef } = refs;
  React.useLayoutEffect(() => {
    const surface = surfaceRef.current;
    const filter = filterRef.current;
    const image = imageRef.current;
    if (!enabled || !surface || !filter || !image) return;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
      setState('failed');
      return;
    }
    let painted = '';
    const paint = () => {
      const width = surface.offsetWidth;
      const height = surface.offsetHeight;
      const size = `${width}x${height}`;
      if (!width || !height || size === painted) return;
      painted = size;
      const map = normalMap(width, height, cornerRadius(surface, width, height), profile);
      canvas.width = map.width;
      canvas.height = map.height;
      const pixels = context.createImageData(map.width, map.height);
      pixels.data.set(map.data);
      context.putImageData(pixels, 0, 0);
      for (const element of [filter, image]) {
        element.setAttribute('width', String(width));
        element.setAttribute('height', String(height));
      }
      image.setAttribute('href', canvas.toDataURL());
      setState('ready');
    };
    paint();
    if (typeof ResizeObserver === 'undefined') {
      return () => setState('pending');
    }
    const observer = new ResizeObserver(paint);
    observer.observe(surface);
    return () => {
      observer.disconnect();
      setState('pending');
    };
  }, [enabled, profile, surfaceRef, filterRef, imageRef]);
  return state;
}

/** Turns the rim highlight toward a hovering pointer, at most once per frame. */
function useGlint(
  enabled: boolean,
  surfaceRef: React.RefObject<HTMLElement | null>,
  edgeRef: React.RefObject<HTMLElement | null>
) {
  React.useEffect(() => {
    const surface = surfaceRef.current;
    const edge = edgeRef.current;
    if (!enabled || !surface || !edge) return;
    let frame = 0;
    let pointer = { x: 0, y: 0 };
    const update = () => {
      frame = 0;
      const rect = surface.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      edge.style.setProperty('--glint', `${glintAngle(rect, pointer.x, pointer.y).toFixed(1)}deg`);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointer = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(update);
    };
    const leave = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      edge.style.removeProperty('--glint');
    };
    surface.addEventListener('pointermove', move, { passive: true });
    surface.addEventListener('pointerleave', leave);
    return () => {
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerleave', leave);
      leave();
    };
  }, [enabled, surfaceRef, edgeRef]);
}

/** The optic layer's backdrop filter. Nothing filters while inactive or opaque. */
function opticFilter(
  mode: GlassMode,
  active: boolean,
  profile: GlassProfile,
  filterId: string | null
): string {
  if (!active || mode === 'solid') return 'none';
  if (mode === 'frosted') return 'var(--sr-glass-frosted-filter)';
  const displacement = filterId ? ` url("#${filterId}")` : '';
  return `blur(${profile.blur}px)${displacement} saturate(${profile.saturate}) brightness(var(--liquid-glass-lift, 1))`;
}

export interface LiquidGlassProps extends React.HTMLAttributes<HTMLElement> {
  /** The element to render, for its landmark role. */
  as?: 'div' | 'nav' | 'section' | 'aside';
  /**
   * `dock`: light tint fading at the top and bottom edges. `sheet`: denser tint, wider bezel.
   * `sidebar`: dense flat tint, frosted only, never refracts. `composer`: the comment
   * composer card, frosted only like `sidebar`, with a lighter tint.
   */
  variant?: LiquidGlassVariant;
  /**
   * False removes the backdrop filter and keeps the tint and rim, for a surface that is
   * closed or hidden. The displacement map stays, so reactivating it costs no rebuild.
   */
  active?: boolean;
  /**
   * A decorative layer under the glass layers, such as a light for the glass to pick up. It
   * paints first, inside the surface's shape, so the optic filters it and the tint covers it.
   */
  underlay?: React.ReactNode;
}

/**
 * A Liquid Glass surface. Position and size it with `className`; set the corner radius there
 * too, because the refraction follows the computed radius. Content renders above the glass
 * layers; scroll inside a child rather than on the surface itself.
 */
const LiquidGlass = React.forwardRef<HTMLElement, LiquidGlassProps>(
  (
    {
      as: Component = 'div',
      variant = 'dock',
      active = true,
      underlay,
      className,
      children,
      ...props
    },
    ref
  ) => {
    const surfaceRef = React.useRef<HTMLElement>(null);
    const filterRef = React.useRef<SVGFilterElement>(null);
    const imageRef = React.useRef<SVGFEImageElement>(null);
    const edgeRef = React.useRef<HTMLDivElement>(null);
    React.useImperativeHandle(ref, () => surfaceRef.current as HTMLElement, []);

    const [detectedSupport] = React.useState(detectGlassSupport);
    const detected =
      FROSTED_ONLY.has(variant) && detectedSupport === 'svg' ? 'blur' : detectedSupport;
    const reducedTransparency = useMediaQuery('(prefers-reduced-transparency: reduce)');
    const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
    const profile = GLASS_PROFILES[variant];
    const filterId = `liquid-glass-${React.useId().replace(/[^\w-]/g, '')}`;

    const meniscus = resolveGlassMode(detected, reducedTransparency) === 'meniscus';
    const map = useDisplacementMap(meniscus, profile, {
      surface: surfaceRef,
      filter: filterRef,
      image: imageRef,
    });
    // Without a 2D canvas there is no texture to refract through: frost instead.
    const support = detected === 'svg' && map === 'failed' ? 'blur' : detected;
    const mode = resolveGlassMode(support, reducedTransparency);
    useGlint(!reducedMotion, surfaceRef, edgeRef);

    const filter = opticFilter(mode, active, profile, map === 'ready' ? filterId : null);
    return (
      <Component
        // The element union has no common ref type; every member is an HTMLElement.
        ref={surfaceRef as React.Ref<never>}
        data-glass={mode}
        data-variant={variant}
        data-active={active ? 'true' : 'false'}
        className={cn('liquid-glass relative', className)}
        {...props}
      >
        {mode === 'meniscus' && (
          <svg className='liquid-glass-defs' aria-hidden='true' focusable='false'>
            <filter
              ref={filterRef}
              id={filterId}
              colorInterpolationFilters='sRGB'
              filterUnits='userSpaceOnUse'
              x='0'
              y='0'
            >
              <feImage ref={imageRef} result='texture' preserveAspectRatio='none' />
              <feDisplacementMap
                in='SourceGraphic'
                in2='texture'
                scale={displacementScale(profile).toFixed(2)}
                xChannelSelector='R'
                yChannelSelector='G'
              />
            </filter>
          </svg>
        )}
        {underlay}
        <div
          className='liquid-glass-optic'
          aria-hidden='true'
          style={{ '--liquid-glass-filter': filter } as React.CSSProperties}
        />
        <div className='liquid-glass-tint' aria-hidden='true' />
        <div ref={edgeRef} className='liquid-glass-edge' aria-hidden='true' />
        {children}
      </Component>
    );
  }
);
LiquidGlass.displayName = 'LiquidGlass';

export { LiquidGlass };
