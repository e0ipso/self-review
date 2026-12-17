---
id: 5
group: "desktop"
dependencies: [3, 4]
status: "completed"
created: 2026-12-17
skills:
  - typescript
  - electron
complexity_score: 6
execution_profile: "complex-architecture"
---
# Desktop CLI guide mode (local and remote)

## Objective
Make `self-review <guide.xml> [--resume-from r.xml] [-o out.xml]` in the desktop app load exactly the pinned diff through the shared core API, for local and PR/MR guides, and deliver the validated guide over `IPC.GUIDE_LOAD`.

## Skills Required
TypeScript and Electron main-process startup.

## Acceptance Criteria
- [x] `src/main/cli-parser.ts` `parseAppArgs` calls `detectGuideInvocation`; guide mode is carried on the parsed result. `self-review -- foo.guide.xml` stays git-diff mode. (Done in the async `parseAppInvocation`, which wraps `parseAppArgs`; `parseAppArgs` stays synchronous because `cli-dispatch` needs it before Electron loads.)
- [x] `src/main/startup-operations.ts`/`startup-policy.ts` in guide mode: load and classify the guide, run `loadGuidedLocalReview` for local guides or the pinned remote session (task 4) for remote guides, set `review.guideData` from the validated guide, keep `-o`/config `output-file`/`./review.xml` output resolution against the launch cwd and `--resume-from` behavior unchanged.
- [x] Any `GuideModeError` is a startup failure: clear message on stderr, non-zero exit, no review XML written.
- [x] A fingerprint mismatch warning reaches the renderer through the existing diff payload diagnostics.
- [x] `src/main/cli.ts` help text documents guide mode and `--` disambiguation and no longer mentions sidecar discovery.
- [x] Desktop unit tests (`src/main/startup.test.ts`, `cli-parser` tests) cover guide detection, local load, remote dispatch, refusal exit, and `-- file` legacy.
- [x] Verification: `npx vitest run --config vitest.config.main.ts src/main` passes; `npm run typecheck` exits 0.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Shared logic stays in core; desktop only wires. Import core by relative paths as the desktop does today.
- Legacy mode keeps working but loads no guide (the old `operations.guide` sidecar call is replaced here; full removal of core discovery happens in task 7).

## Input Dependencies
Tasks 3 and 4.

## Output Artifacts
A desktop function that opens a guide by path (reused by task 8 for the Welcome card).

## Implementation Notes
<details>
<summary>Details</summary>

- Trace `prepare()` in `startup-operations.ts`: `parseCliArgs` → `loadConfigWithProvenance` → `resolveOutputTarget` → `resolveStartupDiffArgs` → remote or `resolveStartupSourceAsync`. Insert the guide branch after config/output resolution and before diff-arg resolution.
- `startup-policy.ts` `initializeSuppliedSession` sets `review.guideData = await operations.guide(...)`; in legacy mode set it to null and drop the call; in guide mode use the payload from the guide load.
- Remote guides: look at `src/main/remote-opening.ts` and `remote-mode.ts` usage to start the session with `pinned` SHAs from any cwd.
- Factor the "open guide by path → session" step into one function (for example in `src/main/guide-opening.ts`) so task 8 calls the same code.
- Errors: map `GuideModeError` to `console.error` with its message and exit code 1, consistent with existing startup failure handling.
</details>
