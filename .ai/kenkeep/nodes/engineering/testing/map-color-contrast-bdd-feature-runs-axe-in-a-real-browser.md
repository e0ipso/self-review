---
type: map
title: Color-contrast BDD feature runs axe in a real browser
description: >-
  tests/webapp-features/14-color-contrast.feature enforces WCAG AA text contrast
  in both themes; the jsdom axe tests disable that rule.
tags:
  - accessibility
  - contrast
  - e2e
  - axe
  - theming
kk_schema_version: 3
kk_id: map-color-contrast-bdd-feature-runs-axe-in-a-real-browser
kk_derived_from:
  - '389ba3e7-3f4f-46a6-a5c4-f3d76ea74e09:map:0'
kk_relates_to:
  - map-testing-layers-unit-e2e
  - practice-use-prism-js-for-syntax-highlighting-with-theme-matching
  - >-
    practice-fix-the-root-cause-in-tests-never-write-test-specific-code-in-production
kk_depends_on: []
kk_confidence: medium
---
Text contrast (WCAG 2 AA, 4.5:1) is enforced by `tests/webapp-features/14-color-contrast.feature` and its step file `tests/webapp-steps/14-color-contrast.steps.ts` in the webapp Playwright/Cucumber suite. The step runs only axe's `color-contrast` rule in a real browser. The scenarios cover light and dark themes, split and unified views, saved and draft comments, suggestions, guided mode, Markdown, rendered HTML and the empty diff. Before the check, the step sets the viewport as tall as the page (capped at 16,000 px), because axe skips text that is off screen.

The jsdom-based axe unit tests in `packages/react` disable the `color-contrast` rule, because jsdom computes no colors. They do not catch contrast regressions.

The webapp harness stylesheet `tests/webapp/styles.css` imports both scoped Prism themes, so the harness colors match the desktop and serve hosts.

Category colors come from user configuration. The UI uses them only as tints and borders, never as text color; the text keeps the theme color.

<!-- kk:related:start -->
# Related

- Related: [map-testing-layers-unit-e2e](map-testing-layers-unit-e2e.md)
- Related: [practice-use-prism-js-for-syntax-highlighting-with-theme-matching](../../app/ui/previews/practice-use-prism-js-for-syntax-highlighting-with-theme-matching.md)
- Related: [practice-fix-the-root-cause-in-tests-never-write-test-specific-code-in-production](practice-fix-the-root-cause-in-tests-never-write-test-specific-code-in-production.md)
<!-- kk:related:end -->

<!-- kk:citations:start -->
# Citations

[1] 389ba3e7-3f4f-46a6-a5c4-f3d76ea74e09:map:0
<!-- kk:citations:end -->
