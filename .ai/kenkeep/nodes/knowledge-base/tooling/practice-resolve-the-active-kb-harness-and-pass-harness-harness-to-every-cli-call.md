---
type: practice
title: >-
  Select the harness for kenkeep launcher commands
description: >-
  Launchers resolve --harness, environment, then cliDefaultHarness; deterministic commands need no harness.
tags:
  - knowledge-base
  - harness
  - cli
kk_schema_version: 3
kk_id: >-
  practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call
kk_derived_from:
  - .ai/kenkeep/config.yaml
  - .agents/skills/kk-curate/SKILL.md
  - .agents/skills/kk-bootstrap/SKILL.md
kk_relates_to:
  - map-ai-knowledge-base-cli
kk_depends_on: []
kk_confidence: high
---
`curate`, `bootstrap` and `node add` launch a skill in a harness chosen in this order: `--harness <id>`, environment detection, `cliDefaultHarness` from `.ai/kenkeep/config.yaml`, then the first registered adapter (`claude`). Registered IDs are claude, codex, copilot, cursor and opencode. From a plain terminal, pass `--harness <id>` when that order would pick the wrong harness. In-host curation and bootstrap call deterministic primitives directly, with no harness argument.

<!-- kk:citations:start -->
# Citations

[1] [.ai/kenkeep/config.yaml](../../../config.yaml)
[2] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
[3] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../.agents/skills/kk-bootstrap/SKILL.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-ai-knowledge-base-cli](map-ai-knowledge-base-cli.md)
<!-- kk:related:end -->
