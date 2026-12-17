---
id: 5
group: "overlays"
dependencies: [2]
status: "completed"
created: 2026-12-17
skills:
  - react
  - tailwindcss
complexity_score: 5
execution_profile: "standard-implementation"
---
# Floating overlays on regular glass

## Objective
Move every popup surface to the `glass-overlay` material: dropdown and context menus, popovers, tooltips, dialogs, alert dialogs, the alert sheet, the undo notice and the draft-recovery sheet.

## Skills Required
React (Base UI popup primitives) and Tailwind CSS tokens.

## Acceptance Criteria
- [x] `ui/dropdown-menu.tsx`, `ui/context-menu.tsx`, `ui/popover.tsx`, `ui/tooltip.tsx`, `ui/dialog.tsx`, `ui/alert-dialog.tsx` use `glass-overlay` instead of `bg-popover`/`bg-window` + `border-separator` + `shadow-popover`/`shadow-sheet`.
- [x] Menu items are inset with radii concentric with the menu (e.g. menu `rounded-xl`, 4 px inset, rows `rounded-md`); the highlighted row keeps the `selection` tokens and ARIA.
- [x] Text on these surfaces uses `glass-label` / `glass-label-secondary` (they float over code). Separators inside menus use a soft token, not a hard line.
- [ ] `AlertSheet.tsx`, `DeletionUndoNotice.tsx`, `Comments/ReviewDraftRecovery.tsx`, `AppearanceMenu.tsx`, `FileTreeContextMenu.tsx`, `OutputPathControl.tsx` render on the overlay material, and their buttons use the task 2 capsules (prominent for the default action, glass for the others, danger kept for destructive actions).
- [x] The scrim stays.
- [x] `shadow-popover` and `shadow-sheet`: if no caller remains (`grep -rn "shadow-popover\|shadow-sheet" packages/react/src src/renderer`), remove the tokens from `styles.css` and the token contract comment; otherwise keep them.
- [x] Reduced transparency shows the opaque `glass-solid` fallback (check with Playwright `emulateMedia` is not available for this feature in all versions; check the computed style with a forced `@media` or the existing approach used for the sheet tests).
- [ ] `ui/popover.test.tsx` and other touched tests pass; `npm run test:unit --workspace @self-review/react` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Apply the utility on the popup element itself (the element Base UI positions), so `backdrop-filter` is not broken by an animated opacity parent. If a popup animates `opacity` on the same element, confirm the blur still renders in Chromium (screenshot).
- Do not touch `StatusBar.tsx` (task 6) beyond what `ui/popover.tsx` changes give it for free.

## Input Dependencies
Tasks 1 and 2.

## Output Artifacts
Glass overlays used across the app; e2e and visual tasks cover them.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Read each `ui/*` file and its callers. `alert-dialog.tsx`, `context-menu.tsx` and `AlertSheet.tsx` showed no direct color classes in a grep, so they probably reuse classes from `dialog.tsx` / `dropdown-menu.tsx`; confirm by reading.
2. For the reduced-transparency check, the `glass-overlay` fallback is pure CSS from task 1; a Playwright screenshot with `page.emulateMedia({ reducedMotion: ... })` does not cover reduced transparency, so verify by reading the computed style after adding the `prefers-reduced-transparency` media emulation through CDP (`Emulation.setEmulatedMedia` with feature `prefers-reduced-transparency`), or rely on the unit-level CSS check used by existing glass tests. State what you verified.
3. Visual check: screenshot the appearance menu, a file-tree context menu and a dialog over code in light and dark. Do not regenerate baselines.
4. Do not commit. Format changed files.
</details>

## Execution Notes

- Unmet: `npm run test:unit --workspace @self-review/react` exits 1. The same failures occur on a `git archive HEAD` export (liquid-glass, MermaidBlock.bounds, highlight-bounds, range-extraction, raw-render-work), so this task did not cause them. The CI config (`npx vitest run --config vitest.config.renderer.ts`) passes; its timeouts under load pass when re-run alone.
- Partly met: `AlertSheet` passes caller buttons through. `src/renderer/useSaveReview.tsx` (not owned by this task) still passes a plain `<Button>` for "Check publication status"; it needs `variant='prominent'`.
- `shadow-sheet` removed (no callers). `shadow-popover` kept: `HintOverlay.tsx` and `Comments/EmojiAutocomplete.tsx` still use it. `lib/utils.ts` still lists `sheet` in the tailwind-merge shadow group, and `packages/react/AGENTS.md` still names `shadow-sheet` (task 9).
- Light `--sr-glass-overlay` alpha raised from 0.74 to 0.78: the new token pairs for dialogs over the scrim failed for `danger` at 0.74.
