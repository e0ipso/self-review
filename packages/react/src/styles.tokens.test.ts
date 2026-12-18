import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATEGORIES } from './config-defaults';

// Axe checks contrast only on surfaces the webapp e2e scenario renders. This
// test checks every documented text/background pair of the token sheet, in
// both themes, including desktop-only surfaces such as dialog buttons.

const css = readFileSync(resolve(__dirname, 'styles.css'), 'utf8');

/** The declarations of a top-level rule or `@utility`, nested blocks included. */
function ruleBody(selector: string): string {
  const start = css.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`No ${selector} rule`);
  return css.slice(start, css.indexOf('\n}', start));
}

function tokenBlock(selector: string): Record<string, string> {
  const tokens: Record<string, string> = {};
  for (const [, name, value] of ruleBody(selector).matchAll(/--sr-([a-z0-9-]+):\s*([^;]+);/g)) {
    tokens[name] = value.trim();
  }
  return tokens;
}

const light = tokenBlock('.self-review');
const themes = { light, dark: { ...light, ...tokenBlock('.self-review.dark') } };

type Rgb = [number, number, number];

function hex(value: string | undefined, name: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(value ?? '');
  if (!match) throw new Error(`${name} must be an opaque #rrggbb color, got ${value}`);
  return [0, 2, 4].map(offset => parseInt(match[1].slice(offset, offset + 2), 16)) as Rgb;
}

function rgb(token: string, palette: Record<string, string>): Rgb {
  return hex(palette[token], `--sr-${token}`);
}

function mix(top: Rgb, bottom: Rgb, alpha: number): Rgb {
  return top.map((channel, index) => channel * alpha + bottom[index] * (1 - alpha)) as Rgb;
}

function luminance(color: Rgb): number {
  const [r, g, b] = color.map(channel => {
    const value = channel / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const surfaces = ['window', 'content', 'sidebar', 'popover'];
// Stop numerals sit on every surface; a completed station fills with the line.
const guideLines = ['guide-1', 'guide-2', 'guide-3', 'guide-4', 'guide-5', 'guide-6'];
const textTokens = [
  'label',
  'label-secondary',
  'link',
  'danger',
  'success',
  'warning',
  'info',
  'status-added',
  'status-modified',
  'status-deleted',
  'status-renamed',
  'status-copied',
  ...guideLines,
];
const filled: Array<[string, string]> = [
  ['tint-foreground', 'tint'],
  ['tint-foreground', 'tint-active'],
  ['selection-foreground', 'selection'],
  ['danger-foreground', 'danger'],
  ['label', 'selection-unfocused'],
  ['label', 'control'],
  ['label-secondary', 'control'],
  ['danger', 'control'],
  ['label-secondary', 'control-hover'],
  ['danger', 'control-hover'],
  ['label', 'control-active'],
  ['label', 'control-selected'],
  ['label', 'code-block'],
  // Inline guide notes: prose, the check prompt and inline links.
  ['label', 'guide-note'],
  ['label-secondary', 'guide-note'],
  ['link', 'guide-note'],
  // Glass under reduced transparency is an opaque surface.
  ['glass-label', 'glass-solid'],
  ['glass-label-secondary', 'glass-solid'],
  ['glass-link', 'glass-solid'],
  ...guideLines.map((line): [string, string] => ['guide-foreground', line]),
];
const diffRows = [
  'diff-add',
  'diff-add-strong',
  'diff-add-gutter',
  'diff-del',
  'diff-del-strong',
  'diff-del-gutter',
  'diff-hunk',
];
const statuses = textTokens.filter(token => token.startsWith('status-'));
// Surfaces that scroll beneath the toolbar and the stuck file headers.
const diffBackdrops = [
  'content',
  'window',
  'code-block',
  'control',
  'control-hover',
  'control-active',
  'control-selected',
  'selection-unfocused',
  ...diffRows,
];
// A rendered image preview can put any color beneath the window chrome. Blur and saturation
// leave a wide black or white area unchanged, so these are the extremes.
const imageBackdrops: Array<[string, Rgb]> = [
  ['a black image', [0, 0, 0]],
  ['a white image', [255, 255, 255]],
];

// Glass text: primary, secondary and links on the dock and sheet.
const glassTexts = ['glass-label', 'glass-label-secondary', 'glass-link'];

function rgba(value: string | undefined): [Rgb, number] {
  const match = /^rgb\((\d+) (\d+) (\d+) \/ (\d*\.?\d+)\)$/.exec(value ?? '');
  if (!match) throw new Error(`Expected rgb(r g b / a), got ${value}`);
  return [[Number(match[1]), Number(match[2]), Number(match[3])], Number(match[4])];
}

function percentage(value: string | undefined): number {
  const match = /^(\d+(?:\.\d+)?)%$/.exec(value ?? '');
  if (!match) throw new Error(`Expected a percentage, got ${value}`);
  return Number(match[1]) / 100;
}

function saturation(filter: string | undefined): number {
  const match = /saturate\((\d+(?:\.\d+)?)\)/.exec(filter ?? '');
  return match ? Number(match[1]) : 1;
}

// The Filter Effects saturate matrix, applied to sRGB channels and clamped.
function saturate([r, g, b]: Rgb, s: number): Rgb {
  const rows = [
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
  ];
  return rows.map(([kr, kg, kb]) => Math.min(255, Math.max(0, kr * r + kg * g + kb * b))) as Rgb;
}

describe.each(Object.entries(themes))('%s theme tokens', (_theme, palette) => {
  it.each(surfaces.flatMap(surface => textTokens.map(text => [text, surface])))(
    '%s text is AA on %s',
    (text, surface) => {
      expect(contrast(rgb(text, palette), rgb(surface, palette))).toBeGreaterThanOrEqual(4.5);
    }
  );

  it.each(filled)('%s is AA on %s', (text, fill) => {
    expect(contrast(rgb(text, palette), rgb(fill, palette))).toBeGreaterThanOrEqual(4.5);
  });

  // Code sits on every row; line numbers (secondary) sit on the plain rows and gutters.
  it.each([
    ...diffRows.map(row => ['label', row]),
    ...diffRows.filter(row => !row.endsWith('-strong')).map(row => ['label-secondary', row]),
  ])('%s text is AA on %s', (text, row) => {
    expect(contrast(rgb(text, palette), rgb(row, palette))).toBeGreaterThanOrEqual(4.5);
  });

  // Change-type badges: status text on a 12% wash of itself (`bg-status-*/12`),
  // over the content area and over the window-tinted file headers.
  it.each(statuses.flatMap(status => ['content', 'window'].map(surface => [status, surface])))(
    '%s badge text is AA on its own tint over %s',
    (status, surface) => {
      const text = rgb(status, palette);
      const wash = mix(text, rgb(surface, palette), 0.12);
      expect(contrast(text, wash)).toBeGreaterThanOrEqual(4.5);
    }
  );

  const diffSurfaces = diffBackdrops.map((backdrop): [string, Rgb] => [
    backdrop,
    rgb(backdrop, palette),
  ]);
  // What scrolls beneath the toolbar and the status strip: the diff and rendered images.
  const underChrome = [...diffSurfaces, ...imageBackdrops];

  // Materials: the toolbar and stuck file headers are a translucent window fill over the blurred
  // diff. Blur averages glyphs into their row, so the surfaces of the diff are what remains
  // beneath; their saturation is boosted first, as `--sr-material-filter` does. Change-type
  // badges keep an opaque window base in the header, covered by the badge pairs above.
  const materials: Array<[string, string[], Array<[string, Rgb]>]> = [
    ['toolbar', ['label', 'label-secondary'], underChrome],
    [
      'header',
      ['label', 'label-secondary', 'status-added', 'status-deleted', 'success'],
      diffSurfaces,
    ],
  ];
  describe.each(materials)('%s material', (role, texts, backdrops) => {
    const share = percentage(palette[`material-${role}-opacity`]);
    const boost = saturation(palette['material-filter']);
    const fills = backdrops.map(([backdrop, color]) => {
      const beneath = saturate(color, boost);
      return [backdrop, mix(rgb('window', palette), beneath, share)] as const;
    });

    const pairs = texts.flatMap(text =>
      fills.map(([backdrop, fill]): [string, string, Rgb] => [text, backdrop, fill])
    );
    it.each(pairs)('%s text is AA over %s', (text, _backdrop, fill) => {
      expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // The frosted glass fallback (dock and sheet where SVG backdrop filters are unsupported): a
  // translucent fill over the blurred, saturated diff, computed the same way as the materials.
  describe('frosted glass fallback', () => {
    const share = percentage(palette['glass-frosted-opacity']);
    const boost = saturation(palette['glass-frosted-filter']);
    const pairs = glassTexts.flatMap(text =>
      diffBackdrops.map((backdrop): [string, string, Rgb] => {
        const beneath = saturate(rgb(backdrop, palette), boost);
        return [text, backdrop, mix(rgb('glass-frosted', palette), beneath, share)];
      })
    );
    it.each(pairs)('%s text is AA over %s', (text, _backdrop, fill) => {
      expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // The live sheet: the dense glass tint over the diff, dimmed by the dock scrim (half of
  // `--sr-scrim`) and saturated like the frosted fallback. Text must stay AA whatever scrolls
  // beneath, so it uses the glass text tokens, not the page's secondary and link colors.
  describe('live glass sheet', () => {
    const boost = saturation(palette['glass-frosted-filter']);
    const [tint, tintAlpha] = rgba(palette['glass-tint-dense']);
    const [scrim, scrimAlpha] = rgba(palette['scrim']);
    const pairs = glassTexts.flatMap(text =>
      diffBackdrops.map((backdrop): [string, string, Rgb] => {
        const dimmed = mix(scrim, rgb(backdrop, palette), scrimAlpha / 2);
        return [text, backdrop, mix(tint, saturate(dimmed, boost), tintAlpha)];
      })
    );
    it.each(pairs)('%s text is AA over %s', (text, _backdrop, fill) => {
      expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // The sidebar pane floats over the window, not over code, so its text keeps the page tokens.
  // Behind it, the ambient chapter light is a guide accent (Flat mode: `tint`) at
  // `--sr-sidebar-ambient` alpha over the window. The frosted pane is the sidebar tint over that
  // light, saturated by the frosted filter; under reduced transparency it is opaque
  // `glass-solid`. Every ambient color is tested, so the worst one decides.
  describe('sidebar pane', () => {
    const boost = saturation(palette['glass-frosted-filter']);
    const [tint, tintAlpha] = rgba(palette['glass-sidebar']);
    const ambientAlpha = Number(palette['sidebar-ambient']);
    const ambients = ['tint', ...guideLines];
    const fills: Array<[string, Rgb]> = [
      ...ambients.map((ambient): [string, Rgb] => {
        const light = mix(rgb(ambient, palette), rgb('window', palette), ambientAlpha);
        return [`the ${ambient} light`, mix(tint, saturate(light, boost), tintAlpha)];
      }),
      ['glass-solid', rgb('glass-solid', palette)],
    ];
    const pane = (texts: string[]) =>
      texts.flatMap(text => fills.map(([over, fill]): [string, string, Rgb] => [text, over, fill]));

    it('has an ambient light alpha between 0 and 1', () => {
      expect(ambientAlpha).toBeGreaterThan(0);
      expect(ambientAlpha).toBeLessThan(1);
    });

    // The light is strongest at the pane's top edge and fades out over the mask radius. The
    // first text row starts below the title-bar strip and the search field: there the light
    // must not exceed the alpha that the pairs below test.
    it('keeps the ambient light under text within the tested alpha', () => {
      const firstTextOffset = 92;
      const peak = Number(palette['sidebar-ambient-peak']);
      const rule = css.slice(css.indexOf('.self-review .sidebar-ambient {'));
      const radius = Number(/mask-image: radial-gradient\([^)]*? (\d+)px at /.exec(rule)?.[1]);
      expect(radius).toBeGreaterThan(firstTextOffset);
      expect(peak * (1 - firstTextOffset / radius)).toBeLessThanOrEqual(ambientAlpha);
    });

    it.each(pane(['label', 'label-secondary', 'success', 'danger', ...guideLines]))(
      '%s text is AA over %s',
      (text, _over, fill) => {
        expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(4.5);
      }
    );

    it.each(pane(['label-tertiary']))('%s glyphs reach 3:1 over %s', (text, _over, fill) => {
      expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(3);
    });

    // Fills that the list content lays on the pane: the lens of the selected row (all its
    // text takes `label`) and the tinted change-type badges.
    const over = (layer: string, texts: string[]) => {
      const [color, alpha] = rgba(palette[layer]);
      return texts.flatMap(text =>
        fills.map(([under, fill]): [string, string, Rgb] => [text, under, mix(color, fill, alpha)])
      );
    };

    it.each(over('glass-lens', ['label']))(
      '%s text is AA on the selection lens over %s',
      (text, _over, fill) => {
        expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(4.5);
      }
    );

    it.each(pane(statuses))('%s badge text is AA on its 10% tint over %s', (text, _over, fill) => {
      expect(
        contrast(rgb(text, palette), mix(rgb(text, palette), fill, 0.1))
      ).toBeGreaterThanOrEqual(4.5);
    });
  });

  // The overlay material (`glass-overlay`: menus, popovers, tooltips, dialogs and sheets) floats
  // over code, so its text takes the glass tokens; destructive menu items keep `danger`. Its tint
  // lies over the diff, saturated by the frosted filter. Under reduced transparency, or without
  // backdrop filters, it is opaque `glass-solid`. Dialogs and sheets lie over the `scrim` too.
  const frostedBoost = saturation(palette['glass-frosted-filter']);
  const overlayFills = ((): Array<[string, Rgb]> => {
    const [tint, alpha] = rgba(palette['glass-overlay']);
    const [scrim, scrimAlpha] = rgba(palette['scrim']);
    return [
      ...diffBackdrops.map((backdrop): [string, Rgb] => [
        backdrop,
        mix(tint, saturate(rgb(backdrop, palette), frostedBoost), alpha),
      ]),
      ...diffBackdrops.map((backdrop): [string, Rgb] => [
        `${backdrop} under the scrim`,
        mix(tint, saturate(mix(scrim, rgb(backdrop, palette), scrimAlpha), frostedBoost), alpha),
      ]),
      ['glass-solid', rgb('glass-solid', palette)],
    ];
  })();

  describe('glass overlay', () => {
    const pairs = [...glassTexts, 'danger'].flatMap(text =>
      overlayFills.map(([over, fill]): [string, string, Rgb] => [text, over, fill])
    );
    it.each(pairs)('%s text is AA over %s', (text, _over, fill) => {
      expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // The glass strip (`glass-strip`: the status strip and the info bars under the toolbar) is its
  // own tint (`--sr-glass-strip`) over the frosted diff or a rendered image, never under the
  // scrim, or opaque `glass-solid`. Its own text takes the glass tokens; the review progress,
  // save state, diff totals, notice links and tone glyphs it holds keep their page colors, which
  // stay AA there. Its capsule buttons (Change, Undo) and hovered buttons hold `glass-label`.
  describe('glass strip', () => {
    const [tint, alpha] = rgba(palette['glass-strip']);
    const fills: Array<[string, Rgb]> = [
      ...underChrome.map(([backdrop, color]): [string, Rgb] => [
        backdrop,
        mix(tint, saturate(color, frostedBoost), alpha),
      ]),
      ['glass-solid', rgb('glass-solid', palette)],
    ];
    it.each(
      ['glass-control', 'glass-control-hover', 'glass-control-pressed'].flatMap(capsule => {
        const [color, capsuleAlpha] = rgba(palette[capsule]);
        return fills.map(
          ([over, fill]) => [capsule, over, mix(color, fill, capsuleAlpha)] as const
        );
      })
    )('glass-label text is AA on %s over %s', (_capsule, _over, fill) => {
      expect(contrast(rgb('glass-label', palette), fill)).toBeGreaterThanOrEqual(4.5);
    });
    const texts = [
      ...glassTexts,
      'label-secondary',
      'link',
      'success',
      'danger',
      'warning',
      'info',
    ];
    it.each(texts.flatMap(text => fills.map(([over, fill]) => [text, over, fill] as const)))(
      '%s text is AA over %s',
      (text, _over, fill) => {
        expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(4.5);
      }
    );
  });

  // The toolbar strip is transparent over the soft scroll edge (`scroll-edge-toolbar`), which
  // paints the toolbar material over the diff or a rendered image (checked above). Its controls
  // sit in glass capsule groups: the capsule fill as the track, and a hovered or pressed capsule
  // on it. The lens, with a `control-border` boundary, marks the selected segment and a toggled
  // button.
  describe('toolbar glass groups', () => {
    const share = percentage(palette['material-toolbar-opacity']);
    const boost = saturation(palette['material-filter']);
    const over = (layer: string, fill: Rgb): Rgb => {
      const [color, layerAlpha] = rgba(palette[layer]);
      return mix(color, fill, layerAlpha);
    };
    const tracks = underChrome.map(([backdrop, color]): [string, Rgb] => {
      const edge = mix(rgb('window', palette), saturate(color, boost), share);
      return [backdrop, over('glass-control', edge)];
    });

    it.each(tracks)('the lens boundary is 3:1 on a track over %s', (_over, track) => {
      expect(contrast(rgb('control-border', palette), track)).toBeGreaterThanOrEqual(3);
    });

    it.each(
      ['glass-control-hover', 'glass-control-pressed', 'glass-lens'].flatMap(layer =>
        tracks.map(([backdrop, track]) => [layer, backdrop, over(layer, track)] as const)
      )
    )('label text is AA on %s in a group over %s', (_layer, _over, fill) => {
      expect(contrast(rgb('label', palette), fill)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(tracks)('label text is AA on a track over %s', (_over, track) => {
      expect(contrast(rgb('label', palette), track)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // The comment slot: comment threads and the composer lie on `bg-window/60` over the content.
  const commentSlot = mix(rgb('window', palette), rgb('content', palette), 0.6);
  const slots: Array<[string, Rgb]> = [
    ['content', rgb('content', palette)],
    ['window', rgb('window', palette)],
    ['the comment slot', commentSlot],
  ];

  // The composer card (`LiquidGlass variant='composer'`) floats over its slot, not over code, so
  // its text keeps the page tokens. Frosted, its tint lies over the slot; solid, it is
  // `glass-solid`.
  const composerFills = ((): Array<[string, Rgb]> => {
    const [tint, alpha] = rgba(palette['glass-composer']);
    return [
      ...slots.map(([slot, surface]): [string, Rgb] => [
        `the composer over ${slot}`,
        mix(tint, saturate(surface, frostedBoost), alpha),
      ]),
      ['glass-solid', rgb('glass-solid', palette)],
    ];
  })();

  describe('composer card', () => {
    const pairs = ['label', 'label-secondary', 'link'].flatMap(text =>
      composerFills.map(([over, fill]): [string, string, Rgb] => [text, over, fill])
    );
    it.each(pairs)('%s text is AA on %s', (text, _over, fill) => {
      expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // Capsule controls: a translucent fill at rest, hovered and pressed. On the composer and on
  // solid threads their text is the page `label`; on the overlay it is `glass-label`.
  describe('capsule controls', () => {
    const capsules = ['glass-control', 'glass-control-hover', 'glass-control-pressed'];
    const onCapsules = (text: string, fills: Array<[string, Rgb]>) =>
      capsules.flatMap(capsule => {
        const [color, alpha] = rgba(palette[capsule]);
        return fills.map(([over, fill]): [string, string, string, Rgb] => [
          text,
          capsule,
          over,
          mix(color, fill, alpha),
        ]);
      });
    it.each([
      ...onCapsules('label', [...slots, ...composerFills]),
      ...onCapsules('glass-label', overlayFills),
    ])('%s text is AA on %s over %s', (text, _capsule, _over, fill) => {
      expect(contrast(rgb(text, palette), fill)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // The glass segmented control (`ToggleGroup appearance='glass'`): a capsule track on the
  // capsule fill, on the window, in the comment slot and on the composer card (the category
  // selector). The lens marks the selected segment, its label stays `label`, and its
  // `control-border` keeps a 3:1 boundary against the track. A borderless glass field
  // (`Input`/`Textarea` `variant='glass'`) lies on the same fill, and its placeholder identifies
  // it, so the placeholder (`glass-label-secondary`) is AA there.
  describe('glass segmented control and glass field', () => {
    const [capsule, alpha] = rgba(palette['glass-control']);
    const [lens, lensAlpha] = rgba(palette['glass-lens']);
    const tracks = [...slots, ...composerFills].map(([over, fill]): [string, Rgb] => [
      over,
      mix(capsule, fill, alpha),
    ]);
    it.each(tracks)('the selected segment boundary is 3:1 on a track over %s', (_over, track) => {
      expect(contrast(rgb('control-border', palette), track)).toBeGreaterThanOrEqual(3);
    });
    it.each(tracks)('label text is AA on the selected segment lens over %s', (_over, track) => {
      expect(contrast(rgb('label', palette), mix(lens, track, lensAlpha))).toBeGreaterThanOrEqual(
        4.5
      );
    });
    it.each([...slots, ...composerFills])(
      'the glass field placeholder is AA over %s',
      (_over, fill) => {
        expect(
          contrast(rgb('glass-label-secondary', palette), mix(capsule, fill, alpha))
        ).toBeGreaterThanOrEqual(4.5);
      }
    );
  });

  // Diff chrome: the file header (opaque window at rest, the header material while stuck over
  // code) and the hunk band (`diff-hunk`) hold capsule controls with `label` text, and the
  // header's glass segmented control puts the lens on a capsule track.
  describe('capsules in the file header and the hunk band', () => {
    const share = percentage(palette['material-header-opacity']);
    const boost = saturation(palette['material-filter']);
    const chrome: Array<[string, Rgb]> = [
      ['window', rgb('window', palette)],
      ['diff-hunk', rgb('diff-hunk', palette)],
      ...diffBackdrops.map((backdrop): [string, Rgb] => [
        `the stuck header over ${backdrop}`,
        mix(rgb('window', palette), saturate(rgb(backdrop, palette), boost), share),
      ]),
    ];
    const [lens, lensAlpha] = rgba(palette['glass-lens']);
    const [track, trackAlpha] = rgba(palette['glass-control']);
    const pairs = ['glass-control', 'glass-control-hover', 'glass-control-pressed'].flatMap(
      capsule => {
        const [color, alpha] = rgba(palette[capsule]);
        return chrome.map(([over, fill]): [string, string, Rgb] => [
          capsule,
          over,
          mix(color, fill, alpha),
        ]);
      }
    );
    it.each(pairs)('label text is AA on %s over %s', (_capsule, _over, fill) => {
      expect(contrast(rgb('label', palette), fill)).toBeGreaterThanOrEqual(4.5);
    });
    it.each(chrome)('the lens segment is AA and bounded 3:1 over %s', (_over, fill) => {
      const trackFill = mix(track, fill, trackAlpha);
      expect(
        contrast(rgb('label', palette), mix(lens, trackFill, lensAlpha))
      ).toBeGreaterThanOrEqual(4.5);
      expect(contrast(rgb('control-border', palette), trackFill)).toBeGreaterThanOrEqual(3);
    });
  });

  // Tinted chips (`tinted-chip`): the chip color at `--sr-chip-alpha` over the surface, in
  // threads, file headers and solid fallbacks. Change-type chips take the status color for
  // their text. Category colors come from the configuration and are not tokens, so category
  // chips keep `label` text; each default category is checked.
  describe('tinted chips', () => {
    const chipAlpha = percentage(palette['chip-alpha']);
    const surfaces: Array<[string, Rgb]> = [...slots, ['glass-solid', rgb('glass-solid', palette)]];

    it.each(
      statuses.flatMap(status =>
        surfaces.map(([over, surface]): [string, string, Rgb] => [status, over, surface])
      )
    )('%s text is AA on its own chip over %s', (status, _over, surface) => {
      const color = rgb(status, palette);
      expect(contrast(color, mix(color, surface, chipAlpha))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(
      DEFAULT_CATEGORIES.flatMap(({ name, color }) =>
        surfaces.map(([over, surface]): [string, string, Rgb] => [
          name,
          over,
          mix(hex(color, `the ${name} category color`), surface, chipAlpha),
        ])
      )
    )('label text is AA on the %s category chip over %s', (_name, _over, chip) => {
      expect(contrast(rgb('label', palette), chip)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // Tinted buttons (`glass-action`): the glass-action color at its opacity over the frosted
  // backdrop, or the opaque tint as the fallback. The specular and bounce gradients stay clear of
  // the label band, so the label lies on the plain fill. A white image is the lightest backdrop.
  describe('tinted glass buttons', () => {
    const color = rgb('glass-action', palette);
    const share = percentage(palette['glass-action-opacity']);
    const backdrops: Array<[string, Rgb]> = [
      ['white', [255, 255, 255]],
      ...diffSurfaces,
      ...overlayFills,
      ...composerFills,
    ];
    const fills: Array<[string, Rgb]> = [
      ...backdrops.map(([over, backdrop]): [string, Rgb] => [
        `glass over ${over}`,
        mix(color, saturate(backdrop, frostedBoost), share),
      ]),
      ['the solid fallback', rgb('tint', palette)],
    ];
    it.each(fills)('tint-foreground text is AA on %s', (_fill, fill) => {
      expect(contrast(rgb('tint-foreground', palette), fill)).toBeGreaterThanOrEqual(4.5);
    });
  });

  // Inline notes must not read as context lines (`bg-content`) or as comment threads
  // (`bg-window/60` over the content). Distance is Euclidean in sRGB channels.
  it.each([
    ['context lines', rgb('content', palette)],
    ['comment threads', commentSlot],
  ] as const)('the guide note surface is distinct from %s', (_name, surface) => {
    const note = rgb('guide-note', palette);
    const distance = Math.hypot(...note.map((channel, index) => channel - surface[index]));
    expect(distance).toBeGreaterThanOrEqual(8);
  });

  // Tertiary labels are for glyphs and disabled text: the non-text minimum.
  it.each(surfaces)('label-tertiary glyphs reach 3:1 on %s', surface => {
    expect(contrast(rgb('label-tertiary', palette), rgb(surface, palette))).toBeGreaterThanOrEqual(
      3
    );
  });

  it.each([...surfaces, 'control', 'control-hover', 'control-active'])(
    'control borders reach 3:1 against %s',
    surface => {
      expect(
        contrast(rgb('control-border', palette), rgb(surface, palette))
      ).toBeGreaterThanOrEqual(3);
    }
  );

  it.each(surfaces)('accent fills and invalid field borders reach 3:1 against %s', surface => {
    for (const token of ['tint', 'tint-active', 'danger']) {
      expect(contrast(rgb(token, palette), rgb(surface, palette))).toBeGreaterThanOrEqual(3);
    }
  });

  it.each([...surfaces, ...diffBackdrops, 'selection'])(
    'the keyboard focus outline reaches 3:1 on %s',
    surface => {
      expect(contrast(rgb('focus-ring', palette), rgb(surface, palette))).toBeGreaterThanOrEqual(3);
    }
  );
});

/** The first value of a property in a rule body; `color` does not match `background-color`. */
function declaration(body: string, property: string): string | undefined {
  return new RegExp(`\\s${property}:\\s*([^;]+);`).exec(body)?.[1].trim();
}

// Rules that style text inside the Journey sheet and the overlay must use the glass tokens
// checked above. The sidebar pane and the composer card keep the page label, checked over them
// above.
it.each([
  ['.self-review .guide-file-reference', 'glass-link'],
  ['.self-review .guide-overview-prose > p:first-of-type', 'glass-label'],
  [".self-review .liquid-glass[data-variant='sidebar']", 'label'],
  [".self-review .liquid-glass[data-variant='composer']", 'label'],
  ['@utility glass-overlay', 'glass-label'],
])('%s text uses --sr-%s', (selector, token) => {
  expect(declaration(ruleBody(selector), 'color')).toBe(`var(--sr-${token})`);
});

// The pairs above composite these tokens; the rules must paint with them.
it.each([
  ['@utility glass-overlay', 'background-color', 'var(--sr-glass-overlay)'],
  ['@utility glass-overlay', 'backdrop-filter', 'var(--sr-glass-frosted-filter)'],
  [
    ".self-review .liquid-glass[data-variant='composer'][data-glass='frosted'] > .liquid-glass-tint",
    'background',
    'var(--sr-glass-composer)',
  ],
])('%s paints %s with %s', (selector, property, value) => {
  expect(declaration(ruleBody(selector), property)).toBe(value);
});

it.each([
  '@media (prefers-reduced-transparency: reduce)',
  '@supports not (backdrop-filter: blur(1px))',
])('glass-overlay is opaque glass-solid with a hairline under %s', condition => {
  const body = ruleBody('@utility glass-overlay');
  const start = body.indexOf(`${condition} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const fallback = body.slice(start, body.indexOf('}', start));
  expect(declaration(fallback, 'background-color')).toBe('var(--sr-glass-solid)');
  expect(declaration(fallback, 'box-shadow')).toContain('var(--sr-separator)');
});

// The tinted glass pairs composite these tokens. The opaque tint is the default, and the glass
// applies only when the system asks for neither less transparency nor more contrast.
describe('glass-action', () => {
  const body = ruleBody('@utility glass-action');
  const query =
    '@media (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) {';
  const glass = body.slice(body.indexOf(query));

  it('is the opaque tint outside the glass query', () => {
    expect(body.indexOf(query)).toBeGreaterThan(0);
    expect(declaration(body.slice(0, body.indexOf(query)), 'background-color')).toBe(
      'var(--sr-tint)'
    );
  });

  it('paints the glass with --sr-glass-action at --sr-glass-action-opacity', () => {
    const fill = declaration(glass, 'background-color');
    expect(fill).toContain('var(--sr-glass-action) var(--sr-glass-action-opacity)');
    expect(declaration(glass, 'backdrop-filter')).toBe('var(--sr-glass-frosted-filter)');
  });
});

it('tinted-chip mixes its color at --sr-chip-alpha', () => {
  expect(declaration(ruleBody('@utility tinted-chip'), 'background-color')).toContain(
    'var(--sr-chip-alpha)'
  );
});

// The window chrome over the diff paints with the tokens its pairs composite: the toolbar's
// scroll edge with the toolbar material, the glass strip with the strip tint.
it.each([
  ['@utility scroll-edge-toolbar', 'background-color', 'var(--sr-material-toolbar-opacity)'],
  ['@utility scroll-edge-toolbar', 'backdrop-filter', 'var(--sr-material-filter)'],
  ['@utility glass-strip', 'background-color', 'var(--sr-glass-strip)'],
  ['@utility glass-strip', 'backdrop-filter', 'var(--sr-glass-frosted-filter)'],
])('%s paints %s with %s', (selector, property, value) => {
  expect(declaration(ruleBody(selector), property)).toContain(value);
});

describe.each([
  '@media (prefers-reduced-transparency: reduce)',
  '@supports not (backdrop-filter: blur(1px))',
])('window chrome under %s', condition => {
  const fallback = (selector: string) => {
    const body = ruleBody(selector);
    const start = body.indexOf(`${condition} {`);
    expect(start).toBeGreaterThanOrEqual(0);
    return body.slice(start, body.indexOf('}', start));
  };

  it('the toolbar scroll edge is the opaque window, with no fade past the chrome', () => {
    const body = fallback('@utility scroll-edge-toolbar');
    expect(declaration(body, 'background-color')).toBe('var(--sr-window)');
    expect(declaration(body, 'mask-image')).toBe('none');
    expect(declaration(body, 'margin-bottom')).toBe('0');
  });

  it('the glass strip is opaque glass-solid', () => {
    expect(declaration(fallback('@utility glass-strip'), 'background-color')).toBe(
      'var(--sr-glass-solid)'
    );
  });
});
