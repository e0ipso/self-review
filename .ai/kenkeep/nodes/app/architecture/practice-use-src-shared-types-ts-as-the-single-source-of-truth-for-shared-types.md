---
type: practice
title: Use src/shared/types.ts as the single source of truth for shared types
description: >-
  Desktop main, preload, and renderer import shared types through
  src/shared/types.ts, which re-exports packages/types; never duplicate
  definitions.
tags:
  - strikethroo
  - types
  - duplication
kk_schema_version: 3
kk_id: >-
  practice-use-src-shared-types-ts-as-the-single-source-of-truth-for-shared-types
kk_derived_from:
  - AGENTS.md
  - src/shared/types.ts
kk_relates_to:
  - map-two-process-electron-architecture
kk_depends_on: []
kk_confidence: high
---
The canonical shared types (`DiffFile`, `DiffHunk`, `DiffLine`, `ReviewComment`, `Suggestion`,
`ReviewState`, `AppConfig`, `CategoryDef`, `PayloadStats` and others) are defined in
`packages/types/src/index.ts`. Desktop code imports them only through `src/shared/types.ts`, which
re-exports them and adds the Electron-only bridge types (`ElectronAPI`, `AppInfo`). It is the only
file under `src/` that imports `packages/types` directly.

**Why:** Prevents drift between main and renderer over the IPC contract.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../AGENTS.md)
[2] [src/shared/types.ts](../../../../../src/shared/types.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-two-process-electron-architecture](map-two-process-electron-architecture.md)
<!-- kk:related:end -->
