---
type: map
title: >-
  Legacy kk-detect-harness.mjs script
description: >-
  A tracked leftover detector that the current kk skills and CLI launchers do not use.
tags:
  - knowledge-base
  - harness
  - detection
kk_schema_version: 3
kk_id: map-kb-detect-harness-helper-script
kk_derived_from:
  - .ai/kenkeep/scripts/kk-detect-harness.mjs
kk_relates_to:
  - map-ai-knowledge-base-cli
kk_depends_on: []
kk_confidence: high
---
`.ai/kenkeep/scripts/kk-detect-harness.mjs` is still tracked, but current kenkeep templates ship only `kk-detect-root.mjs` and the `kk-*` skills do not call it. Only the legacy `.cursor/skills/kb-*` copies reference it. It resolves a registered `--hint` first, then environment detection (`CLAUDECODE`, `CURSOR_AGENT`, `CURSOR_VERSION`), then `cliDefaultHarness`, and exits 2 when nothing resolves. The CLI launchers resolve the harness themselves.

<!-- kk:citations:start -->
# Citations

[1] [.ai/kenkeep/scripts/kk-detect-harness.mjs](../../../scripts/kk-detect-harness.mjs)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-ai-knowledge-base-cli](map-ai-knowledge-base-cli.md)
<!-- kk:related:end -->
