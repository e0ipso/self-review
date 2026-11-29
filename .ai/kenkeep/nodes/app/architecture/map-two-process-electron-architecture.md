---
type: map
title: Two-process Electron architecture
description: >-
  Main process owns startup, the core review session, IPC, and publication;
  the sandboxed renderer hosts the shared React UI through the preload
  electronAPI bridge.
tags:
  - strikethroo
  - architecture
  - electron
kk_schema_version: 3
kk_id: map-two-process-electron-architecture
kk_derived_from:
  - AGENTS.md
  - src/main/main.ts
  - src/preload/preload.ts
kk_relates_to:
  - map-ipc-channel-registry
  - map-large-payload-lazy-loading-mode
  - practice-do-not-store-renderer-state-outside-react-context
  - practice-never-import-electron-directly-in-the-renderer
  - practice-trigger-large-payload-guard-at-configurable-file-line-thresholds
  - practice-use-es-module-imports-in-the-renderer-not-require
  - practice-use-src-shared-types-ts-as-the-single-source-of-truth-for-shared-types
kk_depends_on: []
kk_confidence: high
---
The desktop app uses Electron's two-process model. The **main process** (`src/main/`) parses CLI
args, makes startup decisions through `packages/core/src/startup.ts`, loads the diff, directory,
file or remote PR/MR with the core engine, and commits it to a `ReviewSession`. It serves the
renderer over IPC. On Finish Review or Save & Quit the renderer pushes its `ReviewState` over
`review:save`; main publishes it through `publishReview` and `QuitController`, and exits only after
publication succeeds.

The **renderer process** (`src/renderer/`) is a thin Electron shell around the shared React UI in
`packages/react`. That UI holds all review state (comments, suggestions, viewed flags) in React
context. The renderer reaches main only through the preload bridge (`src/preload/preload.ts`), which
uses `contextBridge.exposeInMainWorld` to expose a typed `electronAPI` object, wrapped by the
renderer's `ReviewAdapter` (`src/renderer/electron-adapter.ts`).

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../AGENTS.md)
[2] [src/main/main.ts](../../../../../src/main/main.ts)
[3] [src/preload/preload.ts](../../../../../src/preload/preload.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-ipc-channel-registry](map-ipc-channel-registry.md)
- Related: [map-large-payload-lazy-loading-mode](map-large-payload-lazy-loading-mode.md)
- Related: [practice-do-not-store-renderer-state-outside-react-context](practice-do-not-store-renderer-state-outside-react-context.md)
- Related: [practice-never-import-electron-directly-in-the-renderer](practice-never-import-electron-directly-in-the-renderer.md)
- Related: [practice-trigger-large-payload-guard-at-configurable-file-line-thresholds](practice-trigger-large-payload-guard-at-configurable-file-line-thresholds.md)
- Related: [practice-use-es-module-imports-in-the-renderer-not-require](practice-use-es-module-imports-in-the-renderer-not-require.md)
- Related: [practice-use-src-shared-types-ts-as-the-single-source-of-truth-for-shared-types](practice-use-src-shared-types-ts-as-the-single-source-of-truth-for-shared-types.md)
<!-- kk:related:end -->
