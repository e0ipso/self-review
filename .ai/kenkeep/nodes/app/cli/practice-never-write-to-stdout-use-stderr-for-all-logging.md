---
type: practice
title: Never write to stdout; use stderr for all logging
description: >-
  stdout is unused. XML goes to a file; all progress, warnings, errors go to
  stderr.
tags:
  - logging
  - stdout
  - cli
kk_schema_version: 3
kk_id: practice-never-write-to-stdout-use-stderr-for-all-logging
kk_derived_from:
  - docs/PRD.md
  - AGENTS.md
kk_relates_to:
  - map-self-review-cli-invocations
kk_depends_on: []
kk_confidence: high
---
The CLI writes XML output to a file (default `./review.xml`, configurable via `output-file` in YAML config). Nothing is written to stdout. All logging, progress messages, warnings, errors, `--help` and `--version` go to stderr. This holds for the Electron main process and for `self-review-serve`, which also prints its launch URL to stderr.

Use `console.error()` for logging; never use `console.log()`. The output file path is logged to stderr on a successful write (`[main] Review written to …` in `src/main/publication.ts`, `[serve] Review written to …` in `packages/serve/src/review-submission.ts`).

**Why:** stdout has no defined consumer. Mixing logs into it would break the file-output contract.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
[2] [AGENTS.md](../../../../../AGENTS.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-cli-invocations](map-self-review-cli-invocations.md)
<!-- kk:related:end -->
