---
type: practice
title: Do not store renderer state outside React context
description: >-
  All review state (comments, suggestions, viewed flags) lives in the shared
  React UI's context providers; no browser storage or globals.
tags:
  - strikethroo
  - state
  - renderer
kk_schema_version: 3
kk_id: practice-do-not-store-renderer-state-outside-react-context
kk_derived_from:
  - AGENTS.md
  - packages/react/src/ReviewSessionProvider.tsx
kk_relates_to:
  - map-two-process-electron-architecture
kk_depends_on: []
kk_confidence: high
---
Review state lives in the context providers of `packages/react` (`ReviewProvider` in
`src/ReviewSessionProvider.tsx`, backed by a per-provider session store exposed through
`SessionStoreContext`, plus `ConfigContext`). Do not use `localStorage`, `sessionStorage` or any
other browser storage. Do not keep review state in module globals in the renderer.

**Why:** Single source of truth for review state, simpler to reason about, and avoids stale or
duplicated state across components.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../AGENTS.md)
[2] [packages/react/src/ReviewSessionProvider.tsx](../../../../../packages/react/src/ReviewSessionProvider.tsx)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-two-process-electron-architecture](map-two-process-electron-architecture.md)
<!-- kk:related:end -->
