---
type: map
title: Emoji shortcode support in comments
description: >-
  Typing :xx in the comment editor triggers an inline autocomplete; :shortcode:
  text is converted to Unicode in rendered markdown.
tags:
  - strikethroo
  - emoji
  - comments
kk_schema_version: 3
kk_id: map-emoji-shortcode-support-in-comments
kk_derived_from:
  - AGENTS.md
kk_relates_to:
  - map-self-review-react-package
kk_depends_on: []
kk_confidence: high
---
Typing `:` + 2 or more word characters in the comment editor triggers an inline autocomplete dropdown (up to 8 matches) via the `useEmojiAutocomplete` hook and `EmojiAutocomplete` component. Emoji data comes from `@emoji-mart/data` through `utils/emoji-data.ts`. A custom remark plugin (`utils/remark-emoji.ts`) converts `:shortcode:` text to Unicode emojis in rendered markdown: `CommentDisplay`, `ReplyDisplay`, the rendered Markdown file preview (`PositionedTextContent`), and `GuideOverviewContent`.

<!-- kk:citations:start -->
# Citations

[1] [AGENTS.md](../../../../../../AGENTS.md)
<!-- kk:citations:end -->
<!-- kk:related:start -->
# Related

- Related: [map-self-review-react-package](../../../packages/architecture/boundaries/map-self-review-react-package.md)
<!-- kk:related:end -->
