---
type: map
title: Vimium-style keyboard navigation
description: >-
  f activates line-comment hints, g activates file-jump hints, j/k scroll the
  diff, Ctrl/Cmd+F opens the desktop find bar, Escape dismisses.
tags:
  - keyboard
  - navigation
  - vimium
kk_schema_version: 3
kk_id: map-vimium-style-keyboard-navigation
kk_derived_from:
  - docs/PRD.md
  - AGENTS.md
kk_relates_to:
  - map-self-review-react-package
kk_depends_on: []
kk_confidence: high
---
The app supports keyboard-driven review via Vimium-style hint labels:

- `f` — show hint labels on visible diff-line comment gutters (context lines included) and on composer actions; a line hint opens a comment input for that line
- `g` — expand the file tree if it is collapsed, then show hint labels on its entries to jump to a file
- `j` / `k` — scroll the diff pane down/up by 80px (`behavior: 'instant'`)
- `Ctrl/Cmd+F` — desktop only (`src/renderer/App.tsx`): toggle the app's `FindBar`, which drives Electron's `findInPage`
- `Escape` — dismiss the active hint overlay or close the find bar

Labels come from `asdfjklhgqwertuiop`, with two-character labels when there are more targets than characters. Hint shortcuts are suppressed when a text input or other control has focus, when a modifier key is held, during IME composition, and when the host's shortcut policy disables character shortcuts. Implementation lives in the `useKeyboardNavigation` hook with `HintOverlay` rendering hint badges.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../../docs/PRD.md)
[2] [AGENTS.md](../../../../../../AGENTS.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-react-package](../../../packages/architecture/boundaries/map-self-review-react-package.md)
<!-- kk:related:end -->
