---
type: map
title: CSS build pipeline for @self-review/react
description: tsup + @tailwindcss/cli compile src/build-styles.css into dist/styles.css.
tags:
  - css
  - build
  - tailwind
kk_schema_version: 3
kk_id: map-css-build-pipeline-for-self-review-react
kk_derived_from:
  - packages/react/AGENTS.md
  - packages/react/package.json
  - packages/react/src/build-styles.css
kk_relates_to:
  - practice-scope-styles-and-dark-mode-via-the-self-review-wrapper-div
  - practice-import-only-the-compiled-dist-styles-css-from-host-apps
kk_depends_on: []
kk_confidence: high
---
`npm run build` runs `tsup && npm run build:css`. The `build:css` script runs the `@tailwindcss/cli` binary (`tailwindcss -i src/build-styles.css -o dist/styles.css --minify`), producing a self-contained file with all Tailwind utility classes used by the library plus the scoped vendor styles.

Inputs: `src/styles.css` (Tailwind `@custom-variant`/`@theme inline` directives, CSS custom properties on `.self-review` and `.self-review.dark`, component overrides), the scoped vendor files `src/vendor/md-editor-scoped.css`, `src/vendor/prism-light-scoped.css` (under `.self-review:not(.dark)`) and `src/vendor/prism-dark-scoped.css` (under `.self-review.dark`), and `src/build-styles.css` (Tailwind CLI entrypoint that imports `tailwindcss`, the typography plugin, `styles.css` and the three vendor files, plus `@source "../dist"`).

Both Prism themes ship in `dist/styles.css`; toggling `dark` on the wrapper is the whole theme switch and nothing is injected at runtime. The desktop renderer skips the compiled file: `src/index.css` imports `tailwindcss`, `packages/react/src/styles.css` and the two Prism vendor files from source.

<!-- kk:citations:start -->
# Citations

[1] [packages/react/AGENTS.md](../../../../../packages/react/AGENTS.md)
[2] [packages/react/package.json](../../../../../packages/react/package.json)
[3] [packages/react/src/build-styles.css](../../../../../packages/react/src/build-styles.css)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [practice-scope-styles-and-dark-mode-via-the-self-review-wrapper-div](practice-scope-styles-and-dark-mode-via-the-self-review-wrapper-div.md)
- Related: [practice-import-only-the-compiled-dist-styles-css-from-host-apps](practice-import-only-the-compiled-dist-styles-css-from-host-apps.md)
<!-- kk:related:end -->
