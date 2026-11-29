---
type: practice
title: Do not import from @self-review/core in the react package
description: Importing core risks pulling Node-only code into the browser bundle.
tags:
  - react
  - imports
  - bundling
kk_schema_version: 3
kk_id: practice-do-not-import-from-self-review-core-in-the-react-package
kk_derived_from:
  - packages/react/AGENTS.md
  - packages/react/src/architecture.test.ts
kk_relates_to:
  - map-self-review-react-package
  - map-npm-workspaces-packages
kk_depends_on: []
kk_confidence: high
---
Never import from `@self-review/core` inside `@self-review/react`, even a single function. Core has Node-only dependencies, and any import risks pulling Node code into the browser bundle.

For shared type definitions, use `@self-review/types` instead.

`packages/react/src/architecture.test.ts` enforces this: it fails on any runtime (non-type-only) import of `@self-review/core` or a `@self-review/core/*` subpath, and on relative imports that leave `packages/react/src` other than into `packages/config/src`.

<!-- kk:citations:start -->
# Citations

[1] [packages/react/AGENTS.md](../../../../../../packages/react/AGENTS.md)
[2] [packages/react/src/architecture.test.ts](../../../../../../packages/react/src/architecture.test.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-react-package](map-self-review-react-package.md)
- Related: [map-npm-workspaces-packages](map-npm-workspaces-packages.md)
<!-- kk:related:end -->
