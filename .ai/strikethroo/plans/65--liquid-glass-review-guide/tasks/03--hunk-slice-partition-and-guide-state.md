---
id: 3
group: "guide-model"
dependencies: [2]
status: "completed"
created: 2026-12-16
skills:
  - typescript
  - react
complexity_score: 7
complexity_notes: "Deterministic partition algorithm plus context state; both small but tightly coupled."
execution_profile: "complex-architecture"
---
# Partition hunks into chapters and hold session-local guide state

## Objective
Build the pure hunk-level partition that turns resolved v2 groups plus parsed `DiffFile` hunks into chapters, and extend `GuideContext` with active chapter, full-file peek, and check state.

## Skills Required
TypeScript algorithms; React context.

## Acceptance Criteria
- [x] A pure function in `packages/react/src/utils/guide-display.ts` (or a new sibling module) returns chapters: each with name, rationale, implicit flag, and ordered slices `{ file, hunkIndexes, description?, notes (with resolved anchor or fallbackToTop), alsoIn: chapterIndex[] }`.
- [x] Whole-file slice claims all unclaimed hunks of the file; ranged slice claims unclaimed hunks whose old or new span intersects the range; first claim wins.
- [x] All unclaimed hunks (partial files and unmentioned files) land in the trailing implicit "Everything else" chapter. A test proves the union of hunks across chapters equals the diff's hunks with no duplicates.
- [x] Notes whose line is not in the slice's rendered lines are kept with `fallbackToTop: true`.
- [x] `GuideContext` exposes active chapter index (+ setter, next/prev), peek-expanded set keyed by `(chapter, file)`, checked check IDs (+ toggle), and resets all three when `sessionId` changes. Nothing is serialized into review.xml.
- [x] Sidebar sections (`buildGuideDisplaySections`) and `guide-stops.ts` consume the chapter model. `npx vitest run --config vitest.config.renderer.ts packages/react/src/utils packages/react/src/context` (or the react unit command) exits 0.

## Technical Requirements
Hunks are `DiffHunk` with `oldStart/oldLines/newStart/newLines` and `lines`. Stable check IDs: `${chapterIndex}:${path}:${side}:${line}` or equivalent deterministic key.

## Input Dependencies
Task 2 types.

## Output Artifacts
Chapter model and context API used by tasks 6, 7, 8, 9.

## Implementation Notes
<details>
- Keep the function pure and colocated tests in `guide-display.test.ts` / `guide-stops.test.ts`. Cover: CRLF-free normal diff, rename (path is new path), overlapping ranges, deleted-only hunk matched by old range, file with no hunks (binary/new empty) treated as whole-file, stale note.
- Lines with zero-length spans (`newLines: 0`) intersect when start falls in range.
- Update `GuideContext.test.tsx` and `GuideContext.session.test.tsx` for the new state and reset.
- Remove guide-accents usage only if the chapter model makes it dead; otherwise leave it.
- Write tests for: partition algorithm, Everything-else sweep, first-claim, stale note fallback, session reset. Do not write tests for trivial setters.
</details>
