---
id: 1
group: "glass-material"
dependencies: []
status: "completed"
created: 2026-12-17
skills:
  - react-components
  - css-design-tokens
complexity_score: 5
---
# Sidebar glass material: `sidebar` variant, tokens and utilities

## Objective
Add the regular (non-refracting) Liquid Glass material for the sidebar pane: a `sidebar` variant of `LiquidGlass`, the `--sr-glass-sidebar` and `--sr-sidebar-ambient` tokens, `--radius-3xl`, and a `scroll-edge-soft` utility, all with light and dark values and reduced-transparency fallbacks, checked by unit tests.

## Skills Required
React (the `LiquidGlass` primitive) and CSS design tokens in Tailwind v4 (`styles.css`).

## Acceptance Criteria
- [x] `LiquidGlassVariant` includes `'sidebar'`. With `variant='sidebar'`, the surface renders `data-glass='frosted'` when the detected support is `svg` or `blur`, `data-glass='solid'` under `prefers-reduced-transparency: reduce` or without `backdrop-filter`, and never renders the `<svg class="liquid-glass-defs">` filter or builds a displacement map.
- [x] `styles.css` defines `--sr-glass-sidebar` and `--sr-sidebar-ambient` in light and dark, exposed to Tailwind as `bg-glass-sidebar` (and the ambient alpha as a custom property), plus `--radius-3xl: 16px`, all listed in the token contract comment at the top of the file.
- [x] `[data-variant='sidebar']` CSS: a flat `glass-sidebar` tint layer, the frosted backdrop filter (`--sr-glass-frosted-filter`), the rim, the outer `glass-rim` ring and a quieter glass shadow than the dock; `[data-glass='solid']` uses `glass-solid` with a hairline ring.
- [x] A `scroll-edge-soft` utility masks the top and bottom 12 px of a scroller with a linear-gradient fade, and has no mask under `prefers-reduced-transparency: reduce`.
- [x] `styles.tokens.test.ts` has AA pairs for `label`, `label-secondary`, `label-tertiary` (where the file's rules require AA for it), `success`, `danger` and the six `guide-*` accents over the composited sidebar pane (tint over `window` plus the strongest ambient light) and over `glass-solid`, in both themes; it passes.
- [x] `packages/react/AGENTS.md` documents `glass-sidebar`, the `sidebar` variant, the page-text-token exception for the sidebar pane, `rounded-3xl` and `scroll-edge-soft`.
- [x] Verification: `npx vitest run --config vitest.config.renderer.ts packages/react/src/components/ui/liquid-glass.test.tsx packages/react/src/styles.tokens.test.ts packages/react/src/styles.usage.test.ts` exits 0, and `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- `packages/react/src/components/ui/liquid-glass.tsx`: `GLASS_PROFILES`, `resolveGlassMode`, `useDisplacementMap`.
- `packages/react/src/styles.css`: token blocks for `.self-review` (light) and `.self-review.dark`, the `@theme inline` mapping, the `.liquid-glass*` rules.
- `packages/react/src/styles.tokens.test.ts`: the existing contrast helpers and glass pairs.

## Input Dependencies
None.

## Output Artifacts
- `LiquidGlass` with `variant='sidebar'`.
- Tailwind classes `bg-glass-sidebar`, `rounded-3xl`, `scroll-edge-soft`, and the `--sr-sidebar-ambient` property, for tasks 3 and 4.

## Implementation Notes
<details>
<summary>Details</summary>

Work in `/home/e0ipso/.t3/worktrees/self-review/liquid-glass-sidebar`. Read `packages/react/AGENTS.md` (Design tokens) and the plan `.ai/strikethroo/plans/66--liquid-glass-sidebar/plan-66--liquid-glass-sidebar.md` first. Do not commit; the orchestrator commits per phase. Format only changed files with `npx prettier --write <files>`.

1. TDD: in `liquid-glass.test.tsx`, add tests first: `variant='sidebar'` with SVG support resolves to `frosted` and renders no `.liquid-glass-defs`; with reduced transparency it is `solid`. Mock `matchMedia` and `CSS.supports` the way the existing tests do.
2. Implementation idea: add `sidebar` to `GLASS_PROFILES` (bezel/depth unused; blur/saturate can mirror the frosted filter). Compute a capped support: `const support = variant === 'sidebar' && detected === 'svg' ? 'blur' : detected;` before `resolveGlassMode`, so `meniscus` is never chosen and `useDisplacementMap` receives `enabled=false`. Keep `useGlint`.
3. Tokens: pick values so the pane reads as a dense frosted `sidebar` surface. Suggested start: light `--sr-glass-sidebar: rgb(240 240 242 / 0.84)` (the `--sr-sidebar` color `#f0f0f2`), dark `rgb(38 38 40 / 0.84)` (`#262628`). `--sr-sidebar-ambient`: light `0.16`, dark `0.22`. Tune with the contrast test, not by eye alone.
4. CSS: follow the existing `[data-variant='sheet']` rules for the tint layer, and the existing `[data-glass='frosted']` / `[data-glass='solid']` rules for the optic. Add `[data-variant='sidebar']` overrides only where the sidebar differs (tint color, shadow strength). Use tokens only; `styles.usage.test.ts` rejects raw colors in class strings.
5. Contrast test: composite the tint over `window` and over the ambient light. Model the ambient light as the guide accent at `--sr-sidebar-ambient` alpha over `window`; test the worst accent. Follow the existing helper style in `styles.tokens.test.ts`.
6. `scroll-edge-soft`: `mask-image: linear-gradient(to bottom, transparent, #000 12px, #000 calc(100% - 12px), transparent)` (with `-webkit-` prefix), and `mask-image: none` inside `@media (prefers-reduced-transparency: reduce)`. Define it as a Tailwind v4 `@utility`, like the existing `material` utilities.
</details>
