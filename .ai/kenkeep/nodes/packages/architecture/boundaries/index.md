# kenkeep Index: packages / architecture / boundaries

↑ Parent: [architecture](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Do not import from @self-review/core in the react package**](practice-do-not-import-from-self-review-core-in-the-react-package.md) to learn about: Importing core risks pulling Node-only code into the browser bundle. #react #imports #bundling
- Open [**Do not use Node.js APIs in @self-review/react**](practice-do-not-use-node-js-apis-in-self-review-react.md) to learn about: The react package is browser-only; no fs, child_process, or path imports. #react #browser #constraints
- Open [**Keep file-type-utils.ts duplicates in sync across core and react**](practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react.md) to learn about: The file-type detection utilities are intentionally duplicated in core and react; update both copies together. #file-type-utils #duplication #sync #utils
- Open [**Put the types condition first in every package exports block**](practice-put-the-types-condition-first-in-every-package-exports-block.md) to learn about: Export conditions resolve in declaration order, and a misordered block still type-checks at exit 0, so nothing here catches it. #packages #exports #typescript #packaging

## Components (what exists)
- Open [**@self-review/react package**](map-self-review-react-package.md) to learn about: Embeddable React UI layer: diff viewer, file tree, commenting, syntax highlighting. #packages #react #ui
- Open [**npm workspaces packages**](map-npm-workspaces-packages.md) to learn about: Workspace packages: types, config, core, react and serve, and how the Electron app and serve consume them. #strikethroo #packages #workspace

## By topic

### #packages
- Open [**@self-review/types package**](../../types/map-self-review-types-package.md) — Shared TypeScript type definitions for the self-review workspace, with zero runtime dependencies.
- Open [**Keep @self-review/types free of runtime dependencies**](../../types/practice-keep-self-review-types-free-of-runtime-dependencies.md) — The types package must never add runtime dependencies in package.json; it exists solely for type exports.
- Open [**npm workspaces packages**](map-npm-workspaces-packages.md) — Workspace packages: types, config, core, react and serve, and how the Electron app and serve consume them.
### #react
- Open [**Restore collapsed panels inside flushSync**](../../../app/ui/interactions/practice-restore-collapsed-panels-inside-flushsync.md) — react-resizable-panels' expand() only writes to its store; flush the render before measuring rects.
- Open [**Drive resizable panels through the imperative handle in jsdom**](../../../engineering/testing/practice-drive-resizable-panels-through-the-imperative-handle-in-jsdom.md) — react-resizable-panels needs a ResizeObserver stub under jsdom and never fires onResize there.
- Open [**@self-review/react package**](map-self-review-react-package.md) — Embeddable React UI layer: diff viewer, file tree, commenting, syntax highlighting.
### #browser
- Open [**Do not use Node.js APIs in @self-review/react**](practice-do-not-use-node-js-apis-in-self-review-react.md) — The react package is browser-only; no fs, child_process, or path imports.
### #bundling
- Open [**Do not import from @self-review/core in the react package**](practice-do-not-import-from-self-review-core-in-the-react-package.md) — Importing core risks pulling Node-only code into the browser bundle.
### #constraints
- Open [**Do not use Node.js APIs in @self-review/react**](practice-do-not-use-node-js-apis-in-self-review-react.md) — The react package is browser-only; no fs, child_process, or path imports.
### #duplication
- Open [**Extract shared logic before duplicating across call sites**](../../../engineering/code-quality/practice-extract-shared-logic-before-duplicating-across-call-sites.md) — Refactor existing code into reusable utilities before building overlapping features; never copy-paste and modify.
- Open [**Use src/shared/types.ts as the single source of truth for shared types**](../../../app/architecture/practice-use-src-shared-types-ts-as-the-single-source-of-truth-for-shared-types.md) — Desktop main, preload, and renderer import shared types through src/shared/types.ts, which re-exports packages/types; never duplicate definitions.
- Open [**Keep file-type-utils.ts duplicates in sync across core and react**](practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react.md) — The file-type detection utilities are intentionally duplicated in core and react; update both copies together.
### #exports
- Open [**Put the types condition first in every package exports block**](practice-put-the-types-condition-first-in-every-package-exports-block.md) — Export conditions resolve in declaration order, and a misordered block still type-checks at exit 0, so nothing here catches it.
### #file-type-utils
- Open [**Keep file-type-utils.ts duplicates in sync across core and react**](practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react.md) — The file-type detection utilities are intentionally duplicated in core and react; update both copies together.
### #imports
- Open [**Do not import from @self-review/core in the react package**](practice-do-not-import-from-self-review-core-in-the-react-package.md) — Importing core risks pulling Node-only code into the browser bundle.
- Open [**Do not import sibling packages from @self-review/types**](../../types/practice-do-not-import-sibling-packages-from-self-review-types.md) — The types package is a leaf dependency and must never import from a sibling workspace package.
- Open [**Import only the compiled dist/styles.css from host apps**](../../styling/practice-import-only-the-compiled-dist-styles-css-from-host-apps.md) — src/styles.css and src/build-styles.css are build inputs only; never import them.
### #packaging
- Open [**Re-exec with headless Ozone for windowless subcommands**](../../../app/cli/practice-re-exec-with-headless-ozone-for-windowless-subcommands.md) — Packaged fuses disable RunAsNode, so ELECTRON_RUN_AS_NODE cannot make a subcommand headless; cli-dispatch re-execs.
- Open [**Upload release ZIPs using the MakerZIP filenames**](../../../engineering/build-and-release/practice-upload-release-zips-using-the-makerzip-filenames.md) — Upload MakerZIP archives directly by glob without renaming them.
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](../../../engineering/build-and-release/practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.
### #strikethroo
- Open [**PRE_PLAN hook**](../../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**POST_PLAN hook**](../../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
### #sync
- Open [**Keep file-type-utils.ts duplicates in sync across core and react**](practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react.md) — The file-type detection utilities are intentionally duplicated in core and react; update both copies together.
- Open [**Keep the review and guide XSDs in sync with their embedded copies**](../../../review-xml/schema/practice-keep-the-xsd-schema-in-sync-across-its-two-locations.md) — Each on-disk skill XSD must equal its embedded core string (plus a final newline); the OpenCode skill directories stay symlinks.
### #typescript
- Open [**Nine tsc programs behind five typecheck npm scripts**](../../../engineering/build-and-release/map-type-check-programs-and-scripts.md) — typecheck, typecheck:tests, typecheck:unit, typecheck:packages and typecheck:configs cover nine tsconfig programs; the CI lint job gates on all five.
- Open [**Check each package with its own tsconfig; the root program only follows imports**](../../../engineering/build-and-release/practice-check-each-package-with-its-own-tsconfig.md) — The root program includes only src/**/*, so package files the app never imports are covered by typecheck:packages alone.
- Open [**Fix webpack type-checking in the root tsconfig.json, not in a webpack config**](../../../engineering/build-and-release/practice-fix-webpack-type-checking-in-the-root-tsconfig-json-not-in-a-webpack-config.md) — fork-ts-checker defaults configFile to <context>/tsconfig.json and all three webpack configs set context to the project root.
### #ui
- Open [**Force unified view for added and deleted files**](../../../app/ui/previews/practice-force-unified-view-for-added-and-deleted-files.md) — Files with changeType added or deleted always render in unified view regardless of the user's selected mode.
- Open [**@self-review/react package**](map-self-review-react-package.md) — Embeddable React UI layer: diff viewer, file tree, commenting, syntax highlighting.
- Open [**Use shadcn/ui components instead of raw HTML for UI**](../../../app/ui/interactions/practice-use-shadcn-ui-components-instead-of-raw-html-for-ui.md) — All buttons, inputs, dropdowns, dialogs, etc. must use shadcn/ui; no raw HTML equivalents.
### #utils
- Open [**Keep file-type-utils.ts duplicates in sync across core and react**](practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react.md) — The file-type detection utilities are intentionally duplicated in core and react; update both copies together.
### #workspace
- Open [**@self-review/types package**](../../types/map-self-review-types-package.md) — Shared TypeScript type definitions for the self-review workspace, with zero runtime dependencies.
- Open [**npm workspaces packages**](map-npm-workspaces-packages.md) — Workspace packages: types, config, core, react and serve, and how the Electron app and serve consume them.