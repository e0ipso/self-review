---
type: practice
title: Validate XML output against the XSD before writing
description: >-
  A schema violation throws and nothing is written; a validator that fails to
  load only warns, and the XML is written without validation.
tags:
  - self-review
  - xml
  - validation
kk_schema_version: 3
kk_id: practice-validate-xml-output-against-the-xsd-before-writing
kk_derived_from:
  - AGENTS.md
  - packages/core/src/review-xml-validator.ts
  - packages/core/src/xml-serializer.ts
  - packages/core/src/guide-parser.ts
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
`serializeReview` builds the XML and validates it with `validateAgainstSchema` (`packages/core/src/review-xml-validator.ts`, xmllint-wasm against the embedded `XSD_SCHEMA`) before `publishReview` writes anything. The two failure modes differ:

- Schema violation: each violation goes to the diagnostic reporter (stderr by default), and a `ReviewXmlError` with code `schema-invalid` is thrown. `publishReview` reports it as `validation-failed`, so no file is written and the previous document stays. The host keeps the review open: desktop keeps the window and comments, and serve replies with an error so the reviewer can fix it and finish again. XML-illegal characters fail the same way, before validation.
- Validator fails to load: this is deliberately not fatal. The reporter logs `[main] XML validation infrastructure failed: <message> - emitting XML without validation` and the XML is returned and written. A `review.xml` on disk proves that validation ran only when that warning is absent.

Both branches are tested in `xml-serializer.test.ts`, `review-xml-validator.test.ts` and `review-publisher.test.ts`.

**Why:** `self-review-apply` consumes the XML, so invalid output breaks it. The load-failure fallback exists because losing a finished review to a broken validator is the worse outcome (comment in `review-xml-validator.ts`). The optional guide sidecar does the opposite: `parseGuideXml` in `packages/core/src/guide-parser.ts` returns `ok: false` for a validator failure, the same as for a schema violation.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../AGENTS.md)
[2] [packages/core/src/review-xml-validator.ts](../../../../../packages/core/src/review-xml-validator.ts)
[3] [packages/core/src/xml-serializer.ts](../../../../../packages/core/src/xml-serializer.ts)
[4] [packages/core/src/guide-parser.ts](../../../../../packages/core/src/guide-parser.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
