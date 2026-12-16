---
id: 4
group: "design-tokens"
dependencies: []
status: "completed"
created: 2026-12-16
skills:
  - css
  - tailwindcss
complexity_score: 4
execution_profile: "standard-implementation"
---
# Add inline-note and Liquid Glass design tokens

## Objective
Define semantic tokens for the inline guide note surface and the Liquid Glass dock and sheet, with light and dark values, and document them.

## Skills Required
CSS custom properties and Tailwind v4 theme mapping.

## Acceptance Criteria
- [ ] `packages/react/src/styles.css` defines `--sr-guide-note` (surface), `--sr-guide-note-separator`, and glass tokens (tint, rim/specular, fallback frosted surface, reduced-transparency opaque surface, text on glass) for light and dark, mapped to Tailwind colors in the existing `@theme` block.
- [ ] `--sr-guide-note` differs from the context-line diff background and from the comment card background in both themes.
- [ ] `styles.tokens.test.ts` asserts WCAG AA contrast for text on `--sr-guide-note` and on the glass fallback surfaces, and asserts the note surface differs from the context line surface. `npx vitest run --config vitest.config.renderer.ts packages/react/src/styles` exits 0 (also `styles.usage.test.ts`).
- [ ] `packages/react/AGENTS.md` documents the new tokens.

## Technical Requirements
Follow the token rules in the styles.css header comment (each value defined once as `--sr-*`; no raw color classes in components). Reference values: `assets/prototype.html` in the plan directory.

## Input Dependencies
None.

## Output Artifacts
Tokens used by tasks 5, 8, 9.

## Implementation Notes
<details>
- Find the context-line and comment surface tokens currently used by `RawDiffRow.tsx` and `InlineCommentSlot.tsx`; pick a note surface that is clearly distinct from both (for example a faint accent-tinted surface), with hairline separators.
- Read the existing material tokens (`--sr-material-*`) and reduced-transparency handling and reuse that pattern for glass.
- Read prototype CSS for glass tint (48% sheet tint), rim, and blur values; port only tokens, not components.
</details>
