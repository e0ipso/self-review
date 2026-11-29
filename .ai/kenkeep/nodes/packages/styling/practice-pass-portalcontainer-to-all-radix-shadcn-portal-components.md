---
type: practice
title: Pass portalContainer to all Radix/shadcn portal components
description: >-
  Portals must render inside the .self-review subtree to inherit dark-mode
  variables; read the container with usePortalContainer().
tags:
  - radix
  - portals
  - theming
kk_schema_version: 3
kk_id: practice-pass-portalcontainer-to-all-radix-shadcn-portal-components
kk_derived_from:
  - packages/react/AGENTS.md
  - packages/react/src/context/ConfigContext.tsx
kk_relates_to:
  - practice-scope-styles-and-dark-mode-via-the-self-review-wrapper-div
kk_depends_on: []
kk_confidence: high
---
All shadcn/ui portal-based components in `packages/react/src/components/ui/` (`alert-dialog`, `dialog`, `dropdown-menu`, `select`, `tooltip`, built on Radix or Base UI) must pass the `.self-review` wrapper div as their portal `container`, read with `usePortalContainer()` from `context/ConfigContext.tsx`. (`useConfig().portalContainer` exposes the same element.) Otherwise portals escape the scoped subtree and lose dark-mode CSS variables.

`portalContainer` is set synchronously via a callback ref during React's commit phase, before effects and before paint, so there is no null-on-first-render window.

<!-- kk:citations:start -->
# Citations

[1] [packages/react/AGENTS.md](../../../../../packages/react/AGENTS.md)
[2] [packages/react/src/context/ConfigContext.tsx](../../../../../packages/react/src/context/ConfigContext.tsx)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [practice-scope-styles-and-dark-mode-via-the-self-review-wrapper-div](practice-scope-styles-and-dark-mode-via-the-self-review-wrapper-div.md)
<!-- kk:related:end -->
