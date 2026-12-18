---
id: 1
group: "guide-schema"
dependencies: []
status: "completed"
created: 2026-12-17
skills:
  - xml-schema
  - typescript
complexity_score: 4
execution_profile: "standard-implementation"
---
# Add diff-identity provenance attributes to guide schema v2

## Objective
Let a guide state the exact diff it describes. Add optional provenance attributes to guide schema v2, keep the skill asset byte-identical, and expose the parsed values on the `ReviewGuide` type.

## Skills Required
XSD authoring and TypeScript (core parser and shared types).

## Acceptance Criteria
- [x] `GUIDE_XSD_SCHEMA` in `packages/core/src/guide-schema.ts` adds optional root attributes `base-sha`, `head-sha` (40-hex or 64-hex), `diff-fingerprint` (64-hex sha256), `remote-url`, `remote-forge`, `remote-base-sha`, `remote-head-sha` (same types as review XML v3 in `packages/core/src/review-schema.ts`). `git-diff-args` and `repository` stay; their documentation says the label is display-only and `repository` is a location hint.
- [x] The schema prose no longer promises "a guide can never block or fail a review" or "discovered by convention". It says guide mode loads a guide from an explicit path, a guide that fails validation is a hard error in guide mode, and reconciliation of guide contents stays tolerant.
- [x] `.agents/skills/self-review-guide/assets/self-review-guide-v2.xsd` is byte-identical to `GUIDE_XSD_SCHEMA`.
- [x] `ReviewGuide` in `packages/types/src/index.ts` gains an optional `provenance` object (camelCase fields: `gitDiffArgs`, `repository`, `baseSha`, `headSha`, `diffFingerprint`, `remoteUrl`, `remoteForge`, `remoteBaseSha`, `remoteHeadSha`), and `parseGuideXml` in `guide-parser.ts` fills it from the root attributes.
- [x] An old v2 guide without the new attributes still validates and parses.
- [x] Verification: `npx vitest run --config packages/core/vitest.config.ts packages/core/src/xsd-schema.test.ts packages/core/src/guide-parser.test.ts` (or the core workspace's `test:unit` script) passes, and `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Reuse the `RemoteForgeEnum` and SHA patterns from `review-schema.ts`; define equivalent simple types in the guide namespace (`sg:`) because the guide schema does not import the review schema.
- Keep the namespace `urn:self-review-guide:v2`. Do not bump the version.

## Input Dependencies
None.

## Output Artifacts
- Updated guide XSD (core constant and skill asset).
- `ReviewGuide.provenance` type and parser support, consumed by tasks 2, 3, 4 and 9.

## Implementation Notes
<details>
<summary>Details</summary>

1. Read `packages/core/src/review-schema.ts` and copy the SHA and forge simple types (look for `remote-base-sha`, `RemoteForgeEnum`). Name them for example `sg:CommitShaType`, `sg:Sha256HexType`, `sg:RemoteForgeType`.
2. In `GuideType`, after the `repository` attribute, add the seven optional attributes with `<xs:annotation><xs:documentation>` text:
   - `base-sha`: commit the diff starts from; for ranges, the merge-base.
   - `head-sha`: commit the diff ends at; absent for uncommitted diffs.
   - `diff-fingerprint`: sha256 hex of the exact diff text the loader parses (uncommitted diffs only).
   - remote attributes: PR/MR provenance; `remote-base-sha`/`remote-head-sha` pin the snapshot.
3. Rewrite the GuideType documentation and the header "Key concepts" bullet that says the guide is discovered by convention. Search the schema for "never block" / "fail a review" and rewrite. Keep the "Presentation only" section.
4. Copy the constant body exactly to the asset file. Simplest: write a tiny node one-off that imports nothing and extracts the template literal, or edit both files identically. `xsd-schema.test.ts` checks byte equality.
5. In `guide-parser.ts`, `parseGuideXml` already parses the root element; read the attributes from the root and set `guide.provenance` only with the attributes present. Add a parser test that a guide with all attributes yields the expected provenance, and one that an invalid SHA fails validation.
6. Run prettier on changed TS files only. The `.xsd` asset is under `.agents/skills`; respect `.prettierignore`.
</details>
