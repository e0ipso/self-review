---
type: practice
title: 'Apply config precedence: CLI > project YAML > user YAML > defaults'
description: >-
  CLI arguments, then .self-review.yaml, then the user config, then defaults;
  shallow per-key merge where arrays replace.
tags:
  - config
  - precedence
kk_schema_version: 3
kk_id: practice-apply-config-precedence-cli-project-yaml-user-yaml-defaults
kk_derived_from:
  - docs/PRD.md
  - README.md
  - packages/core/src/config.ts
  - packages/core/src/startup.ts
kk_relates_to:
  - map-user-and-project-yaml-configuration
kk_depends_on: []
kk_confidence: high
---
Configuration is resolved in this precedence order, highest to lowest:

1. CLI arguments: git diff arguments replace `default-diff-args`, and `self-review-serve`'s `--output` replaces `output-file` (`resolveStartupDiffArgs`, `resolveOutputTarget` in `packages/core/src/startup.ts`)
2. Project-level config (`.self-review.yaml` in the launch directory)
3. User-level config (`~/.config/self-review/config.yaml`)
4. Built-in defaults

`loadConfigWithProvenance` in `packages/core/src/config.ts` merges per key, shallowly; `ignore` and `categories` arrays are replaced, not merged. It records each key's origin (`default`, `user`, `project`) so startup can trust user values more than project values. Unknown keys are ignored without a warning. Invalid values for `theme`, `diff-view`, `categories`, `default-diff-args`, `font-size`, `max-files` and `max-total-lines` warn to stderr and keep the inherited value; other wrongly typed values are dropped silently. A file that fails to read or parse warns and is skipped. Malformed configuration must not crash the app.

**How to apply:** When adding a config option, keep the merge order and provenance, and document the option in both the README options list and `docs/PRD.md`.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
[2] [README.md](../../../../../README.md)
[3] [packages/core/src/config.ts](../../../../../packages/core/src/config.ts)
[4] [packages/core/src/startup.ts](../../../../../packages/core/src/startup.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-user-and-project-yaml-configuration](map-user-and-project-yaml-configuration.md)
<!-- kk:related:end -->
