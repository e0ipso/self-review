---
id: 8
group: "contrast-rule"
dependencies: [2, 3]
status: "completed"
created: 2026-12-17
skills:
  - playwright
  - react
complexity_score: 4
execution_profile: "standard-implementation"
---
# Relaxed field-boundary rule and borderless glass fields

## Objective
Encode the user's relaxed field rule in the contrast e2e test, make the sidebar search field borderless, and cover the composer editor field with the same check.

## Skills Required
Playwright/Cucumber e2e and React.

## Acceptance Criteria
- [x] `tests/webapp-steps/14-color-contrast.steps.ts`: a field passes when (a) its border reaches 3:1 against the backdrop and the fill, or (b) its fill composited over the backdrop reaches 3:1, or (c) it has a leading icon or placeholder at AA text contrast (4.5:1, composited) AND a 2 px focus outline at 3:1 against the backdrop. Translucent colors (`rgba(...)`) are composited over their backdrop before comparing; the `contrast()` helper no longer silently drops alpha.
- [x] The selected-segment assertion (3:1 selected boundary vs track, unselected border transparent) is kept and still passes with the glass segmented control.
- [x] The step text and `tests/webapp-features/14-color-contrast.feature` wording match the new rule (rename the step if needed) and a scenario (both themes) checks the composer editor field after opening a draft.
- [x] `packages/react/src/components/FileTree.tsx`: the search field (`file-search`) is borderless with the glass field style from task 2 and passes rule (c).
- [x] `npx bddgen && npx playwright test --project webapp tests/webapp-features/14-color-contrast.feature` (or the equivalent grep; check `playwright.config.ts` for the project name and generated paths) exits 0 in both themes.
- [x] `npm run typecheck:tests` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Keep the axe `color-contrast` scenarios unchanged.
- Rule (c) must check real rendered values (`getComputedStyle` on the icon/`::placeholder`), not hard-coded tokens.

## Input Dependencies
Task 2 (glass field style), task 3 (composer editor field).

## Output Artifacts
Updated contrast feature and steps; borderless sidebar search.

## Implementation Notes
<details>
<summary>Detailed guidance</summary>

1. Read the whole steps file and the feature. The current check walks up to the first non-transparent ancestor for the backdrop; keep that, but composite semi-transparent ancestors correctly (walk up and blend until an opaque color is reached).
2. Placeholder color: `getComputedStyle(input, '::placeholder').color`. The leading icon is the search icon element next to the input in `FileTree.tsx`; for the composer, MDEditor's textarea placeholder.
3. Write the new assertions first and watch the current bordered field still pass (a), then remove the border and confirm (c) passes; this is the RED/GREEN for this task.
4. The sidebar paragraph in `packages/react/AGENTS.md` mentions the search keeping `control-border`; leave doc edits to task 9 but note the change in your report.
5. Do not commit. Format changed files.
</details>
