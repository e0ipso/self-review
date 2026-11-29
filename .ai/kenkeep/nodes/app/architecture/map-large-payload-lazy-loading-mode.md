---
type: map
title: Large-payload lazy-loading mode
description: >-
  When the reviewer continues past the large-payload guard, diff:load carries
  files without hunks and each file's hunks load on demand when it is expanded.
tags:
  - strikethroo
  - large-payload
  - perf
kk_schema_version: 3
kk_id: map-large-payload-lazy-loading-mode
kk_derived_from:
  - packages/core/src/payload-sizing.ts
  - packages/core/src/review-session.ts
  - src/main/presentation.ts
kk_relates_to:
  - map-two-process-electron-architecture
  - practice-trigger-large-payload-guard-at-configurable-file-line-thresholds
kk_depends_on: []
kk_confidence: high
---
`computePayloadStats` and `countTotalLines` (`packages/core/src/payload-sizing.ts`) size the diff.
When a threshold is exceeded and the reviewer chooses Continue, `confirmPayload`
(`src/main/presentation.ts`) sets `payload.isLargePayload`.

`preparePayload` (`packages/core/src/review-session.ts`) then sends file metadata (paths, change
types, stats) with empty `hunks` and `contentLoaded: false` in `diff:load`. The full hunks stay in
the main-process session. Every file section starts collapsed. Expanding one requests its hunks
through `content:read` with kind `file` (legacy hosts use `diff:load-file`), served by
`getFileHunks`. A failed load shows its error and a Retry button and is not repeated automatically
(`packages/react/src/components/DiffViewer/useLazyFileContent.ts`).

<!-- kk:citations:start -->
# Citations

[1] [packages/core/src/payload-sizing.ts](../../../../../packages/core/src/payload-sizing.ts)
[2] [packages/core/src/review-session.ts](../../../../../packages/core/src/review-session.ts)
[3] [src/main/presentation.ts](../../../../../src/main/presentation.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-two-process-electron-architecture](map-two-process-electron-architecture.md)
- Related: [practice-trigger-large-payload-guard-at-configurable-file-line-thresholds](practice-trigger-large-payload-guard-at-configurable-file-line-thresholds.md)
<!-- kk:related:end -->
