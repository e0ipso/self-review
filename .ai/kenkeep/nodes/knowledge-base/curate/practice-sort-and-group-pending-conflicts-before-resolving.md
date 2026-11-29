---
type: practice
title: >-
  Walk open conflicts in the order conflict prepare gives
description: >-
  conflict prepare sorts open conflicts by target_node_id, proposal type and detected_at, grouped by target.
tags:
  - kk-curate
  - conflicts
  - grouping
kk_schema_version: 3
kk_id: practice-sort-and-group-pending-conflicts-before-resolving
kk_derived_from:
  - .agents/skills/kk-curate/SKILL.md
kk_relates_to:
  - map-knowledge-base-capture-curate-review-workflow
kk_depends_on: []
kk_confidence: high
---
`npx kenkeep conflict prepare` lists the open conflicts (`status: pending` or `skipped`) under `.ai/kenkeep/conflicts/`, sorted by `target_node_id`, then proposal type, then `detected_at`. Consecutive conflicts sharing a `target_node_id` form a group: show the existing node once, on `first_in_group`, then walk each proposed contradiction individually. Walk the list in the given order.

**Why:** Avoids re-displaying the same existing node for every contradiction against it, keeping the reviewer's context coherent.

**How to apply:** When `count` is 0, print `No open conflicts.` and skip conflict resolution. If the primitive exits non-zero, show its stderr guidance verbatim and do not edit those files.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-knowledge-base-capture-curate-review-workflow](map-knowledge-base-capture-curate-review-workflow.md)
<!-- kk:related:end -->
