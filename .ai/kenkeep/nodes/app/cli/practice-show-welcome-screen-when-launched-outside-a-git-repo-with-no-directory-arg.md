---
type: practice
title: Show welcome screen when launched outside a git repo with no directory arg
description: >-
  Don't error-exit when launched from Finder or an app launcher; show the
  welcome screen with a directory picker instead.
tags:
  - startup
  - launcher
  - welcome
kk_schema_version: 3
kk_id: >-
  practice-show-welcome-screen-when-launched-outside-a-git-repo-with-no-directory-arg
kk_derived_from:
  - docs/PRD.md
  - src/main/cli-parser.ts
kk_relates_to:
  - map-self-review-cli-invocations
kk_depends_on: []
kk_confidence: high
---
When the working directory is not a git repository and no positional file or directory argument is provided, the desktop app must display the welcome screen rather than printing an error and exiting. This is the launcher-friendly path (macOS Finder, Linux desktop entries).

Mode order (`resolveStartupSource` in `packages/core/src/startup-mode.ts`): (1) first positional is an existing file → git mode if git tracks it, else file mode; (2) cwd is inside a git repo → git mode; (3) first positional is an existing directory → directory mode; (4) else → welcome mode. `self-review-serve` has no picker and fails startup in welcome mode. macOS Finder passes `-psn_XXXX` arguments; `extractDesktopArgs` in `src/main/cli-parser.ts` filters them out before parsing.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
[2] [src/main/cli-parser.ts](../../../../../src/main/cli-parser.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-cli-invocations](map-self-review-cli-invocations.md)
<!-- kk:related:end -->
