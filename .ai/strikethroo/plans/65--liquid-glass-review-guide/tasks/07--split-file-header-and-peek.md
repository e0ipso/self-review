---
id: 7
group: "chapter-stage"
dependencies: [6]
status: "completed"
created: 2026-12-16
skills:
  - react
complexity_score: 5
execution_profile: "standard-implementation"
---
# Split-file header and full-file peek

## Objective
For a file whose hunks span several chapters, show `Partial file · Also in <Chapter> ↗` links and a `Show full file` / `Chapter excerpt` toggle, with no hunk numbers.

## Skills Required
React components.

## Acceptance Criteria
- [x] `FileSectionHeader` shows "Partial file" and one "Also in <Chapter> ↗" button per other owning chapter; clicking switches to that chapter and scrolls to the file.
- [x] Toggle reveals the file's other hunks inline, each group preceded by a quiet marker naming the owning chapter with a jump link; toggling back hides them. State is per (chapter, file) in context.
- [x] Comments and viewed state work on revealed hunks.
- [x] No rendered text contains hunk indexes or "@@" headers beyond the normal diff hunk separator.
- [x] Renderer tests cover the links and the toggle; renderer vitest run and `npm run typecheck:packages` exit 0.

## Technical Requirements
`alsoIn` metadata and peek state come from task 3.

## Input Dependencies
Task 6.

## Output Artifacts
Split-file UI.

## Implementation Notes
<details>
- Files: `FileSectionHeader.tsx`, `FileSectionBody.tsx`, `HunkSeparator.tsx` (marker), localization strings.
- Keep the header compact; the toggle sits at the right like the prototype.
- Coordinate with task 8: you own the header and the hunk filter; do not edit `RawDiffView`/`RawDiffRow` note rendering.
</details>
