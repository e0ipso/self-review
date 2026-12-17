---
id: 4
group: "sidebar-contents"
dependencies: [1]
status: "completed"
created: 2026-12-17
skills:
  - react-components
  - tailwind-css
complexity_score: 4
---
# Sidebar contents in the glass idiom: capsule search, concentric rows, chapter lens, scroll edge

## Objective
Restyle the inside of the sidebar so that it follows the Liquid Glass idiom: a capsule search field, rows inset 6 px with `rounded-xl` (concentric with the 16 px pane), the dock's lens on the active chapter instead of a colored bar, and a soft scroll edge on the list.

## Skills Required
React components and Tailwind v4 classes.

## Acceptance Criteria
- [ ] `FileTree.tsx`: the search `Input` is `rounded-full` (capsule), same placeholder, icon, `data-testid` and behavior. The scrolling list has the `scroll-edge-soft` utility and enough top and bottom padding (≥ 12 px) that no row is faded at rest.
- [ ] `FileTreeEntry.tsx`: rows have a 6 px horizontal inset from the pane edges and `rounded-xl`. The `aria-selected`/focus selection tokens (`selection`, `selection-unfocused`) stay. Hover uses a quiet token fill (for example `control-hover`) only when not selected.
- [ ] `FileTreeGuideSection.tsx`: the active chapter's `before:` bar in `bg-tint` is gone. The active chapter's header row has the lens: `bg-glass-lens` with the inset highlight of `.guide-dock-lens` (reuse a shared class, do not copy values), `rounded-xl`. Route lines, stations, `GuideStopProgress` and dashed "Everything else" lines are unchanged.
- [ ] Every `data-testid`, `role`, `aria-*` attribute and keyboard behavior is unchanged. Unit tests that asserted the removed bar are updated to assert the lens.
- [ ] Verification: `npx vitest run --config vitest.config.renderer.ts packages/react/src/components/FileTree.test.tsx packages/react/src/components/FileTreeContextMenu.test.tsx packages/react/src/styles.usage.test.ts` plus any `FileTreeGuideSection`/`FileTreeEntry` test files exit 0; `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
`packages/react/src/components/FileTree.tsx`, `FileTreeEntry.tsx`, `FileTreeGuideSection.tsx`, and their tests. `packages/react/src/styles.css` for the lens class if a shared class is needed. Tokens from task 1.

## Input Dependencies
Task 1 (`scroll-edge-soft`, radius tokens).

## Output Artifacts
Restyled sidebar contents. Task 5 updates the visual baselines.

## Implementation Notes
<details>
<summary>Details</summary>

Work in `/home/e0ipso/.t3/worktrees/self-review/liquid-glass-sidebar`. Read `packages/react/AGENTS.md` and the plan first. Do not commit. Format only changed files. Task 3 edits `Layout.tsx` at the same time; do not edit it.

1. Lens: look at `.guide-dock-lens` in `styles.css`. If its look is in that class only, extract the shared part into a class such as `glass-lens` (keeping `.guide-dock-lens` working for the dock) and use it on the chapter row. Do not add a backdrop filter to the lens.
2. Keep the existing text tokens (the pane is dense and task 1 tests contrast for them).
3. The chapter accent is still shown by the station marker and the route line; that is enough emphasis.
4. Test philosophy: test the active-chapter lens (a state change), not static classes on every element. Write a few tests, mostly integration; do not test framework or trivial styling.
</details>
