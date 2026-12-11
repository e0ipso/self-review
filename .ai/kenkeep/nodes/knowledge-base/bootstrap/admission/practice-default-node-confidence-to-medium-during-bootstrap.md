---
type: practice
title: Default node confidence to medium during bootstrap
description: >-
  Use `confidence: medium` for bootstrap content by default; reserve `high` for
  explicitly-stated, actively-maintained docs.
tags:
  - knowledge-base
  - confidence
kk_schema_version: 3
kk_id: practice-default-node-confidence-to-medium-during-bootstrap
kk_derived_from:
  - .agents/skills/kk-bootstrap/SKILL.md
kk_relates_to:
  - map-kb-bootstrap-skill
kk_depends_on: []
kk_confidence: high
---
Existing docs may be stale or aspirational, so the reviewer needs to assess each one. Use `confidence: high` only when the doc explicitly states the rule with rationale and the doc looks actively maintained. Use `confidence: low` when the rule is implicit, the doc is marked draft, deprecated or legacy, or the content is ambiguous.

**Why:** Overstated confidence misleads downstream consumers. **How to apply:** When in doubt, mark medium.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../../.agents/skills/kk-bootstrap/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-kb-bootstrap-skill](../workflow/map-kb-bootstrap-skill.md)
<!-- kk:related:end -->
