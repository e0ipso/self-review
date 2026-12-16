---
id: 6
group: "chapter-stage"
dependencies: [3]
status: "completed"
created: 2026-12-16
skills:
  - react
  - typescript
complexity_score: 7
complexity_notes: "Replaces the guided layout and removes several components; sidebar sync included because it shares the active-chapter wiring."
execution_profile: "complex-architecture"
---
# Render Guided mode as a one-chapter Chapter Stage

## Objective
In Guided mode, `DiffViewer` shows only the active chapter's slices under a compact chapter header and above a footer link, replacing the scroll wall, overview panel, dialog, chapter divider, and status-bar HUD.

## Skills Required
React components; TypeScript.

## Acceptance Criteria
- [x] Chapter header: left-aligned 18px semibold title, quiet tabular "N of M" on the right, 13px rationale under it, aligned with the sticky file bar. No big numeral, accent bar, uppercase eyebrow, or pill chips.
- [x] Only hunks the chapter owns render per file slice; flat mode is unchanged.
- [x] Footer links to the next chapter; on the last chapter it opens the Journey (call a context action; task 9 wires the sheet).
- [x] `GuideOverviewPanel`, `GuideOverviewDialog`, `GuideChapterDivider`, `GuideRouteHud` and their StatusBar usage are deleted, with their now-dead helpers and tests. Overview Markdown/Mermaid rendering (`GuideOverviewContent`, `GuideMarkdownParts`) stays available for the Journey sheet.
- [x] `FileTreeGuideSection` shows chapters and slices; clicking a chapter or file activates that chapter and scrolls to the slice; the active chapter is highlighted.
- [x] Focus moves to the chapter header on chapter change.
- [x] Renderer unit tests cover chapter switching and sidebar activation. `npm run typecheck:packages`, `npm run lint`, and the renderer vitest run exit 0.

## Technical Requirements
Use the context API from task 3. Strings go through `packages/react/src/localization/english.ts` (and the Spanish file in `src/shared/spanish-review.ts` if it mirrors keys). Use shadcn/ui primitives for controls.

## Input Dependencies
Task 3.

## Output Artifacts
Chapter Stage layout used by tasks 7, 8, 9, 11.

## Implementation Notes
<details>
- Start from `packages/react/src/components/DiffViewer/DiffViewer.tsx`, `FileSection.tsx`, `FileSectionBody.tsx`, `StatusBar.tsx`, `FileTreeGuideSection.tsx`, `GuideItinerary.tsx`, `GuideStation.tsx`, `GuideStopProgress.tsx`, `hooks/useGuideStops.ts`. Decide per file whether it survives; delete what the new layout makes dead.
- Pass a hunk filter (owned hunk indexes) down to the file body; do not copy diff data.
- Viewed state and comment authoring must keep working inside the stage.
- Reference look: plan assets prototype.html and prototype-light.png.
</details>
