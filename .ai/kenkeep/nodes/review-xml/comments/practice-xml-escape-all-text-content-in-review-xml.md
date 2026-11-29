---
type: practice
title: XML-escape all text content in review.xml
description: >-
  Escape &, <, >, ", and ' in text written into review.xml; the app serializer
  also escapes CR, and LF and TAB in attributes.
tags:
  - self-review
  - xml
  - escaping
kk_schema_version: 3
kk_id: practice-xml-escape-all-text-content-in-review-xml
kk_derived_from:
  - .agents/skills/self-review-critique/SKILL.md
  - packages/core/src/xml-text.ts
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
When you write `review.xml` by hand (critique skill), XML-escape all text content: `&` → `&amp;`, `<` → `&lt;`, `>` → `&gt;`, `"` → `&quot;`, `'` → `&apos;`. Apply this to `<body>`, `<category>`, `<original-code>`, `<proposed-code>`, and attribute values. An unescaped `<` or `&` makes the document malformed, so validation fails and code suggestions can be corrupted.

The app uses `packages/core/src/xml-text.ts` as its single encode and decode contract. `escapeXmlText` also writes CR as `&#13;`, and `escapeXmlAttribute` also writes LF and TAB as `&#10;` and `&#9;`, because XML parsers normalize those characters. `decodeXmlEntities` decodes in exactly one pass, and the library parser's entity processing is off.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/self-review-critique/SKILL.md](../../../../../.agents/skills/self-review-critique/SKILL.md)
[2] [packages/core/src/xml-text.ts](../../../../../packages/core/src/xml-text.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](../schema/map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
