---
type: map
title: >-
  Kenkeep CLI
description: >-
  Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
tags:
  - knowledge-base
  - cli
kk_schema_version: 3
kk_id: map-ai-knowledge-base-cli
kk_derived_from:
  - .agents/skills/kk-bootstrap/SKILL.md
  - .agents/skills/kk-curate/SKILL.md
kk_relates_to:
  - map-cli-static-skip-list-for-bootstrap-candidates
  - map-kb-detect-harness-helper-script
  - practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call
  - map-ai-knowledge-base-directory
kk_depends_on: []
kk_confidence: high
---
`npx kenkeep finddocs --with-hashes` lists candidate documents. `schema` and `validate` expose and check contracts. `node write` and `bootstrap complete-doc` persist bootstrap output. `drafts collect`, `curate-dedup` and `curate-persist` run the curation pipeline, `conflict prepare` and `conflict resolve` handle contradictions, and `rebalance trigger` and `rebalance move` change structure. `index rebuild` regenerates navigation; `lint`, `doctor` and `freshness` check health. These deterministic commands run directly in the current process. `curate`, `bootstrap` and `node add` launch the matching skill in a selected harness.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../.agents/skills/kk-bootstrap/SKILL.md)
[2] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-cli-static-skip-list-for-bootstrap-candidates](../bootstrap/discovery/map-cli-static-skip-list-for-bootstrap-candidates.md)
- Related: [map-kb-detect-harness-helper-script](map-kb-detect-harness-helper-script.md)
- Related: [practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call](practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call.md)
- Related: [map-ai-knowledge-base-directory](../structure/map-ai-knowledge-base-directory.md)
<!-- kk:related:end -->
