# kenkeep Index: skills / critique / suggestions

↑ Parent: [critique](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Copy original-code verbatim from the source file**](practice-copy-original-code-verbatim-from-the-source-file.md) to learn about: The <original-code> in a suggestion must match the file content exactly; the applying agent locates the replacement target via text matching. #self-review #suggestions #xml
- Open [**Use <suggestion> blocks whenever a concrete fix can be proposed**](practice-use-suggestion-blocks-whenever-a-concrete-fix-can-be-proposed.md) to learn about: For each comment with an actionable fix, include a <suggestion> so the human reviewer can accept or reject the change individually. #self-review #suggestions #critique

## Components (what exists)
_None yet._

## By topic

### #self-review
- Open [**Set viewed="true" on every file in critique output**](../output/practice-set-viewed-true-on-every-file-in-critique-output.md) — When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all.
- Open [**Validate generated review.xml against the XSD before finishing**](../output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #suggestions
- Open [**Apply review suggestions bottom-to-top by line number**](../../apply/practice-apply-review-suggestions-bottom-to-top-by-line-number.md) — Sort suggestions by line number descending before applying so earlier edits don't invalidate later line references.
- Open [**Copy original-code verbatim from the source file**](practice-copy-original-code-verbatim-from-the-source-file.md) — The <original-code> in a suggestion must match the file content exactly; the applying agent locates the replacement target via text matching.
- Open [**Use <suggestion> blocks whenever a concrete fix can be proposed**](practice-use-suggestion-blocks-whenever-a-concrete-fix-can-be-proposed.md) — For each comment with an actionable fix, include a <suggestion> so the human reviewer can accept or reject the change individually.
### #critique
- Open [**Default critique categories**](../configuration/map-default-critique-categories.md) — Six built-in comment categories used when .self-review.yaml is absent: question, bug, security, style, task, nit.
- Open [**Read categories from .self-review.yaml before generating critique**](../configuration/practice-read-categories-from-self-review-yaml-before-generating-critique.md) — If .self-review.yaml exists, use only its declared categories; otherwise fall back to the six built-in defaults.
- Open [**self-review-critique skill**](../configuration/map-self-review-critique-skill.md) — Generate a guide and evidence-based review XML for local or remote diffs.
### #xml
- Open [**review.xml format and XSD**](../../../review-xml/schema/map-review-xml-format-and-xsd.md) — v3 review documents: source metadata on the root, direct file children, comments with suggestions, attachments, and ordered flat replies.
- Open [**Validate generated review.xml against the XSD before finishing**](../output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.