/**
 * Per-group accent tokens for the guided walkthrough.
 *
 * Every stop of the walkthrough gets its own color: the same hue appears on
 * the stop's sidebar segment and marker, its overview and chapter markers,
 * and the dot beside each of its file descriptions, so membership reads at a
 * glance anywhere in the review. Color is always redundant with the stop
 * number and name, never the sole encoding.
 *
 * Six hues, the `guide-1` … `guide-6` tokens in styles.css, each with a
 * light and a dark value. Guides with more than six explicit groups cycle
 * the palette. The "Everything else" group of files the guide did not place
 * is neutral gray. A filled station draws its number in `guide-foreground`.
 *
 * All values are complete literal Tailwind class strings (never composed
 * at runtime) so the Tailwind build can see them.
 */
export interface GuideAccent {
  /** Accent-tinted text. */
  text: string;
  /** Station ring (ring utilities — border-color is reset app-wide). */
  ring: string;
  /** Filled station background. */
  dot: string;
  /** Sidebar route segment fill (decorative). */
  segment: string;
  /** Halo around the station of the chapter on stage (decorative). */
  halo: string;
}

const ACCENTS: GuideAccent[] = [
  {
    text: 'text-guide-1',
    ring: 'ring-guide-1',
    dot: 'bg-guide-1',
    segment: 'bg-guide-1/35',
    halo: 'outline-4 outline-offset-2 outline-guide-1/25',
  },
  {
    text: 'text-guide-2',
    ring: 'ring-guide-2',
    dot: 'bg-guide-2',
    segment: 'bg-guide-2/35',
    halo: 'outline-4 outline-offset-2 outline-guide-2/25',
  },
  {
    text: 'text-guide-3',
    ring: 'ring-guide-3',
    dot: 'bg-guide-3',
    segment: 'bg-guide-3/35',
    halo: 'outline-4 outline-offset-2 outline-guide-3/25',
  },
  {
    text: 'text-guide-4',
    ring: 'ring-guide-4',
    dot: 'bg-guide-4',
    segment: 'bg-guide-4/35',
    halo: 'outline-4 outline-offset-2 outline-guide-4/25',
  },
  {
    text: 'text-guide-5',
    ring: 'ring-guide-5',
    dot: 'bg-guide-5',
    segment: 'bg-guide-5/35',
    halo: 'outline-4 outline-offset-2 outline-guide-5/25',
  },
  {
    text: 'text-guide-6',
    ring: 'ring-guide-6',
    dot: 'bg-guide-6',
    segment: 'bg-guide-6/35',
    halo: 'outline-4 outline-offset-2 outline-guide-6/25',
  },
];

const IMPLICIT_ACCENT: GuideAccent = {
  text: 'text-muted-foreground',
  ring: 'ring-muted-foreground/40',
  dot: 'bg-muted-foreground/60',
  segment: 'bg-muted-foreground/25',
  halo: 'outline-4 outline-offset-2 outline-muted-foreground/20',
};

/** Accent for the group at payload `index`, so a stop keeps its color when others hide. */
export function getGuideAccent(index: number, implicit = false): GuideAccent {
  if (implicit) return IMPLICIT_ACCENT;
  return ACCENTS[index % ACCENTS.length];
}

/**
 * The color of the group at payload `index` as a CSS variable reference, for an inline style
 * that cannot take a class, such as the ambient light behind the sidebar pane.
 */
export function getGuideAccentColor(index: number): string {
  return `var(--sr-guide-${(index % ACCENTS.length) + 1})`;
}
