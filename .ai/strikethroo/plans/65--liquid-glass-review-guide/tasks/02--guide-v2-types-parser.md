---
id: 2
group: "guide-schema"
dependencies: [1]
status: "completed"
created: 2026-12-16
skills:
  - typescript
  - data-modeling
complexity_score: 7
complexity_notes: "Type change ripples into core, serve, and desktop tests; kept as one task because types, parser and reconcile must change atomically to compile."
execution_profile: "complex-architecture"
---
# Model, parse, and reconcile v2 guides in core

## Objective
Update the shared guide types, the core parser, reconcile step, and loader to read only v2 guides. A v1, invalid, or missing guide degrades to the flat ungrouped view with a stderr diagnostic.

## Skills Required
TypeScript data modeling across `@self-review/types` and `@self-review/core`.

## Acceptance Criteria
- [x] `packages/types/src/index.ts` models groups with ordered slices: `GuideSlice { path; description; newLines?: {start,end}; oldLines?: {start,end}; notes: GuideNote[] }` and `GuideNote { line; side: 'new'|'old'; text; check?: string }`. Resolved types carry the same slice data. `GuideFileEntry`/`ResolvedGuideFile` are removed or replaced. Doc comments reference v2.
- [x] `parseGuideXml` validates against v2, reads slices and notes through `xml-text.ts` (single decode pass), rejects half-specified ranges and start > end, and returns `{ok:false}` for v1 documents.
- [x] `reconcileGuide` drops slices whose path is not in the diff, keeps multiple slices of the same path across groups (sub-file split), drops empty groups, and appends the implicit "Everything else" group for files no slice mentions. Hunk-level sweeping is task 3's job.
- [x] Loader input budgets, cancellation, and failure tolerance are unchanged.
- [x] All guide fixtures in core, serve, and `src/main` tests use v2. `npm run typecheck:packages` and `npm run test:unit --workspace @self-review/core` and `--workspace @self-review/serve` exit 0. `npx vitest run --config vitest.config.main.ts` exits 0.

## Technical Requirements
Use the exact v2 vocabulary from task 1. Keep `GuideLoadPayload` as the transport (overview + resolved groups); no new IPC channel or HTTP route.

## Input Dependencies
Task 1: v2 XSD and `GUIDE_XSD_SCHEMA`.

## Output Artifacts
v2 types and resolved payload consumed by task 3 and the React tasks.

## Implementation Notes
<details>
- Files: `packages/types/src/index.ts` (Walkthrough Guide Types section), `packages/core/src/guide-parser.ts`, `packages/core/src/guide-loader.ts`, and their tests (`guide-parser.test.ts`, `guide-loader*.test.ts`), plus fixtures found by `grep -rn "self-review-guide:v1\|guide-v1" packages src tests`.
- Add parser tests for: split file across two groups, note with and without check, old-side note, half range rejected, v1 namespace rejected (degrades), whole-file slice.
- Do not touch React code except what is needed for `npm run typecheck:packages`. If React no longer compiles because of removed fields, make the minimum adapter change (for example map the first slice description) and leave a note for task 3; do not build UI.
- Core library code throws typed errors and never calls process.exit. Diagnostics go to stderr via the existing loader path.
</details>
