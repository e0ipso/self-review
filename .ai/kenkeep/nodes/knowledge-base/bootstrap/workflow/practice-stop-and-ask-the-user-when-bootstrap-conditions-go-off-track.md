---
type: practice
title: >-
  Stop and ask the user when bootstrap conditions go off-track
description: >-
  Ask the user when finddocs lists over ~100 files, a doc is contentious or version-specific, you over-extract, or confidence drops.
tags:
  - knowledge-base
  - escalation
kk_schema_version: 3
kk_id: practice-stop-and-ask-the-user-when-bootstrap-conditions-go-off-track
kk_derived_from:
  - .agents/skills/kk-bootstrap/SKILL.md
kk_relates_to:
  - map-kb-bootstrap-skill
kk_depends_on: []
kk_confidence: high
---
Bootstrap is supervised — defer to the human when uncertain. Specific stop conditions:

- The `finddocs` list contains more than ~100 markdown files (likely needs scoping).
- A doc is clearly contentious or version-specific and you can't tell which version is current.
- Nodes pile up faster than the user can plausibly review.
- The user has not corrected you in a while but your confidence is dropping.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../../.agents/skills/kk-bootstrap/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-kb-bootstrap-skill](map-kb-bootstrap-skill.md)
<!-- kk:related:end -->
