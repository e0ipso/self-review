---
type: practice
title: Keep the review and guide XSDs in sync with their embedded copies
description: >-
  Each on-disk skill XSD must equal its embedded core string (plus a final
  newline); the OpenCode skill directories stay symlinks.
tags:
  - self-review
  - xsd
  - sync
kk_schema_version: 3
kk_id: practice-keep-the-xsd-schema-in-sync-across-its-two-locations
kk_derived_from:
  - AGENTS.md
  - packages/core/src/xsd-schema.test.ts
  - packages/core/src/review-schema.ts
  - packages/core/src/guide-schema.ts
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
Each schema has two copies that must stay identical:

- Review: `.agents/skills/self-review-apply/assets/self-review-v3.xsd` and `XSD_SCHEMA`. The string is defined in `packages/core/src/review-schema.ts` and re-exported from `xml-serializer.ts`.
- Guide: `.agents/skills/self-review-guide/assets/self-review-guide-v2.xsd` and `GUIDE_XSD_SCHEMA` in `packages/core/src/guide-schema.ts`.

The on-disk files serve skills and external consumers. The embedded strings are what runtime validation uses. When you amend v3, change both copies together. v3 was amended in place for review-level comments; v1 and v2 stay frozen.

`.opencode/skills/self-review-apply`, `self-review-critique` and `self-review-guide` are symlinks into `.agents/skills/`. Do not replace them with copies. `packages/core/src/xsd-schema.test.ts` checks that each file equals its string plus a final newline, and checks the three symlinks. Do not edit `self-review-v1.xsd` or `self-review-v2.xsd`.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../AGENTS.md)
[2] [packages/core/src/xsd-schema.test.ts](../../../../../packages/core/src/xsd-schema.test.ts)
[3] [packages/core/src/review-schema.ts](../../../../../packages/core/src/review-schema.ts)
[4] [packages/core/src/guide-schema.ts](../../../../../packages/core/src/guide-schema.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
