---
id: 66
summary: "Make the file sidebar a floating Liquid Glass pane that uses the material, tokens and fallbacks of the plan 65 guide redesign"
created: 2026-12-17
---

# Plan: Liquid Glass Sidebar

## Original Work Order

> /st-full-workflow to make the sidebar use liquid glass principles following the guide redesign. Search for inspiration online about iOS and macOS apps using liquid glass and with a sidebar.
>
> Be completely autonomous and creative, I am going to bed and I wont be here to clarify. I expect this done in the morning with screenshots

## Plan Clarifications

The user is not available and said: "Be completely autonomous and creative". So the questions below were not asked. The answers are the plan's own decisions, recorded so that a reviewer can challenge them.

| Question | Decision |
| --- | --- |
| Base of the work? | The guide redesign of plan 65 (PR #219, branch `feature/65--liquid-glass-review-guide`). The work order says to start after that thread finishes. This branch starts at the head of plan 65 and is rebased onto `main` when PR #219 merges. |
| Backwards compatibility? | Not needed. The sidebar is internal UI; no stored data, API or XML changes. The `FileTree`, `Layout` and `FileTreeExpansionContext` behaviour (collapse, restore, search survives collapse, `inert`, keyboard tree) stays as it is. |
| Floating pane (macOS 26 Tahoe) or edge-to-edge (macOS 27)? | Floating pane. The guide dock and sheet of plan 65 are floating Tahoe glass, and the sidebar must match them. We take the macOS 27 corrections that do not conflict: a denser, more legible tint, a quiet shadow and colored icons. |
| Refracting ("Clear Meniscus") glass on the sidebar? | No. Apple's HIG says to use the *regular* variant for text-heavy components such as sidebars. The sidebar backdrop is the flat window, so refraction would show nothing, and rebuilding the displacement map on every resize frame would cost frame time. The sidebar uses the frosted (regular) glass of the same primitive, with the same rim, shadow and fallbacks. |
| Keep the native macOS `sidebar` vibrancy? | No. WWDC25 "Build an AppKit app with the new design" says that the sidebar now sits on glass and that the legacy sidebar material is no longer necessary. The window becomes opaque on macOS, as on Linux. |
| Screenshots for the user? | Yes: light and dark captures of Guided mode, Flat mode, the collapsed sidebar and reduced transparency, in the PR description and in the final report. |

## Executive Summary

The sidebar is today an opaque, edge-to-edge column with a 1 px separator. On macOS only, it shows the native `sidebar` vibrancy. The guide dock and sheet of plan 65 use a Liquid Glass primitive (`LiquidGlass`), the `--sr-glass-*` tokens and fallbacks for non-Chromium browsers and reduced transparency. Next to them, the sidebar is now the one surface that does not follow the new design.

This plan makes the sidebar a floating pane of regular Liquid Glass. The pane is inset 8 px from the window's top, leading and bottom edges, with corners concentric with the window. It uses the `LiquidGlass` primitive with a new `sidebar` variant: a frosted backdrop, a dense sidebar tint, the 0.85 px specular rim and the glass shadow, with the solid fallback under reduced transparency. The parts inside follow the same idiom. The search field becomes a capsule. File rows and chapter rows become inset rounded rows whose radii are concentric with the pane. The active chapter shows the dock's lens instead of a colored bar. The list fades softly under the pane's header and footer (the scroll edge effect). The separator becomes an invisible gutter with a capsule grabber.

To give the glass something to show, an *ambient chapter light* sits behind the pane: a soft wash in the active chapter's guide color (a neutral tint in Flat mode). The frosted pane picks it up the way the iPadOS Music sidebar picks up album art. This follows the HIG advice to extend content under the sidebar without hiding any diff content under it.

## Context

### Current State vs Target State

| Current State | Target State | Why? |
| --- | --- | --- |
| The sidebar is an opaque `bg-sidebar` column, edge to edge, with a 1 px `bg-separator` line. | The sidebar is a floating pane of regular Liquid Glass, inset 8 px, with a 16 px radius, a specular rim and `shadow-glass`. | The HIG: sidebars float in the Liquid Glass layer above content. It must match the dock and sheet of plan 65. |
| On macOS the window is clear and the sidebar shows the native `sidebar` vibrancy. Other platforms are opaque. | All platforms paint an opaque window. The glass is in-window, the same in Electron (macOS and Linux) and in `self-review-serve`. | WWDC25: the legacy sidebar material is not necessary on glass. One material on all hosts. |
| The glass behind the sidebar shows nothing, because the backdrop is flat. | An ambient wash in the active chapter's guide color (neutral in Flat mode) sits behind the pane. | The HIG: rich content under the sidebar strengthens the floating layer. The color also links the pane to the chapter on stage. |
| The search field is a rounded rectangle. | The search field is a capsule. | Tahoe search fields and large controls are capsules. |
| File rows have a small radius that is not related to the container. | Rows are inset 6 px in the pane with a 10 px radius (16 − 6). | Concentricity: each shape fits in the radius of its container. |
| The active chapter has a colored `before:` bar in `bg-tint`. | The active chapter's header row has the dock's `glass-lens` treatment. | Plan 65 removed colored accent bars as slop. The lens is the selection idiom of the dock. |
| The list ends at a hard edge under the header. | The list fades out under the header and at the bottom (soft scroll edge). | The Tahoe scroll edge effect separates floating chrome from scrolling content. |
| The separator is a visible 1 px line. | The separator is an 8 px transparent gutter. On hover or drag it shows a capsule grabber. | Floating panes are separated by space, not lines. |

### Background

Research sources:

- Apple HIG, Sidebars: "Extend visually rich content beneath the sidebar". Sidebars "can float above content in the Liquid Glass layer". Icon colors must serve a purpose. Show no more than two levels of hierarchy. Do not put critical actions at the bottom.
- Apple HIG, Materials: use the *regular* variant for components with a lot of text, "such as alerts, sidebars, or popovers". Clear glass is only for visually rich backgrounds. Do not use Liquid Glass in the content layer.
- WWDC25 session 310, "Build an AppKit app with the new design": sidebars are "a pane of glass that floats above the window's content". "The legacy sidebar material is no longer necessary". Concentricity: "each element is designed with a curvature that sits neatly within the corner radius of its container". Scroll edge effect: soft (fade and blur) or hard. Large controls are capsules.
- Finder on macOS 26, measured by developers who copy it: a sidebar inset 6–8 pt from the window's top, leading and bottom edges, with 12 pt corners concentric with the window, regular glass, and the traffic lights set into the sidebar's top.
- iPadOS 26 Music: album art slides under the frosted sidebar.
- macOS 27 "Golden Gate" (June 2026) changes: lower glass transparency, less sidebar shadow, sidebar icons in color again. Critics of Tahoe (MacRumors, Pixel Envy) complained about legibility and a heavy shadow. This plan uses the legible regular variant, a quiet shadow and colored chapter markers to answer them.

Constraints from the repository:

- `packages/react/AGENTS.md`: tokens only (no raw colors, hex values or `dark:` pairs), the radius scale, `focus-ring`, one material utility per role, contrast pairs in `styles.tokens.test.ts`, and `--sr-window` and `--sr-toolbar-height` copied into `src/main/window-chrome.ts`.
- The root `AGENTS.md`: render visual baselines only in Docker (`npm run test:visual:update`) and inspect them before committing. Format only changed files.
- On macOS the traffic lights are at `{ x: 18, y: 19 }` in the toolbar row. With an 8 px inset, they sit in the pane's top strip, like Finder.

## Architectural Approach

```mermaid
flowchart TB
  Tokens["styles.css: sidebar glass tokens, radius-3xl, ambient light, scroll edge"] --> Primitive["LiquidGlass variant 'sidebar' (frosted or solid, never refracting)"]
  Primitive --> Layout["Layout: floating inset pane, gutter separator, ambient chapter light"]
  Tokens --> Rows["FileTree / FileTreeEntry / FileTreeGuideSection: capsule search, concentric rows, chapter lens, scroll edge"]
  Chrome["window-chrome.ts: opaque macOS window, no vibrancy"] --> Layout
  Layout --> Verify["Unit + e2e + Docker visual baselines + screenshots"]
  Rows --> Verify
```

### Sidebar glass material (tokens and primitive)

**Objective**: Give the sidebar the plan 65 glass, in its regular, legible variant, with all fallbacks.

- Add a `sidebar` variant to `LiquidGlass` (`packages/react/src/components/ui/liquid-glass.tsx`). It never uses the `meniscus` mode: in a browser that can render SVG backdrop filters it resolves to `frosted`, and to `solid` under reduced transparency or without `backdrop-filter`. It never builds a displacement map, so a drag on the separator costs no canvas work. The pointer glint stays (it is rAF-gated and is off under reduced motion).
- Add tokens in `packages/react/src/styles.css` with light and dark values, documented in the token contract comment:
  - `--sr-glass-sidebar`: the tint of the sidebar pane. It is a translucent `sidebar` color, dense enough that the page text tokens (`label`, `label-secondary`, `label-tertiary`, diff stat and change-type colors, guide accents) keep AA contrast over the window and the ambient light.
  - `--sr-sidebar-ambient`: the alpha of the ambient chapter light.
  - `--radius-3xl: 16px`: the pane radius. Rows use `rounded-xl` (10 px).
- CSS for `[data-variant='sidebar']`: a flat tint layer with `glass-sidebar`; the frosted backdrop filter; the rim `::after`; the outer `glass-rim` ring and `shadow-glass` (lighter than the dock's, after the macOS 27 shadow critique); `glass-solid` with a hairline under reduced transparency.
- Text in the pane keeps the page tokens, because the pane floats over the window, not over code. Document this exception next to the `glass-*` rule in `packages/react/AGENTS.md`. Add contrast pairs to `styles.tokens.test.ts` for the composited pane fill (tint over the window plus the strongest ambient light) in both themes, for the frosted and the solid fallbacks.

### Floating pane layout and window chrome

**Objective**: Float the pane in the sidebar slot, keep the layout behaviour, and remove the legacy native vibrancy.

- `Layout.tsx`: the sidebar `Panel` keeps its sizes, collapse and `inert` behaviour. Its slot paints `bg-window`. The `LiquidGlass` pane (`as='aside'`, `variant='sidebar'`) fills the slot with an 8 px inset on the top, leading and bottom edges, and a `rounded-3xl` radius. The pane holds the existing title-bar drag strip and `<FileTree/>`. When the panel collapses, the pane is not visible. The toggle and window controls keep their positions. With the sidebar open they sit in the pane's top strip, and with it closed in the toolbar.
- Ambient chapter light: a decorative, `aria-hidden` layer behind the pane in the sidebar slot. It is a large, soft radial gradient: in Guided mode it uses the active chapter's guide accent color (from `utils/guide-accents.ts` and the guide context), and in Flat mode the neutral `tint`. It is static (no animation). It is off under reduced transparency. It changes color with a short transition, which is also off under reduced motion.
- Separator: a transparent gutter of 8 px between the pane and the content, with the same hit area and keyboard focus ring. On hover and drag it shows a centered capsule grabber (2 px wide, `label-tertiary` on hover, `tint` while active).
- `src/main/window-chrome.ts`: on macOS, remove `vibrancy: 'sidebar'` and the clear background. Use the opaque palette background, as Linux does, and keep it in step with the theme. Remove `mac:bg-transparent` and `mac:material` from the layout. Update `window-chrome.test.ts`, and the `material` (sidebar) utility and its docs if nothing uses it any more.

### Sidebar contents in the glass idiom

**Objective**: Make the inside of the pane follow concentricity, capsule controls, lens selection and the scroll edge effect.

- `FileTree.tsx`: the search field becomes a capsule (`rounded-full`) on the control fill, with the same placeholder, icon and test ids. The scroll list gets a soft scroll edge: a CSS mask that fades the top and bottom 12 px, with padding so that at rest no row is faded. Add a reusable `scroll-edge-soft` utility in `styles.css` that turns off under reduced transparency (fully opaque, no mask).
- `FileTreeEntry.tsx`: rows are inset 6 px from the pane edges with `rounded-xl`. Selection keeps the `selection` and `selection-unfocused` tokens and ARIA. Hover gets a quiet fill.
- `FileTreeGuideSection.tsx`: remove the active chapter's colored `before:` bar. The active chapter's header row gets the lens: the `glass-lens` fill with the inset highlight of `.guide-dock-lens`, at `rounded-xl`. Route lines, stations and progress do not change.
- Keep every `data-testid`, role, `aria-*` attribute and keyboard behaviour. Update unit tests and e2e steps only where they assert classes or styles that this plan changes.

## Risk Considerations and Mitigation Strategies

<details>
<summary>Technical Risks</summary>

- **Text contrast on a translucent pane**: guide accents and diff stat colors over a tinted, colored backdrop can drop below AA.
    - **Mitigation**: a dense `glass-sidebar` tint, a low-alpha ambient light and contrast pairs in `styles.tokens.test.ts` over the worst-case composite in both themes and both fallbacks.
- **macOS window chrome cannot be tested on this Linux machine**: removing vibrancy changes the native window.
    - **Mitigation**: the change uses the opaque-background path that Linux already uses and that is unit-tested. Cover it in `window-chrome.test.ts` and state in the PR that it was not run on a Mac.
- **Resize cost**: a backdrop filter on a tall pane during a separator drag.
    - **Mitigation**: no displacement map on the sidebar variant. The optic keeps the isolated compositor layer of the primitive.
</details>

<details>
<summary>Implementation Risks</summary>

- **Visual baseline churn**: every baseline that shows the sidebar changes.
    - **Mitigation**: render baselines only in Docker with `npm run test:visual:update`, and inspect every changed PNG in both themes before committing.
- **Rebase on PR #219**: this work starts before plan 65 merges.
    - **Mitigation**: rebase onto `main` after the merge, and run the full gate after the rebase.
</details>

## Success Criteria

### Primary Success Criteria

1. In the webapp harness, serve and Electron, the sidebar renders as a floating pane: 8 px inset from the window's top, leading and bottom edges, a 16 px radius, the specular rim and the glass shadow, in light and dark.
2. The pane uses `LiquidGlass` with `variant='sidebar'`. It renders `data-glass='frosted'` in Chromium and Firefox and `data-glass='solid'` under `prefers-reduced-transparency: reduce`, and never creates a displacement filter.
3. In Guided mode the ambient light behind the pane takes the active chapter's accent color, and it changes when the chapter changes. In Flat mode it is neutral. Under reduced transparency it is absent.
4. The search field is a capsule. Rows are concentric rounded rows. The active chapter shows the lens and no colored bar. The list has the soft scroll edge. The separator is a gutter with a capsule grabber.
5. Collapse, restore, drag-resize, `inert`, search persistence and tree keyboard navigation behave as before (existing tests pass).
6. On macOS, Electron windows no longer use `vibrancy: 'sidebar'` and paint the opaque palette background.
7. `npm run lint`, `npm run format:check`, the five type checks, `npm run test:unit`, `npm run test:e2e`, `npm run test:e2e:serve` and Docker `npm run test:visual` pass with inspected baselines.

## Self Validation

1. Run `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run typecheck:tests`, `npm run typecheck:unit`, `npm run typecheck:packages`, `npm run typecheck:configs` and `npm run test:unit`. Confirm that every command exits 0.
2. Run `npm run test:e2e` and `npm run test:e2e:serve`. Confirm 0 failures.
3. Run `npm run test:visual:update` (Docker), open every changed `tests/visual/__screenshots__/*.png` in light and dark, confirm the floating pane, rim, ambient light, capsule search, lens and gutter, then run `npm run test:visual` and confirm it passes.
4. With Playwright against the webapp harness at 1280×800, capture light and dark screenshots of: Guided mode on chapter 1 and on chapter 2 (the ambient light changes color), Flat mode with a selected file, the filtered list scrolled so that rows pass under the header fade, the collapsed sidebar, and `reducedTransparency: 'reduce'` (solid pane, no ambient light). Inspect each one at full size.
5. In the same browser session, evaluate `document.querySelector('[data-variant="sidebar"]').dataset.glass` and confirm `frosted`, then `solid` under emulated reduced transparency. Confirm that no `feDisplacementMap` exists inside the pane.
6. Drag the separator and collapse and restore the sidebar with the toggle. Confirm that the search text is kept.

## Documentation

**Does this plan need to update the documentation or `AGENTS.md`?** Yes:

- `packages/react/AGENTS.md`: the sidebar glass (`glass-sidebar`, `sidebar` variant, page text tokens exception), `rounded-3xl`, `scroll-edge-soft`, and the removal or new role of the `material` sidebar utility.
- `packages/react/src/styles.css` token contract comment: the new tokens.
- The `src/main/window-chrome.ts` doc comments: macOS no longer uses native vibrancy.
- The root `AGENTS.md` and `docs/PRD.md`: only if they describe the sidebar material or the vibrancy (check with `grep`).

## Resource Requirements

### Development Skills

- React 19, Tailwind CSS v4 tokens and CSS materials (`backdrop-filter`, masks).
- Electron `BrowserWindow` options.
- Vitest, Playwright and Cucumber, and Docker visual regression.

### Technical Infrastructure

- Node.js 24, npm workspaces, Playwright Chromium and rootless Docker for `npm run test:visual`.

## Integration Strategy

- No new IPC, HTTP routes, types or XML. The change is in `@self-review/react` (shared by Electron and serve) and in the Electron window options.
- The work starts on the plan 65 head and is rebased onto `main` after PR #219 merges.

## Notes

- Out of scope: a collapse animation for the sidebar, user-selectable glass strength, content scrolling under the sidebar, and changes to the dock or sheet.

## Task Dependencies

```mermaid
graph TD
    001[Task 1: Sidebar glass material] --> 003[Task 3: Floating pane layout]
    002[Task 2: Opaque macOS window] --> 003
    001 --> 004[Task 4: Sidebar contents in the glass idiom]
    003 --> 005[Task 5: Visual baselines and screenshots]
    004 --> 005
```

## Execution Blueprint

**Validation Gates:**
- Reference: `.ai/strikethroo/config/hooks/POST_PHASE.md`

### ✅ Phase 1: Material and window chrome
**Parallel Tasks:**
- ✔️ Task 1: Sidebar glass material: `sidebar` variant, tokens and utilities
- ✔️ Task 2: Opaque macOS window without the legacy sidebar vibrancy

### ✅ Phase 2: Pane and contents
**Parallel Tasks:**
- ✔️ Task 3: Floating sidebar pane, ambient chapter light and gutter separator (depends on: 1, 2)
- ✔️ Task 4: Sidebar contents in the glass idiom (depends on: 1)

### ✅ Phase 3: Verification artifacts
**Parallel Tasks:**
- ✔️ Task 5: Visual baselines and review screenshots (depends on: 3, 4)

### Post-phase Actions
Commit each phase with a conventional commit after its checks pass.

### Execution Summary
- Total Phases: 3
- Total Tasks: 5

## Execution Summary

**Status**: ✅ Completed Successfully
**Completed Date**: 2026-12-17

### Results

The sidebar is a floating pane of regular Liquid Glass. It is inset 8 px from the window's top, leading and bottom edges, with a 16 px radius, the specular rim and a quieter glass shadow. It uses `LiquidGlass` with the new `sidebar` variant, which frosts and never refracts (`data-glass` is `frosted`, or `solid` under reduced transparency; no displacement filter). An ambient light in the guide color of the chapter on stage (the tint in Flat mode) falls from the pane's top edge, under its clearer title-bar strip. The search field is a capsule, rows are concentric `rounded-xl` rows, the active chapter shows the dock's lens, the list has a soft scroll edge, and the separator is a gutter with a capsule grabber. The macOS window is opaque and no longer uses the native `sidebar` vibrancy.

Evidence:

- Lint, format check and the five type checks exit 0. The pre-commit hook ran the five unit suites green on every commit.
- `npm run test:e2e`: 121 passed. `npm run test:e2e:serve`: 9 passed, 1 skipped (desktop equivalence without a packaged app).
- `npm run test:visual:update` in Docker changed the 32 baselines that show the sidebar; each was inspected in both themes. `npm run test:visual`: 30 passed.
- Self Validation: light and dark screenshots of Guided chapter 1 and 2, Flat with a selection, the collapsed sidebar and reduced transparency are in [assets/](assets/). In the same sessions the pane reported `frosted` (and `solid` under emulated reduced transparency) with no `feDisplacementMap`. A separator drag widened the pane from 252 to 328 px; collapse gave 0, restore gave 328, and the search text `auth` was kept.

### Noteworthy Events

- The work started while PR #219 (plan 65) waited for CI, on a worktree at its head. After the merge the branch was rebased onto `main` (the squash commit had the same tree) and the review base commit was captured again.
- `create-feature-branch.cjs` skipped branch creation on the detached worktree HEAD, so the branch `feature/66--liquid-glass-sidebar` was created by hand with the script's naming.
- The repository's commitlint refuses AI attribution trailers, so the commits have none.
- The first phase 1 commit was killed (exit 137) during the pre-commit unit run while other jobs shared the memory cap. Nothing was committed; the retry passed.
- First screenshots showed the ambient light invisible through the dense tint (about 3 % net). The light now falls from the pane's top edge at a peak alpha and fades out over 120 px, under a clearer title-bar strip; `styles.tokens.test.ts` checks that under the first text row it stays within the alpha the contrast pairs test.
- The webapp contrast feature (axe) failed 20 scenarios on the "Changed files" label. axe ignores masks, cannot read gradient fills and did not stack the pane's glass layers over a sibling light. The tint became a solid color with a mask, and the light became the pane's `underlay`, painted under the glass layers; axe then reported no violations and the suite passed.
- Phase 3 ran in the orchestrator session, not in a subagent: it was test runs and image inspection that the orchestrator had to verify itself.
- Code review gate result: `{"kind":"skipped","reason":"review-disabled","detail":"Code review is disabled. Set code_review.enabled to true in config/config.yaml or select Enable code review in Customize to opt in.","action":"continue","codeReview":"Skipped; Code review is disabled. Set code_review.enabled to true in config/config.yaml or select Enable code review in Customize to opt in."}`. No findings to act on. The orchestrator read the cumulative diff instead and rewrapped one comment.

### Necessary follow-ups

- Check the opaque window and the pane on a Mac: the macOS window change is covered by unit tests only, and the traffic lights should sit in the pane's top strip.
