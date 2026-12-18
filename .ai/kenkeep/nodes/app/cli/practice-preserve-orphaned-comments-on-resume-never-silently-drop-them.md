---
type: practice
title: Preserve orphaned comments on resume; never silently drop them
description: >-
  Resumed comments whose anchors are outside the loaded diff stay in state,
  show in a labeled section, and keep their anchors on save.
tags:
  - resume
  - comments
  - data-integrity
kk_schema_version: 3
kk_id: practice-preserve-orphaned-comments-on-resume-never-silently-drop-them
kk_derived_from:
  - docs/PRD.md
  - packages/react/src/components/DiffViewer/FileSectionBody.tsx
kk_relates_to:
  - map-self-review-cli-invocations
kk_depends_on: []
kk_confidence: high
---
Preserve prior comments when the current diff no longer contains their anchors. `FileSection` (`packages/react/src/components/DiffViewer/FileSection.tsx`) splits out comments whose recorded range is not in the loaded diff, and `FileSectionBody` renders them in a "Comments outside the current diff" section above the file's diff. Comments for paths absent from the diff get synthetic file entries so they still render (`packages/react/src/context/ReviewContext.test.tsx`). Saving keeps the original anchors and comment data in XML v3. There is no context-based line remapping. Review-level comments have no file; they resume into `ReviewState.reviewLevelComments` and show in the comments sheet. The `orphaned` flag on `ReviewComment` is set by remote-thread reconciliation (`reconcile-remote-feedback.ts`) and is not an XSD attribute.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
[2] [packages/react/src/components/DiffViewer/FileSectionBody.tsx](../../../../../packages/react/src/components/DiffViewer/FileSectionBody.tsx)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-cli-invocations](map-self-review-cli-invocations.md)
<!-- kk:related:end -->
