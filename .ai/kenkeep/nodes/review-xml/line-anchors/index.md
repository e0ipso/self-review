# kenkeep Index: review-xml / line-anchors

↑ Parent: [review-xml](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Pair line-number attributes correctly in review comments**](practice-pair-line-number-attributes-correctly-in-review-comments.md) to learn about: Line comments carry exactly one complete new-line or old-line pair; file-level comments carry neither. The app enforces this, not the XSD. #self-review #xml #comments #line-numbers

## Components (what exists)
_None yet._

## By topic

### #comments
- Open [**Comment author attribution**](../comments/map-comment-author-attribution.md) — An author attribute (the model name) marks a comment or reply as AI-written; without it the UI shows 'You' with a person icon.
- Open [**Treat every review comment as actionable, including questions**](../../skills/apply/practice-treat-every-review-comment-as-actionable-including-questions.md) — Question-category comments often imply a code change is needed; answer purely informational ones in the summary.
- Open [**Pair line-number attributes correctly in review comments**](practice-pair-line-number-attributes-correctly-in-review-comments.md) — Line comments carry exactly one complete new-line or old-line pair; file-level comments carry neither. The app enforces this, not the XSD.
### #line-numbers
- Open [**Pair line-number attributes correctly in review comments**](practice-pair-line-number-attributes-correctly-in-review-comments.md) — Line comments carry exactly one complete new-line or old-line pair; file-level comments carry neither. The app enforces this, not the XSD.
### #self-review
- Open [**Set viewed="true" on every file in critique output**](../../skills/critique/output/practice-set-viewed-true-on-every-file-in-critique-output.md) — When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all.
- Open [**Validate generated review.xml against the XSD before finishing**](../../skills/critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #xml
- Open [**review.xml format and XSD**](../schema/map-review-xml-format-and-xsd.md) — v3 review documents: source metadata on the root, direct file children, comments with suggestions, attachments, and ordered flat replies.
- Open [**Validate generated review.xml against the XSD before finishing**](../../skills/critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.