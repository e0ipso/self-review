---
id: 5
group: "liquid-glass"
dependencies: [4]
status: "completed"
created: 2026-12-16
skills:
  - react
  - css
complexity_score: 7
complexity_notes: "GPU/compositor tuning with feature detection and two fallbacks."
execution_profile: "complex-architecture"
---
# Build the Clear Meniscus LiquidGlass primitive

## Objective
Create `packages/react/src/components/ui/liquid-glass.tsx`: the reusable Clear Meniscus glass surface with Chromium SVG displacement, Pure CSS fallback, and reduced-transparency/motion handling.

## Skills Required
React; CSS compositing and SVG filters.

## Acceptance Criteria
- [ ] Pipeline: `backdrop-filter: blur()` then one SVG filter with exactly two primitives (`feImage` + `feDisplacementMap`) fed by a 0.5x canvas SDF rounded-rect normal map rebuilt only on `ResizeObserver` size changes.
- [ ] Layers `.optic`, `.tint` (linear-gradient, no mask), `.edge` (0.85px corner-weighted rim) are isolated (`contain: strict; transform: translateZ(0)`). Pointer glint updates `--glint` via rAF only on hover.
- [ ] Feature detection picks the SVG path only where SVG backdrop-filter is supported; elsewhere `backdrop-filter: blur(22px) saturate(190%)` with the same rim.
- [ ] `prefers-reduced-transparency: reduce` gives an opaque token surface; `prefers-reduced-motion: reduce` disables glint and spring transitions.
- [ ] Props allow `active={false}` to drop the backdrop filter entirely (used by the closed sheet).
- [ ] Unit tests cover fallback selection and the disabled state: `npx vitest run --config vitest.config.renderer.ts packages/react/src/components/ui/liquid-glass` exits 0. Lint and `npm run typecheck:packages` pass.

## Technical Requirements
Browser-safe only; no Node APIs. Colors only from task 4 tokens. Unique filter IDs per instance (`useId`).

## Input Dependencies
Task 4 tokens.

## Output Artifacts
`<LiquidGlass>` used by task 9.

## Implementation Notes
<details>
- Port from `.ai/strikethroo/plans/65--liquid-glass-review-guide/assets/prototype.html`: find the Clear Meniscus filter, SDF canvas, and rim CSS and translate to a component. Do not port the older multi-primitive versions.
- Feature detection: `CSS.supports('backdrop-filter', 'url(#x)')` is not reliable; use a UA-independent probe if possible, else Chromium detection via `CSS.supports` + `navigator.userAgentData` presence. Keep it in one small function with a test.
- Canvas: generate the normal map at half size, export as data URL for `feImage href`. jsdom has no canvas; guard so tests use the fallback path.
- Tests: fallback selection, reduced transparency, inactive state. No snapshot of SVG markup.
</details>
