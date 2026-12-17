---
id: 6
group: "window-chrome"
dependencies: [2]
status: "completed"
created: 2026-12-17
skills:
  - react
  - tailwindcss
complexity_score: 6
complexity_notes: "Touches the layout contract (a new bottom content inset mirroring --sr-content-inset-top) plus toolbar and status bar styling. The toolbar and status bar share Layout.tsx, so splitting them would put two parallel tasks on the same file."
execution_profile: "complex-architecture"
---
# Glass toolbar and status bar

## Objective
Make the toolbar a transparent strip with a soft scroll edge holding glass capsule groups, and make the status bar a glass strip that the diff scrolls under through a new bottom content inset.

## Skills Required
React (layout, ResizeObserver-published CSS variables) and Tailwind CSS tokens.

## Acceptance Criteria
- [x] `Layout.tsx` toolbar row: no `border-b border-separator`; `material-toolbar` replaced by a transparent strip with a soft scroll edge (fade + blur under the strip) that keeps the title legible over code. On Linux (`linux:` variant) the strip stays opaque beside the window-controls overlay, as `packages/react/AGENTS.md` requires.
- [x] `Toolbar.tsx`: icon buttons grouped into glass capsule groups; Guided/Flat and split/unified use the glass segmented appearance from task 2 (test ids `view-mode-split`, `view-mode-unified` and the Guided/Flat ones kept); the checks counter and appearance trigger follow the capsule idiom; Finish Review is the prominent capsule.
- [x] Toolbar height unchanged: `--sr-toolbar-height` in `styles.css` still equals the value in `src/main/window-chrome.ts` (`npx vitest run --config vitest.config.main.ts src/main/window-chrome.tokens.test.ts` exits 0).
- [x] `StatusBar.tsx`: no `border-t border-separator`, no opaque `bg-window`; a glass strip (regular glass from task 1, `glass-label*` text since it floats over code). `kbd` chips are capsules on the capsule fill.
- [x] `Layout.tsx` publishes the status strip height as a bottom content inset (e.g. `--sr-content-inset-bottom`), mirroring the `--sr-content-inset-top` mechanism, and the diff scroller extends under the strip with matching bottom scroll padding so the last rows can scroll fully into view. `--sr-guide-dock-inset` keeps working, and the guide dock sits above the strip.
- [x] `InfoBar.tsx` and the other strips under the toolbar: no hard border, glass fill; they still contribute to `--sr-content-inset-top`.
- [x] Layout unit tests cover the bottom inset (publish on resize, removed on unmount), written test-first.
- [x] `npm run test:unit --workspace @self-review/react`, `npm run typecheck:packages` and `npm run typecheck` exit 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Reuse the existing inset publishing code in `Layout.tsx` (around the `--sr-content-inset-top` ResizeObserver, ~line 62-80); do not duplicate it.
- Code that measures the visible diff uses `utils/diff-viewport.ts`; update it if it must subtract the bottom inset, with a unit test.
- Do not edit `ui/popover.tsx` (task 5).

## Input Dependencies
Tasks 1 and 2.

## Output Artifacts
Glass toolbar, glass status strip, bottom content inset.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Read `Layout.tsx` fully, `Toolbar.tsx`, `StatusBar.tsx`, `InfoBar.tsx`, `ReviewShell.tsx`, `utils/diff-viewport.ts`, `GuideDock.tsx` (how it positions above the bottom and publishes `--sr-guide-dock-inset`), and `packages/react/AGENTS.md` notes on the toolbar overlay and Linux opaque toolbar.
2. The soft scroll edge for the toolbar: reuse or extend `scroll-edge-soft` ideas, or a gradient + `backdrop-filter` on the strip with a mask that fades downward. Keep fallbacks (opaque under reduced transparency).
3. The status strip overlays the scroller: move it into the same grid cell/stack as the scroller (like the toolbar row) rather than below it, and add the bottom spacer/padding so content is reachable.
4. E2E navigation scenarios assert element visibility after scrolling; run `npm run test:e2e` locally for the guided and raw-diff navigation features (`npx bddgen && npx playwright test --project webapp --grep <feature>` style, see `playwright.config.ts`) to catch content hidden under the strip.
5. Screenshot light/dark with code scrolled under both strips. Do not regenerate baselines.
6. Do not commit. Format changed files.
</details>
