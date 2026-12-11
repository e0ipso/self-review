# kenkeep Index: app / architecture

↑ Parent: [app](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Never import electron directly in the renderer**](practice-never-import-electron-directly-in-the-renderer.md) to learn about: Renderer must only access IPC via the preload contextBridge electronAPI object. #strikethroo #ipc #security
- Open [**Trigger large-payload guard at configurable file/line thresholds**](practice-trigger-large-payload-guard-at-configurable-file-line-thresholds.md) to learn about: When a diff exceeds \`max-files\` (default 500) or \`max-total-lines\` (default 100000), prompt the user; continuing enables lazy loading. #payload #performance #ux
- Open [**Do not store renderer state outside React context**](practice-do-not-store-renderer-state-outside-react-context.md) to learn about: All review state (comments, suggestions, viewed flags) lives in the shared React UI's context providers; no browser storage or globals. #strikethroo #state #renderer
- Open [**Use ES module imports in the renderer, not require()**](practice-use-es-module-imports-in-the-renderer-not-require.md) to learn about: Renderer code must use ES module import syntax; CommonJS require() is disallowed. #strikethroo #modules #imports
- Open [**Use src/shared/types.ts as the single source of truth for shared types**](practice-use-src-shared-types-ts-as-the-single-source-of-truth-for-shared-types.md) to learn about: Desktop main, preload, and renderer import shared types through src/shared/types.ts, which re-exports packages/types; never duplicate definitions. #strikethroo #types #duplication

## Components (what exists)
- Open [**Two-process Electron architecture**](map-two-process-electron-architecture.md) to learn about: Main process owns startup, the core review session, IPC, and publication; the sandboxed renderer hosts the shared React UI through the preload electronAPI bridge. #strikethroo #architecture #electron
- Open [**IPC channel registry**](map-ipc-channel-registry.md) to learn about: IPC constants in src/shared/ipc-channels.ts and their electronAPI bindings in src/shared/ipc-contract.ts: startup content, content reads, save/quit, review start, suggestion apply, and app events. #strikethroo #ipc #channels
- Open [**Large-payload lazy-loading mode**](map-large-payload-lazy-loading-mode.md) to learn about: When the reviewer continues past the large-payload guard, diff:load carries files without hunks and each file's hunks load on demand when it is expanded. #strikethroo #large-payload #perf

## By topic

### #strikethroo
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**POST_PLAN hook**](../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
### #ipc
- Open [**IPC channel registry**](map-ipc-channel-registry.md) — IPC constants in src/shared/ipc-channels.ts and their electronAPI bindings in src/shared/ipc-contract.ts: startup content, content reads, save/quit, review start, suggestion apply, and app events.
- Open [**Never import electron directly in the renderer**](practice-never-import-electron-directly-in-the-renderer.md) — Renderer must only access IPC via the preload contextBridge electronAPI object.
### #architecture
- Open [**Two-process Electron architecture**](map-two-process-electron-architecture.md) — Main process owns startup, the core review session, IPC, and publication; the sandboxed renderer hosts the shared React UI through the preload electronAPI bridge.
- Open [**Use the ReviewAdapter pattern for platform-specific operations**](../../packages/architecture/react-ui/practice-use-the-reviewadapter-pattern-for-platform-specific-operations.md) — Route expand-context, image loading, output-path changes, publication and Apply through ReviewAdapter.
- Open [**Do not import sibling packages from @self-review/types**](../../packages/types/practice-do-not-import-sibling-packages-from-self-review-types.md) — The types package is a leaf dependency and must never import from a sibling workspace package.
### #channels
- Open [**IPC channel registry**](map-ipc-channel-registry.md) — IPC constants in src/shared/ipc-channels.ts and their electronAPI bindings in src/shared/ipc-contract.ts: startup content, content reads, save/quit, review start, suggestion apply, and app events.
### #duplication
- Open [**Extract shared logic before duplicating across call sites**](../../engineering/code-quality/practice-extract-shared-logic-before-duplicating-across-call-sites.md) — Refactor existing code into reusable utilities before building overlapping features; never copy-paste and modify.
- Open [**Use src/shared/types.ts as the single source of truth for shared types**](practice-use-src-shared-types-ts-as-the-single-source-of-truth-for-shared-types.md) — Desktop main, preload, and renderer import shared types through src/shared/types.ts, which re-exports packages/types; never duplicate definitions.
- Open [**Keep file-type-utils.ts duplicates in sync across core and react**](../../packages/architecture/boundaries/practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react.md) — The file-type detection utilities are intentionally duplicated in core and react; update both copies together.
### #electron
- Open [**Re-exec with headless Ozone for windowless subcommands**](../cli/practice-re-exec-with-headless-ozone-for-windowless-subcommands.md) — Packaged fuses disable RunAsNode, so ELECTRON_RUN_AS_NODE cannot make a subcommand headless; cli-dispatch re-execs.
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](../../engineering/build-and-release/practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.
- Open [**Two-process Electron architecture**](map-two-process-electron-architecture.md) — Main process owns startup, the core review session, IPC, and publication; the sandboxed renderer hosts the shared React UI through the preload electronAPI bridge.
### #imports
- Open [**Do not import from @self-review/core in the react package**](../../packages/architecture/boundaries/practice-do-not-import-from-self-review-core-in-the-react-package.md) — Importing core risks pulling Node-only code into the browser bundle.
- Open [**Do not import sibling packages from @self-review/types**](../../packages/types/practice-do-not-import-sibling-packages-from-self-review-types.md) — The types package is a leaf dependency and must never import from a sibling workspace package.
- Open [**Import only the compiled dist/styles.css from host apps**](../../packages/styling/practice-import-only-the-compiled-dist-styles-css-from-host-apps.md) — src/styles.css and src/build-styles.css are build inputs only; never import them.
### #large-payload
- Open [**Large-payload lazy-loading mode**](map-large-payload-lazy-loading-mode.md) — When the reviewer continues past the large-payload guard, diff:load carries files without hunks and each file's hunks load on demand when it is expanded.
### #modules
- Open [**Use ES module imports in the renderer, not require()**](practice-use-es-module-imports-in-the-renderer-not-require.md) — Renderer code must use ES module import syntax; CommonJS require() is disallowed.
### #payload
- Open [**Trigger large-payload guard at configurable file/line thresholds**](practice-trigger-large-payload-guard-at-configurable-file-line-thresholds.md) — When a diff exceeds \`max-files\` (default 500) or \`max-total-lines\` (default 100000), prompt the user; continuing enables lazy loading.
### #perf
- Open [**Large-payload lazy-loading mode**](map-large-payload-lazy-loading-mode.md) — When the reviewer continues past the large-payload guard, diff:load carries files without hunks and each file's hunks load on demand when it is expanded.
### #performance
- Open [**Trigger large-payload guard at configurable file/line thresholds**](practice-trigger-large-payload-guard-at-configurable-file-line-thresholds.md) — When a diff exceeds \`max-files\` (default 500) or \`max-total-lines\` (default 100000), prompt the user; continuing enables lazy loading.
### #renderer
- Open [**Do not store renderer state outside React context**](practice-do-not-store-renderer-state-outside-react-context.md) — All review state (comments, suggestions, viewed flags) lives in the shared React UI's context providers; no browser storage or globals.
### #security
- Open [**Never import electron directly in the renderer**](practice-never-import-electron-directly-in-the-renderer.md) — Renderer must only access IPC via the preload contextBridge electronAPI object.
- Open [**Spawn git with an argv array, never a shell string**](../../engineering/code-quality/practice-spawn-git-with-an-argv-array-never-a-shell-string.md) — Diff arguments reach git as an argv array through spawn; joining argv into a command line let a command substitution run.
### #state
- Open [**Do not store renderer state outside React context**](practice-do-not-store-renderer-state-outside-react-context.md) — All review state (comments, suggestions, viewed flags) lives in the shared React UI's context providers; no browser storage or globals.
### #types
- Open [**@self-review/types package**](../../packages/types/map-self-review-types-package.md) — Shared TypeScript type definitions for the self-review workspace, with zero runtime dependencies.
- Open [**Keep @self-review/types free of runtime dependencies**](../../packages/types/practice-keep-self-review-types-free-of-runtime-dependencies.md) — The types package must never add runtime dependencies in package.json; it exists solely for type exports.
- Open [**Define shared data structures only in @self-review/types**](../../packages/types/practice-define-shared-data-structures-only-in-self-review-types.md) — Use @self-review/types as the single source of truth for data structures shared across packages and the Electron app.
### #ux
- Open [**Prefill the suggestion proposed-code editor with the original code**](../ui/interactions/practice-prefill-the-suggestion-proposed-code-editor-with-the-original-code.md) — When the user activates a suggestion, prefill the proposed-code field with the original so they can edit in place.
- Open [**Trigger large-payload guard at configurable file/line thresholds**](practice-trigger-large-payload-guard-at-configurable-file-line-thresholds.md) — When a diff exceeds \`max-files\` (default 500) or \`max-total-lines\` (default 100000), prompt the user; continuing enables lazy loading.
- Open [**Differentiate Finish Review from window close**](../ui/lifecycle/practice-differentiate-finish-review-from-window-close.md) — Finish Review saves and exits after publication succeeds. Closing the window via OS shows a Save & Quit / Discard / Cancel dialog when there is unsaved work.