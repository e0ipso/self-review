---
type: map
title: self-review YAML configuration options
description: >-
  User (`~/.config/self-review/config.yaml`) and project (`.self-review.yaml`)
  configs control theme, diff view, categories, payload limits, and more.
tags:
  - config
  - yaml
kk_schema_version: 3
kk_id: map-self-review-yaml-configuration-options
kk_derived_from:
  - README.md
  - packages/core/src/config.ts
  - packages/config/src/index.ts
kk_relates_to:
  - map-user-and-project-yaml-configuration
kk_depends_on: []
kk_confidence: high
---
Keys read by `loadYamlConfig` in `packages/core/src/config.ts`; defaults in `packages/config/src/index.ts`:
- `theme`: light, dark, or system (default: system)
- `diff-view`: split or unified (default: split)
- `font-size`: diff code font in pixels (default: 14; the UI uses the default for a value that is not a positive finite number)
- `output-file`: review XML output path (default: `./review.xml`)
- `guide-file`: removed; a leftover entry is ignored with a warning, because guides load only from an explicit path (`self-review <guide.xml>`)
- `ignore`: gitignore-compatible exclude patterns (defaults cover common vendor/build dirs and lock files); replaces, not merges
- `categories`: custom comment tags with name/description/color (default: question, bug, security, style, task, nit); replaces, not merges
- `default-diff-args`: `git diff` arguments used when the CLI passes none, split with shell quoting; malformed quoting warns and keeps the inherited value
- `show-untracked`: include new untracked files (default: true)
- `word-wrap`: wrap long diff lines (default: true)
- `max-files`: large payload file threshold (default: 500; `0` disables)
- `max-total-lines`: large payload line threshold (default: 100000; `0` disables)
- `output-format`: deprecated; a non-`xml` value warns and is retained, but output is always XML

<!-- kk:citations:start -->
# Citations

[1] [README.md](../../../../../README.md)
[2] [packages/core/src/config.ts](../../../../../packages/core/src/config.ts)
[3] [packages/config/src/index.ts](../../../../../packages/config/src/index.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-user-and-project-yaml-configuration](map-user-and-project-yaml-configuration.md)
<!-- kk:related:end -->
