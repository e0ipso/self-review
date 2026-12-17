---
id: 2
group: "glass-foundations"
dependencies: [1]
status: "completed"
created: 2026-12-17
skills:
  - react
  - tailwindcss
complexity_score: 5
execution_profile: "standard-implementation"
---
# Shared glass controls: capsule buttons, glass segmented control, borderless glass field

## Objective
Give the shared shadcn/ui primitives the glass idiom so that the composer, toolbar, overlays and headers can opt in: capsule button variants (glass and prominent tinted), a glass segmented control whose selection is the `glass-lens`, and a borderless glass field style for `Input` and `Textarea`.

## Skills Required
React (shadcn/ui primitives with CVA variants) and Tailwind CSS v4 tokens.

## Acceptance Criteria
- [x] `packages/react/src/components/ui/button.tsx` has a capsule glass variant (`rounded-full`, the capsule control fill from task 1 with hover/pressed fills, no border) and a prominent capsule variant (`rounded-full`, `bg-tint`, existing tint hover/active tokens). Existing variants keep working for callers not yet migrated.
- [x] `packages/react/src/components/ui/toggle-group.tsx` has a glass appearance: capsule track on the capsule fill, selected item uses `glass-lens` with a selected boundary that keeps ≥ 3:1 against the track (the contrast e2e test asserts the selected item's `border-color` vs the `[role="group"]` background), unselected items have no border (`border-color` transparent). Sizes stay 28 px / 24 px.
- [x] `ui/input.tsx` and `ui/textarea.tsx` support a borderless glass field style (quiet translucent fill, no border, `focus-ring` with its 3:1 outline).
- [x] Every `data-testid`, role, `aria-*` attribute and keyboard behaviour is unchanged.
- [x] `packages/react/src/components/ui/toggle-group.test.tsx` passes, updated only where it asserts changed classes; add one test that the glass appearance marks the selected item with the lens class.
- [x] `npm run test:unit --workspace @self-review/react` (or the config these tests run under) exits 0, and `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Use only tokens from task 1 and the existing contract. No raw colors.
- Prefer adding variants over changing defaults, unless every caller of the default is migrated in this plan; leave no dead variants at the end of the plan (task 9 docs and the final cleanup will check).

## Input Dependencies
Task 1: capsule fill tokens, `glass-lens`, chip tokens.

## Output Artifacts
Button variants (e.g. `variant='glass'`, `variant='prominent'`, or a `shape='capsule'` prop: pick the shape that fits the existing CVA API), the toggle-group glass appearance, and the glass field style, used by tasks 3–8.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Read `ui/button.tsx`, `ui/toggle-group.tsx`, `ui/input.tsx`, `ui/textarea.tsx`, and grep for their callers (`grep -rn "from '.*ui/button'" packages/react/src src/renderer`). Read `tests/webapp-steps/14-color-contrast.steps.ts` lines ~33-76 to see exactly what the segmented-control assertion measures.
2. The lens: `.glass-lens` is defined in `styles.css` (search `.self-review .glass-lens`). Reuse the class; for the 3:1 selected boundary set a `border` on the selected item in a token that reaches 3:1 against the track fill (check with the token test helpers; add a pair in `styles.tokens.test.ts` for this border over the composited track, both themes).
3. Keep `focus-ring` on every interactive element.
4. TDD: write the toggle-group lens test first.
5. Do not migrate feature components here (composer, toolbar, etc.); later tasks do that.
6. Do not commit. Format changed files with prettier.
</details>
