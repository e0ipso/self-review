---
type: map
title: >-
  Curator persistence results
description: >-
  curate-persist reports written, dropped, failed and already-applied actions with per-action results.
tags:
  - kk-curate
  - failures
  - reasons
kk_schema_version: 3
kk_id: map-curator-failure-modes-add-collision-and-modify-missing-target
kk_derived_from:
  - .agents/skills/kk-curate/SKILL.md
kk_relates_to:
  - map-knowledge-base-capture-curate-review-workflow
kk_depends_on: []
kk_confidence: high
---
`curate-persist` validates its input and prints `written`, `dropped`, `failed`, `already_applied` and per-action `results` with the status, resolved id, placement and a failure `reason`. It exits non-zero on invalid input (nothing written) or when any action failed; successful writes remain. A modify whose target ID is absent fails rather than creating a replacement node. Rerunning the same survivors file attempts only the actions that have not landed. Report partial failures; do not claim success from a valid draft alone.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-knowledge-base-capture-curate-review-workflow](map-knowledge-base-capture-curate-review-workflow.md)
<!-- kk:related:end -->
