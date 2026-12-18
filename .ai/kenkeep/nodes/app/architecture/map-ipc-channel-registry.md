---
type: map
title: IPC channel registry
description: >-
  IPC constants in src/shared/ipc-channels.ts and their electronAPI bindings in
  src/shared/ipc-contract.ts: startup content, content reads, save/quit,
  review start, suggestion apply, and app events.
tags:
  - strikethroo
  - ipc
  - channels
kk_schema_version: 3
kk_id: map-ipc-channel-registry
kk_derived_from:
  - src/shared/ipc-channels.ts
  - src/shared/ipc-contract.ts
kk_relates_to:
  - map-two-process-electron-architecture
  - practice-never-import-electron-directly-in-the-renderer
kk_depends_on: []
kk_confidence: high
---
All channel names are constants on `IPC` in `src/shared/ipc-channels.ts`. `IPC_BINDINGS` in
`src/shared/ipc-contract.ts` maps each `electronAPI` method to one channel and a mode (`send`,
`invoke` or `subscribe`); the type check rejects a method without a binding. `payload-guard:show` is
main-only and is not bridged. Main registers handlers through `createIpcBoundary`
(`src/main/ipc-boundary.ts`).

- Startup content: the renderer sends `diff:request`, `config:request` and `resume:request`; main
  answers with `diff:load` (then `guide:load` when a guide exists), `config:load` (config plus output
  path info) and `resume:load`.
- Content reads: `content:read` (invoke; kinds `file`, `image`, `attachment`, `context`),
  `content:cancel` and `content:refused`. The older per-kind channels `diff:load-file`,
  `diff:load-image`, `attachment:read` and `diff:expand-context` stay for older bridge hosts
  (`src/main/legacy-content-ipc.ts`).
- Save and quit: `review:save` (invoke with `ReviewState`), `review:save-status`,
  `review:save-received`, `review:save-failed`, `app:close-requested` (main → renderer),
  `app:save-and-quit` and `app:discard-and-quit`. `review:submit` and `review:handoff` are the
  legacy submit path.
- Review start: `dialog:pick-directory`, `review:start-directory`, `remote:open-url`,
  `dialog:pick-guide`, `review:start-guide`.
- Suggestions: `suggestion:apply`, `suggestion:choose-destination`.
- Other: `output-path:change`/`output-path:changed`, `find:in-page`/`find:stop`/`find:result`,
  `version-update:request`/`version-update:available`, `open-external`, `app:locale`,
  `app:show-about`, `app:get-info`.

<!-- kk:citations:start -->
# Citations

[1] [src/shared/ipc-channels.ts](../../../../../src/shared/ipc-channels.ts)
[2] [src/shared/ipc-contract.ts](../../../../../src/shared/ipc-contract.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-two-process-electron-architecture](map-two-process-electron-architecture.md)
- Related: [practice-never-import-electron-directly-in-the-renderer](practice-never-import-electron-directly-in-the-renderer.md)
<!-- kk:related:end -->
