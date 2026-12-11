---
type: map
title: npm workspaces packages
description: >-
  Workspace packages: types, config, core, react and serve, and how the
  Electron app and serve consume them.
tags:
  - strikethroo
  - packages
  - workspace
kk_schema_version: 3
kk_id: map-npm-workspaces-packages
kk_derived_from:
  - AGENTS.md
  - package.json
  - packages/config/README.md
  - packages/serve/package.json
kk_relates_to:
  - map-self-review-react-package
  - map-self-review-types-package
  - practice-do-not-import-from-self-review-core-in-the-react-package
kk_depends_on: []
kk_confidence: high
---
The project uses npm workspaces to manage packages under `packages/*`:

- `@self-review/types` — shared TypeScript types (zero runtime deps)
- `@self-review/config` — browser-safe default `AppConfig` and the `createDefaultConfig`/`cloneConfig` factories
- `@self-review/core` — Node-only review engine: diff parsing, git, XML, configuration, filesystem
- `@self-review/react` — browser-safe React review UI
- `@self-review/serve` — the HTTP CLI (`self-review-serve`) and its browser client

The Electron app imports `types`, `core` and `react` by relative path to their source, not through workspace symlinks. `src/shared/types.ts` re-exports from `packages/types/src/index` as the canonical type source. `core` and `react` import `config` the same way, and tsup bundles it into each. `serve` is the exception: it resolves `@self-review/core` and `@self-review/react` as installed workspace packages, so its `prebuild` builds both first.

`npm run build:packages` builds types, config, core, then react. `npm start`, `npm run package` and `npm run make` run it first.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../../AGENTS.md)
[2] [package.json](../../../../../../package.json)
[3] [packages/config/README.md](../../../../../../packages/config/README.md)
[4] [packages/serve/package.json](../../../../../../packages/serve/package.json)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-react-package](map-self-review-react-package.md)
- Related: [map-self-review-types-package](../../types/map-self-review-types-package.md)
- Related: [practice-do-not-import-from-self-review-core-in-the-react-package](practice-do-not-import-from-self-review-core-in-the-react-package.md)
<!-- kk:related:end -->
