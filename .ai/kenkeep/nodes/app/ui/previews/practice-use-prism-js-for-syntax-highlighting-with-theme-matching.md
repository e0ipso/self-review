---
type: practice
title: Use Prism.js for syntax highlighting with theme matching
description: >-
  Detect language by file extension and match Prism theme to the app's
  light/dark mode.
tags:
  - strikethroo
  - syntax-highlighting
  - prism
kk_schema_version: 3
kk_id: practice-use-prism-js-for-syntax-highlighting-with-theme-matching
kk_derived_from:
  - AGENTS.md
kk_relates_to:
  - map-rendered-file-previews
kk_depends_on: []
kk_confidence: high
---
Use Prism.js for all syntax highlighting in the diff viewer. Language detection is by file extension (`getLanguageFromPath` in `utils/file-type-utils.ts`). The Prism theme must match the app's current light/dark theme: `packages/react/src/vendor/prism-light-scoped.css` (Prism default, under `.self-review:not(.dark)`) and `prism-dark-scoped.css` (One Dark, under `.self-review.dark`).

**Why:** Consistency with the rest of the UI theme and predictable highlighting behavior.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../../AGENTS.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-rendered-file-previews](map-rendered-file-previews.md)
<!-- kk:related:end -->
