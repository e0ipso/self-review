---
type: practice
title: Pair line-number attributes correctly in review comments
description: >-
  Line comments carry exactly one complete new-line or old-line pair; file-level
  comments carry neither. The app enforces this, not the XSD.
tags:
  - self-review
  - xml
  - comments
  - line-numbers
kk_schema_version: 3
kk_id: practice-pair-line-number-attributes-correctly-in-review-comments
kk_derived_from:
  - .agents/skills/self-review-critique/SKILL.md
  - .agents/skills/self-review-apply/assets/self-review-v3.xsd
  - packages/core/src/anchor-validation.ts
  - packages/core/src/review-xml-decoder.ts
  - packages/core/src/xml-serializer.ts
  - docs/PRD.md
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
Use `new-line-start`/`new-line-end` for comments on added or context lines (post-change line numbers), and `old-line-start`/`old-line-end` for comments on deleted lines (pre-change line numbers). A line comment carries exactly one complete pair, never both. A file-level comment carries neither. A review-level comment (directly under `<review>`) has no line attributes at all; the XSD does not allow them. For a single-line comment, start equals end.

XSD 1.0 cannot express the mutual exclusion, so the application enforces it:

- The serializer writes one pair from `LineRange.side` (`packages/core/src/xml-serializer.ts`), so app output never has both.
- On read, `validateLineAnchor` in `packages/core/src/anchor-validation.ts` requires positive integers, exactly one complete side, and start <= end. The decoder (`review-xml-decoder.ts`) keeps a comment that breaks a rule as file-level feedback, folds any suggestion into the body, and records a diagnostic.

The contract is `.agents/skills/self-review-apply/assets/self-review-v3.xsd`, shared by the critique producer and the apply consumer.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/self-review-critique/SKILL.md](../../../../../.agents/skills/self-review-critique/SKILL.md)
[2] [.agents/skills/self-review-apply/assets/self-review-v3.xsd](../../../../../.agents/skills/self-review-apply/assets/self-review-v3.xsd)
[3] [packages/core/src/anchor-validation.ts](../../../../../packages/core/src/anchor-validation.ts)
[4] [packages/core/src/review-xml-decoder.ts](../../../../../packages/core/src/review-xml-decoder.ts)
[5] [packages/core/src/xml-serializer.ts](../../../../../packages/core/src/xml-serializer.ts)
[6] [docs/PRD.md](../../../../../docs/PRD.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](../schema/map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
