---
type: practice
title: 'Treat self-review as a CLI-first, one-shot tool'
description: >-
  self-review launches from the terminal, writes review output to a file, then
  exits. No persistent state; serve listens only for one review.
tags:
  - cli
  - workflow
  - output
kk_schema_version: 3
kk_id: practice-treat-self-review-as-a-cli-first-one-shot-tool
kk_derived_from:
  - README.md
kk_relates_to:
  - map-self-review-cli-invocations
kk_depends_on: []
kk_confidence: high
---
self-review is designed as a Unix-style CLI tool: "Launched from the terminal, writes review output to a file. Behaves like a Unix tool." The workflow is one-shot: open → review → close → done.

**Why:** The README design principles state "One-shot. Open → review → close → done. No persistent state." `self-review-serve` runs a listener, but only on loopback and only for one review: submitting writes the output file and stops the process.

**How to apply:** Don't add persistent background processes, stateful daemons, or listeners that outlive one review. Features should fit the open/review/close lifecycle.

<!-- kk:citations:start -->
# Citations

[1] [README.md](../../../../../README.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-self-review-cli-invocations](map-self-review-cli-invocations.md)
<!-- kk:related:end -->
