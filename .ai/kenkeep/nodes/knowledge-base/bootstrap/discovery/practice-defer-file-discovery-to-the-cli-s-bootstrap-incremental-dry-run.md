---
type: practice
title: >-
  Discover bootstrap documents through finddocs
description: >-
  Use finddocs hashes and bootstrap-state.json to choose which documents to read.
tags:
  - knowledge-base
  - cli
  - discovery
kk_schema_version: 3
kk_id: practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run
kk_derived_from:
  - .agents/skills/kk-bootstrap/SKILL.md
kk_relates_to:
  - map-kb-bootstrap-skill
kk_depends_on: []
kk_confidence: high
---
Run `npx kenkeep finddocs --with-hashes`, adding `--from <scope>` when supplied. Skip a document when `docs[<relpath>].content_sha256` in `.ai/kenkeep/.state/bootstrap-state.json` equals its hash. A document under `in_progress` at the same hash resumes: draft only what its surviving written nodes do not cover. Add the harness memory files that `npx kenkeep memory list` returns.

Do not reproduce the discovery, exclusion, hashing or state logic, and do not edit `bootstrap-state.json` or `memory-ledger.json` by hand.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../../.agents/skills/kk-bootstrap/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-kb-bootstrap-skill](../workflow/map-kb-bootstrap-skill.md)
<!-- kk:related:end -->
