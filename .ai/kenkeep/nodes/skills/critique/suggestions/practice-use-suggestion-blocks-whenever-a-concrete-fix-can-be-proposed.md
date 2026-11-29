---
type: practice
title: Use <suggestion> blocks whenever a concrete fix can be proposed
description: >-
  For each comment with an actionable fix, include a <suggestion> so the human
  reviewer can accept or reject the change individually.
tags:
  - self-review
  - suggestions
  - critique
kk_schema_version: 3
kk_id: practice-use-suggestion-blocks-whenever-a-concrete-fix-can-be-proposed
kk_derived_from:
  - .agents/skills/self-review-critique/SKILL.md
kk_relates_to:
  - map-self-review-critique-skill
kk_depends_on: []
kk_confidence: high
---
When critiquing, attach a `<suggestion>` (with `<original-code>` and `<proposed-code>`) to every comment where a concrete code change can be proposed. The human reviewer accepts or rejects each suggestion individually in the self-review UI.

**Why:** [self-review-apply](../../apply/map-self-review-apply-skill.md) replaces `original-code` with `proposed-code` by text match, so a suggestion is directly applicable after review.

**How to apply:** Prefer suggestion-backed comments over prose-only comments whenever the fix is unambiguous. Only root comments carry `<suggestion>`; a `<reply>` proposes code as a fenced block in its body.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/self-review-critique/SKILL.md](../../../../../../.agents/skills/self-review-critique/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-self-review-critique-skill](../configuration/map-self-review-critique-skill.md)
<!-- kk:related:end -->
