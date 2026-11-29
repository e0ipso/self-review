---
type: map
title: >-
  Knowledge node placement
description: >-
  Stable IDs in topical folders; adds pick or derive a folder, modifies stay in place.
tags:
  - knowledge-base
  - layout
  - nodes
kk_schema_version: 3
kk_id: map-knowledge-base-node-layout
kk_derived_from:
  - .agents/skills/kk-curate/SKILL.md
kk_relates_to:
  - map-ai-knowledge-base-directory
kk_depends_on: []
kk_confidence: high
---
Leaves live at `.ai/kenkeep/nodes/<folder>/<id>.md`. A curation `add` lands in its chosen `home_folder`. Without one, the writer derives a folder from the leaf's `kk_relates_to`, `kk_depends_on` and tags, and falls back to the `nodes/` root only when that finds nothing. A `modify` rewrites an existing leaf in place by ID and never relocates it. Only the trigger-driven rebalance phase (`rebalance move`) changes folder structure.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-ai-knowledge-base-directory](map-ai-knowledge-base-directory.md)
<!-- kk:related:end -->
