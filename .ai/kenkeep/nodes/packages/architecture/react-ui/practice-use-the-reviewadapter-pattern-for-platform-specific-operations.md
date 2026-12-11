---
type: practice
title: Use the ReviewAdapter pattern for platform-specific operations
description: >-
  Route expand-context, image loading, output-path changes, publication and
  Apply through ReviewAdapter.
tags:
  - architecture
  - adapter
  - platform
kk_schema_version: 3
kk_id: practice-use-the-reviewadapter-pattern-for-platform-specific-operations
kk_derived_from:
  - packages/react/AGENTS.md
  - packages/react/src/adapter.ts
kk_relates_to:
  - map-self-review-react-package
  - map-reviewadapter-interface
kk_depends_on: []
kk_confidence: high
---
Platform-specific operations such as expand context, load images, change output path, publish the review and apply a suggestion must go through the `ReviewAdapter` interface. The Electron app, the serve browser client and the webapp e2e harness each provide their own adapter implementation.

This keeps `@self-review/react` decoupled from any specific host environment.

<!-- kk:citations:start -->
# Citations

[1] [packages/react/AGENTS.md](../../../../../../packages/react/AGENTS.md)
[2] [packages/react/src/adapter.ts](../../../../../../packages/react/src/adapter.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-react-package](../boundaries/map-self-review-react-package.md)
- Related: [map-reviewadapter-interface](map-reviewadapter-interface.md)
<!-- kk:related:end -->
