---
type: map
title: 'Local startup modes: git, file, directory, welcome'
description: >-
  resolveStartupSource picks git, file, directory or welcome mode from the first
  positional argument and the cwd; a forge URL selects remote mode first.
tags:
  - mode
  - git
  - directory
  - welcome
  - file
kk_schema_version: 3
kk_id: map-three-startup-modes-git-directory-welcome
kk_derived_from:
  - docs/PRD.md
  - packages/core/src/startup-mode.ts
kk_relates_to:
  - map-self-review-cli-invocations
kk_depends_on: []
kk_confidence: high
---
`resolveStartupSource` / `resolveStartupSourceAsync` in `packages/core/src/startup-mode.ts` pick the local mode. The candidate is the first positional of the git diff args (by `classifyGitDiffArgs`, so an option value such as `-S src/x.ts` is never a candidate), resolved against the cwd. A forge PR/MR URL as the first positional is detected earlier by the desktop parser and selects remote mode instead.

- **Git mode**: the candidate is a file tracked in the cwd's repository, or there is no file candidate and the cwd is inside a git repo. Runs `git diff` with the args; untracked files are optionally included.
- **File mode**: the candidate is an existing file that is untracked or outside a git repo. The single file is reviewed as an addition.
- **Directory mode**: the cwd is not a git repo and the candidate is an existing directory. The directory is scanned recursively and every file becomes an addition (`changeType: 'added'`).
- **Welcome mode**: none of the above. Desktop shows a welcome screen with a directory picker; `self-review-serve` refuses to start.

XML output carries `git-diff-args` and `repository` for git sources, and `source-path` for file and directory sources (`packages/core/src/xml-serializer.ts`).

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
[2] [packages/core/src/startup-mode.ts](../../../../../packages/core/src/startup-mode.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-cli-invocations](map-self-review-cli-invocations.md)
<!-- kk:related:end -->
