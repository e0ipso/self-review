---
id: 1
group: "glass-foundations"
dependencies: []
status: "completed"
created: 2026-12-17
skills:
  - css-design-tokens
  - react
complexity_score: 6
complexity_notes: "Two skills (CSS tokens and a React primitive) and several contrast edge cases. Kept as one task because the tokens, the overlay utility and the composer variant share one token contract and one set of contrast pairs; splitting would edit the same contract twice."
execution_profile: "complex-architecture"
---
# Glass foundations: overlay material, idiom tokens and the composer variant

## Objective
Add the shared materials that every later task consumes: a regular-glass overlay utility, the capsule-control and tinted-chip tokens, and a frosted-only `composer` variant of `LiquidGlass`, all with light/dark values, fallbacks and AA contrast pairs.

## Skills Required
CSS design tokens (Tailwind v4 `@theme`, `@utility`, `backdrop-filter`, fallbacks) and React (the `LiquidGlass` primitive).

## Acceptance Criteria
- [ ] `packages/react/src/styles.css` defines a `glass-overlay` utility (regular glass: frosted backdrop filter, dense overlay tint, 0.6 px `glass-rim` ring, inset specular highlight, `shadow-glass`), with an opaque `glass-solid` + hairline fallback under `prefers-reduced-transparency: reduce` and when `backdrop-filter` is unsupported.
- [ ] New tokens with light and dark values, mapped in `@theme inline` and listed in the token contract comment: the overlay tint, a capsule control fill plus hover and pressed fills, and a chip alpha (or chip utility) for tinted category and change-type chips.
- [ ] `LiquidGlass` accepts `variant='composer'`. It is frosted only (in the frosted-only set), builds no displacement map, and renders `data-glass='frosted'` where `backdrop-filter` works and `solid` under reduced transparency. CSS for `[data-variant='composer']` gives it a tint, the rim and a quieter glass shadow.
- [ ] `packages/react/src/styles.tokens.test.ts` has AA pairs (4.5:1 text) for: `glass-label` and `glass-label-secondary` on the overlay tint composited over the worst diff surfaces (both themes) and over `glass-solid`; page `label`/`label-secondary` on the composer tint over the slot surface and on `glass-solid`; label text on the capsule fills; each category color's text on its tinted chip.
- [ ] `packages/react/src/components/ui/liquid-glass.test.tsx` covers the composer variant's mode resolution (svg support → frosted; reduced transparency → solid; no backdrop-filter → solid).
- [ ] `npx vitest run --config vitest.config.renderer.ts packages/react/src/styles.tokens.test.ts packages/react/src/styles.usage.test.ts packages/react/src/components/ui/liquid-glass.test.tsx` exits 0. (If the react package uses its own vitest config, run `npm run test:unit --workspace @self-review/react` or the config those test files are actually run with; find it in `package.json`.)
- [ ] `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Tokens only: no raw palette classes, hex in classes or `dark:` pairs (`styles.usage.test.ts` has no allowlist).
- Follow the existing glass rules in `packages/react/AGENTS.md` (Design tokens and platform section) and the sidebar variant added by plan 66.
- No refraction on any new surface.

## Input Dependencies
None. The branch already contains plans 65 and 66 (glass dock, sheet, sidebar).

## Output Artifacts
- `glass-overlay` utility and the new tokens in `styles.css`.
- `LiquidGlass` `composer` variant.
- Contrast pairs in `styles.tokens.test.ts`.
Later tasks only consume these; they must not redefine them.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Read `packages/react/AGENTS.md` (Design tokens section), then `packages/react/src/styles.css` top comment (token contract), the `--sr-glass-*` token blocks for light (`.self-review`) and dark (`.self-review.dark`), the `.liquid-glass*` rules (around the sidebar variant) and the `material-toolbar`/`material-header` utilities. Mirror their fallback structure (`@supports not (backdrop-filter: ...)`, `@media (prefers-reduced-transparency: reduce)`).
2. Overlay tint: start from `--sr-glass-tint-dense` / `--sr-glass-frosted` values and pick a density so that `glass-label-secondary` keeps 4.5:1 when the tint is composited over the brightest and the most saturated diff surfaces (`diff-add`, `diff-del`, `content`, `window`, code-block) in light and dark. Use the same compositing helpers the existing glass pairs in `styles.tokens.test.ts` use; read how the sheet/dock pairs are computed and reuse that code.
3. `glass-overlay` utility: background = overlay tint; `backdrop-filter: var(--sr-glass-frosted-filter)` (and `-webkit-` prefix if the other utilities use it); `box-shadow: 0 0 0 0.6px var(--sr-glass-rim), inset 0 0.75px 0.5px var(--sr-glass-specular), inset 0 0 0 0.5px var(--sr-glass-bounce), var(--sr-shadow-glass)` (match the `.glass-lens`/edge look); `color: var(--sr-glass-label)`. Fallbacks: opaque `--sr-glass-solid`, a 1 px `--sr-separator` hairline, no backdrop filter.
4. Capsule control fill: a translucent neutral (e.g. based on `color-mix` of `glass-label` at a low percentage, like the existing 7 % hover at line ~1007 in styles.css) with hover and pressed steps. Map them so Tailwind classes like `bg-glass-control`, `hover:bg-glass-control-hover` work. Name them consistently with the existing `glass-*` names.
5. Chips: category colors live in the comment category config (search `CategorySelector.tsx`/`category` utilities for how colors are applied). Provide a reusable way (utility or alpha token) to paint a chip as its color at ~10–14 % with text in the full color, and check AA for the text in the token test. The sidebar already paints change-type badges as status color at 10 % (see plan 66 notes in AGENTS.md); reuse that approach and its alpha if possible.
6. `LiquidGlass`: add `'composer'` to `LiquidGlassVariant`, to `GLASS_PROFILES` (unused bezel/depth like sidebar) and to the frosted-only set. Update the doc comment. Add CSS `.self-review .liquid-glass[data-variant='composer']` rules modelled on the sidebar variant (tint, rim ring, quieter shadow; solid fallback with hairline).
7. TDD per the PRE_TASK_EXECUTION hook: add the failing token pairs / variant tests first, then the CSS.
8. Do not commit; the orchestrator commits per phase. Format changed files with `npx prettier --write <files>`.
</details>
