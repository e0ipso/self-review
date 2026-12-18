---
id: 11
group: "core-guide-mode"
dependencies: [3, 9]
status: "completed"
created: 2026-12-18
skills:
  - typescript
  - git
complexity_score: 5
execution_profile: "standard-implementation"
---
# Replace the bundled fingerprint helper with a git-only fingerprint

## Objective
Remove the generated `fingerprint.cjs` bundle (about 11k lines). The uncommitted-guide fingerprint must be reproducible with a documented git and shell one-liner, so the guide skill needs no helper script.

## Skills Required
TypeScript and git plumbing.

## Acceptance Criteria
- [ ] The fingerprint is defined over plain git output and no longer over the loader's parsed text:
  - **Tracked part:** raw stdout bytes of `git -c core.quotePath=true diff --no-color --no-ext-diff --no-textconv --binary --full-index --no-renames --diff-algorithm=myers -U3 --src-prefix=a/ --dst-prefix=b/ [--staged|--cached] <base-sha>`.
  - **Untracked part:** only when the label has no `--staged`/`--cached`. For each path from `git ls-files --others --exclude-standard -z` (in git's order, minus the excluded paths), one line `<blob-sha> <path>\n`, where `<blob-sha>` comes from `git hash-object -- <path>`.
  - **Fingerprint:** sha256 hex of tracked bytes followed by untracked bytes.
  - **Config independence:** config `ignore` and `show-untracked` do not affect the fingerprint.
- [ ] Core computes it with a separate argv-only git invocation in `guide-local.ts`, using the same `fingerprintExclusions` (absolute paths, compared as today). The loader hooks added only for fingerprinting are reverted to their pre-plan form: the `onDiffText` option in `git-diff-loader.ts`, and the per-file `patches` and combined emitter in `synthetic-emitter.ts` / `synthetic-diff.ts`, plus their tests. `git diff 6cb1761 -- packages/core/src/synthetic-emitter.ts packages/core/src/synthetic-diff.ts packages/core/src/git-diff-loader.ts` must show no fingerprint-only leftovers.
- [ ] Deleted:
  - `packages/skill-scripts/src/guide/`
  - the guide entry in `packages/skill-scripts/tsup.config.ts`
  - the fingerprint checks in `packages/skill-scripts/src/stack/bundle.test.ts`
  - `.agents/skills/self-review-guide/scripts/`
- [ ] `.agents/skills/self-review-guide/SKILL.md` gives the exact one-liner in a fenced `sh` block marked `<!-- guide-fingerprint -->`. The block computes `base-sha` (`git rev-parse HEAD`) and the fingerprint, excluding the guide file and review output paths with `:(exclude)` pathspecs. Any remaining helper references are removed.
- [ ] A core test reads that marked block from SKILL.md, runs it with bash in a real temp repo, and asserts the output equals core's fingerprint. Cases: unstaged with an untracked file, guide file excluded, and staged. A further case shows a later edit makes the values differ and triggers the warning.
- [ ] Verification:
  - `npm run test:unit --workspace @self-review/core` and `npm run test:unit --workspace @self-review/skill-scripts` pass.
  - `npm run build:skills --workspace @self-review/skill-scripts` leaves `stack.cjs` fresh.
  - `npm run typecheck:packages` and `npm run typecheck:unit` exit 0.
  - `git diff --shortstat 6cb1761 -- .agents packages/skill-scripts` shows no generated guide bundle.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
- Hash raw bytes (Buffers), not decoded strings, so that non-UTF-8 content matches `sha256sum`.
- Chunk `git hash-object` argv for many files. Never use a shell in core.

## Input Dependencies
Tasks 3 and 9 (the code being replaced).

## Output Artifacts
A git-only fingerprint in core, and the skill one-liner.

## Implementation Notes
<details>
<summary>Details</summary>

- Keep `computeDiffFingerprint`'s role, but feed it the new bytes. Keep `GUIDE_WORKING_TREE_CHANGED` and the mismatch-warning behavior.
- Example one-liner shape (adapt as needed, but the test must run the exact text from SKILL.md):
  `{ git -c core.quotePath=true diff <flags> "$base"; git ls-files --others --exclude-standard -z -- . ':(exclude)review.guide.xml' ':(exclude)review.xml' | while IFS= read -r -d '' p; do printf '%s %s\n' "$(git hash-object -- "$p")" "$p"; done; } | sha256sum | cut -d' ' -f1`
  Run it from the repository root. Core's exclusions are absolute; convert them to root-relative paths for comparison.
- The test can extract the block with a regex on the marker comment, substitute the base/staged/exclusion placeholders the block documents, and run it with `execFileSync('bash', ['-c', script], { cwd })`.
</details>
