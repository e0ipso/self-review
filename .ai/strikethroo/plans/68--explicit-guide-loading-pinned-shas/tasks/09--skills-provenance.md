---
id: 9
group: "skills"
dependencies: [1, 3]
status: "completed"
created: 2026-12-17
skills:
  - technical-writing
  - typescript
complexity_score: 5
execution_profile: "standard-implementation"
---
# Guide and stack skills write provenance and launch by guide path

## Objective
Make the guide skill always write the diff identity guide mode needs, and make the stack skill launch each step with `self-review <slug>.review.guide.xml -o <slug>.review.xml`.

## Skills Required
Skill-prompt writing and TypeScript (skill helper scripts and bundles).

## Acceptance Criteria
- [ ] `.agents/skills/self-review-guide/SKILL.md`: always writes `repository`; for ranges writes `base-sha` = merge-base (also for a typed two-dot range, without asking) and `head-sha`; for uncommitted diffs writes `base-sha` and `diff-fingerprint`; for PR/MR writes `remote-url`, `remote-forge`, `remote-base-sha`, `remote-head-sha`; writes only plain revision labels in `git-diff-args`; tells the user to launch `self-review <guide.xml>`. No mention of sidecar discovery.
- [ ] A fingerprint helper under `packages/skill-scripts/src` (for example `guide/fingerprint.ts`) reuses core `computeDiffFingerprint` and the loader's diff assembly so it hashes the same bytes as startup; bundled to `.agents/skills/self-review-guide/scripts/*.cjs` and referenced from SKILL.md.
- [ ] `.agents/skills/self-review-stack/SKILL.md` and its `packages/skill-scripts/src/stack` source launch steps with the guide path; step guides carry SHAs.
- [ ] Bundles rebuilt with `npm run build:skills --workspace @self-review/skill-scripts` and committed with the source.
- [ ] A test proves the helper fingerprint equals core's fingerprint for the same repo state.
- [ ] Verification: `npm run test:unit --workspace @self-review/skill-scripts` passes (including `bundle.test.ts`); `npx prettier --check` on changed non-ignored files passes.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
Never edit bundled `.cjs` by hand. `.opencode/skills/self-review-*` symlinks stay.

## Input Dependencies
Task 1 (attributes), task 3 (`computeDiffFingerprint`).

## Output Artifacts
Updated skills and bundles.

## Implementation Notes
<details>
<summary>Details</summary>

- Read `packages/skill-scripts` build config to see how entry points map to `.agents/skills/*/scripts/*.cjs`; add the guide entry the same way as the stack one.
- Helper CLI shape: `node fingerprint.cjs [--staged]` run in the repo, prints the sha256 hex to stdout and the pinned base SHA if useful. It must use the same diff flags and `show-untracked` handling as core's loader (call core's loader function rather than reimplementing git invocation).
- In SKILL.md give exact commands: `git merge-base <a> <b>`, `git rev-parse <b>^{commit}`, `gh pr view --json baseRefOid,headRefOid,url` / `glab mr view` equivalents.
- Stack: search `packages/skill-scripts/src/stack` for the launch command text and `review.guide.xml`.
</details>
