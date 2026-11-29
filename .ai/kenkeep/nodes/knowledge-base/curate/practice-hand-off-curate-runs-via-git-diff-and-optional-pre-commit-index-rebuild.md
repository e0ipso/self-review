---
type: practice
title: >-
  Report curation results after rebuilding navigation
description: >-
  Report counts, placements, failures, open conflicts and structural moves for review.
tags:
  - kk-curate
  - handoff
  - index
kk_schema_version: 3
kk_id: >-
  practice-hand-off-curate-runs-via-git-diff-and-optional-pre-commit-index-rebuild
kk_derived_from:
  - .agents/skills/kk-curate/SKILL.md
  - .lintstagedrc
kk_relates_to:
  - map-knowledge-base-capture-curate-review-workflow
kk_depends_on: []
kk_confidence: medium
---
After resolving open conflicts, run `index rebuild` and then `rebalance trigger`; skip both when nothing was written or accepted. Report the dedup counts, nodes written and dropped, each written leaf's placement, persistence failures, skipped batches, open conflicts and structural moves. The user reviews the changes under `.ai/kenkeep/` and accepts with `git commit`. The repository `.lintstagedrc` only runs Prettier, so committing does not rebuild kenkeep indices.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
[2] [.lintstagedrc](../../../../../.lintstagedrc)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-knowledge-base-capture-curate-review-workflow](map-knowledge-base-capture-curate-review-workflow.md)
<!-- kk:related:end -->
