---
type: practice
title: Require a category on every comment
description: >-
  Every comment has exactly one category; the selector cannot deselect, and the
  first usable configured category is the default.
tags:
  - xml
  - categories
kk_schema_version: 3
kk_id: practice-require-a-category-on-every-comment
kk_derived_from:
  - docs/PRD.md
  - .agents/skills/self-review-apply/assets/self-review-v3.xsd
  - packages/react/src/components/Comments/CategorySelector.tsx
  - packages/react/src/components/Comments/CommentInput.tsx
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
Every `<comment>` has a required `<category>` (for example `question`, `bug`, `security`, `style`, `task`, `nit`). Categories come from configuration: built-in defaults, then `~/.config/self-review/config.yaml`, then the project `.self-review.yaml`. They are written to the XML so AI agents can prioritize feedback. Replies carry no category.

`CategorySelector` behaves like a radio group: exactly one category is selected, and clicking the active one does nothing. A new comment defaults to the first usable configured category, meaning the first with a non-blank name (`CommentInput.tsx`). A comment without a category cannot be submitted.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
[2] [.agents/skills/self-review-apply/assets/self-review-v3.xsd](../../../../../.agents/skills/self-review-apply/assets/self-review-v3.xsd)
[3] [packages/react/src/components/Comments/CategorySelector.tsx](../../../../../packages/react/src/components/Comments/CategorySelector.tsx)
[4] [packages/react/src/components/Comments/CommentInput.tsx](../../../../../packages/react/src/components/Comments/CommentInput.tsx)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](../schema/map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
