---
id: 4
group: "core-remote-guide"
dependencies: [2]
status: "completed"
created: 2026-12-17
skills:
  - typescript
  - git
complexity_score: 6
complexity_notes: "Remote lifecycle has cleanup, timeout and cancellation constraints."
execution_profile: "complex-architecture"
---
# Materializer fetch-by-SHA and pinned remote guide sessions

## Objective
Let a remote PR/MR guide load the pinned remote snapshot: fetch `remote-base-sha` and `remote-head-sha` into session-owned refs and start a remote session diffed on those SHAs.

## Skills Required
TypeScript and git plumbing (blobless clones, fetch by SHA).

## Acceptance Criteria
- [x] `materialize` (or a new option on it) accepts pinned SHAs. It reuses a matching clone from `detectExistingClone` or makes a temporary blobless clone, then fetches each SHA by object id into `refs/self-review/<session>/base|head`. No checkout, no working-tree change.
- [x] A SHA that cannot be fetched fails with a typed error whose message says the commit is gone (force-push or GC) and to regenerate the guide or fetch it.
- [x] `startRemoteSession` accepts the pinned SHAs (for example `pinned: { baseSha, headSha }`) and diffs `<base>...<head>` with the existing three-dot semantics. Thread sync maps comments on the pinned head, with existing visible degradation when unavailable.
- [x] Cleanup, timeout and cancellation behave as for live remote sessions on every exit path, including fetch failure.
- [x] Tests in `materializer.test.ts`/`remote-mode.test.ts` with injected git runners cover: fetch-by-SHA argv, existing-clone reuse, temp clone, unfetchable SHA error with cleanup, cancellation.
- [x] Verification: `npm run test:unit --workspace @self-review/core` passes; `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- `packages/core/src/materializer.ts`, `remote-mode.ts`, `remote-temp.ts`. Spawn git with argv arrays.
- Do not depend on `refs/self-review/head` from the run that generated the guide.

## Input Dependencies
Task 2: `classifyGuideSource` remote shape (url, forge, baseSha, headSha).

## Output Artifacts
Pinned remote session API consumed by task 5 (desktop).

## Implementation Notes
<details>
<summary>Details</summary>

- Read `materialize` and the live-ref fetch it does today (look for `refs/self-review/`). Add a branch that runs `git fetch --no-tags <remote> <sha>:refs/self-review/<session>/head` (and base). For a temp clone, `git clone --filter=blob:none --no-checkout <url>` then fetch the SHAs; GitHub and GitLab allow fetching reachable SHAs.
- Verify after fetch with `git cat-file -e <sha>^{commit}`.
- Keep `startRemoteSession` signature backward compatible: add an optional field to `StartRemoteSessionOptions`. When pinned is set, skip resolving the live PR head for the diff, but still use the forge provider for thread sync, mapping on the pinned head.
- Follow existing tests' patterns for injected runners and temp storage (`materializer-effects.test.ts`).
</details>
