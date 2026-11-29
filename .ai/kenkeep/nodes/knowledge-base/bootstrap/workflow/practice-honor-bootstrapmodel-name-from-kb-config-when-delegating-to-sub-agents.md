---
type: practice
title: >-
  Read kenkeep configuration before drafting bootstrap nodes
description: >-
  Apply project preferences; bootstrapModel only selects the model of the launched harness.
tags:
  - knowledge-base
  - config
  - subagents
kk_schema_version: 3
kk_id: >-
  practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents
kk_derived_from:
  - .agents/skills/kk-bootstrap/SKILL.md
  - .ai/kenkeep/.config/prompts/sub-agent-delegation.md
  - .ai/kenkeep/config.yaml
kk_relates_to:
  - map-kb-bootstrap-skill
  - map-knowledge-base-config-locations
kk_depends_on: []
kk_confidence: high
---
Read `.ai/kenkeep/config.yaml` (the skill names `~/.config/kenkeep/config.yaml` as the fallback) and apply the relevant preferences. `bootstrapModel` is a harness-discriminated model choice that `npx kenkeep bootstrap` passes to the harness it launches. It does not configure the skill's sub-agents. Follow `.ai/kenkeep/.config/prompts/sub-agent-delegation.md` for the sub-agent probe, the cap of five sub-agents per turn and the inline fallback.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../../.agents/skills/kk-bootstrap/SKILL.md)
[2] [.ai/kenkeep/.config/prompts/sub-agent-delegation.md](../../../../.config/prompts/sub-agent-delegation.md)
[3] [.ai/kenkeep/config.yaml](../../../../config.yaml)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-kb-bootstrap-skill](map-kb-bootstrap-skill.md)
- Related: [map-knowledge-base-config-locations](../../structure/map-knowledge-base-config-locations.md)
<!-- kk:related:end -->
