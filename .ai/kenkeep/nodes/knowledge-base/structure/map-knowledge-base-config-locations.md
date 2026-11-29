---
type: map
title: >-
  Knowledge base configuration
description: >-
  config.yaml holds project settings, including harness-discriminated model choices.
tags:
  - knowledge-base
  - config
kk_schema_version: 3
kk_id: map-knowledge-base-config-locations
kk_derived_from:
  - .agents/skills/kk-bootstrap/SKILL.md
  - .ai/kenkeep/config.yaml
kk_relates_to:
  - map-ai-knowledge-base-directory
kk_depends_on: []
kk_confidence: high
---
`.ai/kenkeep/config.yaml` holds project settings: `schema_version`, `curationThreshold`, `logsRetentionDays`, `lintEveryNSessions`, `notifications`, the harness-discriminated `proposalModel`, `curatorModel` and `bootstrapModel` choices, and `cliDefaultHarness` for plain-shell launches. The launchers apply `curatorModel` to `curate` and `node add`, and `bootstrapModel` to `bootstrap`, only when the choice names the active harness. The CLI reads only the project file; the bootstrap skill also tells the agent to read `~/.config/kenkeep/config.yaml` as a fallback.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../.agents/skills/kk-bootstrap/SKILL.md)
[2] [.ai/kenkeep/config.yaml](../../../config.yaml)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-ai-knowledge-base-directory](map-ai-knowledge-base-directory.md)
<!-- kk:related:end -->
