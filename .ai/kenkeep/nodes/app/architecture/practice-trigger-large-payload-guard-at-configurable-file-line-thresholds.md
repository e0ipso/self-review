---
type: practice
title: Trigger large-payload guard at configurable file/line thresholds
description: >-
  When a diff exceeds `max-files` (default 500) or `max-total-lines` (default
  100000), prompt the user; continuing enables lazy loading.
tags:
  - payload
  - performance
  - ux
kk_schema_version: 3
kk_id: practice-trigger-large-payload-guard-at-configurable-file-line-thresholds
kk_derived_from:
  - README.md
  - packages/config/src/index.ts
  - packages/core/src/payload-sizing.ts
  - src/main/presentation.ts
kk_relates_to:
  - map-two-process-electron-architecture
  - map-large-payload-lazy-loading-mode
kk_depends_on: []
kk_confidence: high
---
The guard has two thresholds: `max-files` (default 500) and `max-total-lines` (default 100000),
defined in `packages/config/src/index.ts`. Each accepts `0` to disable that dimension. When either is
exceeded, a "Large Review Detected" dialog shows the file and line counts with Continue and Cancel.
Cancel at startup exits the app. Cancel on a review started from the window (directory pick or
remote URL) leaves the current session unchanged. Continue enters large-payload mode with lazy
content loading.

**Why:** Loading huge diffs eagerly causes memory pressure; the guard gives the user a choice before
committing to a slow load.

**How to apply:** Preserve the cancel-vs-continue semantics and the `0`-disables convention when
touching payload sizing logic.

<!-- kk:citations:start -->
# Citations

[1] [README.md](../../../../../README.md)
[2] [packages/config/src/index.ts](../../../../../packages/config/src/index.ts)
[3] [packages/core/src/payload-sizing.ts](../../../../../packages/core/src/payload-sizing.ts)
[4] [src/main/presentation.ts](../../../../../src/main/presentation.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-two-process-electron-architecture](map-two-process-electron-architecture.md)
- Related: [map-large-payload-lazy-loading-mode](map-large-payload-lazy-loading-mode.md)
<!-- kk:related:end -->
