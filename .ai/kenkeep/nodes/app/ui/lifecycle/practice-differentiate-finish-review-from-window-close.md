---
type: practice
title: Differentiate Finish Review from window close
description: >-
  Finish Review saves and exits after publication succeeds. Closing the window
  via OS shows a Save & Quit / Discard / Cancel dialog when there is unsaved work.
tags:
  - exit
  - save
  - ux
kk_schema_version: 3
kk_id: practice-differentiate-finish-review-from-window-close
kk_derived_from:
  - docs/PRD.md
  - AGENTS.md
kk_relates_to:
  - map-two-process-electron-architecture
kk_depends_on: []
kk_confidence: high
---
Clicking the "Finish Review" button in the toolbar saves the review to the configured output file and exits with code 0, but only after publication succeeds. A save failure reports the error and keeps the window and comments. This is the primary exit path.

Closing the window by any OS-level method (X, Cmd+Q, Alt+F4) is routed through `QuitController` in `src/main/quit-controller.ts`. With a review open, main sends `app:close-requested` and the renderer's `CloseConfirmDialog` shows Save & Quit, Discard, or Cancel. The dialog is skipped, and the app discards and quits, when there is no unsaved work: no comments, no viewed files, no change since load, and no draft (`useUnsavedReviewWork`, `useReviewDraftGuard`). On the welcome screen the close is allowed without a dialog. Finish Review and Save & Quit write the XML; Discard exits with code 0 without writing.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../../docs/PRD.md)
[2] [AGENTS.md](../../../../../../AGENTS.md)
<!-- kk:citations:end -->
