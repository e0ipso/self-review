# kenkeep Index: review-xml / schema

↑ Parent: [review-xml](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Design XML output to be parsed by LLMs**](practice-design-xml-output-to-be-parsed-by-llms.md) to learn about: Review output is structured XML with an XSD schema so LLMs can reliably parse and act on feedback. #output #xml #ai
- Open [**Emit no wrapper elements in the XML output**](practice-emit-no-wrapper-elements-in-the-xml-output.md) to learn about: file elements are direct children of review; no files or comments wrapper, no summary element. #xml #schema
- Open [**Keep the review and guide XSDs in sync with their embedded copies**](practice-keep-the-xsd-schema-in-sync-across-its-two-locations.md) to learn about: Each on-disk skill XSD must equal its embedded core string (plus a final newline); the OpenCode skill directories stay symlinks. #self-review #xsd #sync
- Open [**Validate XML output against the XSD before writing**](practice-validate-xml-output-against-the-xsd-before-writing.md) to learn about: A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation. #self-review #xml #validation

## Components (what exists)
- Open [**review.xml format and XSD**](map-review-xml-format-and-xsd.md) to learn about: v3 review documents: source metadata on the root, direct file children, comments with suggestions, attachments, and ordered flat replies. #self-review #schema #xml
- Open [**Review XML schema versions (v1, v2, v3)**](map-self-review-v1-xsd-output-format.md) to learn about: The app reads v1, v2 and v3 and writes v3; v1 and v2 are frozen, and v3 may gain only optional, backward-compatible additions. #xml #schema #output

## By topic

### #xml
- Open [**review.xml format and XSD**](map-review-xml-format-and-xsd.md) — v3 review documents: source metadata on the root, direct file children, comments with suggestions, attachments, and ordered flat replies.
- Open [**Validate generated review.xml against the XSD before finishing**](../../skills/critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #schema
- Open [**Emit no wrapper elements in the XML output**](practice-emit-no-wrapper-elements-in-the-xml-output.md) — file elements are direct children of review; no files or comments wrapper, no summary element.
- Open [**review.xml format and XSD**](map-review-xml-format-and-xsd.md) — v3 review documents: source metadata on the root, direct file children, comments with suggestions, attachments, and ordered flat replies.
- Open [**Review XML schema versions (v1, v2, v3)**](map-self-review-v1-xsd-output-format.md) — The app reads v1, v2 and v3 and writes v3; v1 and v2 are frozen, and v3 may gain only optional, backward-compatible additions.
### #self-review
- Open [**Set viewed="true" on every file in critique output**](../../skills/critique/output/practice-set-viewed-true-on-every-file-in-critique-output.md) — When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all.
- Open [**Validate generated review.xml against the XSD before finishing**](../../skills/critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #output
- Open [**Design XML output to be parsed by LLMs**](practice-design-xml-output-to-be-parsed-by-llms.md) — Review output is structured XML with an XSD schema so LLMs can reliably parse and act on feedback.
- Open [**Review XML schema versions (v1, v2, v3)**](map-self-review-v1-xsd-output-format.md) — The app reads v1, v2 and v3 and writes v3; v1 and v2 are frozen, and v3 may gain only optional, backward-compatible additions.
- Open [**Treat self-review as a CLI-first, one-shot tool**](../../app/cli/practice-treat-self-review-as-a-cli-first-one-shot-tool.md) — self-review launches from the terminal, writes review output to a file, then exits. No persistent state; serve listens only for one review.
### #ai
- Open [**PRE_TASK_ASSIGNMENT hook**](../../planning/assignment/map-pre-task-assignment-hook.md) — Match task skills and domain to available agents in the active harness.
- Open [**Design XML output to be parsed by LLMs**](practice-design-xml-output-to-be-parsed-by-llms.md) — Review output is structured XML with an XSD schema so LLMs can reliably parse and act on feedback.
### #sync
- Open [**Keep file-type-utils.ts duplicates in sync across core and react**](../../packages/architecture/boundaries/practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react.md) — The file-type detection utilities are intentionally duplicated in core and react; update both copies together.
- Open [**Keep the review and guide XSDs in sync with their embedded copies**](practice-keep-the-xsd-schema-in-sync-across-its-two-locations.md) — Each on-disk skill XSD must equal its embedded core string (plus a final newline); the OpenCode skill directories stay symlinks.
### #validation
- Open [**Validate generated review.xml against the XSD before finishing**](../../skills/critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
- Open [**Validate self-review XML against the XSD before applying**](../../skills/apply/practice-validate-self-review-xml-against-the-xsd-before-applying.md) — Run xmllint against assets/self-review-v3.xsd before processing review feedback; stop on failure.
### #xsd
- Open [**Keep the review and guide XSDs in sync with their embedded copies**](practice-keep-the-xsd-schema-in-sync-across-its-two-locations.md) — Each on-disk skill XSD must equal its embedded core string (plus a final newline); the OpenCode skill directories stay symlinks.