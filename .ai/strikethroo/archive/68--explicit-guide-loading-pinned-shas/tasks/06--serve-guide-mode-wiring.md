---
id: 6
group: "serve"
dependencies: [3]
status: "completed"
created: 2026-12-17
skills:
  - typescript
  - playwright
complexity_score: 5
execution_profile: "standard-implementation"
---
# Serve CLI guide mode

## Objective
Make `self-review-serve <guide.xml>` load exactly the pinned local diff through the shared core API, refuse PR/MR guides, and return the validated guide and any warning from `GET /api/diff`.

## Skills Required
TypeScript (Node HTTP CLI) and Playwright for serve e2e.

## Acceptance Criteria
- [x] `packages/serve/src/args.ts` uses `detectGuideInvocation`; `-- file` stays legacy.
- [x] `packages/serve/src/startup-resolver.ts` in guide mode calls `loadGuidedLocalReview` before the listener opens and stores the guide on the session; legacy mode loads no guide. Remote guides fail with a typed message ("PR/MR guides are supported only in the desktop app"), non-zero exit, no listener, no output.
- [x] Fingerprint warnings appear in the `/api/diff` diff payload diagnostics.
- [x] Serve usage text documents guide mode.
- [x] `tests/serve/serve-review.spec.ts` launches with the explicit guide path (no sidecar) and adds a case proving the loaded files equal `git diff <base> <head>` in a repo with a later commit and a dirty working tree.
- [x] Serve unit tests (`startup.test.ts`, `server.test.ts`) updated for guide mode and the remote refusal.
- [x] Verification: `npm run test:unit --workspace @self-review/serve` and `npm run test:e2e:serve` pass; `npm run typecheck:packages` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Serve uses installed workspace packages; build core before serve (`npm run build:packages`).
- Do not remove the Core 2.0.4 composition here; task 7 removes it.

## Input Dependencies
Task 3.

## Output Artifacts
Serve guide mode, consumed by task 7 (removal) and task 10 (docs).

## Implementation Notes
<details>
<summary>Details</summary>

- `startup-resolver.ts` `resolveSessionWithHost` currently calls `operations.loadGuide(...)` around line 135. Replace with the guide-mode branch; keep the "Walkthrough guide loaded: N groups" log to stderr.
- Add the new core functions to the serve `engine-contract.ts` operations surface the way other core functions are wired.
- Exit codes and messages: follow existing serve startup error handling.
- In the e2e spec, build the fixture repo with real git, compute `git merge-base`, write the guide with `base-sha`/`head-sha`, add a commit and a dirty edit, then assert the file list in the UI or via `/api/diff`.
</details>
