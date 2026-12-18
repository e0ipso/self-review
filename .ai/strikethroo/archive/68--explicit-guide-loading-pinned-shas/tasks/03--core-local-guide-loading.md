---
id: 3
group: "core-guide-mode"
dependencies: [2]
status: "completed"
created: 2026-12-17
skills:
  - typescript
  - git
complexity_score: 6
complexity_notes: "Touches local loading, source identity and fingerprinting; kept as one task because repository resolution, SHA checks and fingerprint must agree on the same git runner and diff text."
execution_profile: "complex-architecture"
---
# Core resolution and loading of local committed and uncommitted guides

## Objective
Turn a classified local guide into exactly the pinned diff: pick the repository, verify the SHAs, load the diff through the existing local path, compute and compare the uncommitted fingerprint, and return the reconciled guide payload.

## Skills Required
TypeScript and git plumbing.

## Acceptance Criteria
- [ ] `resolveGuideRepository(source, cwd, options)`: uses the cwd repository when `git cat-file -e <sha>^{commit}` succeeds for every required SHA, otherwise the `repository` hint when it is a git repository holding them, otherwise `GuideModeError` code `commits-not-found` with "guide commits not found in this repository; wrong repository, or fetch them first". Git runs through the existing argv-based runner.
- [ ] `computeDiffFingerprint(diffText)` exported from core: sha256 hex over the exact diff text the loader parses, including synthetic untracked-file diffs when `show-untracked` is on.
- [ ] `loadGuidedLocalReview(...)`: committed guides call `loadLocalReview` with args `[baseSha, headSha]` and the resolved repository as cwd; uncommitted guides call it with the pinned uncommitted args, compute the fingerprint, and on mismatch add the diagnostic "Working tree changed since the guide was written" to the payload diagnostics (no failure). Returns the loaded review plus a `GuideLoadPayload` from `reconcileGuide` on the already validated guide (no second read).
- [ ] Content for committed guides comes from `head-sha`: an integration test with a real temp repo (commit after head, dirty working tree) shows the file list equals `git diff <base> <head>` and `readReviewedContent` returns the head-sha bytes.
- [ ] Tests cover: cwd repo; hint repo when cwd is not a repo; missing SHA error; fingerprint match (no warning) and mismatch (warning); cancellation propagates.
- [ ] Verification: `npm run test:unit --workspace @self-review/core` passes; `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Reuse `loadLocalReview` (`startup.ts`), `resolveGitSourceIdentity` (`source-identity.ts`), `readReviewedContent` (`snapshot-reader.ts`), `reconcileGuide` (`guide-parser.ts`), and the git runner in `command-runner.ts`/`git.ts`.
- Project-config git restrictions apply in the resolved repository. Output path still resolves against the launch cwd (not this task's concern, but do not change it).

## Input Dependencies
Task 2: `classifyGuideSource`, `GuideModeError`.

## Output Artifacts
`resolveGuideRepository`, `computeDiffFingerprint`, `loadGuidedLocalReview` consumed by tasks 5, 6 and 9.

## Implementation Notes
<details>
<summary>Details</summary>

- Read `loadLocalReview` in `packages/core/src/startup.ts` and `git-diff-loader.ts` to find where the raw diff text (and synthetic untracked text from `synthetic-diff.ts`) is assembled before parsing. Expose that text to the caller with the smallest change, for example an optional `onDiffText(text)` callback in `LocalReviewLoadOptions` or a returned `diffText` field. Do not change parse behavior.
- If the loader parses the main diff and synthetic diffs separately, define the fingerprint input as their concatenation in loader order and document it in one comment; the skill helper (task 9) will call the same function on the same assembled text.
- Use `node:crypto` `createHash('sha256')`.
- SHA check: `git cat-file -e <sha>^{commit}` with argv, never a shell string. Treat a non-zero exit as missing.
- Hint path: resolve it, check `git rev-parse --show-toplevel` succeeds, then check SHAs there.
- Place the new functions in `guide-mode.ts` or a sibling `guide-local.ts`; export from `index.ts`.
- Tests: real git in a temp dir, following existing real-git tests (see `local-loading.test.ts`, `source-identity.test.ts`).
</details>
