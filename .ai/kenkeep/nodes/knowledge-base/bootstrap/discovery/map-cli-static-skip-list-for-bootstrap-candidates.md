---
type: map
title: >-
  Bootstrap discovery scope and exclusions
description: >-
  finddocs scans the repo root or a --from scope and skips ignored and static-listed files.
tags:
  - knowledge-base
  - cli
  - skip-list
  - bootstrap
  - scope
kk_schema_version: 3
kk_id: map-cli-static-skip-list-for-bootstrap-candidates
kk_derived_from:
  - .agents/skills/kk-bootstrap/SKILL.md
kk_relates_to:
  - map-kb-bootstrap-skill
  - map-ai-knowledge-base-cli
kk_depends_on: []
kk_confidence: high
---
Without a user path argument, `kk-bootstrap` runs `npx kenkeep finddocs --with-hashes` from the repository root. A supplied path becomes `--from <scope>`. Before any content is read, `finddocs` applies `.gitignore`, `.kkignore` and a static skip list, and it always skips `.git/` and `node_modules/`.

The static list covers LICENSE (also `.txt`), COPYING, NOTICE, CODE_OF_CONDUCT, CONTRIBUTORS, AUTHORS, MAINTAINERS, CHANGELOG, CHANGES, HISTORY and RELEASE_NOTES, each bare or with `.md`, plus `releases/**/*.md` and the generated `ENTRY.md`, `INDEX.md`, `GRAPH.md` and `index.md`. Use the primitive rather than maintaining a second skip list.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-bootstrap/SKILL.md](../../../../../../.agents/skills/kk-bootstrap/SKILL.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-kb-bootstrap-skill](../workflow/map-kb-bootstrap-skill.md)
- Related: [map-ai-knowledge-base-cli](../../tooling/map-ai-knowledge-base-cli.md)
<!-- kk:related:end -->
