---
type: practice
title: Split file text on \n only and keep each line's trailing \r
description: >-
  The diff parser, the thread mapper and the suggestion byte compare all carry
  a CRLF file's \r inside the line, which is what makes the compare work.
tags:
  - core
  - apply-suggestion
  - line-endings
  - diff-parser
kk_schema_version: 3
kk_id: practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r
kk_derived_from:
  - packages/core/src/suggestion-content.ts
  - packages/core/src/diff-parser-core.ts
  - packages/core/src/thread-mapper.ts
kk_relates_to:
  - practice-encode-diff-header-paths-with-quotegitpath
kk_depends_on: []
kk_confidence: high
---
On this path the LF is the line separator and a CRLF file's `\r` belongs to the line. Three
components depend on that: the diff parser (`diff-parser-core.ts`) splits on `\n` only, so
`DiffLine.content` keeps the `\r`; the thread mapper builds `originalCode` from those lines; and
`prepareSuggestionContent` in `packages/core/src/suggestion-content.ts`, which both apply paths in
`apply-suggestion.ts` call, locates the anchored lines by LF byte offsets and compares their bytes to
`originalCode` exactly. Normalizing line endings at any one of those points makes the compare fail on
every CRLF file and the apply refuse with `context-mismatch`.

The same rule governs the write back: bytes outside the anchor are copied unchanged, so mixed endings
survive, and a hand-typed LF proposal gets a `\r` added per line only when every replaced line ended in
`\r`. Do not reach for `split(/\r?\n/)`, `trimEnd()` or a normalize pass anywhere on this path.

**Why:** The byte-exact compare is what proves the file has not moved under the suggestion since the
review was written. Nothing else on this path checks that.

<!-- kk:related:start -->
# Related

- Related: [practice-encode-diff-header-paths-with-quotegitpath](practice-encode-diff-header-paths-with-quotegitpath.md)
<!-- kk:related:end -->
