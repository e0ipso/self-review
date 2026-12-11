---
type: practice
title: >-
  Use the conflict defaults computed from diff ratio and confidence
description: >-
  conflict prepare defaults to accept below 5 changed lines at high confidence, reject above 50% change, otherwise skip.
tags:
  - kk-curate
  - conflicts
  - defaults
kk_schema_version: 3
kk_id: practice-compute-conflict-resolution-defaults-from-diff-ratio-and-confidence
kk_derived_from:
  - .agents/skills/kk-curate/SKILL.md
kk_relates_to:
  - map-knowledge-base-capture-curate-review-workflow
kk_depends_on: []
kk_confidence: high
---
`npx kenkeep conflict prepare` computes each open conflict's default against the target on disk and stamps it as `default_decision`. It counts `lines_changed` (line diff between proposed and existing body), `total_lines = max(proposed, existing)` and `ratio = lines_changed / total_lines`, then applies the first match: (1) `lines_changed < 5` and proposal `kk_confidence == "high"` → accept; (2) `ratio > 0.5` → reject; (3) otherwise → skip. A conflict with no proposal, or whose target is missing on disk, defaults to skip.

**Why:** Deterministic defaults steer the reviewer toward likely-correct outcomes without overriding their judgment — they remain recommendations, not determinations.

**How to apply:** Display the prepared default instead of recomputing it. Always show both proposed and existing content before asking; the default only seeds the prompt.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-knowledge-base-capture-curate-review-workflow](map-knowledge-base-capture-curate-review-workflow.md)
<!-- kk:related:end -->
