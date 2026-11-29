---
type: map
title: '--resume-from for continuing a prior review'
description: >-
  Resume overlays recorded comments and viewed state; unanchored comments show
  in a labeled section. No line remapping.
tags:
  - resume
  - cli
kk_schema_version: 3
kk_id: map-resume-from-for-continuing-a-prior-review
kk_derived_from:
  - docs/PRD.md
kk_relates_to:
  - map-self-review-cli-invocations
kk_depends_on: []
kk_confidence: high
---
`--resume-from <file>` (or `--resume-from=<file>`) loads comments and viewed state from an existing v1/v2/v3 XML document over the current diff. Both `self-review` and `self-review-serve` accept it. `loadResumeDocument` / `adoptResumeDocument` in `packages/core/src/startup.ts` put the parsed comments in `session.resumeComments` and the viewed paths in `session.resumeViewedFiles`. Recorded line anchors are applied directly; there is no context-based remapping. Comments whose lines are not in the loaded diff appear in the "Comments outside the current diff" section of their file and keep their anchors on save (see `packages/react/src/components/DiffViewer/FileSection.tsx`).

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-self-review-cli-invocations](map-self-review-cli-invocations.md)
<!-- kk:related:end -->
