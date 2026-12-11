---
type: map
title: ReviewAdapter interface
description: Abstraction for platform-specific operations defined in src/adapter.ts.
tags:
  - interface
  - adapter
  - platform
kk_schema_version: 3
kk_id: map-reviewadapter-interface
kk_derived_from:
  - packages/react/AGENTS.md
  - packages/react/src/adapter.ts
kk_relates_to:
  - map-self-review-react-package
  - practice-use-the-reviewadapter-pattern-for-platform-specific-operations
kk_depends_on: []
kk_confidence: high
---
`ReviewAdapter` (declared in `packages/react/src/adapter.ts`, exported from the package index) is the interface that abstracts platform-specific operations. Only `loadDiff` is required. Optional members cover review completion (`submitReview`, `handoffReview`, `publishReview`), context and content (`expandContext`, `loadFileContent`, `loadImage`, `readAttachment`), suggestion Apply (`applySuggestion`, `chooseApplyDestination`), output path (`changeOutputPath`), configuration (`loadConfig`), clipboard (`writeClipboard`), resume (`loadResumedReview`, `onResumeLoad`), host pushes (`onDiffLoad`, `onGuideLoad`) and cancellable reads (`reads`, `initialReads`).

Implementations: `src/renderer/electron-adapter.ts` (Electron), `packages/serve/src/client/adapter.ts` (serve browser client) and `tests/webapp/main.tsx` (webapp e2e harness).

<!-- kk:citations:start -->
# Citations

[1] [packages/react/AGENTS.md](../../../../../../packages/react/AGENTS.md)
[2] [packages/react/src/adapter.ts](../../../../../../packages/react/src/adapter.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-react-package](../boundaries/map-self-review-react-package.md)
- Related: [practice-use-the-reviewadapter-pattern-for-platform-specific-operations](practice-use-the-reviewadapter-pattern-for-platform-specific-operations.md)
<!-- kk:related:end -->
