---
id: 3
group: "commenting"
dependencies: [2]
status: "completed"
created: 2026-12-17
skills:
  - react
  - tailwindcss
complexity_score: 5
execution_profile: "standard-implementation"
---
# Glass comment composer

## Objective
Render the comment composer (new comment, reply, suggestion editing) as a floating frosted `LiquidGlass` card with a glass category picker, capsule actions and a borderless editor field.

## Skills Required
React components and Tailwind CSS tokens.

## Acceptance Criteria
- [x] `Comments/ComposerCore.tsx` wraps the composer in `LiquidGlass variant='composer'` with a concentric radius (`rounded-2xl` or `rounded-3xl`, inner elements one step smaller). The `border-t border-separator` dividers between the MDEditor toolbar, the editor and the action row are gone, replaced by spacing and quiet fills.
- [x] Drag-and-drop state shows as a tint ring on the card (no border swap to `border-tint`).
- [x] The editor area is borderless with the glass field style from task 2 and keeps the 3:1 `focus-ring` outline.
- [x] `Comments/CategorySelector.tsx` uses the glass segmented appearance (lens selection) and keeps its colored dots and `category-option-*` test ids.
- [x] `Comments/ComposerActions.tsx`: Comment / Save is the prominent capsule (`add-comment-btn` test id kept); Cancel, Suggest and Attach are glass capsules.
- [x] `Comments/ReplyInput.tsx` and `Comments/SuggestionPanel.tsx` use the same card / field treatment (smaller radius for replies).
- [x] In Chromium the composer card has `data-glass='frosted'`; under reduced transparency `data-glass='solid'`.
- [x] Behaviour unchanged: shortcuts suppressed while typing, drafts, attachments, emoji autocomplete, suggestion insertion.
- [ ] `npx vitest run --config vitest.config.renderer.ts` for the touched Comments tests and `npm run test:unit --workspace @self-review/react` exit 0; tests change only where they assert old classes.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Do not edit `DiffViewer/InlineCommentSlot.tsx` (task 4 owns it for both the composer and the thread slot).
- Do not add tokens to `styles.css`; consume task 1's. If a composer-specific CSS rule is unavoidable (e.g. MDEditor internals in `md-editor-scoped.css` or a `.md-editor-comment` override), keep it minimal and in its own commented block.
- Text inside the card uses page tokens (`label`, `label-secondary`): the card floats over its slot, not over code (task 1 added the contrast pairs).

## Input Dependencies
Tasks 1 and 2.

## Output Artifacts
Glass composer used by the thread task's slot and by the e2e/visual tasks.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Read `ComposerCore.tsx` fully (it hosts MDEditor; line ~144 has the bordered container, ~213 the attachment row with `border-t`), `CommentInput.tsx`, `ComposerActions.tsx`, `CategorySelector.tsx`, `ReplyInput.tsx`, `SuggestionPanel.tsx`, and the MDEditor scoped CSS (`packages/react/src/vendor/md-editor-scoped.css` or similar; search for `md-editor-comment`). Do not edit vendored files if the package docs say they are vendored; override in `styles.css` instead.
2. `LiquidGlass` renders decorative layers plus children; check its props (`as`, `radius` or className for radius, `active`). Keep `ref`s used for drag-and-drop and focus working (ComposerCore uses `editorContainerRef`).
3. MDEditor's own toolbar has borders/backgrounds; neutralise them inside the composer only (scoped selector under the composer root) so it sits on the glass.
4. Visual check: start the webapp harness the e2e suite uses (see `tests/webapp-steps/app.ts` `launchWebapp`) or `npm run start:serve`, open a draft, and screenshot light and dark with Playwright to confirm legibility. Do not regenerate visual baselines (task 10 does).
5. TDD: if a unit test asserts the composer container class or border, update it to assert the glass card (e.g. `data-variant='composer'`).
6. Do not commit. Format changed files.
</details>
