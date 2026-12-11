---
type: map
title: Rendered file previews
description: >-
  Markdown, HTML, raster images, and SVG support Raw/Rendered toggles for newly
  added files.
tags:
  - strikethroo
  - rendered-preview
  - file-types
kk_schema_version: 3
kk_id: map-rendered-file-previews
kk_derived_from:
  - AGENTS.md
kk_relates_to:
  - map-rendered-image-and-svg-previews-for-added-files
  - map-rendered-text-view-for-added-markdown-and-html-files
  - practice-force-unified-view-for-added-and-deleted-files
  - practice-use-prism-js-for-syntax-highlighting-with-theme-matching
kk_depends_on: []
kk_confidence: high
---
Newly added files (`changeType === 'added'`) of certain types support a Raw/Rendered toggle in the file header. Eligibility and the default mode come from `getContentPreview` and `initialPreviewMode` in `packages/react/src/services/content-preview.ts`; extensions are in `utils/file-type-utils.ts`.

- **Markdown** (`.md`, `.markdown`) and **HTML** (`.html`, `.htm`) — default Rendered; see the rendered text view node.
- **Raster images** (`.jpg`, `.jpeg`, `.png`, `.gif`, `.webp`, `.ico`, `.bmp`, binary files only) — default Rendered; see the image and SVG node.
- **SVG** (`.svg`) — default Raw; see the image and SVG node.

A host can add its own previews through a `PreviewRenderer` (`services/preview-renderer`); host renderers also match added files only. File-level comments are available on all preview types. Line-level comments work in Raw view and through the source-line-mapped gutter of the Markdown/HTML rendered view.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../../AGENTS.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-rendered-image-and-svg-previews-for-added-files](map-rendered-image-and-svg-previews-for-added-files.md)
- Related: [map-rendered-text-view-for-added-markdown-and-html-files](map-rendered-text-view-for-added-markdown-and-html-files.md)
- Related: [practice-force-unified-view-for-added-and-deleted-files](practice-force-unified-view-for-added-and-deleted-files.md)
- Related: [practice-use-prism-js-for-syntax-highlighting-with-theme-matching](practice-use-prism-js-for-syntax-highlighting-with-theme-matching.md)
<!-- kk:related:end -->
