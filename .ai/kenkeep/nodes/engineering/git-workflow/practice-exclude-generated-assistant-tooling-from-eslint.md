---
type: practice
title: Exclude generated assistant tooling from ESLint
description: Ignore bundled assistant tooling directories in ESLint.
tags:
  - lint
  - tooling
kk_schema_version: 3
kk_id: practice-exclude-generated-assistant-tooling-from-eslint
kk_derived_from:
  - eslint.config.mjs
kk_relates_to:
  - map-self-review
kk_depends_on: []
kk_confidence: high
---
Keep generated assistant tooling under `.agents`, `.ai`, `.claude`, `.codex`, `.cursor` and
`.opencode` (the `ignores` list in `eslint.config.mjs`) outside application ESLint scans. Bundled
hooks can contain inline rule directives for plugins the application does not install.

<!-- kk:citations:start -->
# Citations

[1] [eslint.config.mjs](../../../../../eslint.config.mjs)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review](../../app/map-self-review.md)
<!-- kk:related:end -->
