---
id: 3
group: "sidebar-layout"
dependencies: [1, 2]
status: "completed"
created: 2026-12-17
skills:
  - react-components
  - tailwind-css
complexity_score: 5
---
# Floating sidebar pane, ambient chapter light and gutter separator

## Objective
In `Layout.tsx`, render the sidebar as a floating `LiquidGlass` pane (`variant='sidebar'`) inset 8 px from the window's top, leading and bottom edges, with an ambient light in the active chapter's guide color behind it and an 8 px gutter separator with a capsule grabber.

## Skills Required
React components and Tailwind v4 classes.

## Acceptance Criteria
- [x] The sidebar `Panel` keeps `collapsible`, `collapsedSize='0px'`, `defaultSize='260px'`, `minSize='200px'`, `maxSize='420px'`, `onResize`, `inert` while collapsed, and the `FileTreeToggle`/window-controls positions.
- [x] The panel slot paints `bg-window` (no `mac:bg-transparent` on the root, no `mac:material`). Inside it, a `LiquidGlass` with `as='aside'`, `variant='sidebar'`, `rounded-3xl` and an 8 px inset on top, leading and bottom (0 on the trailing side) holds the title-bar drag strip and `<FileTree/>`. It carries an accessible name (for example `aria-label` from the existing "Changed files" gettext/i18n string or a new translated label following the package's i18n pattern).
- [x] An `aria-hidden` ambient light layer sits behind the pane in the slot: a large soft radial gradient whose color is the active chapter's guide accent in Guided mode and `tint` in Flat mode, at `--sr-sidebar-ambient` alpha. It is not rendered (or `display: none`) under `prefers-reduced-transparency: reduce`. Its color change transitions in ≤ 300 ms, with no transition under reduced motion.
- [x] The `Separator` is an 8 px transparent gutter. Its hit area and `focus-ring` stay. On `data-[separator=hover]` it shows a centered 2 px capsule grabber in `label-tertiary`, and on `data-[separator=active]` in `tint`. No permanent 1 px line.
- [x] A unit test in `Layout.test.tsx` asserts: the pane is a `[data-variant="sidebar"]` element inside the sidebar panel; the ambient light's color follows the active chapter (Guided) and is neutral in Flat mode. Existing collapse/restore/inert tests still pass.
- [x] Verification: `npx vitest run --config vitest.config.renderer.ts packages/react/src/components/Layout.test.tsx packages/react/src/styles.usage.test.ts` exits 0; `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- `packages/react/src/components/Layout.tsx` (sidebar `Panel` and `Separator`).
- Guide state: `packages/react/src/context/GuideContext.tsx` (active chapter, guided/flat mode) and `packages/react/src/utils/guide-accents.ts` (`getGuideAccent`). Read how `FileTreeGuideSection.tsx` gets a chapter's accent.
- Tokens from task 1: `bg-glass-sidebar`, `rounded-3xl`, `--sr-sidebar-ambient`.

## Input Dependencies
Task 1 (the `sidebar` variant and tokens). Task 2 (opaque macOS window, so the clear-window classes can go).

## Output Artifacts
The floating pane in the layout. Task 5 updates visual baselines from it.

## Implementation Notes
<details>
<summary>Details</summary>

Work in `/home/e0ipso/.t3/worktrees/self-review/liquid-glass-sidebar`. Read `packages/react/AGENTS.md` and the plan first. Do not commit. Format only changed files. Task 4 edits `FileTree.tsx`, `FileTreeEntry.tsx` and `FileTreeGuideSection.tsx` at the same time; do not edit those files.

1. Pane structure suggestion:
   ```
   <Panel ...>
     <div className='relative h-full bg-window' inert=...>
       <SidebarAmbientLight />            // absolute, aria-hidden, behind
       <LiquidGlass as='aside' variant='sidebar' className='absolute inset-y-2 start-2 end-0 flex flex-col overflow-hidden rounded-3xl text-sidebar-foreground'>
         <div className='window-drag h-[calc(var(--sr-toolbar-height)-8px)] shrink-0' />
         <div className='min-h-0 flex-1'><FileTree/></div>
       </LiquidGlass>
     </div>
   </Panel>
   ```
   The drag strip is 8 px shorter so that the search field stays at the same window offset and the toggle stays centered in the toolbar row (traffic lights on macOS are at y 19 in a 52 px row).
2. Ambient light: a gradient in CSS, for example `radial-gradient(60% 45% at 30% 35%, color-mix(in srgb, var(--accent) calc(var(--sr-sidebar-ambient) * 100%), transparent), transparent 70%)`, where `--accent` is set inline from the accent token variable (for example `var(--sr-guide-3)`). Check how `guide-accents.ts` names the tokens; inline style with a CSS variable reference is allowed (the usage test scans class strings for raw colors). Add the reduced-transparency and reduced-motion rules in `styles.css`, next to the task 1 sidebar rules, with a class such as `sidebar-ambient`.
3. If the guide context is not available (no guide loaded), use the neutral `tint`.
4. TDD: write the `Layout.test.tsx` assertions first, using the existing render helpers in that file.
</details>
