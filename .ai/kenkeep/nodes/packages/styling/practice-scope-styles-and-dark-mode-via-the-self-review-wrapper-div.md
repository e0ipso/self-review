---
type: practice
title: Scope styles and dark mode via the .self-review wrapper div
description: >-
  All overrides are prefixed .self-review; dark class toggles on the wrapper,
  not html.
tags:
  - css
  - scoping
  - theming
kk_schema_version: 3
kk_id: practice-scope-styles-and-dark-mode-via-the-self-review-wrapper-div
kk_derived_from:
  - packages/react/AGENTS.md
  - packages/react/src/context/ConfigContext.tsx
  - packages/react/src/styles.css
kk_relates_to:
  - map-css-build-pipeline-for-self-review-react
  - practice-pass-portalcontainer-to-all-radix-shadcn-portal-components
kk_depends_on: []
kk_confidence: high
---
`ConfigProvider` (`packages/react/src/context/ConfigContext.tsx`) renders a `<div className="self-review">` (with `display: contents` and the font-size CSS variable) around its children. The `dark` class is toggled on this wrapper from the resolved theme instead of on `document.documentElement`, and dark utilities activate via `@custom-variant dark (&:is(.dark *))`.

All `*` selectors and component-specific overrides in `styles.css`, and the theme custom properties themselves (`.self-review`, `.self-review.dark`), are scoped to the wrapper to prevent style leakage into host applications. The scoped vendor stylesheets follow the same rule.

The wrapper is also the portal container for shadcn/ui portal components; see the portal-container practice.

<!-- kk:citations:start -->
# Citations

[1] [packages/react/AGENTS.md](../../../../../packages/react/AGENTS.md)
[2] [packages/react/src/context/ConfigContext.tsx](../../../../../packages/react/src/context/ConfigContext.tsx)
[3] [packages/react/src/styles.css](../../../../../packages/react/src/styles.css)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-css-build-pipeline-for-self-review-react](map-css-build-pipeline-for-self-review-react.md)
- Related: [practice-pass-portalcontainer-to-all-radix-shadcn-portal-components](practice-pass-portalcontainer-to-all-radix-shadcn-portal-components.md)
<!-- kk:related:end -->
