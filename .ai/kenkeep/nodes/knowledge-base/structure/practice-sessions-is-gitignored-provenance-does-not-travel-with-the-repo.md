---
type: practice
title: >-
  _sessions/ is gitignored; provenance does not travel with the repo
description: >-
  Session entries in kk_derived_from only resolve for the original contributor unless _sessions/ is committed.
tags:
  - knowledge-base
  - sessions
  - provenance
kk_schema_version: 3
kk_id: practice-sessions-is-gitignored-provenance-does-not-travel-with-the-repo
kk_derived_from:
  - .ai/kenkeep/README.md
  - .ai/kenkeep/.gitignore
kk_relates_to:
  - map-ai-knowledge-base-directory
kk_depends_on: []
kk_confidence: high
---
Raw captured transcripts under `_sessions/` and stream-json traces under `_logs/` are gitignored by default. A node's `kk_derived_from` may list session log paths or `<session_id>:<kind>:<index>` candidate origins that resolve only on the original contributor's machine.

When reading a node, don't assume session provenance can be inspected by anyone else on the team. Git history is the authoritative timeline for when a node was written or rewritten.

<!-- kk:citations:start -->
# Citations

[1] [.ai/kenkeep/README.md](../../../README.md)
[2] [.ai/kenkeep/.gitignore](../../../.gitignore)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-ai-knowledge-base-directory](map-ai-knowledge-base-directory.md)
<!-- kk:related:end -->
