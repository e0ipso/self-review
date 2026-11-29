---
type: practice
title: Preserve review body whitespace during XML parsing
description: >-
  The review XML decoder disables value trimming so comment and reply Markdown
  bodies round-trip byte-identically.
tags:
  - self-review
  - xml
  - parsing
  - markdown
kk_schema_version: 3
kk_id: practice-preserve-review-body-whitespace-during-xml-parsing
kk_derived_from:
  - packages/core/src/review-xml-decoder.ts
  - packages/core/src/xml-parser.test.ts
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
`parseReviewXmlString` in `packages/core/src/review-xml-decoder.ts` configures fast-xml-parser with `trimValues: false` (also `parseTagValue: false`, `parseAttributeValue: false`, `processEntities: false`). Comment and reply bodies can contain Markdown indentation, fenced code, or intentional leading and trailing spaces. Trimming would change the conversation and break the byte-identical round trip. `xml-parser.test.ts` covers reply-body whitespace.

<!-- kk:citations:start -->
# Citations

[1] [packages/core/src/review-xml-decoder.ts](../../../../../packages/core/src/review-xml-decoder.ts)
[2] [packages/core/src/xml-parser.test.ts](../../../../../packages/core/src/xml-parser.test.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](../schema/map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
