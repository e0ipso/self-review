---
type: practice
title: Put work that needs the reviewed diff after loadDiff in loadRemoteReview
description: >-
  startRemoteSession runs before any diff exists; anything that anchors against
  files belongs in loadRemoteReview after loadDiff and the ignore filter.
tags:
  - core
  - remote-mode
  - ordering
  - gotcha
kk_schema_version: 3
kk_id: >-
  practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff
kk_derived_from:
  - packages/core/src/remote-mode.ts
  - packages/core/src/fetch-comments.ts
kk_relates_to:
  - practice-encode-diff-header-paths-with-quotegitpath
  - map-suggestion-apply-write-boundary
kk_depends_on: []
kk_confidence: high
---
`packages/core/src/remote-mode.ts` splits remote startup in two. `startRemoteSession` materializes
the clone and fetches the forge threads; no diff exists yet. `loadRemoteReview` then calls
`loadDiff`, applies the ignore filter, and maps the fetched threads against the filtered files with
`mapThreadsToReviewComments`. The app reaches it through `bootstrapRemoteDiff`, and the headless
`fetch-comments` command calls it directly, so both produce the same comments.

Any step that needs the reviewed diff must run inside `loadRemoteReview`, after that `loadDiff` and
the filter: anchoring a `suggestion` fence, resolving a path, validating a line range. Never put it
in `startRemoteSession`.

This fails silently when you get it wrong. Without files, the mapper has nothing to anchor against
and drops every suggestion without an error.

<!-- kk:related:start -->
# Related

- Related: [practice-encode-diff-header-paths-with-quotegitpath](practice-encode-diff-header-paths-with-quotegitpath.md)
- Related: [map-suggestion-apply-write-boundary](../../../app/map-suggestion-apply-write-boundary.md)
<!-- kk:related:end -->
