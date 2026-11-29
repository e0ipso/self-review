---
type: practice
title: >-
  Check each package with its own tsconfig; the root program only follows
  imports
description: >-
  The root program includes only src/**/*, so package files the app never
  imports are covered by typecheck:packages alone.
tags:
  - typescript
  - tsconfig
  - typecheck
  - packages
  - ci
kk_schema_version: 3
kk_id: practice-check-each-package-with-its-own-tsconfig
kk_derived_from: []
kk_relates_to:
  - map-type-check-programs-and-scripts
  - map-npm-workspaces-packages
kk_depends_on: []
kk_confidence: high
---
The root `tsconfig.json` sets `include: ["src/**/*"]`. It still reaches most package source, but
only transitively, through what `src/` imports. Files the app never imports stay out: almost all of
`packages/serve/src`, and in core and react files such as `packages/core/src/validation.ts` and
`packages/react/src/components/ui/select.tsx` (`tsc -p tsconfig.json --listFilesOnly`). A type error
in one of them leaves `npm run typecheck` green; only `npm run typecheck:packages` catches it.

So the narrow root include is only safe while every package carries its own program in
`typecheck:packages`, which today runs five programs. A new package means another `tsc -p` in that
script. The types, config, core and react `include` lists also reach their own tooling configs,
`tsup.config.ts` plus `vitest.config.ts` and `vitest.setup.ts` where they exist. The serve `include`
does not, so `packages/serve/tsup.config.ts`, `vitest.config.ts` and `vite.client.config.ts` are in
no program.

**Why:** Whether a file is type-checked should not depend on whether the Electron app happens to
import it. The per-package program makes coverage a property of the package.

<!-- kk:related:start -->
# Related

- Related: [map-type-check-programs-and-scripts](map-type-check-programs-and-scripts.md)
- Related: [map-npm-workspaces-packages](../../packages/architecture/boundaries/map-npm-workspaces-packages.md)
<!-- kk:related:end -->
