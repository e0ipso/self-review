---
type: practice
title: Limit file writes to the review XML and assets directory
description: >-
  App writes only the output XML, a sibling .self-review-assets/ directory, and
  (remote mode) a temporary clone or session-owned refs, removed on exit.
tags:
  - strikethroo
  - filesystem
  - scope
kk_schema_version: 3
kk_id: practice-limit-file-writes-to-the-review-xml-and-assets-directory
kk_derived_from:
  - AGENTS.md
  - packages/core/src/materializer.ts
kk_relates_to:
  - map-self-review
  - map-suggestion-apply-write-boundary
kk_depends_on: []
kk_confidence: high
---
At runtime the app writes the review XML at the configured `output-file` path (default
`./review.xml`). When comments include image attachments, it also creates a `.self-review-assets/`
directory alongside the output file containing the referenced images. Every host publishes through
`publishReview` (`packages/core/src/review-publisher.ts`), which stages attachments and replaces the
XML atomically only after preparation succeeds.

In remote PR/MR mode without a matching local clone, it creates a temporary blobless clone in a
unique `self-review-*` directory under the OS temp directory, removed on exit. When it reuses an
existing clone, it only fetches into `refs/self-review/<session>/base` and `.../head`, deletes those
refs on cleanup, and never touches the working tree.

There is exactly one sanctioned exception: the suggestion-apply path rewrites one reviewed working
file, and only when the reviewer presses Apply on one suggestion. See the suggestion-apply write
boundary for the pieces that bound it. Nothing else is written.

**Why:** Local-only, one-shot workflow with predictable on-disk side effects so users can reason
about what the app touches.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../AGENTS.md)
[2] [packages/core/src/materializer.ts](../../../../packages/core/src/materializer.ts)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review](map-self-review.md)
- Related: [map-suggestion-apply-write-boundary](map-suggestion-apply-write-boundary.md)
<!-- kk:related:end -->
