---
type: map
title: self-review CLI invocations
description: >-
  Review local diffs, files, directories or forge URLs, or fetch comments
  headlessly; both CLIs take -o/--output.
tags:
  - cli
  - flags
kk_schema_version: 3
kk_id: map-self-review-cli-invocations
kk_derived_from:
  - README.md
  - AGENTS.md
  - packages/core/src/startup.ts
kk_relates_to:
  - map-resume-from-for-continuing-a-prior-review
  - map-three-startup-modes-git-directory-welcome
  - practice-hide-untracked-files-by-default-for-staged-cached-reviews
  - practice-never-write-to-stdout-use-stderr-for-all-logging
  - practice-preserve-orphaned-comments-on-resume-never-silently-drop-them
  - practice-show-welcome-screen-when-launched-outside-a-git-repo-with-no-directory-arg
  - practice-treat-self-review-as-a-cli-first-one-shot-tool
kk_depends_on: []
kk_confidence: high
---
Use `self-review --staged`, `self-review main` or `self-review HEAD^` for git diffs; arguments other than self-review's own flags pass to `git diff`. `--resume-from <file>` loads an existing review, and `-o`/`--output <file>` sets the initial output path, which the save dialog can still change. An untracked file argument opens file review; outside a git repo, a directory argument opens directory review, and no argument opens the welcome screen. A GitHub PR or GitLab MR URL as the first positional opens remote review. `self-review fetch-comments <URL> [--all-threads]` writes fetched threads headlessly and must be the first argument. `-h`/`--help` and `-v`/`--version` print to stderr. Output defaults to `./review.xml`.

`self-review-serve` (`packages/serve/src/args.ts`) takes the same git diff arguments, `--resume-from` and `-o`/`--output <file>`, which it keeps for the process. It has no forge URL mode and no `fetch-comments`. The host differences are tabled at the top of `packages/core/src/startup.ts`. Desktop flags are parsed in `src/main/cli-parser.ts`, which also drops leading Chromium switches and macOS `-psn_` arguments.

<!-- kk:citations:start -->
# Citations

[1] [README.md](../../../../../README.md)
[2] [AGENTS.md](../../../../../AGENTS.md)
[3] [packages/core/src/startup.ts](../../../../../packages/core/src/startup.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-resume-from-for-continuing-a-prior-review](map-resume-from-for-continuing-a-prior-review.md)
- Related: [map-three-startup-modes-git-directory-welcome](map-three-startup-modes-git-directory-welcome.md)
- Related: [practice-hide-untracked-files-by-default-for-staged-cached-reviews](practice-hide-untracked-files-by-default-for-staged-cached-reviews.md)
- Related: [practice-never-write-to-stdout-use-stderr-for-all-logging](practice-never-write-to-stdout-use-stderr-for-all-logging.md)
- Related: [practice-preserve-orphaned-comments-on-resume-never-silently-drop-them](practice-preserve-orphaned-comments-on-resume-never-silently-drop-them.md)
- Related: [practice-show-welcome-screen-when-launched-outside-a-git-repo-with-no-directory-arg](practice-show-welcome-screen-when-launched-outside-a-git-repo-with-no-directory-arg.md)
- Related: [practice-treat-self-review-as-a-cli-first-one-shot-tool](practice-treat-self-review-as-a-cli-first-one-shot-tool.md)
<!-- kk:related:end -->
