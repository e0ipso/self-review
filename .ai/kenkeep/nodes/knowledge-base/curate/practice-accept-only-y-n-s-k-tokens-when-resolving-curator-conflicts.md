---
type: practice
title: >-
  Accept only y/n/s/k tokens when resolving curator conflicts
description: >-
  Parse conflict replies strictly as y/n/s/k or long forms; empty applies the displayed default; re-prompt otherwise.
tags:
  - kk-curate
  - conflicts
  - reply-contract
kk_schema_version: 3
kk_id: practice-accept-only-y-n-s-k-tokens-when-resolving-curator-conflicts
kk_derived_from:
  - .agents/skills/kk-curate/SKILL.md
kk_relates_to:
  - map-knowledge-base-capture-curate-review-workflow
kk_depends_on: []
kk_confidence: high
---
When walking the open conflicts that `npx kenkeep conflict prepare` lists, accept only: `y`/`Y`/`yes` → accept; `n`/`N`/`no` → reject; `s`/`S`/`skip` → skip; `k`/`K`/`keep` → keep; empty → the displayed default. Never map an empty reply to accept on its own. Any other reply (including prose like "looks good" or "skip this one") must trigger a re-prompt of the same conflict with the same default highlighted.

**Why:** Inferring intent from prose risks miscategorizing a contradiction and silently rewriting or discarding nodes. The strict contract prevents that.

**How to apply:** Always show both the existing node (once per group) and the proposed contradiction before asking. Capitalize the default's letter in the bracket group and name it, e.g. `[y/N/s/k] (default: reject)`.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/kk-curate/SKILL.md](../../../../../.agents/skills/kk-curate/SKILL.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-knowledge-base-capture-curate-review-workflow](map-knowledge-base-capture-curate-review-workflow.md)
<!-- kk:related:end -->
