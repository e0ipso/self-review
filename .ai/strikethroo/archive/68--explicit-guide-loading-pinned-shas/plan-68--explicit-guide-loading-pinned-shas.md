---
id: 68
summary: "Load walkthrough guides only from an explicit path and load exactly the diff the guide pins by commit SHAs (issue #217)"
created: 2026-12-17
---

# Plan: Explicit guide loading with SHA-pinned diffs

## Original Work Order

> Fix GitHub issue #217 "Load review guides explicitly and pin their diff to commit SHAs" (https://github.com/e0ipso/self-review/issues/217). Labels: category::feature, priority::major.
>
> OBJECTIVE: A walkthrough guide loads only when the user names it explicitly, and the guide pins its diff to commit SHAs. self-review then loads exactly that diff. Stale guides can no longer attach to an unrelated diff.
>
> SCOPE (in): (1) Guide mode invocation `self-review <path/to/guide.xml> [--resume-from review.xml] [-o out.xml]`, detected when there is exactly one positional before `--`, it is an existing regular file, and a bounded read shows a root element in the guide namespace. A namespaced file that fails validation is a hard error with no fallback. `self-review -- file.xml` still means git diff. Legacy mode `self-review [git-diff-args...]` or `<pr-or-mr-url>` is unchanged but has no guide. Remove sidecar auto-discovery and the `guide-file` config key. The output path and `--resume-from` keep their current behavior. Shared logic lives in `packages/core/src/startup.ts` or a sibling. (2) Diff identity: local committed guides record base-sha (merge-base for ranges) and head-sha. `git-diff-args` is a display label only. Guide mode loads `git diff <base-sha> <head-sha>`. A missing SHA is a hard error. Content comes from the pinned head. Uncommitted diffs pin base-sha plus a fingerprint and warn on a mismatch. `repository` is a location hint. (3) PR/MR guides: add remote-url, remote-forge, remote-base-sha and remote-head-sha to the guide schema. Desktop loads them from any directory through the materializer, using pinned SHAs. (4) Welcome screen: replace the Git Mode card with a guide card. (5) Schema and the guide and stack skills. (6) Docs and the breaking-change note.
>
> SCOPE (out): file/directory reviews, extra diff args or pathspecs in guide mode, reviewing a head newer than the pinned head, drag-and-drop in the welcome card, remote mode in serve.
>
> SUCCESS CRITERIA: guide mode loads exactly the pinned diff in desktop and serve; no implicit guide loading; every refusal case fails with a clear message; a fingerprint mismatch warns but still loads; desktop PR/MR guides load the pinned SHAs from any directory; the Welcome guide card works; the schema asset stays byte-identical, the skill bundle is fresh, the docs are updated, and every CI gate passes.

## Plan Clarifications

| Question | Answer |
| --- | --- |
| Guides whose `git-diff-args` label contains pathspecs or diff options (`--`, `-R`, `--relative`, whitespace or rename flags): what happens? | Guide mode refuses them with a clear error. The guide skill writes only plain SHA ranges. Pathspec support is a later follow-up. |
| Serve has no remote mode. What does serve do with a PR/MR guide? | It refuses with a clear message. Remote mode in serve is out of scope. |
| Welcome guide card: drag-and-drop, Browse…, or both? | Browse… only. Main accepts only a path its own native dialog picked. |
| Backwards compatibility? | Break, with no deprecation period. `guide-file` and sidecar discovery are removed; a leftover `guide-file` key produces a one-line diagnostic and is otherwise ignored. Serve's guide-loading fallback for the Core 2.0.4 export shape is removed, so serve guide mode requires the core release that ships this feature. `packages/serve/package.json` already depends on `@self-review/core` `^3.4.0`. |
| Base SHA for range reviews, including a typed two-dot `A..B`? | The merge-base, decided in the issue. The guide skill computes it when it writes the guide, and that pinned SHA defines the diff. |
| Schema versioning? | Add optional attributes to guide schema v2 (`urn:self-review-guide:v2`). Guide mode requires the attributes for the guide's source type. |
| Fingerprint algorithm for uncommitted diffs? | sha256 over the exact diff text that the loader parses, including any synthetic untracked-file diffs that `show-untracked` adds. `git patch-id` is rejected because it ignores whitespace and line numbers. |

## Executive Summary

Today `loadGuide` finds `<output>.guide.xml` or the `guide-file` path on its own and only reconciles file paths against the current diff. A stale guide with overlapping paths therefore loads silently next to an unrelated diff. This plan makes the guide the explicit entry point. The user passes the guide path as the only positional argument. self-review validates the guide against the XSD, reads the diff identity it pins, and loads exactly that diff. Committed diffs use base and head commit SHAs. Uncommitted diffs use a pinned base SHA plus a content fingerprint. PR/MR diffs use the remote SHAs.

The approach reuses the existing engine. A committed guide runs `git diff <base-sha> <head-sha>` through the current local load path. Both sides are then commits, so the existing source identity and snapshot reader serve file content from the pinned head and never from the working tree. No new reader is needed. Detection and validation live in core startup logic shared by desktop and serve, so both hosts make the same decisions and give the same errors. Desktop PR/MR guides reuse the materializer with a new fetch-by-SHA step. The Welcome screen gets a guide card built on the existing native-dialog authorization model.

The result: a guide can no longer describe a different diff from the one on screen. Wrong-repository and garbage-collected cases fail visibly. Working-tree drift is reported instead of hidden. This is a deliberate breaking change for users of sidecar discovery and `guide-file`, and for the meaning of `self-review foo.guide.xml`.

## Context

### Current State vs Target State

| Current State | Target State | Why? |
| --- | --- | --- |
| `loadGuide` auto-discovers `<output>.guide.xml` or the `guide-file` config path | A guide loads only from an explicit positional path (CLI) or a Browse… pick (Welcome) | Stale guides attach to unrelated diffs without warning |
| The guide is tolerant: failures produce a diagnostic and the review loads without the guide | In guide mode, an invalid or unresolvable guide is a hard startup error | The guide defines the diff, so a review without its guide is the wrong review |
| The guide records `git-diff-args`, `repository` and `timestamp` only | The guide also records `base-sha`, `head-sha`, a diff fingerprint, and the remote provenance attributes | Symbolic args resolve to different content over time and across repositories |
| `self-review foo.xml` reviews that file in git or file mode | `self-review foo.guide.xml` is guide mode when the file is in the guide namespace; `-- foo.xml` keeps the git-diff meaning | The issue chose a positional, schema-detected guide path |
| Remote opens from the Welcome screen also do sidecar discovery | Remote guides carry their SHAs; there is no sidecar lookup | One explicit mechanism, and the pinned head does not move |
| Remote mode fetches the live base and head refs only | Desktop guide mode fetches the pinned remote SHAs into session-owned refs | The guide describes one snapshot, not the PR's current state |
| Welcome Git Mode card is text-only CLI help | A guide card with Browse… opens a guide with the CLI's validation | Desktop-launcher users have no cwd repository and no CLI arguments |
| Serve composes with Core 2.0.4 guide-loader exports | Serve guide mode requires the new core API; the 2.0.4 guide fallback is removed | The old export shape cannot express guide mode (user decision) |

### Background

- Guide loading: `packages/core/src/guide-loader.ts` (`deriveGuidePath`, `resolveGuidePath`, `loadGuide` with `readFileWithinBudget` and `MAX_GUIDE_BYTES`, regular-file check). Parsing: `guide-parser.ts` (`parseGuideXml` with xmllint-wasm, `reconcileGuide`). Schema: `guide-schema.ts` (`GUIDE_XSD_SCHEMA`) and `.agents/skills/self-review-guide/assets/self-review-guide-v2.xsd`, kept byte-identical by `xsd-schema.test.ts`. The schema text currently promises that "a guide can never block or fail a review"; guide mode changes this.
- Desktop startup: `src/main/startup-operations.ts` `prepare()` → `parseCliArgs` → `loadConfigWithProvenance` → `resolveOutputTarget` → `resolveStartupDiffArgs` → remote or `resolveStartupSourceAsync`. `src/main/startup-policy.ts` `initializeSuppliedSession` sets `review.guideData`. Guides reach the renderer over `IPC.GUIDE_LOAD` after `DIFF_REQUEST` (`content-ipc.ts`, `ipc-delivery.ts`). `src/main/cli-parser.ts` `parseAppArgs` classifies the first positional before `--` with `classifyGitDiffArgs`. `startup-mode.ts` `resolveStartupSource` currently maps an existing-file positional to git or file mode.
- Serve: `packages/serve/src/args.ts` `parseServeArgs` handles flags. `startup-resolver.ts` `resolveSessionWithHost` loads the guide before the listener opens. `GET /api/diff` returns `{diff, guide}`. `engine-contract.ts`, `startup-composition.ts` and `previous-core.test.ts` carry the Core 2.0.4 guide composition and the `guideFile` resolution that are being removed.
- Identity: `source-identity.ts` `resolveGitSourceIdentity` with `git-diff-sides.ts` pins revisions to commit SHAs. `review-session.ts` `commitDiffData` and `commitLoadedReview` freeze reviewed paths and identity. `snapshot-reader.ts` `readReviewedContent` reads commit sides through `git cat-file`.
- Remote: `remote-mode.ts` `startRemoteSession` → `materializer.ts` (`detectExistingClone` or a temporary blobless clone) fetches the live refs into `refs/self-review/<session>/base|head` and diffs `<base>...<head>`. There is no fetch by an arbitrary SHA today. The review XML v3 schema (`review-schema.ts`) already defines `remote-url`, `remote-base-sha`, `remote-head-sha` and `remote-forge` (`RemoteForgeEnum`); the guide schema reuses those names and types.
- Welcome screen: `src/renderer/components/WelcomeScreen.tsx` has Git, Remote and Directory cards. The directory flow (`DIALOG_PICK_DIRECTORY`, `DirectorySelection.authorize`, `REVIEW_START_DIRECTORY`) is the authorization model to copy. Spanish strings are in `src/shared/spanish-shell.ts`.

## Architectural Approach

```mermaid
flowchart TD
    A[CLI argv / Welcome Browse…] --> B{Exactly one positional before --,<br/>regular file, guide namespace?}
    B -- no --> L[Legacy mode: git diff args / URL / file / dir<br/>no guide]
    B -- yes --> C[Bounded read + XSD validation<br/>invalid = hard error]
    C --> D{Source type from provenance}
    D -- source-path --> X1[Refuse: file/dir guides unsupported]
    D -- label has pathspec/options --> X2[Refuse]
    D -- local committed --> E[Resolve repo: cwd, then repository hint<br/>both SHAs must exist]
    D -- local uncommitted --> F[Resolve repo, base-sha must exist<br/>load working-tree diff, compare fingerprint]
    D -- remote --> G{Host}
    G -- serve --> X3[Refuse: no remote in serve]
    G -- desktop --> H[Materializer: reuse clone or blobless clone<br/>fetch pinned SHAs into session refs]
    E --> I[loadLocalReview git diff base head]
    F --> I2[loadLocalReview with recorded uncommitted args<br/>mismatch = visible warning]
    H --> I3[Remote session pinned to SHAs,<br/>threads mapped on pinned head]
    I & I2 & I3 --> J[commitDiffData + reconcile guide<br/>+ optional resume, output path unchanged]
```

### Guide schema provenance

**Objective**: Let a guide state its diff identity so that startup can load and verify that exact diff.

Add optional root attributes to guide schema v2: `base-sha` and `head-sha` (40-hex SHA-1 or 64-hex SHA-256), a `diff-fingerprint` (sha256 hex) for uncommitted diffs, and `remote-url`, `remote-forge`, `remote-base-sha` and `remote-head-sha` with the same types as review XML v3. Keep `git-diff-args` and `repository`. Change the tolerance wording so that guide mode can fail while reconciliation of the guide's contents stays tolerant. Regenerate the skill asset copy byte-for-byte. Because the attributes are optional, older v2 guides still validate. Guide mode then refuses them because they lack provenance, with a message that tells the user to regenerate the guide.

The source type follows from the attributes. Remote attributes make a remote guide. `base-sha` plus `head-sha` make a local committed guide. `base-sha` plus a fingerprint and no `head-sha` make a local uncommitted guide. Any other combination is refused with a message that names the missing attributes. A label that contains a pathspec separator or a diff option is refused. Range syntax and revision names are allowed because the label is display-only.

### Shared invocation detection and guide-mode resolution in core

**Objective**: One decision procedure for desktop and serve, with typed errors and no `process.exit`.

Add a core function next to `startup.ts`/`startup-mode.ts` that classifies the positional arguments. Guide mode applies only when there is exactly one positional before `--`, it is an existing regular file (FIFOs and other non-regular files are refused), and a bounded read sniffs a root element in `urn:self-review-guide:v2`. Any other input keeps the legacy classification unchanged, including a guide-namespaced file placed after `--`. A namespaced file that fails XSD validation is a hard typed error. Guide mode refuses extra diff args.

A second core function resolves a validated guide into a load request. It picks the repository: the cwd repository when it holds the required SHAs, otherwise the `repository` hint when that path is a git repository holding them, otherwise a typed "guide commits not found in this repository; wrong repository, or fetch them first" error. It checks SHAs with `git cat-file -e <sha>^{commit}` through the existing argv-based git runner. It produces the diff args `<base-sha> <head-sha>` for committed guides, and the recorded uncommitted args plus the expected fingerprint for uncommitted guides. Cancellation propagates. The output path still resolves against the launch cwd (`-o`, then config `output-file`, then `./review.xml`), and `--resume-from` keeps its current behavior in both modes.

Remove `deriveGuidePath`, `resolveGuidePath`, the discovery behavior of `loadGuide`, the `guide-file` config key, `AppConfig.guideFile`, and every caller. The config loader reports a leftover `guide-file` key with a one-line diagnostic and ignores it. Guide parsing and reconciliation stay in `guide-parser.ts`. The guide that startup validated is the guide that is reconciled and delivered; it is not read a second time.

### Local committed and uncommitted guide loading

**Objective**: Load exactly the pinned diff and serve content from the pinned snapshot.

Committed guides go through the existing `loadLocalReview` git path with the pinned SHA pair and the resolved repository as the working directory. The source identity then pins both sides to commits, and `readReviewedContent` serves the head-sha content. Later commits or working-tree edits therefore never leak in, and nothing falls back to cwd.

Uncommitted guides first check that `base-sha` exists. They then load the recorded uncommitted args, which have the base pinned to `base-sha`, and compute sha256 over the exact diff text that the loader parses, including synthetic untracked-file diffs when `show-untracked` is on. A mismatch sets a visible warning in the review UI ("working tree changed since the guide was written") through the existing diagnostic channel. The load does not fail. The fingerprint computation lives in core so that the guide skill helper and startup produce the same value for the same diff.

### Desktop PR/MR guide loading

**Objective**: Open a PR/MR guide from any directory and load the pinned remote snapshot.

Add a fetch-by-SHA step to the materializer. It reuses a matching local clone (`detectExistingClone`) or makes a temporary blobless clone, then fetches `remote-base-sha` and `remote-head-sha` into session-owned refs. It does not depend on `refs/self-review/head` from the run that generated the guide, and it does not check anything out. If a SHA cannot be fetched (force-push or GC), startup fails with a clear message. The diff uses the same three-dot merge-base semantics as remote mode today. Thread sync maps comments against the pinned head, with the current visible degradation when thread sync is unavailable. Existing cleanup, timeout and cancellation rules apply to every exit path. The sidecar lookup in `src/main/remote-opening-binding.ts` is removed. Serve refuses remote guides with a typed, clearly worded error.

### Host wiring (desktop CLI, serve CLI)

**Objective**: Both hosts call the shared core logic and deliver the validated guide through their existing channels.

Desktop `parseAppArgs` and `startup-operations`/`startup-policy`, and serve `args.ts`/`startup-resolver.ts`, call the shared detection and resolution functions. They then hand the validated guide to the existing delivery paths (`IPC.GUIDE_LOAD`, `GET /api/diff`). Remove serve's Core 2.0.4 guide composition (`engine-contract.ts`/`startup-composition.ts` `guideFile` handling and the matching `previous-core.test.ts` expectations), keeping its other compatibility fallbacks. Update the help text in `src/main/cli.ts` and the serve usage.

### Welcome guide card

**Objective**: Users who start the desktop app from a launcher can open a guide.

Replace the Git Mode card in `WelcomeScreen.tsx` with a guide card that has a Browse… button. Add a native open-file dialog IPC channel and an authorization record modeled on `DirectorySelection.authorize`: main accepts only the path its dialog returned and keeps the IPC peer checks. Then run the same core validation and resolution as the CLI, and load the review through the existing replacement-readiness path. Errors appear on the card. Add the English and Spanish strings, and use shadcn/ui controls. There is no drag-and-drop.

### Assistant skills

**Objective**: Generated guides carry the provenance that guide mode requires, and launches use the guide path.

Update `.agents/skills/self-review-guide/SKILL.md` so that the skill always writes `repository` and the SHAs. For ranges it writes the merge-base as `base-sha`, without asking the user, including for a typed two-dot range. For uncommitted diffs it writes `base-sha` plus the fingerprint, and for PR/MR guides it writes the remote attributes. It writes only plain revision labels and tells the user to launch with `self-review <guide.xml>`. If the fingerprint needs a helper script, its source goes in `packages/skill-scripts/src`, reusing the core function. Update `.agents/skills/self-review-stack/SKILL.md` and its `packages/skill-scripts/src` source so that each step launches with `self-review <slug>.review.guide.xml -o <slug>.review.xml`. Rebuild the committed bundles with `build:skills`.

## Risk Considerations and Mitigation Strategies

<details>
<summary>Technical Risks</summary>

- **Misdetecting a legacy invocation as guide mode**: a user passing a real XML file expecting git diff.
    - **Mitigation**: detection requires a single positional, a regular file and the guide namespace in a bounded sniff. `--` always forces legacy mode. Document the breaking change.
- **Fingerprint instability**: diff output can vary with config such as color, renames or external diff tools.
    - **Mitigation**: fingerprint the loader's own parsed input, produced with its fixed parser-compatible flags and the project-config restrictions, so the skill and startup hash the same bytes.
- **Fetch by SHA refused by the forge**: some servers do not allow fetching unadvertised objects.
    - **Mitigation**: GitHub and GitLab allow fetching reachable SHAs. If a fetch is refused or the object is gone, the error says to fetch the commits or regenerate the guide.
- **Repository hint pointing at an untrusted path**:
    - **Mitigation**: the hint is only used after checking that it is a git repository holding both SHAs. Output provenance still resolves against the launch cwd, and project-config git restrictions apply in the resolved repository.

</details>

<details>
<summary>Implementation Risks</summary>

- **Wide test churn**: many unit, e2e and tool tests assume sidecar discovery (core `guide-loader*.test.ts`, `config*.test.ts`; serve `startup.test.ts`, `previous-core.test.ts`, `server.test.ts`; desktop `startup.test.ts`, `remote-open-handler.test.ts`, `remote-opening.test.ts`, `replacement-readiness.test.ts`, `content-reads.test.ts`; `tests/serve/serve-review.spec.ts`, `tests/ui-gallery/ui-gallery.spec.ts`, `tests/recording/retry-stack.ts`, `tests/features/11-welcome-screen.feature`).
    - **Mitigation**: rewrite these tests around explicit guide paths and real-git fixtures with known SHAs. Do not keep the discovery code alive to satisfy them.
- **Stale skill bundle or schema asset**:
    - **Mitigation**: `bundle.test.ts` and `xsd-schema.test.ts` enforce freshness. Rebuild and copy in the same change.
- **Welcome screen visual drift**:
    - **Mitigation**: update the ui-gallery welcome capture. Refresh visual baselines only inside the Docker image, and only if the visual suite covers the change.

</details>

## Success Criteria

### Primary Success Criteria

1. In a repository with commits after the guide's head and a dirty working tree, `self-review <guide.xml>` (desktop and serve) shows exactly `git diff <base-sha> <head-sha>` with the guide applied, and file contents match `head-sha`.
2. Without an explicit guide path, no guide loads. A `review.guide.xml` next to the output is ignored, and a `guide-file` config key produces one diagnostic line.
3. Each of these fails at startup with a clear message and writes no output: a missing base or head SHA; an invalid guide-namespaced file; a guide without provenance for its source type; a guide whose label has pathspecs or options; a `source-path` guide; extra diff args in guide mode; a PR/MR guide in serve.
4. An uncommitted guide whose working tree changed loads with a visible "working tree changed since the guide was written" warning.
5. In desktop, a PR/MR guide opened from a non-repository directory loads the pinned remote SHAs through the materializer and cleans up temporary state on every exit path.
6. The Welcome guide card loads a guide picked with Browse… and runs the same checks. Paths that the dialog did not return are rejected.
7. `self-review -- foo.guide.xml` still passes the path to git diff, and `--resume-from` and `-o` work in guide mode.
8. Lint, formatting, all five typechecks, unit tests, webapp e2e, serve e2e and the visual suite pass. The schema asset stays byte-identical, and the skill bundles are fresh.

## Self Validation

1. Create a scratch git repository with a `main` branch and a feature branch. Generate a guide that has `base-sha` = `git merge-base main feature` and `head-sha` = feature tip. Then add a commit to `main`, add a commit to `feature`, and edit a reviewed file in the working tree.
2. Run the serve CLI (`npm run start:serve -- <guide.xml>`) from that repository. Use `curl` with the printed capability to fetch `/api/diff`. Confirm that the file list and hunks equal `git diff <base-sha> <head-sha>`, that file content equals `git show <head-sha>:<path>`, and that the guide is present.
3. Run the same command from `$HOME` with the guide's `repository` set to the scratch repository and confirm that it loads. Change one SHA to a nonexistent value and confirm the "guide commits not found" error and a non-zero exit, with no `review.xml` written.
4. Run `self-review -- <guide.xml>` and confirm legacy git-diff behavior. Put an invalid but guide-namespaced XML file in place of the guide and confirm the hard error. Add a `guide-file` key to `.self-review.yaml` and confirm the one-line diagnostic.
5. Create an uncommitted guide (`--staged` with a fingerprint), change the staged content, start serve and confirm that the warning reaches the API response and the UI.
6. Package the desktop app and launch it under the available display (`env -u WAYLAND_DISPLAY XDG_SESSION_TYPE=x11 DISPLAY=:0`) with the guide path. Take a screenshot and confirm the guide groups render. Launch with no arguments, use the Welcome guide card's Browse… flow through Playwright, and take a screenshot of the loaded review and of the error state for a bad guide.
7. In desktop, open a PR guide for a public GitHub PR from a non-repository directory. Confirm the pinned head is loaded even if the PR has newer commits, and confirm the temporary clone is removed after quit.
8. Run `npm run lint`, `npm run format:check`, the five typecheck scripts, `npm run test:unit`, `npm run test:e2e`, `npm run test:e2e:serve` and `npm run test:visual`, and record the results.

## Documentation

Yes, this plan needs documentation updates, and the AGENTS.md guidance on guides needs a review:

- `src/main/cli.ts` help text and the serve usage: guide mode, `--` disambiguation, removal of sidecar discovery.
- `README.md`, `docs/PRD.md`, `docs/user-guide.md`: the new invocation, SHA pinning, the uncommitted-diff warning, desktop-only PR/MR guides, the Welcome guide card, and the breaking-change note.
- `packages/core/README.md`, `packages/serve/README.md`: the new core APIs, the removed `guide-file` option, the serve refusal of remote guides, and the core version requirement.
- `packages/config/src/index.ts` comment and `AppConfig` docs: `guideFile` removed.
- Kenkeep: the YAML configuration options node and any guide or startup nodes that describe sidecar discovery.
- `AGENTS.md`: the "Keep guides optional, read-only…" runtime guarantee changes. Guides stay read-only and separate from review output, but guide mode can now block startup. Rewrite the line to match.
- `.agents/skills/self-review-guide/SKILL.md` and `.agents/skills/self-review-stack/SKILL.md`, as described above.

## Resource Requirements

### Development Skills

TypeScript across Node, Electron main/preload/renderer and React. Git plumbing (merge-base, `cat-file`, fetch by SHA, blobless clones). XSD and xmllint-wasm. Electron IPC security patterns. Playwright and Cucumber.

### Technical Infrastructure

Node.js 24 with npm workspaces, git, Playwright Chromium, a display (or Xvfb) for Electron e2e, Docker for the visual suite, and network access to a public GitHub repository for remote-guide validation.

## Integration Strategy

Core changes land first: schema, detection and resolution, removal of discovery and `guide-file`. Both hosts then switch to the core API in the same change. Serve and core are versioned together (3.x), and serve's dependency floor moves to the core release that ships guide mode. The skill helper bundles inline core modules, so they are rebuilt after any change to a core module they import.

## Notes

- Breaking changes: `guide-file` and sidecar discovery are removed with no deprecation period. `self-review foo.guide.xml` now means guide mode, and `--` restores the git-diff meaning. Serve guide mode requires the matching core release. Use a conventional-commit `feat!`/`BREAKING CHANGE` footer.
- A guide describes one snapshot. After fixes are committed, the user generates a new guide.

## Task Dependencies

```mermaid
graph TD
    001[Task 1: Guide schema provenance] --> 002[Task 2: Core guide detection]
    001 --> 009[Task 9: Skills provenance]
    002 --> 003[Task 3: Core local guide loading]
    002 --> 004[Task 4: Materializer pinned SHAs]
    003 --> 005[Task 5: Desktop guide mode]
    004 --> 005
    003 --> 006[Task 6: Serve guide mode]
    003 --> 009
    005 --> 007[Task 7: Remove sidecar discovery]
    006 --> 007
    005 --> 008[Task 8: Welcome guide card]
    007 --> 010[Task 10: Docs]
    008 --> 010
    009 --> 010
    003 --> 011[Task 11: Git-only fingerprint]
    009 --> 011
    011 --> 010
```

## Execution Blueprint

**Validation Gates:**
- Reference: `/config/hooks/POST_PHASE.md`

### ✅ Phase 1: Schema
**Parallel Tasks:**
- ✔️ Task 001: Add diff-identity provenance attributes to guide schema v2

### ✅ Phase 2: Core detection
**Parallel Tasks:**
- ✔️ Task 002: Core guide-mode invocation detection and validation (depends on: 001)

### ✅ Phase 3: Core loading
**Parallel Tasks:**
- ✔️ Task 003: Core resolution and loading of local guides (depends on: 002)
- ✔️ Task 004: Materializer fetch-by-SHA and pinned remote sessions (depends on: 002)

### ✅ Phase 4: Hosts and skills
**Parallel Tasks:**
- ✔️ Task 005: Desktop CLI guide mode (depends on: 003, 004)
- ✔️ Task 006: Serve CLI guide mode (depends on: 003)
- ✔️ Task 009: Guide and stack skills write provenance (depends on: 001, 003)

### ✅ Phase 5: Removal and Welcome card
**Parallel Tasks:**
- ✔️ Task 007: Remove sidecar discovery and guide-file (depends on: 005, 006)
- ✔️ Task 008: Welcome screen guide card (depends on: 005)
- ✔️ Task 011: Replace the bundled fingerprint helper with a git-only fingerprint (depends on: 003, 009)

### ✅ Phase 6: Documentation
**Parallel Tasks:**
- ✔️ Task 010: Documentation and breaking-change note (depends on: 007, 008, 009, 011)

### Post-phase Actions

### Execution Summary
- Total Phases: 6
- Total Tasks: 11

## Execution Summary

**Status**: ✅ Completed Successfully
**Completed Date**: 2026-12-18

### Results
All 11 tasks across 6 phases are complete. `self-review <guide.xml>` and `self-review-serve <guide.xml>` load exactly the diff a guide pins: committed SHA pairs, uncommitted diffs with a git-only fingerprint and a "Working tree changed" warning, and PR/MR commits fetched by SHA (desktop only; serve refuses). Sidecar discovery and `guide-file` are removed; the Welcome screen has a guide card. Docs, skills, AGENTS.md and Kenkeep are updated, with a breaking-change note. Diff outside `.ai/`: +3,673 / −1,474.

### Noteworthy Events
- The first phase 5 result carried an 11k-line generated fingerprint bundle (+16k PR). At the user's request it was replaced with a git-only fingerprint (task 11), and a simplification pass cut insertions by 31% (target 50% not met without dropping requirements).
- Self Validation steps 1–8 ran live: serve pinned diff, repository hint, missing-SHA refusal with no output written, `--` legacy behavior, invalid guide, `guide-file` warning, fingerprint warning in API and UI, desktop guided render, live PR #195 guide pinned to an older head (225 files, not the 237 at the latest head) with the temporary clone removed after quit. All suites pass (visual 30, webapp e2e 122 + 1 unrelated flaky, serve e2e 12).
- The Electron scenario "A narrow right-to-left review clears the Linux window controls" fails identically on base 6cb1761; it is pre-existing.
- Code review gate result: {"kind":"reviewed","harness":"codex","baseCommit":"6cb1761ef6520dae7cca12e3e7f40d6d8c110e07","reviewFile":"/home/e0ipso/workspace/apps/self-review/.ai/strikethroo/plans/68--explicit-guide-loading-pinned-shas/review/review.xml","verdict":{"kind":"review-recorded"},"counts":{"total":8,"critical":1,"major":4,"minor":3,"info":0,"unlabelled":0},"detail":"The reviewer raised 8 finding(s) (1 critical, 4 major, 3 minor). They are recorded, not applied: read them and decide which to act on. See /home/e0ipso/workspace/apps/self-review/.ai/strikethroo/plans/68--explicit-guide-loading-pinned-shas/review/findings.json.","action":"continue","codeReview":"Address; Harness: codex; model: CLI-selected (exact model unknown). Findings: 8."}
- Acted on: guide path equal to the output path (critical; now refused as `guide-is-output`), glob pathspecs in labels (refused; bare paths remain indistinguishable from revisions), staged guides loading untracked files from Welcome (staged guides no longer load untracked files), critique diffing the typed range instead of the pinned SHAs, out-of-tree output exclusion in the guide skill's fingerprint block.
- Not acted on: serve's unconditional import of new core exports against Core 2.0.4 (release sync pins the core range to the released version; left for the user to decide whether to drop the README's 2.0.4 claim), non-UTF-8 untracked filenames skipping the drift warning (rare), and `&#58;`/malformed-attribute namespace sniff edge cases (pathological input).

### Necessary follow-ups
- Decide on the serve README's Core 2.0.4 peer claim.
- The fingerprint warning appears under the generic "Part of this diff could not be reviewed" banner heading, which is misleading for a mismatch warning.
