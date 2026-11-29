---
type: practice
title: Keep file-type-utils.ts duplicates in sync across core and react
description: >-
  The file-type detection utilities are intentionally duplicated in core and
  react; update both copies together.
tags:
  - file-type-utils
  - duplication
  - sync
  - utils
kk_schema_version: 3
kk_id: practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react
kk_derived_from:
  - packages/react/AGENTS.md
  - AGENTS.md
kk_relates_to:
  - map-self-review-react-package
kk_depends_on: []
kk_confidence: high
---
`packages/react/src/utils/file-type-utils.ts` is an intentional copy of
`packages/core/src/file-type-utils.ts`. Both export the same detection utilities, among them
`getRenderedTextMode`, `isPreviewableImage`, `isPreviewableSvg` and `getLanguageFromPath`.

When you change one copy, make the same change in the other.

**Why:** the react package cannot import from core, which has Node-only dependencies. See the
comment in the file for the full rationale.

<!-- kk:citations:start -->
# Citations

[1] [packages/react/AGENTS.md](../../../../../../packages/react/AGENTS.md)
[2] [AGENTS.md](../../../../../../AGENTS.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-react-package](map-self-review-react-package.md)
<!-- kk:related:end -->
