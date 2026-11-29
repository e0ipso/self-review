---
type: practice
title: Do not import sibling packages from @self-review/types
description: >-
  The types package is a leaf dependency and must never import from a
  sibling workspace package.
tags:
  - types
  - imports
  - architecture
kk_schema_version: 3
kk_id: practice-do-not-import-sibling-packages-from-self-review-types
kk_derived_from:
  - packages/types/AGENTS.md
kk_relates_to:
  - map-self-review-types-package
kk_depends_on: []
kk_confidence: high
---
`@self-review/types` sits at the bottom of the dependency graph. It must never import from any sibling workspace package (`config`, `core`, `react`, `serve`); `src/index.ts` has no imports at all.

This keeps it usable as a shared contract that both sibling packages and the Electron app can depend on without creating cycles.

<!-- kk:citations:start -->
# Citations

[1] [packages/types/AGENTS.md](../../../../../packages/types/AGENTS.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-self-review-types-package](map-self-review-types-package.md)
<!-- kk:related:end -->
