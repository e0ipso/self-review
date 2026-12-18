---
type: practice
title: Emit no wrapper elements in the XML output
description: >-
  file elements are direct children of review; no files or comments wrapper, no
  summary element.
tags:
  - xml
  - schema
kk_schema_version: 3
kk_id: practice-emit-no-wrapper-elements-in-the-xml-output
kk_derived_from:
  - docs/PRD.md
kk_relates_to:
  - map-review-xml-format-and-xsd
kk_depends_on: []
kk_confidence: high
---
The XML schema is intentionally flat. `<comment>` (review-level) and `<file>` elements are direct children of `<review>`, comments first. Do not emit `<files>`, `<comments>`, or `<summary>` wrappers.

A `<comment>` with no line attributes is a file-level comment; a `<comment>` with line attributes is a line or multi-line comment. There is no separate element for file-level comments. A `<comment>` directly under `<review>` is review-level: no line attributes and no `<suggestion>`.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../docs/PRD.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-review-xml-format-and-xsd](map-review-xml-format-and-xsd.md)
<!-- kk:related:end -->
