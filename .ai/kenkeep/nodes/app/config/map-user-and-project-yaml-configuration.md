---
type: map
title: User and project YAML configuration
description: >-
  User config at ~/.config/self-review/config.yaml; project config at
  .self-review.yaml in the launch directory, trusted less.
tags:
  - config
  - yaml
  - config-files
kk_schema_version: 3
kk_id: map-user-and-project-yaml-configuration
kk_derived_from:
  - docs/PRD.md
  - README.md
  - packages/core/src/config.ts
kk_relates_to:
  - map-self-review-yaml-configuration-options
  - map-self-review-yaml-project-config
  - practice-apply-config-precedence-cli-project-yaml-user-yaml-defaults
kk_depends_on: []
kk_confidence: high
---
Two configuration scopes:

- **User-level**: `~/.config/self-review/config.yaml` — personal preferences across all repos (theme, diff-view, font-size, output-file, etc.).
- **Project-level**: `.self-review.yaml` in the launch directory (the process cwd, not the repository root) — per-project settings shared with the repo and committable (`ignore` patterns, `categories`, `default-diff-args`, etc.).

Project overrides user; CLI arguments override project; built-in defaults are last. The merged `categories` drive the per-comment category selector in the UI.

The project file is trusted less because a repository owner commits it. A user `output-file` may point anywhere; a project or default `output-file` must stay inside the launch directory (`resolveOutputTarget` in `packages/core/src/startup.ts`). Project `default-diff-args` containing `--output`, `--ext-diff` or `--textconv` raise `ConfiguredDiffArgsError` and stop startup. The project file is read without following a symlink; both files have a byte limit.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
[2] [README.md](../../../../../README.md)
[3] [packages/core/src/config.ts](../../../../../packages/core/src/config.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-yaml-configuration-options](map-self-review-yaml-configuration-options.md)
- Related: [map-self-review-yaml-project-config](map-self-review-yaml-project-config.md)
- Related: [practice-apply-config-precedence-cli-project-yaml-user-yaml-defaults](practice-apply-config-precedence-cli-project-yaml-user-yaml-defaults.md)
<!-- kk:related:end -->
