---
type: map
title: Rendered image and SVG previews for added files
description: >-
  Raster images load through the adapter's loadImage as base64 data URIs; SVG
  content from addition lines renders via img+data-URI to block scripts.
tags:
  - preview
  - image
  - svg
kk_schema_version: 3
kk_id: map-rendered-image-and-svg-previews-for-added-files
kk_derived_from:
  - docs/PRD.md
kk_relates_to:
  - map-rendered-file-previews
kk_depends_on: []
kk_confidence: high
---
Added binary files with raster image extensions (`.jpg`, `.jpeg`, `.png`, `.gif`, `.webp`, `.ico`, `.bmp`) load through the `ReviewAdapter` `loadImage` method, which returns a base64 data URI from core `loadImage` (`packages/core/src/review-content.ts`). The desktop sends it over the `content:read` IPC channel (`kind: 'image'`), with `diff:load-image` kept as a legacy fallback; serve uses `GET /api/image`. Core accepts only reviewed, previewable paths and reads the reviewed snapshot. `RenderedImageView` shows the result in a constrained `<img>`. Default view is Rendered; files over 10 MB (`MAX_IMAGE_BYTES`) show `File too large to preview (>10 MB)`.

Added `.svg` files join the content of their addition lines and render via `<img>` with a `data:image/svg+xml;base64,...` URI (`RenderedSvgView`, `svgToDataUri`), which blocks script execution. Default view for SVG is Raw. Image and SVG rendered previews support file-level comments only (no line-level comments in the rendered view).

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../../docs/PRD.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-rendered-file-previews](map-rendered-file-previews.md)
<!-- kk:related:end -->
