---
type: practice
title: Keep code comments short and commit no audit artifacts
description: >-
  Code comments state a non-obvious why in one line; design rationale goes in
  the docs; raw audit or probe evidence is never committed.
tags:
  - code-style
  - comments
  - pull-requests
kk_schema_version: 3
kk_id: practice-keep-code-comments-short-and-commit-no-audit-artifacts
kk_derived_from:
  - '905d4e13-58ab-4c39-8036-ed85c83fc391:practice:0'
kk_relates_to:
  - practice-favor-simple-maintainable-solutions-over-clever-ones
  - practice-formatting-is-enforced-by-lint-staged-and-ci
kk_depends_on: []
kk_confidence: high
---
Keep code comments short: one line for a non-obvious reason, such as a security constraint, a platform quirk or an ordering requirement. Delete comments that restate the code. Put design rationale in the repository docs or the relevant package's `AGENTS.md`, not in long file headers or JSDoc essays.

Do not commit raw audit evidence, such as probe scripts, `npm audit` JSON or model transcripts.

When parallel agents implement one change, give each agent the comment budget explicitly. Before opening the PR, run one consolidation pass over their output to remove duplicated helpers and comments.

Rationale: changes heavy with comments and artifacts read as slop and are hard to review.

<!-- kk:related:start -->
# Related

- Related: [practice-favor-simple-maintainable-solutions-over-clever-ones](practice-favor-simple-maintainable-solutions-over-clever-ones.md)
- Related: [practice-formatting-is-enforced-by-lint-staged-and-ci](../git-workflow/practice-formatting-is-enforced-by-lint-staged-and-ci.md)
<!-- kk:related:end -->

<!-- kk:citations:start -->
# Citations

[1] 905d4e13-58ab-4c39-8036-ed85c83fc391:practice:0
<!-- kk:citations:end -->
