---
id: 1
group: "guide-schema"
dependencies: []
status: "completed"
created: 2026-12-16
skills:
  - xml-schema
  - typescript
complexity_score: 4
execution_profile: "standard-implementation"
---
# Replace the guide v1 XSD with v2

## Objective
Create `urn:self-review-guide:v2` as the only guide schema. It adds sub-file `<slice>` entries with optional line ranges and line-anchored `<note>` insights with optional `<check>` prompts. Remove v1.

## Skills Required
XML Schema 1.0 authoring; TypeScript to embed the schema string.

## Acceptance Criteria
- [x] `.agents/skills/self-review-guide/assets/self-review-guide-v2.xsd` exists with `targetNamespace="urn:self-review-guide:v2"`; `self-review-guide-v1.xsd` is deleted.
- [x] `GUIDE_XSD_SCHEMA` in `packages/core/src/guide-schema.ts` is byte-identical to the v2 asset.
- [x] `packages/core/src/xsd-schema.test.ts` checks the v2 asset path and passes: `npx vitest run packages/core/src/xsd-schema.test.ts` (or the core workspace equivalent) exits 0.
- [x] A sample v2 document with two groups, one file split by line range across both groups, and a note with a check validates: `xmllint --noout --schema .agents/skills/self-review-guide/assets/self-review-guide-v2.xsd <sample>` exits 0.
- [x] The same sample with the v1 namespace fails validation.

## Technical Requirements
Fixed v2 vocabulary (every later task depends on these names):

- `<guide>` root, same optional attributes as v1 (`timestamp`, `git-diff-args`, `repository`).
- `<overview>` optional, Markdown string.
- `<group name="...">` 0..n: `<rationale>` (required) then `<slice>` 1..n.
- `<slice path="..." [new-start new-end] [old-start old-end]>`: `<description>` (required) then `<note>` 0..n. Line attributes are `xs:positiveInteger`. No range = whole file. A range uses both bounds of one side.
- `<note line="N" side="new|old">`: `<text>` (required, plain prose) then `<check>` (optional, one verification prompt). `side` defaults to `new`.
- No element or attribute that hides, collapses, skips, or gives a verdict, severity, or confidence.

## Input Dependencies
None.

## Output Artifacts
The v2 XSD asset and the embedded `GUIDE_XSD_SCHEMA` string, used by task 2 (parser) and task 10 (skill docs).

## Implementation Notes
<details>
- Copy the v1 file to v2 and edit it. Keep the long explanatory header comment style and update it: document slices, line ranges (inclusive, 1-based, matched against diff hunk spans by intersection), first-claim wins on overlap, unclaimed hunks go to the implicit "Everything else" group, notes anchor to one line, unmatched note anchors show at the top of their slice, and checks are session-local and never written to review.xml.
- Express "both bounds or none" per side with the XSD 1.0 tools you have (attributes are optional; document the pairing rule; the parser in task 2 rejects half-ranges). Do not use XSD 1.1 assertions; `xmllint` does not support them.
- `guide-schema.ts` holds the schema as a template string. Regenerate it from the file so the bytes match. Check how the existing review schema sync test reads the asset and mirror that for v2.
- `git rm` the v1 asset. Search for other v1 path references with `grep -rn "guide-v1" --exclude-dir=node_modules .`; leave non-core references to tasks 2, 10 and 11, but report them.
- Write the sample XML to the scratch directory, not the repo.
</details>
