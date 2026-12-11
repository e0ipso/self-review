---
type: practice
title: >-
  Apply curator conflict decisions through conflict resolve
description: >-
  Accept rewrites the target in place; decided conflict files stay on disk as records.
tags:
  - kk-curate
  - outcomes
  - conflicts
kk_schema_version: 3
kk_id: practice-apply-curator-conflict-outcomes-via-targeted-git-commands
kk_derived_from:
  - .agents/skills/kk-curate/SKILL.md
kk_relates_to:
  - map-knowledge-base-capture-curate-review-workflow
kk_depends_on: []
kk_confidence: high
---
Apply each decision with `npx kenkeep conflict resolve <id> --decision <accept|reject|keep|skip>`. For an empty reply, omit `--decision` so the primitive applies the `default_decision` that `conflict prepare` stamped. Accept rewrites the existing target in place (same id and path, `kk_derived_from` extended with the conflict's `candidate_origin`) and never creates a node. Reject and keep leave the node unchanged; skip also leaves the conflict open for the next run.

Decided conflict files stay on disk as records. Never write a node, edit or delete a conflict file, or run `git add`, `git commit` or `git restore` as part of conflict resolution.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-knowledge-base-capture-curate-review-workflow](map-knowledge-base-capture-curate-review-workflow.md)
<!-- kk:related:end -->
