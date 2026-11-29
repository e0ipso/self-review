---
type: map
title: Review XML schema versions (v1, v2, v3)
description: >-
  The app reads v1, v2 and v3 and writes v3; v1 and v2 are frozen, and v3 may
  gain only optional, backward-compatible additions.
tags:
  - xml
  - schema
  - output
kk_schema_version: 3
kk_id: map-self-review-v1-xsd-output-format
kk_derived_from:
  - docs/PRD.md
  - .agents/skills/self-review-apply/assets/self-review-v3.xsd
  - packages/core/src/review-xml-decoder.ts
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
Review output conforms to `self-review-v3.xsd` in namespace `urn:self-review:v3`. v2 added optional `severity` and `confidence` on `<comment>`. v3 added the optional ordered `<reply>` list.

The decoder (`packages/core/src/review-xml-decoder.ts`) is namespace-blind, so v1, v2 and v3 documents read the same way. The serializer always writes v3. `self-review-v1.xsd` and `self-review-v2.xsd` stay frozen next to v3 in `.agents/skills/self-review-apply/assets/` for consumers of older documents.

v3 may gain only optional attributes, and every v3 document that was valid must stay valid. The remote PR/MR feature amended v3 this way: optional `remote-url`, `remote-base-sha`, `remote-head-sha` and `remote-forge` on the root, and `remote-id` on comments and replies. The serializer omits absent values, so local output does not change.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
[2] [.agents/skills/self-review-apply/assets/self-review-v3.xsd](../../../../../.agents/skills/self-review-apply/assets/self-review-v3.xsd)
[3] [packages/core/src/review-xml-decoder.ts](../../../../../packages/core/src/review-xml-decoder.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
