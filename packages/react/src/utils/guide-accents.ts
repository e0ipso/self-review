/**
 * Per-group accent tokens for the guided walkthrough.
 *
 * Each chapter of the walkthrough is a leg of the route, and like a metro
 * network map every leg gets its own line color: the same hue appears on
 * the group's sidebar segment and station, its leg and station on the
 * overview route map, its chapter station and strip dot, its HUD dot, and
 * the waypoint dot on each of its files — so membership reads at a glance
 * anywhere in the review. Color is always redundant with the stop number,
 * never the sole encoding.
 *
 * Six hues, the `guide-1` … `guide-6` tokens in styles.css, each with a
 * light and a dark value. Guides with more than six explicit groups cycle
 * the palette. The implicit "Everything else" group is deliberately
 * neutral: an appendix, not a line on the map. A filled station draws its
 * glyph in `guide-foreground`.
 *
 * All values are complete literal Tailwind class strings (never composed
 * at runtime) so the Tailwind build can see them.
 */
export interface GuideAccent {
  /** Accent-tinted text. */
  text: string;
  /** Station ring (ring utilities — border-color is reset app-wide). */
  ring: string;
  /** Solid dot / filled station background. */
  dot: string;
  /** Half-strength dot (visited stops in strips). */
  dotSoft: string;
  /** Quarter-strength dot (upcoming stops in strips). */
  dotFaint: string;
  /** Sidebar route segment fill. */
  segment: string;
  /** SVG stroke for the station outline. */
  stroke: string;
  /** SVG stroke for the route leg arriving at this station. */
  strokeSoft: string;
  /** SVG station fill when the group is fully reviewed. */
  fill: string;
  /** SVG station number fill. */
  fillText: string;
}

const ACCENTS: GuideAccent[] = [
  {
    text: 'text-guide-1',
    ring: 'ring-guide-1',
    dot: 'bg-guide-1',
    dotSoft: 'bg-guide-1/50',
    dotFaint: 'bg-guide-1/25',
    segment: 'bg-guide-1/35',
    stroke: 'stroke-guide-1',
    strokeSoft: 'stroke-guide-1/45',
    fill: 'fill-guide-1',
    fillText: 'fill-guide-1',
  },
  {
    text: 'text-guide-2',
    ring: 'ring-guide-2',
    dot: 'bg-guide-2',
    dotSoft: 'bg-guide-2/50',
    dotFaint: 'bg-guide-2/25',
    segment: 'bg-guide-2/35',
    stroke: 'stroke-guide-2',
    strokeSoft: 'stroke-guide-2/45',
    fill: 'fill-guide-2',
    fillText: 'fill-guide-2',
  },
  {
    text: 'text-guide-3',
    ring: 'ring-guide-3',
    dot: 'bg-guide-3',
    dotSoft: 'bg-guide-3/50',
    dotFaint: 'bg-guide-3/25',
    segment: 'bg-guide-3/35',
    stroke: 'stroke-guide-3',
    strokeSoft: 'stroke-guide-3/45',
    fill: 'fill-guide-3',
    fillText: 'fill-guide-3',
  },
  {
    text: 'text-guide-4',
    ring: 'ring-guide-4',
    dot: 'bg-guide-4',
    dotSoft: 'bg-guide-4/50',
    dotFaint: 'bg-guide-4/25',
    segment: 'bg-guide-4/35',
    stroke: 'stroke-guide-4',
    strokeSoft: 'stroke-guide-4/45',
    fill: 'fill-guide-4',
    fillText: 'fill-guide-4',
  },
  {
    text: 'text-guide-5',
    ring: 'ring-guide-5',
    dot: 'bg-guide-5',
    dotSoft: 'bg-guide-5/50',
    dotFaint: 'bg-guide-5/25',
    segment: 'bg-guide-5/35',
    stroke: 'stroke-guide-5',
    strokeSoft: 'stroke-guide-5/45',
    fill: 'fill-guide-5',
    fillText: 'fill-guide-5',
  },
  {
    text: 'text-guide-6',
    ring: 'ring-guide-6',
    dot: 'bg-guide-6',
    dotSoft: 'bg-guide-6/50',
    dotFaint: 'bg-guide-6/25',
    segment: 'bg-guide-6/35',
    stroke: 'stroke-guide-6',
    strokeSoft: 'stroke-guide-6/45',
    fill: 'fill-guide-6',
    fillText: 'fill-guide-6',
  },
];

const IMPLICIT_ACCENT: GuideAccent = {
  text: 'text-muted-foreground',
  ring: 'ring-muted-foreground/40',
  dot: 'bg-muted-foreground/60',
  dotSoft: 'bg-muted-foreground/40',
  dotFaint: 'bg-muted-foreground/25',
  segment: 'bg-muted-foreground/25',
  stroke: 'stroke-muted-foreground/60',
  strokeSoft: 'stroke-muted-foreground/50',
  fill: 'fill-muted-foreground/60',
  fillText: 'fill-muted-foreground',
};

/** Accent for the group at `index` in display order. */
export function getGuideAccent(index: number, implicit = false): GuideAccent {
  if (implicit) return IMPLICIT_ACCENT;
  return ACCENTS[index % ACCENTS.length];
}
