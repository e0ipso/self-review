# kenkeep Index: review-xml / comments

↑ Parent: [review-xml](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Preserve review body whitespace during XML parsing**](practice-preserve-review-body-whitespace-during-xml-parsing.md) to learn about: The review XML decoder disables value trimming so comment and reply Markdown bodies round-trip byte-identically. #self-review #xml #parsing #markdown
- Open [**Require a category on every comment**](practice-require-a-category-on-every-comment.md) to learn about: Every comment has exactly one category; the selector cannot deselect, and the first usable configured category is the default. #xml #categories
- Open [**Use the new path for renamed and copied files in review XML**](practice-use-the-new-path-for-renamed-files-in-review-xml.md) to learn about: For change-type="renamed" or "copied", the path attribute carries the new path, not the original path. #self-review #xml #renames
- Open [**XML-escape all text content in review.xml**](practice-xml-escape-all-text-content-in-review-xml.md) to learn about: Escape &, <, >, ", and ' in text written into review.xml; the app serializer also escapes CR, and LF and TAB in attributes. #self-review #xml #escaping

## Components (what exists)
- Open [**Comment author attribution**](map-comment-author-attribution.md) to learn about: An author attribute (the model name) marks a comment or reply as AI-written; without it the UI shows 'You' with a person icon. #self-review #comments #author

## By topic

### #self-review
- Open [**Set viewed="true" on every file in critique output**](../../skills/critique/output/practice-set-viewed-true-on-every-file-in-critique-output.md) — When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all.
- Open [**Validate generated review.xml against the XSD before finishing**](../../skills/critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #xml
- Open [**review.xml format and XSD**](../schema/map-review-xml-format-and-xsd.md) — v3 review documents: source metadata on the root, direct file children, comments with suggestions, attachments, and ordered flat replies.
- Open [**Validate generated review.xml against the XSD before finishing**](../../skills/critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #author
- Open [**Comment author attribution**](map-comment-author-attribution.md) — An author attribute (the model name) marks a comment or reply as AI-written; without it the UI shows 'You' with a person icon.
### #categories
- Open [**Default critique categories**](../../skills/critique/configuration/map-default-critique-categories.md) — Six built-in comment categories used when .self-review.yaml is absent: question, bug, security, style, task, nit.
- Open [**Read categories from .self-review.yaml before generating critique**](../../skills/critique/configuration/practice-read-categories-from-self-review-yaml-before-generating-critique.md) — If .self-review.yaml exists, use only its declared categories; otherwise fall back to the six built-in defaults.
- Open [**Require a category on every comment**](practice-require-a-category-on-every-comment.md) — Every comment has exactly one category; the selector cannot deselect, and the first usable configured category is the default.
### #comments
- Open [**Comment author attribution**](map-comment-author-attribution.md) — An author attribute (the model name) marks a comment or reply as AI-written; without it the UI shows 'You' with a person icon.
- Open [**Treat every review comment as actionable, including questions**](../../skills/apply/practice-treat-every-review-comment-as-actionable-including-questions.md) — Question-category comments often imply a code change is needed; answer purely informational ones in the summary.
- Open [**Pair line-number attributes correctly in review comments**](../line-anchors/practice-pair-line-number-attributes-correctly-in-review-comments.md) — Line comments carry exactly one complete new-line or old-line pair; file-level comments carry neither. The app enforces this, not the XSD.
### #escaping
- Open [**XML-escape all text content in review.xml**](practice-xml-escape-all-text-content-in-review-xml.md) — Escape &, <, >, ", and ' in text written into review.xml; the app serializer also escapes CR, and LF and TAB in attributes.
### #markdown
- Open [**Preserve review body whitespace during XML parsing**](practice-preserve-review-body-whitespace-during-xml-parsing.md) — The review XML decoder disables value trimming so comment and reply Markdown bodies round-trip byte-identically.
- Open [**Rendered text view for added Markdown and HTML files**](../../app/ui/previews/map-rendered-text-view-for-added-markdown-and-html-files.md) — Newly added .md/.markdown and .html/.htm files get a Raw/Rendered toggle with source-line-mapped gutter for line comments.
### #parsing
- Open [**Preserve review body whitespace during XML parsing**](practice-preserve-review-body-whitespace-during-xml-parsing.md) — The review XML decoder disables value trimming so comment and reply Markdown bodies round-trip byte-identically.
### #renames
- Open [**Use the new path for renamed and copied files in review XML**](practice-use-the-new-path-for-renamed-files-in-review-xml.md) — For change-type="renamed" or "copied", the path attribute carries the new path, not the original path.