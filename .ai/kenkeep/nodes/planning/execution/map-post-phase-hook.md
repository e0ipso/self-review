---
type: map
title: POST_PHASE hook
description: >-
  Create a phase commit and update blueprint progress before advancing.
tags:
  - hooks
  - workflow
  - strikethroo
kk_schema_version: 3
kk_id: map-post-phase-hook
kk_derived_from:
  - .ai/strikethroo/config/hooks/POST_PHASE.md
kk_relates_to:
  - practice-follow-the-allowed-task-status-transitions
  - practice-mark-completed-phases-and-tasks-in-the-blueprint-before-advancing
kk_depends_on: []
kk_confidence: high
---
The hook at `.ai/strikethroo/config/hooks/POST_PHASE.md` requires a descriptive conventional commit (subject and body) for the phase and updates to phase/task completion markers. Run lint or formatting commands if the hook defines them; the current hook defines no concrete lint command. Follow the documented pending/in-progress/completed/failed transitions.

<!-- kk:citations:start -->
# Citations

[1] [.ai/strikethroo/config/hooks/POST_PHASE.md](../../../../strikethroo/config/hooks/POST_PHASE.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [practice-follow-the-allowed-task-status-transitions](practice-follow-the-allowed-task-status-transitions.md)
- Related: [practice-mark-completed-phases-and-tasks-in-the-blueprint-before-advancing](practice-mark-completed-phases-and-tasks-in-the-blueprint-before-advancing.md)
<!-- kk:related:end -->
