---
type: map
title: Comment author attribution
description: >-
  An author attribute (the model name) marks a comment or reply as AI-written;
  without it the UI shows 'You' with a person icon.
tags:
  - self-review
  - comments
  - author
kk_schema_version: 3
kk_id: map-comment-author-attribution
kk_derived_from:
  - .agents/skills/self-review-apply/assets/self-review-v3.xsd
  - .agents/skills/self-review-critique/SKILL.md
  - packages/react/src/components/Comments/CommentHeader.tsx
  - packages/react/src/components/Comments/ReplyDisplay.tsx
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
The `self-review-critique` skill sets `author` to the model name on every comment and reply it writes. An absent `author` means the human reviewer wrote it. `CommentHeader.tsx` and `ReplyDisplay.tsx` show the author name with a bot icon, or 'You' with a person icon when `author` is absent. This separates AI critique from human comments and replies in the same review file.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/self-review-apply/assets/self-review-v3.xsd](../../../../../.agents/skills/self-review-apply/assets/self-review-v3.xsd)
[2] [.agents/skills/self-review-critique/SKILL.md](../../../../../.agents/skills/self-review-critique/SKILL.md)
[3] [packages/react/src/components/Comments/CommentHeader.tsx](../../../../../packages/react/src/components/Comments/CommentHeader.tsx)
[4] [packages/react/src/components/Comments/ReplyDisplay.tsx](../../../../../packages/react/src/components/Comments/ReplyDisplay.tsx)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](../schema/map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
