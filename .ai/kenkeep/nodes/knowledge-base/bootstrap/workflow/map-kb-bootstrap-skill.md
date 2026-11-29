---
type: map
title: >-
  kk-bootstrap skill
description: >-
  Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
tags:
  - knowledge-base
  - skills
kk_schema_version: 3
kk_id: map-kb-bootstrap-skill
kk_derived_from:
  - .agents/skills/kk-bootstrap/SKILL.md
kk_relates_to:
  - practice-consolidate-multi-source-candidates-into-a-single-node-with-multiple-derived-from
  - practice-default-node-confidence-to-medium-during-bootstrap
  - practice-never-auto-resolve-contradictions-during-bootstrap
  - practice-never-overwrite-an-existing-node-during-bootstrap
  - map-cli-static-skip-list-for-bootstrap-candidates
  - practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run
  - practice-read-entry-points-first-then-sample-and-follow-cross-references
  - practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap
  - practice-conclude-bootstrap-with-a-structured-final-report
  - practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents
  - practice-run-kb-bootstrap-as-a-one-pass-supervised-operation
  - practice-stop-and-ask-the-user-when-bootstrap-conditions-go-off-track
  - map-knowledge-base-capture-curate-review-workflow
kk_depends_on: []
kk_confidence: high
---
`kk-bootstrap` surveys the Markdown that `finddocs` lists and the changed harness memory files that `memory list` returns. It skips documents already finished at the same hash and drafts practice or map nodes, in sub-agents or inline as `.ai/kenkeep/.config/prompts/sub-agent-delegation.md` decides.

Persist each draft with `node write --source-doc <relpath> --source-hash <sha>`. Finalize each document with `bootstrap complete-doc <relpath> --hash <sha>`, including zero-node documents, and each memory file with `memory mark`. Then run `index rebuild`. Skip overlap with existing nodes. The user accepts a file by leaving it and rejects it by deleting it. From a terminal, `npx kenkeep bootstrap [--from <scope>]` launches the skill.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../../.agents/skills/kk-bootstrap/SKILL.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [practice-consolidate-multi-source-candidates-into-a-single-node-with-multiple-derived-from](../admission/practice-consolidate-multi-source-candidates-into-a-single-node-with-multiple-derived-from.md)
- Related: [practice-default-node-confidence-to-medium-during-bootstrap](../admission/practice-default-node-confidence-to-medium-during-bootstrap.md)
- Related: [practice-never-auto-resolve-contradictions-during-bootstrap](../admission/practice-never-auto-resolve-contradictions-during-bootstrap.md)
- Related: [practice-never-overwrite-an-existing-node-during-bootstrap](../admission/practice-never-overwrite-an-existing-node-during-bootstrap.md)
- Related: [map-cli-static-skip-list-for-bootstrap-candidates](../discovery/map-cli-static-skip-list-for-bootstrap-candidates.md)
- Related: [practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run](../discovery/practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run.md)
- Related: [practice-read-entry-points-first-then-sample-and-follow-cross-references](../discovery/practice-read-entry-points-first-then-sample-and-follow-cross-references.md)
- Related: [practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap](../discovery/practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap.md)
- Related: [practice-conclude-bootstrap-with-a-structured-final-report](practice-conclude-bootstrap-with-a-structured-final-report.md)
- Related: [practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents](practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents.md)
- Related: [practice-run-kb-bootstrap-as-a-one-pass-supervised-operation](practice-run-kb-bootstrap-as-a-one-pass-supervised-operation.md)
- Related: [practice-stop-and-ask-the-user-when-bootstrap-conditions-go-off-track](practice-stop-and-ask-the-user-when-bootstrap-conditions-go-off-track.md)
- Related: [map-knowledge-base-capture-curate-review-workflow](../../curate/map-knowledge-base-capture-curate-review-workflow.md)
<!-- kk:related:end -->
