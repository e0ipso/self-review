---
id: 10
group: "docs"
dependencies: [7, 8, 9, 11]
status: "completed"
created: 2026-12-17
skills:
  - technical-writing
  - markdown
complexity_score: 3
execution_profile: "docs-and-config"
---
# Documentation and breaking-change note for guide mode

## Objective
Update every user and agent document so it describes explicit guide loading with SHA pinning and records the breaking change.

## Skills Required
Technical writing in Markdown.

## Acceptance Criteria
- [x] `README.md`, `docs/PRD.md`, `docs/user-guide.md`: the `self-review <guide.xml>` invocation, `--` disambiguation, SHA pinning, the uncommitted "working tree changed" warning, desktop-only PR/MR guides, the Welcome guide card, and a breaking-change note (sidecar discovery and `guide-file` removed; `self-review foo.guide.xml` now means guide mode).
- [x] `packages/core/README.md`: new guide-mode APIs, removed discovery APIs and `guide-file`. `packages/serve/README.md`: guide mode, refusal of PR/MR guides, core version requirement.
- [x] `packages/config/src/index.ts` comment no longer mentions `guideFile` (code change already in task 7; fix any leftover comment).
- [x] `AGENTS.md`: rewrite "Keep guides optional, read-only, and separate from review output…" so guides stay read-only and separate from review output but guide mode can block startup.
- [x] Kenkeep: update `.ai/kenkeep/nodes/app/config/map-self-review-yaml-configuration-options.md` and any guide/startup node describing sidecar discovery (`rg -l "sidecar|guide-file" .ai/kenkeep`).
- [x] `.agents/skills/self-review-critique/SKILL.md` no longer describes sidecar discovery; it launches with the guide path when a guide exists and passes the review output path to the guide skill's fingerprint helper (`--output`).
- [x] Verification: `rg -n "guide-file|sidecar" README.md docs packages/*/README.md AGENTS.md .ai/kenkeep` shows only breaking-change notes; `npx prettier --check` on changed files that are not in `.prettierignore` passes.

Use your internal Todo tool to track these and keep on track.

## Technical Requirements
Follow AGENTS.md: no historical counts, commit hashes or line numbers. Respect `.prettierignore` for managed knowledge.

## Input Dependencies
Tasks 7, 8, 9 (final behavior).

## Output Artifacts
Updated docs.

## Implementation Notes
<details>
<summary>Details</summary>

- Verify behavior against the live code and `--help` output before writing.
- Kenkeep nodes are managed; edit their body text only and keep frontmatter format.
</details>
