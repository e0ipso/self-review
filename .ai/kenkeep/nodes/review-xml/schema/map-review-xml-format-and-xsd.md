---
type: map
title: review.xml format and XSD
description: >-
  v3 review documents: source metadata on the root, direct file children,
  comments with suggestions, attachments, and ordered flat replies.
tags:
  - self-review
  - schema
  - xml
kk_schema_version: 3
kk_id: map-review-xml-format-and-xsd
kk_derived_from:
  - .agents/skills/self-review-apply/assets/self-review-v3.xsd
  - .agents/skills/self-review-critique/SKILL.md
  - packages/core/src/xml-serializer.ts
  - packages/core/src/remote-feedback.ts
kk_relates_to:
  - map-comment-author-attribution
  - practice-preserve-review-body-whitespace-during-xml-parsing
  - practice-require-a-category-on-every-comment
  - practice-use-the-new-path-for-renamed-files-in-review-xml
  - practice-xml-escape-all-text-content-in-review-xml
  - practice-pair-line-number-attributes-correctly-in-review-comments
  - map-self-review-v1-xsd-output-format
  - practice-design-xml-output-to-be-parsed-by-llms
  - practice-emit-no-wrapper-elements-in-the-xml-output
  - practice-keep-the-xsd-schema-in-sync-across-its-two-locations
  - practice-validate-xml-output-against-the-xsd-before-writing
kk_depends_on: []
kk_confidence: high
---
The canonical schema is `.agents/skills/self-review-apply/assets/self-review-v3.xsd`, namespace `urn:self-review:v3`. Its `<xs:documentation>` annotations are the authoritative reference for element and attribute semantics. The critique and apply skills both use it.

- `<review>` has a required `timestamp`, optional review-level `<comment>` children (before every `<file>`), and direct `<file>` children. It has three mutually exclusive source shapes: git (`git-diff-args`, `repository`), directory or file (`source-path`), and remote (`remote-url`, `remote-base-sha`, `remote-head-sha`, `remote-forge` = `github`|`gitlab`). XSD 1.0 cannot express the exclusion; the serializer writes one shape.
- `<file>` has `path` (the new path for `renamed` and `copied`), `change-type` (`added`, `modified`, `deleted`, `renamed`, `copied`), and `viewed`. A file with no comments is an empty element.
- `<comment>` contains `<body>`, a required `<category>`, an optional `<suggestion>` (`<original-code>`, `<proposed-code>`), `<attachment>` elements (`path`, `media-type`), then ordered `<reply>` elements. Optional attributes: one line-number pair, `author`, `severity`, `confidence`, `remote-id`.
- A review-level `<comment>` is about the whole change or code outside the diff. It has no line attributes and no `<suggestion>`, and the same body, category, attachments, replies, `author`, `severity`, `confidence` and `remote-id` as a file comment. An off-diff location goes in the body as text. In memory it is `ReviewState.reviewLevelComments`; flat lists mark it with `filePath: ''`.
- `<reply>` contains `<body>` and optional attachments, with optional `author` and `remote-id`. It has no category, severity, confidence, or suggestion. Replies are flat, and document order is conversation order.
- `remote-id` records the forge thread or comment id. On remote startup, `mergeRemoteThreads` (`packages/core/src/remote-feedback.ts`) skips fetched threads whose root `remote-id` is already in the resumed document.

<!-- kk:citations:start -->
# Citations

[1] [.agents/skills/self-review-apply/assets/self-review-v3.xsd](../../../../../.agents/skills/self-review-apply/assets/self-review-v3.xsd)
[2] [.agents/skills/self-review-critique/SKILL.md](../../../../../.agents/skills/self-review-critique/SKILL.md)
[3] [packages/core/src/xml-serializer.ts](../../../../../packages/core/src/xml-serializer.ts)
[4] [packages/core/src/remote-feedback.ts](../../../../../packages/core/src/remote-feedback.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-comment-author-attribution](../comments/map-comment-author-attribution.md)
- Related: [practice-preserve-review-body-whitespace-during-xml-parsing](../comments/practice-preserve-review-body-whitespace-during-xml-parsing.md)
- Related: [practice-require-a-category-on-every-comment](../comments/practice-require-a-category-on-every-comment.md)
- Related: [practice-use-the-new-path-for-renamed-files-in-review-xml](../comments/practice-use-the-new-path-for-renamed-files-in-review-xml.md)
- Related: [practice-xml-escape-all-text-content-in-review-xml](../comments/practice-xml-escape-all-text-content-in-review-xml.md)
- Related: [practice-pair-line-number-attributes-correctly-in-review-comments](../line-anchors/practice-pair-line-number-attributes-correctly-in-review-comments.md)
- Related: [map-self-review-v1-xsd-output-format](map-self-review-v1-xsd-output-format.md)
- Related: [practice-design-xml-output-to-be-parsed-by-llms](practice-design-xml-output-to-be-parsed-by-llms.md)
- Related: [practice-emit-no-wrapper-elements-in-the-xml-output](practice-emit-no-wrapper-elements-in-the-xml-output.md)
- Related: [practice-keep-the-xsd-schema-in-sync-across-its-two-locations](practice-keep-the-xsd-schema-in-sync-across-its-two-locations.md)
- Related: [practice-validate-xml-output-against-the-xsd-before-writing](practice-validate-xml-output-against-the-xsd-before-writing.md)
<!-- kk:related:end -->
