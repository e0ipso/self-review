---
type: practice
title: Stick to markdown documentation; do not read code files during bootstrap
description: >-
  Bootstrap extracts what's already been written down — read only markdown docs,
  not source code.
tags:
  - knowledge-base
  - scope
kk_schema_version: 3
kk_id: >-
  practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap
kk_derived_from:
  - .agents/skills/kk-bootstrap/SKILL.md
kk_relates_to:
  - map-kb-bootstrap-skill
kk_depends_on: []
kk_confidence: high
---
The point of bootstrap is to extract pre-existing written knowledge. Reading code expands scope beyond what the user is supervising.

**Why:** Bootstrap is supervised and one-pass; pulling in code-derived inferences blurs the boundary between what's documented and what you guessed. **How to apply:** Limit reads to the Markdown files that `finddocs` lists and the harness memory files that `memory list` returns.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../../.agents/skills/kk-bootstrap/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-kb-bootstrap-skill](../workflow/map-kb-bootstrap-skill.md)
<!-- kk:related:end -->
