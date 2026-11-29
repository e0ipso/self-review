---
type: practice
title: Do not use Node.js APIs in @self-review/react
description: 'The react package is browser-only; no fs, child_process, or path imports.'
tags:
  - react
  - browser
  - constraints
kk_schema_version: 3
kk_id: practice-do-not-use-node-js-apis-in-self-review-react
kk_derived_from:
  - packages/react/AGENTS.md
  - packages/react/src/architecture.test.ts
kk_relates_to:
  - map-self-review-react-package
kk_depends_on: []
kk_confidence: high
---
`@self-review/react` runs in renderer processes and browser environments. Do not import Node.js APIs such as `fs`, `child_process`, or `path` from this package.

This constraint exists because the package is consumed by the Electron renderer, the serve browser client and the webapp e2e test harness, none of which has Node runtime access in the contexts where these components render.

`packages/react/src/architecture.test.ts` fails on runtime imports of Node built-in modules (bare or `node:`-prefixed) and `electron` from `packages/react/src` and `packages/config/src`.

<!-- kk:citations:start -->
# Citations

[1] [packages/react/AGENTS.md](../../../../../../packages/react/AGENTS.md)
[2] [packages/react/src/architecture.test.ts](../../../../../../packages/react/src/architecture.test.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-react-package](map-self-review-react-package.md)
<!-- kk:related:end -->
