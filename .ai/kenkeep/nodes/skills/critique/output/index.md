# kenkeep Index: skills / critique / output

↑ Parent: [critique](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Set author to your model name on every generated comment**](practice-set-author-to-your-model-name-on-every-generated-comment.md) to learn about: AI-generated comments in review.xml carry an author attribute with the model name (e.g., "Claude Sonnet 4.6"); absence means human reviewer. #self-review #attribution #critique
- Open [**Set viewed="true" on every file in critique output**](practice-set-viewed-true-on-every-file-in-critique-output.md) to learn about: When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all. #self-review #xml #critique
- Open [**Validate generated review.xml against the XSD before finishing**](practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) to learn about: Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure. #self-review #xml #validation

## Components (what exists)
_None yet._

## By topic

### #self-review
- Open [**Set viewed="true" on every file in critique output**](practice-set-viewed-true-on-every-file-in-critique-output.md) — When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all.
- Open [**Validate generated review.xml against the XSD before finishing**](practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #critique
- Open [**Default critique categories**](../configuration/map-default-critique-categories.md) — Six built-in comment categories used when .self-review.yaml is absent: question, bug, security, style, task, nit.
- Open [**Read categories from .self-review.yaml before generating critique**](../configuration/practice-read-categories-from-self-review-yaml-before-generating-critique.md) — If .self-review.yaml exists, use only its declared categories; otherwise fall back to the six built-in defaults.
- Open [**self-review-critique skill**](../configuration/map-self-review-critique-skill.md) — Generate a guide and evidence-based review XML for local or remote diffs.
### #xml
- Open [**review.xml format and XSD**](../../../review-xml/schema/map-review-xml-format-and-xsd.md) — v3 review documents: source metadata on the root, direct file children, comments with suggestions, attachments, and ordered flat replies.
- Open [**Validate generated review.xml against the XSD before finishing**](practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #attribution
- Open [**Set author to your model name on every generated comment**](practice-set-author-to-your-model-name-on-every-generated-comment.md) — AI-generated comments in review.xml carry an author attribute with the model name (e.g., "Claude Sonnet 4.6"); absence means human reviewer.
### #validation
- Open [**Validate generated review.xml against the XSD before finishing**](practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
- Open [**Validate self-review XML against the XSD before applying**](../../apply/practice-validate-self-review-xml-against-the-xsd-before-applying.md) — Run xmllint against assets/self-review-v3.xsd before processing review feedback; stop on failure.