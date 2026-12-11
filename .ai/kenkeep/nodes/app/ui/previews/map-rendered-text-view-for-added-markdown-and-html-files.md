---
type: map
title: Rendered text view for added Markdown and HTML files
description: >-
  Newly added .md/.markdown and .html/.htm files get a Raw/Rendered toggle with
  source-line-mapped gutter for line comments.
tags:
  - preview
  - markdown
  - html
  - rendered
kk_schema_version: 3
kk_id: map-rendered-text-view-for-added-markdown-and-html-files
kk_derived_from:
  - docs/PRD.md
kk_relates_to:
  - map-rendered-file-previews
kk_depends_on: []
kk_confidence: high
---
Files with `changeType === 'added'` that are Markdown (`.md`, `.markdown`) or HTML (`.html`, `.htm`) expose a per-file Raw/Rendered toggle in the file header.

- Both modes default to Rendered and render through `RenderedMarkdownView` and `PositionedTextContent`.
- Markdown renders via `react-markdown` with `remark-gfm` and `remark-emoji`, then `rehype-raw` and `rehypePassiveContent`. Mermaid code blocks render as SVG diagrams through `<img>` with a data URI (`MermaidBlock`). YAML front matter is shown as a styled key-value table (`FrontMatterTable`) above the prose.
- HTML is parsed by `parsePassiveHtml` and converted with `hast-util-to-jsx-runtime`, not `react-markdown`. Block-level elements each get their own gutter row.

The rendered view annotates each block with its source line range, so line-range comments map back to new-file line numbers using the same `LineRange` contract as the raw diff view. Comments use new-side line numbers. Modified, deleted, or non-added HTML/Markdown files stay in the raw diff flow.

<!-- kk:citations:start -->
# Citations

[1] [docs/PRD.md](../../../../../../docs/PRD.md)
<!-- kk:citations:end -->

<!-- kk:related:start -->
# Related

- Related: [map-rendered-file-previews](map-rendered-file-previews.md)
<!-- kk:related:end -->
