---
id: 8
group: "inline-notes"
dependencies: [4, 6]
status: "completed"
created: 2026-12-16
skills:
  - react
  - css
complexity_score: 5
execution_profile: "standard-implementation"
---
# Inline guide notes and local checks in the diff

## Objective
Render anchored guide notes between diff rows with a gutter-aligned book icon and an optional session-local checkbox, on the distinct `--sr-guide-note` surface.

## Skills Required
React; CSS tokens.

## Acceptance Criteria
- [ ] A note renders directly after its anchored line (new side for added/context, old side for deleted) in unified and split views; unmatched notes render at the top of the slice.
- [ ] Note row: no border box, book icon in the line-number gutter, prose, optional checkbox labeled by the check text; uses `--sr-guide-note` with hairline separators, not the context-line or comment background.
- [ ] Toggling the checkbox updates context check state; nothing is added to the review state or review.xml (test asserts the serialized review is unchanged).
- [ ] Each note row has a stable DOM id for jump-to-note from the Checks sheet.
- [ ] Notes are not rendered in flat mode.
- [ ] Renderer tests cover placement, fallback, and check toggling; renderer vitest run, `styles.usage.test.ts`, and `npm run typecheck:packages` exit 0.

## Technical Requirements
Notes are reviewed-content-adjacent text: render as plain text (no HTML). Review shortcuts stay suppressed while the checkbox has focus only if it is a text input (it is not); ensure Space/Enter on the checkbox does not trigger review shortcuts.

## Input Dependencies
Tasks 4 (tokens), 6 (stage wiring), 3 (note anchors via context).

## Output Artifacts
Note rows and IDs used by task 9.

## Implementation Notes
<details>
- Files: `RawDiffView.tsx`, `RawDiffRow.tsx`, `RawDiffContent.tsx`, maybe a new `GuideNoteRow.tsx` in DiffViewer. Follow how `InlineCommentSlot` inserts rows between lines.
- Use shadcn Checkbox if present in `components/ui`; otherwise the existing checkbox primitive.
- Do not edit FileSectionHeader (task 7 owns it).
</details>
