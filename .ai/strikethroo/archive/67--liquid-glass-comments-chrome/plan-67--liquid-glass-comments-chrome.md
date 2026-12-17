---
id: 67
summary: "Extend Liquid Glass to the commenting experience and the remaining chrome: composer, comment threads, toolbar, status bar, file and hunk headers, and floating overlays"
created: 2026-12-17
---

# Plan: Liquid Glass Commenting and Chrome

## Original Work Order

> Make sure to Liquid Glassify the commenting experience and the remaining parts of the chrome and UI.
>
> (Reference: the "Liquid Glass Guide Sidebar" thread, which delivered plan 65, the guide dock and sheet, and plan 66, the glass sidebar in PR #221. The work order starts after that thread finishes.)

## Plan Clarifications

| Question | Answer |
| --- | --- |
| Base of the work and backwards compatibility? | Stack on PR #221 (branch `feature/66--liquid-glass-sidebar`) and rebase onto `main` when it merges. No backwards compatibility: no compatibility shims or "old look" setting. Keep every `data-testid`, role, `aria-*` attribute and keyboard behaviour. |
| How do comments use Liquid Glass, given that the HIG says not to put glass in the content layer? | Glass composer, idiom threads. The comment composer becomes a floating regular-glass card. Saved threads stay solid content, but take the glass idiom: concentric radii, tinted category chips, capsule actions and no hard outlines. |
| Which other chrome surfaces get Liquid Glass? | The user said "you decide". Decision: all of them, because the work order says "the remaining parts of the chrome and UI": the toolbar, the status bar, the menus, popovers, tooltips, dialogs and sheets, and the sticky file headers and hunk separators. |
| Keep the 3:1 field-border rule of the contrast e2e test (PR #207)? | Relax it for glass fields. |
| How does the relaxed test identify a borderless field? | macOS style: a quiet translucent fill with no border. A field passes when it has a 3:1 boundary from its border or its composited fill, **or** when it has an AA-contrast leading icon or placeholder plus the 3:1 focus ring. This applies to the sidebar search field too. |

## Executive Summary

Plans 65 and 66 made the guide dock, the Journey/Checks sheet and the sidebar Liquid Glass. The rest of the window is still flat: an opaque-looking toolbar with outlined segmented controls, an opaque status bar with a hairline, comment threads boxed between hard `border-y` lines, a composer that is a plain bordered rectangle, and menus, popovers and dialogs on flat `popover` and `window` fills with separator borders. Next to the glass pane and dock, these are now the surfaces that do not follow the design.

This plan finishes the move. The comment composer becomes a floating card of regular (frosted, never refracting) glass, with capsule controls, a glass category picker that uses the dock's lens and a borderless editor field. Saved threads stay solid content, as the HIG asks, but lose their hard outlines and take concentric radii, tinted category chips and capsule actions. The toolbar becomes a transparent strip with a soft scroll edge, holding glass capsule groups and glass segmented controls. The status bar becomes a glass strip that the diff scrolls under. Menus, popovers, tooltips, dialogs, the alert sheet, the undo notice and the draft-recovery sheet share one regular-glass overlay material. File headers, when stuck, and hunk separators lose their hard borders and take the same idiom.

One material for floating overlays (a CSS utility) and the existing `LiquidGlass` primitive for the composer keep the work consistent, and keep the cost low. No new surface refracts: only the dock and sheet keep the Clear Meniscus pass. Every surface keeps the frosted and solid fallbacks, the WCAG AA text contrast checked by `styles.tokens.test.ts`, and the e2e axe check. The field-boundary rule changes as the user decided.

## Context

### Current State vs Target State

| Current State | Target State | Why? |
| --- | --- | --- |
| The composer is a `rounded-lg` bordered `bg-content` box. Its toolbar and actions are separated by `border-t` lines. | The composer is a floating regular-glass card (`LiquidGlass`, frosted only), with a concentric radius, rim, specular edge and glass shadow. Inner sections are separated by space, not lines. | The work order: glassify the commenting experience. The user chose a glass composer. |
| The category selector is an outlined segmented control. Cancel and Comment are rectangular buttons. Suggest and Attach are flat text buttons. | The category selector is a glass segmented control whose selection is the dock's `glass-lens`. Comment is a prominent tinted capsule. Cancel, Suggest and Attach are capsule glass buttons. | Tahoe controls on glass are capsules. The lens is the selection idiom of the dock and the sidebar. |
| The composer editor field has a border. | The editor field is borderless, with a quiet translucent fill. It is identified by its placeholder and its 3:1 focus ring. | The user relaxed the field-border rule for glass fields. |
| Saved threads sit on `bg-window/60` between hard `border-y border-separator` lines. Category labels are outlined pills. The suggestion block has a bordered header bar. | Threads are inset solid cards with concentric radii and no hard outlines. Category labels are tinted chips (category color at a low alpha, no outline). Reply and the thread actions are capsules. The suggestion block is a rounded inset with no header border. | The user's decision: threads stay content (HIG) but take the glass idiom. |
| The toolbar is a `material-toolbar` strip with a `border-b`. Segmented controls are outlined. Icon buttons are flat squares. Finish Review is a rectangle. | The toolbar strip is transparent over the diff with a soft scroll edge, and no hairline. Its controls sit in glass capsule groups. Segmented controls use the lens. Finish Review is a prominent tinted capsule. On Linux the strip stays opaque beside the window-controls overlay, but the groups are still glass. | macOS 26 toolbars: items float in glass groups above the content. The Linux rule is an existing constraint. |
| The status bar is an opaque `bg-window` strip with a `border-t`. The diff stops above it. | The status bar is a glass strip without a hairline. The diff scrolls under it, through a published bottom content inset (the mirror of `--sr-content-inset-top`). In Guided mode the dock floats above it. | Floating chrome over scrolling content, consistent with the toolbar and the dock. |
| Menus, context menus, popovers and tooltips are `bg-popover` with a separator border and `shadow-popover`. Dialogs and sheets are `bg-window` with a separator border. The undo notice is a bordered popover box. | All of them use one regular-glass overlay material: a frosted dense tint, the 0.85 px rim and specular edge, `shadow-glass`, and the solid fallback. Menu rows are inset with radii concentric with the menu. Dialog buttons are capsules. | One material per role. The HIG: use the regular variant for text-heavy floating surfaces such as menus, alerts and popovers. |
| The stuck file header is `material-header` with a hard bottom border. Hunk separators are full-width bars with borders. | The stuck file header is a glass strip with a soft scroll edge and no hard border. Its badges are tinted chips and its actions have capsule hover fills. Hunk separators are quiet, borderless bands with the same idiom. | The remaining chrome inside the diff follows the same idiom. |
| The contrast e2e test requires a 3:1 border on the sidebar search field. | The test accepts a 3:1 border or composited fill, or an AA icon or placeholder plus the 3:1 focus ring. The sidebar search and the composer editor are borderless. | The user's decision. |

### Background

- The materials and tokens of plans 65 and 66 are the base. They are `LiquidGlass` (`packages/react/src/components/ui/liquid-glass.tsx`) with its `dock`, `sheet` and `sidebar` variants; the `--sr-glass-*` tokens; `glass-lens`; `scroll-edge-soft`; the frosted (`--sr-glass-frosted*`) and solid (`--sr-glass-solid`) fallbacks; and the contrast-pair checks in `packages/react/src/styles.tokens.test.ts`. `packages/react/AGENTS.md` documents the rules: tokens only, the radius scale, `focus-ring`, one material utility per role, and text on glass over code uses `glass-label*`. The sidebar has an exception because it floats over the window, not over code.
- Overlay text rule: menus, popovers, tooltips, dialogs, the undo notice and the status bar float over code. Their text uses the `glass-label`, `glass-label-secondary` and `glass-link` tokens, and their tint must be dense enough to keep AA over the worst diff surface. The composer card floats over its inline slot, not over code, so it can keep the page text tokens (the sidebar exception). The token test must prove each choice.
- Field rule: `tests/webapp-steps/14-color-contrast.steps.ts`, step "the file filter and segment selection have visible control boundaries", asserts a 3:1 border on `file-search`. Its `contrast()` helper ignores alpha, so a translucent fill must be composited over its backdrop before it is compared. The selected-segment 3:1 boundary assertion stays: the user relaxed only the field rule. The lens on a segmented control therefore needs a selected boundary that reaches 3:1 against its track.
- Layout: `Layout.tsx` publishes the toolbar and the strips under it as `--sr-content-inset-top`. The guide dock publishes `--sr-guide-dock-inset`. The status bar is rendered through `ReviewShell` into the layout's status-bar slot. `--sr-toolbar-height` is copied into `src/main/window-chrome.ts`, and the test there fails when the two differ, so the toolbar height must not change (or both must change together).
- Constraints from the root `AGENTS.md`: render the visual baselines only in Docker (`npm run test:visual:update`) and inspect them before committing. Format only changed files. Use shadcn/ui controls and MDEditor for comment bodies. Never edit vendored or managed files.
- PR #221 notes: pushes used `--no-verify` because of a pre-push hook bug, after the commit hook had passed. A raw-diff navigation e2e scenario fails now and then under load and passes on its own.

## Architectural Approach

```mermaid
flowchart TB
  Tokens["styles.css: overlay glass tokens, glass-overlay utility, capsule and chip idiom, bottom content inset"] --> Overlay["glass-overlay: menus, context menus, popovers, tooltips, dialogs, alert sheet, undo notice, draft sheet"]
  Tokens --> Composer["LiquidGlass 'composer' variant (frosted only): composer card, glass category picker, capsule actions, borderless editor"]
  Tokens --> Threads["Comment threads: solid content in the glass idiom (no glass)"]
  Tokens --> Chrome["Toolbar glass groups + scroll edge, glass status strip, stuck file header and hunk separators"]
  Rule["Contrast e2e: relaxed field-boundary rule"] --> Verify
  Overlay --> Verify["Token pairs + unit + webapp/serve e2e + Docker visual baselines + screenshots"]
  Composer --> Verify
  Threads --> Verify
  Chrome --> Verify
```

### Glass foundations: overlay material, idiom utilities and tokens

**Objective**: Give every new glass surface one shared, tested material, so that components only pick a role.

- Add a regular-glass overlay material as a CSS utility in `packages/react/src/styles.css` (for example `glass-overlay`). Portaled Base UI popups (menus, popovers, tooltips, dialogs) cannot easily host the three-layer `LiquidGlass` component, so the utility is pure CSS. It has a frosted `backdrop-filter`, a dense tint token, the 0.6 px `glass-rim` ring, an inset specular highlight that matches the `.liquid-glass-edge` look, and `shadow-glass`. It has the same fallbacks as the other glass: frosted where SVG backdrop filters are not rendered (the utility never refracts anyway), opaque `glass-solid` with a hairline under `prefers-reduced-transparency` or without `backdrop-filter`.
- Add the tokens with light and dark values, and document them in the token contract comment: the overlay tint (dense enough for `glass-label*` text at AA over every diff surface), a translucent capsule control fill with hover and pressed states, and a chip alpha for tinted category and change-type chips. Reuse `glass-lens` for selection. Reuse `glass-sidebar` where a pane-like tint fits.
- Add a `composer` variant to `LiquidGlass`. It is frosted only, like `sidebar` (add it to the frosted-only set). It never builds a displacement map, it has a concentric radius, the glass rim, the specular edge and a quieter glass shadow, and it falls back to `glass-solid`.
- Add a bottom content inset next to `--sr-content-inset-top`, so that the diff can scroll under the glass status strip while focusable content and the scroll padding stay clear of it.
- Extend `styles.tokens.test.ts` with the contrast pairs for each new fill that carries text, in both themes and in the frosted and solid fallbacks: the overlay tint over the worst diff surfaces, the capsule fills, the tinted chips, the lens on a segmented track, and the composer tint over its slot. `styles.usage.test.ts` must keep passing without exceptions.

### Commenting experience

**Objective**: Make writing a comment happen on a glass card, and make saved threads read as part of the same design without putting glass in the content layer.

- Composer (`Comments/ComposerCore.tsx`, `CommentInput.tsx`, `ComposerActions.tsx`, `CategorySelector.tsx`, `ReplyInput.tsx`, `DiffViewer/InlineCommentSlot.tsx`): the card is `LiquidGlass variant='composer'`, inset in the inline slot. The MDEditor toolbar, the editor and the action row are separated by space and quiet fills, not `border-t` lines. The drag-and-drop state shows on the glass rim (tint ring) instead of a border swap. The editor area is borderless with a quiet translucent fill and a 3:1 focus ring. The category selector is a glass segmented control with the `glass-lens` selection and keeps its colored dots and test ids. Comment is a prominent tinted capsule. Cancel, Suggest and Attach are capsule glass buttons. The reply composer uses the same card at a smaller radius.
- Suggestion editing in the composer (`Comments/SuggestionPanel.tsx`, the shadcn `Textarea`) takes the same borderless field treatment inside the card.
- Saved threads (`Comments/CommentDisplay.tsx`, `CommentHeader.tsx`, `ReplyDisplay.tsx`, `SuggestionBlock.tsx`, `SuggestionApplyControl.tsx`, `InlineCommentSlot.tsx`): solid content cards. They are inset in the slot, with concentric radii and no `border-y` hairlines, on a surface that stays distinct from inline guide notes (`guide-note`) and from context lines. The token test already checks that distance. Replies are separated by space or a soft inset divider. Category labels are tinted chips. Reply, edit, delete and Apply are capsules. The suggestion block is a rounded inset whose header is a quiet label, not a bordered bar.
- Keep every behaviour as it is: keyboard shortcuts suppressed while typing, drafts, attachments, the emoji autocomplete, Apply, and the undo of deletions.

### Window chrome: toolbar and status bar

**Objective**: Make the top and bottom chrome float over the diff, the way the guide dock already does.

- Toolbar (`Layout.tsx` toolbar row and `Toolbar.tsx`): the strip loses its `border-b`. It becomes transparent over the diff, with a soft scroll edge (fade and blur) that keeps the title legible. The Guided/Flat and split/unified controls (`ui/toggle-group.tsx`) become glass segmented controls with the `glass-lens` selection. The lens keeps the 3:1 selected-segment boundary that the contrast e2e test checks. The icon buttons are grouped into glass capsule groups. The checks counter and the appearance menu follow. Finish Review is a prominent tinted capsule. On Linux the strip stays opaque beside the window-controls overlay, as `packages/react/AGENTS.md` requires, and the groups are still glass. The toolbar height does not change, so `--sr-toolbar-height` and `src/main/window-chrome.ts` stay in step.
- Status bar (`StatusBar.tsx`, the layout's status slot): a glass strip with no `border-t`. The diff scrolls under it through the new bottom inset. Its popovers (keyboard shortcuts, review summary) use the overlay material. The `kbd` chips become capsules on the capsule fill. In Guided mode the dock sits above the strip and keeps publishing `--sr-guide-dock-inset`.
- `InfoBar.tsx` and the other strips under the toolbar take the same idiom (no hard border, glass fill), and keep publishing their height through `--sr-content-inset-top`.

### Floating overlays

**Objective**: Make every popup surface the same regular glass.

- `ui/dropdown-menu.tsx`, `ui/context-menu.tsx`, `ui/popover.tsx`, `ui/tooltip.tsx`, `ui/dialog.tsx`, `ui/alert-dialog.tsx`, `AlertSheet.tsx`, `DeletionUndoNotice.tsx`, `Comments/ReviewDraftRecovery.tsx`, `AppearanceMenu.tsx`, `FileTreeContextMenu.tsx` and `OutputPathControl.tsx`: use the overlay material instead of `bg-popover` or `bg-window`, separator borders and `shadow-popover` or `shadow-sheet`. Menu rows are inset, with radii concentric with the menu, and the highlighted row keeps the `selection` tokens and ARIA. Dialog and sheet buttons are capsules. The scrim stays. Text uses the glass label tokens because these surfaces float over code.
- The `shadow-popover` and `shadow-sheet` tokens are removed only if nothing uses them any more. Their docs change with them.

### File headers and hunk separators

**Objective**: Make the chrome inside the diff follow the idiom.

- `DiffViewer/FileSectionHeader.tsx` and `SplitFileControls.tsx`: when stuck, the header is a glass strip (the `material-header` role becomes the glass idiom, with the same `stuck:` variant and fallbacks) with a soft scroll edge instead of a hard bottom border. The change-type badge is a tinted chip, the action buttons have capsule hover fills, and the split-file controls are capsules. At rest the header keeps a quiet separation from the code above it.
- `DiffViewer/HunkSeparator.tsx` and `ExpandContextBar.tsx`: borderless, quiet bands in the same idiom. The `@@` text and the expand controls (now capsules) stay legible. The diff rows themselves do not change: they are content.

### Contrast rule for glass fields

**Objective**: Encode the user's relaxed field rule in the e2e test, and apply it.

- Change the step "the file filter and segment selection have visible control boundaries" in `tests/webapp-steps/14-color-contrast.steps.ts`. A field passes if its border reaches 3:1 against the backdrop and the fill, or its fill composited over the backdrop reaches 3:1, or it has a leading icon or placeholder at AA text contrast and the 3:1 focus ring. Composite translucent colors before comparing them. Rename the step if its wording no longer matches. Keep the selected-segment assertion.
- Add the composer editor field to the same check, with a scenario or step that opens a draft.
- Make the sidebar search field (`FileTree.tsx`) borderless on the capsule fill, under the new rule. Update the sidebar paragraph in `packages/react/AGENTS.md`, which says that the search keeps its `control-border`.

## Risk Considerations and Mitigation Strategies

<details>
<summary>Technical Risks</summary>

- **Text contrast on translucent overlays over code**: menus and popovers can open over saturated diff rows and syntax colors.
    - **Mitigation**: dense overlay tint, `glass-label*` text tokens, and token-test pairs over the worst diff surfaces in both themes and both fallbacks. The e2e axe scenarios open the composer, the menus and the Journey sheet.
- **Scroll cost of more backdrop filters**: the toolbar, the status strip, stuck headers and open composers all blur.
    - **Mitigation**: no new surface refracts (no displacement maps). Each surface has one blur layer. Threads are not glass. Surfaces stay on isolated compositor layers, as in plan 65. Check scroll smoothness by hand on a long diff.
- **Layout regressions from the bottom inset**: content could hide under the status strip, or focus could scroll to the wrong place.
    - **Mitigation**: mirror the tested `--sr-content-inset-top` mechanism. Keep `--sr-guide-dock-inset` as a scroll margin. Extend the layout unit tests and the e2e navigation scenarios that assert visibility.
- **Base UI popups and the glass utility**: some popups set their own background or animate opacity, which can break `backdrop-filter`.
    - **Mitigation**: apply the utility on the popup element itself, test in Chromium (Electron, serve) and check the frosted fallback path with the existing support detection.
</details>

<details>
<summary>Implementation Risks</summary>

- **Stacked branch**: PR #221 can change before it merges.
    - **Mitigation**: keep this work in separate commits on `feature/67--liquid-glass-comments-chrome`, and rebase onto `main` after #221 merges. Shared files (`styles.css`, `styles.tokens.test.ts`, `packages/react/AGENTS.md`) are the likely conflict points.
- **Visual baseline churn**: almost every screenshot changes.
    - **Mitigation**: regenerate them only in Docker, and inspect every changed pair in both themes before committing.
- **Test selectors tied to classes or borders**: unit and e2e tests can assert the old border or background classes.
    - **Mitigation**: change assertions only where the plan changes the style. Keep test ids, roles and ARIA.
- **macOS window chrome cannot be tested on this Linux machine.**
    - **Mitigation**: do not change the toolbar height or the native chrome code. State in the PR that the result was not checked on a Mac.
</details>

## Success Criteria

### Primary Success Criteria

1. The comment composer (new comments, replies and suggestion editing) renders as a frosted `LiquidGlass` card, with a glass category picker using the lens, a borderless editor field and capsule actions. It falls back to `glass-solid` under reduced transparency. Saved threads have no hard `border-y` lines, have concentric radii, tinted category chips and capsule actions, and stay solid (no `backdrop-filter`).
2. The toolbar, the status bar, the stuck file headers, the hunk separators, the menus, context menus, popovers, tooltips, dialogs, the alert sheet, the undo notice and the draft-recovery sheet use the glass materials and idiom of this plan, with no separator borders as surface outlines. The diff scrolls under the toolbar and the status strip without hiding focusable content.
3. `styles.tokens.test.ts` holds AA pairs for every new text-carrying fill in both themes and both fallbacks. `styles.usage.test.ts` passes without new exceptions. The webapp contrast feature (axe plus the relaxed field rule, including the composer field) passes in light and dark.
4. All `data-testid`s, roles, ARIA attributes and keyboard behaviour stay as they were. Comment creation, replies, suggestions, Apply, attachments, deletion undo and draft recovery keep working (unit, webapp e2e and serve e2e suites).
5. `npm run lint`, `npm run format:check`, the five type checks, `npm run test:unit`, `npm run test:e2e`, `npm run test:e2e:serve` and the Docker `npm run test:visual` pass, with baselines refreshed in Docker and inspected.

## Self Validation

1. Run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run typecheck:tests`, `npm run typecheck:unit`, `npm run typecheck:packages`, `npm run typecheck:configs` and `npm run test:unit` from the repository root, and confirm exit code 0 for each.
2. Run `npm run test:e2e` and `npm run test:e2e:serve`. Confirm that they pass, including `tests/webapp-features/14-color-contrast.feature` in both themes. Re-run a lone flaky scenario on its own before reporting it as a failure.
3. Run `npm run test:visual:update` in Docker, open every changed PNG in `tests/visual/__screenshots__/` in both themes, and confirm the intended changes: glass composer, idiom threads, glass toolbar groups, glass status strip, glass overlays and the idiom headers. Then run `npm run test:visual` and confirm it passes.
4. Launch the webapp harness with Playwright and capture light and dark screenshots of the following:
   - A comment draft open on a code line, with the category picker, Suggest, Attach, Cancel and Comment visible.
   - A thread with a reply and a suggestion.
   - The appearance menu and a file-tree context menu open over code.
   - The status-bar keyboard shortcuts popover open.
   - A discard dialog or alert sheet.
   - The diff scrolled so that code sits under the toolbar and the status strip, with a stuck file header.
   - The same views with `prefers-reduced-transparency: reduce` emulated, which shows the solid fallbacks.

   Look at each screenshot and confirm that the text is legible and that the glass rim does not alias. Save them under the plan's `assets/` for the PR.
5. Use `getComputedStyle` in Playwright to confirm that saved thread cards have `backdrop-filter: none`, that the composer card has `data-glass='frosted'` in Chromium, and that the sidebar search and the composer editor have no 3:1 border but pass the relaxed field check.

## Documentation

**Does this plan need to update the documentation, or `AGENTS.md`?** Yes:

- `packages/react/AGENTS.md`: document the overlay glass material and its text rule, the `composer` variant of `LiquidGlass`, the capsule and chip idiom tokens, the bottom content inset, the new treatment of the toolbar, status bar and headers, the relaxed field-boundary rule (replace the sentence that says the sidebar search keeps its `control-border`), and any removed shadow tokens or materials.
- `packages/react/src/styles.css`: update the token contract comment at the top.
- `docs/PRD.md`: add one sentence to the UI description saying that the comment composer, the chrome and the overlays use the same Liquid Glass material as the guide dock and the sidebar, with the frosted and solid fallbacks.
- The root `AGENTS.md` and `README.md` need no change: neither describes these surfaces.

## Resource Requirements

### Development Skills

- React 19 and Tailwind CSS v4 design tokens, Base UI popups (menus, popovers, dialogs), and CSS `backdrop-filter` compositing and fallbacks.
- WCAG contrast reasoning for translucent surfaces, Vitest token tests, and Playwright/Cucumber e2e.

### Technical Infrastructure

- Node.js 24, npm workspaces, Playwright Chromium, and Docker with the Playwright image for `npm run test:visual`.

## Integration Strategy

- `@self-review/react` stays browser-safe. Electron and `self-review-serve` get the same surfaces through the shared UI, with no host-specific code, except the existing Linux opaque-toolbar rule and the existing platform variants.
- No change to review XML, the IPC channels, the HTTP routes, the adapters or `@self-review/core`.
- The branch is stacked on PR #221 and is rebased onto `main` after that PR merges.

## Notes

- The plan does not make diff rows, inline guide notes or saved comment threads glass. They are content (HIG), and the user chose idiom-only threads.
- Only the guide dock and sheet keep the refracting Clear Meniscus pass. Every surface added here is regular (frosted) glass.

## Task Dependencies

```mermaid
graph TD
    001[Task 01: Glass foundations] --> 002[Task 02: Shared glass controls]
    002 --> 003[Task 03: Glass composer]
    002 --> 004[Task 04: Thread idiom]
    002 --> 005[Task 05: Glass overlays]
    002 --> 006[Task 06: Toolbar and status bar]
    002 --> 007[Task 07: File and hunk headers]
    002 --> 008[Task 08: Relaxed field rule]
    003 --> 008
    003 --> 009[Task 09: Docs]
    004 --> 009
    005 --> 009
    006 --> 009
    007 --> 009
    008 --> 009
    003 --> 010[Task 10: Baselines and screenshots]
    004 --> 010
    005 --> 010
    006 --> 010
    007 --> 010
    008 --> 010
```

## Execution Blueprint

**Validation Gates:**
- Reference: `.ai/strikethroo/config/hooks/POST_PHASE.md`

### ✅ Phase 1: Glass foundations
**Parallel Tasks:**
- ✔️ Task 01: Overlay material, idiom tokens and the composer variant

### ✅ Phase 2: Shared controls
**Parallel Tasks:**
- ✔️ Task 02: Capsule buttons, glass segmented control, borderless glass field (depends on: 01)

### ✅ Phase 3: Surfaces
**Parallel Tasks:**
- ✔️ Task 03: Glass comment composer (depends on: 02)
- ✔️ Task 04: Comment threads in the glass idiom (depends on: 02)
- ✔️ Task 05: Floating overlays on regular glass (depends on: 02)
- ✔️ Task 06: Glass toolbar and status bar (depends on: 02)
- ✔️ Task 07: File headers and hunk separators (depends on: 02)

### ✅ Phase 4: Field rule
**Parallel Tasks:**
- ✔️ Task 08: Relaxed field-boundary rule and borderless fields (depends on: 02, 03)

### ✅ Phase 5: Docs and baselines
**Parallel Tasks:**
- ✔️ Task 09: Document the glass commenting and chrome (depends on: 03, 04, 05, 06, 07, 08)
- ✔️ Task 10: Refresh visual baselines and capture screenshots (depends on: 03, 04, 05, 06, 07, 08)

### Post-phase Actions
After each phase: run the phase's checks, commit the phase with a conventional commit, and mark the phase ✅ and its tasks ✔️.

### Execution Summary
- Total Phases: 5
- Total Tasks: 10

## Execution Summary

**Status**: ✅ Completed Successfully
**Completed Date**: 2026-12-17

### Results
All 10 tasks in 5 phases are complete on `feature/67--liquid-glass-comments-chrome`, stacked on PR #221 (base `2e0a663`).
- The comment composer is a frosted `LiquidGlass` card (`variant='composer'`) with a glass category picker, capsule actions and a borderless editor field.
- Comment threads are solid inset cards everywhere (inline, file-level, orphaned, markdown preview), with tinted chips, capsule actions and no hairlines.
- Menus, context menus, popovers, tooltips, dialogs, the alert sheet, the undo notice, the draft list and the emoji picker use the `glass-overlay` material.
- The toolbar is a transparent row with a soft scroll edge, glass capsule groups and glass segmented controls. The status bar is a `glass-strip` that the diff scrolls under, through `--sr-content-inset-bottom`.
- Stuck file headers, hunk bands and expand bars use the glass idiom.
- The contrast e2e feature implements the user's relaxed field rule. The sidebar search and the composer editor are borderless.
- Final gates (run after the review fixes): `format:check`, `lint` and the five type checks exit 0. Webapp e2e: 123 passed. Serve e2e: 10 passed. Visual (Docker): 30 passed. The unit suite passed in every commit hook.

### Noteworthy Events
- The branch script creates branches only from `main`. The work had to stack on PR #221, so the orchestrator created `feature/67--liquid-glass-comments-chrome` from `feature/66--liquid-glass-sidebar` with the name the script would use.
- The first plan commit failed. Commitlint rejects any `Co-authored-by` trailer, and the unit hook flaked once under load (load average ~21). The commit was retried without the trailer and passed.
- Tasks 03, 05 and 07 marked themselves `failed` on `npm run test:unit --workspace @self-review/react`. The failures predate this plan: plan 66's sidebar tests failed the same way. They came from the react package's vitest config, which did not reset mocks. Task 04 added `mockReset`/`restoreMocks`. The orchestrator then confirmed that the package suite passes (164 files, 3301 tests) and set the three tasks to `completed`.
- The orchestrator fixed gaps that the parallel tasks left:
  - `CommentThreads` kept a dual `band`/`cards` layout. File-level comments, orphaned comments and markdown-preview comments still used hairline bands. It is now cards only.
  - The emoji autocomplete moved to `glass-overlay`.
  - "Check publication status" became prominent.
  - The stale `sheet` entry was removed from the `cn()` shadow group.
- After reviewing the baselines, the orchestrator widened the toolbar group gap from 2 to 4 px, because pressed toggle rings touched. The baselines were then regenerated in Docker.
- Code review gate result:
  `{"kind":"reviewed","harness":"codex","baseCommit":"2e0a6634761e93815720edca95ee8bc56e65cb72","reviewFile":"/home/e0ipso/workspace/apps/self-review/.ai/strikethroo/plans/67--liquid-glass-comments-chrome/review/review.xml","verdict":{"kind":"review-recorded"},"counts":{"total":6,"critical":0,"major":2,"minor":4,"info":0,"unlabelled":0},"detail":"The reviewer raised 6 finding(s) (2 major, 4 minor). They are recorded, not applied: read them and decide which to act on. See /home/e0ipso/workspace/apps/self-review/.ai/strikethroo/plans/67--liquid-glass-comments-chrome/review/findings.json.","action":"continue","codeReview":"Address; Harness: codex; model: CLI-selected (exact model unknown). Findings: 6."}`
  - Acted on (commit `d503ff1`):
    - Alert sheet actions are capsules (new `AlertSheetAction`, used by the serve and desktop recovery flows).
    - Status strip text and toolbar text and segment boundary are AA / 3:1 over black and white image backdrops. The strip gets its own `--sr-glass-strip` at 0.945 light / 0.90 dark. `--sr-material-toolbar-opacity` goes to 97 % light / 95.5 % dark.
    - The e2e `readPaint` composites the toolbar track over the real scroll edge.
    - The field rule requires a visible placeholder or icon. This also fixed a step that typed tabs into the editor.
    - A contrast pair covers the composer category label on the lens.
  - Ignored: the discard-dialog screenshot finding. The webapp harness has no AlertSheet (it is Electron only), and the alert-dialog glass is covered by `alert-dialog.test.tsx` and `AlertSheet.test.tsx`.
  - After the fixes, POST_EXECUTION was re-run in full and passed.

### Necessary follow-ups
- Over extreme image backdrops, the stuck file header (`--sr-material-header-opacity` 85 %, a material from before this plan) and `glass-overlay` (menus, popovers) still fall below AA for some text. Examples: light `danger` on an overlay over black is ~3.1:1, and the header text in dark over white is ~3.4:1. Fixing this the same way as the strip would make them nearly opaque. That is a design decision for the user.
- The review fixes made the toolbar and status strip nearly opaque. The user should confirm that this trade-off is acceptable.
- `assets/scrolled-under-chrome-*.png` were captured before the density increase, so they show the older, more transparent chrome.
- Rebase onto `main` after PR #221 merges. macOS window chrome was not checked on a Mac.
- Visual flake to watch: `guide-journey-sheet-light` timed out once during the baseline update.
