---
type: practice
title: Follow the allowed task status transitions
description: >-
  Use only the defined transitions: pending→in-progress, in-progress→completed,
  in-progress→failed, failed→in-progress.
tags:
  - workflow
  - task-status
kk_schema_version: 3
kk_id: practice-follow-the-allowed-task-status-transitions
kk_derived_from:
  - .ai/strikethroo/config/hooks/POST_PHASE.md
  - .ai/strikethroo/config/templates/TASK_TEMPLATE.md
  - .agents/skills/st-generate-tasks/SKILL.md
  - .agents/skills/st-execute-task/SKILL.md
kk_relates_to:
  - map-post-phase-hook
kk_depends_on: []
kk_confidence: high
---
Valid task status transitions are: `pending` → `in-progress` when an agent starts the task; `in-progress` → `completed` on successful execution; `in-progress` → `failed` on execution error; and `failed` → `in-progress` on a retry attempt.

The task template also defines `needs-clarification`. Task generation sets it when the user declines to resolve a blocking ambiguity; `st-execute-task` refuses to run such a task until the questions are answered. Do not introduce other states or skip transitions.

<!-- kk:citations:start -->
# Citations

[1] [.ai/strikethroo/config/hooks/POST_PHASE.md](../../../../strikethroo/config/hooks/POST_PHASE.md)
[2] [.ai/strikethroo/config/templates/TASK_TEMPLATE.md](../../../../strikethroo/config/templates/TASK_TEMPLATE.md)
[3] [.agents/skills/st-generate-tasks/SKILL.md](../../../../../.agents/skills/st-generate-tasks/SKILL.md)
[4] [.agents/skills/st-execute-task/SKILL.md](../../../../../.agents/skills/st-execute-task/SKILL.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-post-phase-hook](map-post-phase-hook.md)
<!-- kk:related:end -->
