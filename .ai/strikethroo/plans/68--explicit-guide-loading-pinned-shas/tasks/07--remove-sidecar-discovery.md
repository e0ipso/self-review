---
id: 7
group: "removal"
dependencies: [5, 6]
status: "completed"
created: 2026-12-17
skills:
  - typescript
  - refactoring
complexity_score: 5
execution_profile: "complex-architecture"
---
# Remove sidecar discovery and the guide-file config key

## Objective
Delete implicit guide loading everywhere so a guide loads only from an explicit path.

## Skills Required
TypeScript refactoring across core, config, desktop and serve.

## Acceptance Criteria
- [ ] Removed: `deriveGuidePath`, `resolveGuidePath`, the discovery `loadGuide` in `packages/core/src/guide-loader.ts` (delete the module if nothing remains) and its exports in `index.ts`/`operations.ts`; `AppConfig.guideFile` in `packages/types`; `guideFile` in `packages/config/src/index.ts`; the `guide-file` parsing in `packages/core/src/config.ts`.
- [ ] The config loader reports a leftover `guide-file` key with exactly one diagnostic line and otherwise ignores it (unit test).
- [ ] The sidecar lookup in `src/main/remote-opening-binding.ts` (and `remote-opening.ts` `loadGuide` dependency) is removed; Welcome remote opens load no guide.
- [ ] Serve's Core 2.0.4 guide composition (`startup-composition.ts`/`engine-contract.ts` `guideFile` handling) and the matching `previous-core.test.ts` expectations are removed; other compatibility fallbacks stay. `packages/serve/package.json` core dependency floor points at the core version that ships guide mode (keep `^3.4.0` if the release process bumps it, otherwise note it for the release).
- [ ] Tests that assumed discovery are rewritten or deleted (`guide-loader*.test.ts`, `config*.test.ts`, serve `startup.test.ts`, desktop `startup.test.ts`, `remote-open-handler.test.ts`, `remote-opening.test.ts`, `replacement-readiness.test.ts`, `content-reads.test.ts`, `tests/ui-gallery/ui-gallery.spec.ts`, `tests/recording/retry-stack.ts`). Guide-parser tests move or stay with `guide-parser.test.ts`.
- [ ] `rg -n "guideFile|guide-file|deriveGuidePath|resolveGuidePath" packages src tests` finds only the leftover-key diagnostic and its test.
- [ ] Verification: `npm run lint`, `npm run typecheck`, `npm run typecheck:tests`, `npm run typecheck:unit`, `npm run typecheck:packages`, `npm run typecheck:configs`, and `npm run test:unit` all exit 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
Do not keep discovery code alive to satisfy tests. Keep `MAX_GUIDE_BYTES` and bounded reading (used by guide mode).

## Input Dependencies
Tasks 5 and 6 (hosts no longer call discovery).

## Output Artifacts
A tree with no implicit guide loading.

## Implementation Notes
<details>
<summary>Details</summary>

- Start with `rg -n "guideFile|guide-file|loadGuide|deriveGuidePath|resolveGuidePath" --glob '!node_modules' --glob '!dist'`.
- Config: find where unknown/known keys are parsed in `packages/core/src/config.ts`; follow how other deprecated or invalid keys produce diagnostics (`config-diagnostic-value.test.ts`). Message example: `[config] Ignoring guide-file: guides load only from an explicit path (self-review <guide.xml>)`.
- `packages/react` files mention guides for rendering only; do not change them unless they reference `guideFile`.
- The webapp e2e step file loads guides via fixtures, not discovery; leave it unless it breaks.
- Kenkeep docs are task 10's job.
</details>
