---
id: 2
group: "core-guide-mode"
dependencies: [1]
status: "completed"
created: 2026-12-17
skills:
  - typescript
  - nodejs
complexity_score: 5
execution_profile: "standard-implementation"
---
# Core guide-mode invocation detection and validation

## Objective
Add one shared core procedure that decides whether CLI positionals are a guide invocation, reads and validates the guide, and classifies its source type, with typed errors and no `process.exit`.

## Skills Required
TypeScript and Node filesystem APIs.

## Acceptance Criteria
- [x] New module `packages/core/src/guide-mode.ts` (exported from `packages/core/src/index.ts`) provides:
  - `detectGuideInvocation(positionalsBeforeDashDash, argsAfterDashDash, options)` → `{ kind: 'legacy' } | { kind: 'guide', path }`. Guide mode only when there is exactly one positional before `--`, nothing else, it is an existing regular file, and a bounded sniff shows a root element in `urn:self-review-guide:v2`. A guide-namespaced file after `--` stays legacy. A non-regular file (FIFO, directory) is legacy or refused without blocking.
  - `loadGuideDocument(path, options)` → validated `ReviewGuide` read once with `readFileWithinBudget` and `MAX_GUIDE_BYTES`, then `parseGuideXml`. Invalid, too large or unreadable is a typed `GuideModeError` (hard error).
  - `classifyGuideSource(guide)` → `{ kind: 'local-committed', baseSha, headSha, repository? } | { kind: 'local-uncommitted', baseSha, fingerprint, diffArgs, repository? } | { kind: 'remote', url, forge, baseSha, headSha }`, else a `GuideModeError` naming the missing attributes and telling the user to regenerate the guide.
  - Refusals with clear messages: a `git-diff-args` label containing `--`, a pathspec, or any option except the uncommitted forms the loader already accepts (`--staged`/`--cached`); extra diff args in guide mode.
- [x] `GuideModeError` has a stable `code` per refusal (for example `invalid-guide`, `missing-provenance`, `unsupported-label`, `extra-arguments`) so hosts can map it to exit status and messages.
- [x] Cancellation through an `AbortSignal` propagates.
- [x] Unit tests in `guide-mode.test.ts` with real temp files cover: guide detected; `--` keeps legacy; two positionals stay legacy; non-guide XML stays legacy; invalid namespaced file throws `invalid-guide`; each classification and each refusal.
- [x] Verification: `npm run test:unit --workspace @self-review/core` passes and `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Reuse `readFileWithinBudget` (`bounded-read.ts`), `MAX_GUIDE_BYTES` (`input-budgets.ts`), `parseGuideXml` (`guide-parser.ts`). The sniff reads a small bounded prefix (for example 4 KiB) and checks for the namespace on the root element; it must not parse the whole file.
- Keep it next to `startup.ts`/`startup-mode.ts`; do not change `resolveStartupSource` semantics for legacy inputs.
- "source-path" guides: if the guide has no git provenance but a source path concept appears, refuse as unsupported (file/directory guides are out of scope). In practice a guide with no `base-sha` and no remote attributes is `missing-provenance`.

## Input Dependencies
Task 1: `ReviewGuide.provenance` and the extended schema.

## Output Artifacts
`guide-mode.ts` API consumed by tasks 3, 4, 5, 6 and 8.

## Implementation Notes
<details>
<summary>Details</summary>

- Look at `packages/core/src/startup-mode.ts` (`StartupPathProbe`, `resolveStartupSourceAsync`) for how path probes are injected; accept the same probe style so hosts and tests can inject.
- Look at `packages/core/src/git-diff-args.ts` / `cli-options.ts` for how the first positional is classified today and how `--` is split; reuse their splitting helpers rather than re-parsing argv.
- Sniff: open with the bounded reader at a 4096-byte budget is not right because "too-large" would reject; instead use `fs.promises.open` + `read` of the first 4 KiB after an `fstat` regular-file check (mirror the regular-file check in `bounded-read.ts`). Accept a UTF-8 BOM and an XML declaration/comments before the root. Match `xmlns="urn:self-review-guide:v2"` or a prefixed `xmlns:x=` with the root `x:guide`.
- Label check: split `git-diff-args` with the same tokenizer the loader uses. Allowed tokens: revision names, `A..B`, `A...B`, `--staged`, `--cached`. Anything else starting with `-`, or a `--` token, or more than the allowed tokens → `unsupported-label`.
- Uncommitted classification: `base-sha` + `diff-fingerprint` and no `head-sha`. Return the label tokens as `diffArgs` but with the base pinned: the loader args become `[...uncommittedFlags, baseSha]` (for example `--staged <base-sha>`; for unstaged, `<base-sha>` alone compares the working tree). Document this choice in a short comment.
- Messages must be one line, actionable, and name the guide path.
- Tests: follow `packages/core/AGENTS.md` conventions; colocate the test file.
</details>
