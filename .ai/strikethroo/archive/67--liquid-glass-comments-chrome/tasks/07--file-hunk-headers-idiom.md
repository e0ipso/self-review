---
id: 7
group: "diff-chrome"
dependencies: [2]
status: "completed"
created: 2026-12-17
skills:
  - react
  - tailwindcss
complexity_score: 4
execution_profile: "standard-implementation"
---
# File headers and hunk separators in the glass idiom

## Objective
Give the sticky file header a glass strip with a soft scroll edge when stuck, tinted chips and capsule actions, and make hunk separators and the expand-context bar quiet, borderless bands with capsule controls.

## Skills Required
React components and Tailwind CSS tokens.

## Acceptance Criteria
- [x] `DiffViewer/FileSectionHeader.tsx`: when stuck (the existing `stuck:` variant), the header is a glass strip with no hard bottom border (soft scroll edge instead); at rest it keeps a quiet separation from the code above. The `material-header` utility is either restyled to this glass idiom or replaced; if replaced, remove the unused utility and its doc lines.
- [x] The change-type badge is a tinted chip; the copy/viewed/comment action buttons have capsule hover fills (task 2 controls).
- [x] `DiffViewer/SplitFileControls.tsx`: `Partial file`, `Also in <Chapter>` and `Show full file` controls are capsules.
- [x] `DiffViewer/HunkSeparator.tsx` and `DiffViewer/ExpandContextBar.tsx`: no hard borders; quiet band; expand controls are capsules; the `@@` text stays legible (AA in the token test if its fill changes).
- [x] Diff rows are unchanged.
- [ ] Test ids, roles, ARIA unchanged; touched unit tests and `npm run test:unit --workspace @self-review/react` exit 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Text on the stuck header floats over code: use the glass label tokens there, or prove AA for the page tokens over the composite in `styles.tokens.test.ts` (the existing material-header pairs show how).

## Input Dependencies
Tasks 1 and 2.

## Output Artifacts
Idiom file headers and hunk separators.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Read `FileSectionHeader.tsx`, `SplitFileControls.tsx`, `HunkSeparator.tsx`, `ExpandContextBar.tsx`, the `material-header` utility and its pairs in `styles.tokens.test.ts`, and the `stuck:` variant / `scroll-state-container` utility in `styles.css`.
2. Screenshot a scrolled diff with a stuck header, light/dark. Do not regenerate baselines.
3. Do not commit. Format changed files.
</details>
