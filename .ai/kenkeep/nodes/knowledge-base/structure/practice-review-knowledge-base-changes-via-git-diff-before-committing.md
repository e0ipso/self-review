---
type: practice
title: >-
  Review knowledge-base changes via git diff before committing
description: >-
  Writes land directly in nodes/; accept by committing, reject by deleting new files or restoring changed ones.
tags:
  - knowledge-base
  - git
  - review
kk_schema_version: 3
kk_id: practice-review-knowledge-base-changes-via-git-diff-before-committing
kk_derived_from:
  - .ai/kenkeep/README.md
  - .agents/skills/kk-bootstrap/SKILL.md
  - .agents/skills/kk-curate/SKILL.md
kk_relates_to:
  - map-ai-knowledge-base-directory
kk_depends_on: []
kk_confidence: high
---
Knowledge-base writes (curate, bootstrap, `/kk-add` or `npx kenkeep node add`) land directly in `.ai/kenkeep/nodes/` and show up as ordinary changes in `git status`. Inspect them with `git diff` and accept by committing. Reject a new node by deleting it and a rewritten node with `git restore <file>`.

Conflict decisions are applied in-session through `conflict resolve`; the decided records under `conflicts/` stay for the human to commit or delete. Rebalance moves sit in the same uncommitted diff and can be rejected with a path-scoped `git restore`.

<!-- kk:citations:start -->
# Citations

[1] [.ai/kenkeep/README.md](../../../README.md)
[2] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../.agents/skills/kk-bootstrap/SKILL.md)
[3] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-ai-knowledge-base-directory](map-ai-knowledge-base-directory.md)
<!-- kk:related:end -->
