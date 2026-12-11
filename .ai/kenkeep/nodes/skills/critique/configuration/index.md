# kenkeep Index: skills / critique / configuration

↑ Parent: [critique](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Default critique to unstaged changes when no diff args are passed**](practice-default-critique-to-unstaged-changes-when-no-diff-args-are-passed.md) to learn about: If $ARGUMENTS is empty, run plain \`git diff\` (unstaged) rather than erroring or prompting. #self-review #critique #cli
- Open [**Read categories from .self-review.yaml before generating critique**](practice-read-categories-from-self-review-yaml-before-generating-critique.md) to learn about: If .self-review.yaml exists, use only its declared categories; otherwise fall back to the six built-in defaults. #self-review #critique #categories

## Components (what exists)
- Open [**self-review-critique skill**](map-self-review-critique-skill.md) to learn about: Generate a guide and evidence-based review XML for local or remote diffs. #self-review #skills #critique
- Open [**Default critique categories**](map-default-critique-categories.md) to learn about: Six built-in comment categories used when .self-review.yaml is absent: question, bug, security, style, task, nit. #self-review #categories #critique

## By topic

### #critique
- Open [**Default critique categories**](map-default-critique-categories.md) — Six built-in comment categories used when .self-review.yaml is absent: question, bug, security, style, task, nit.
- Open [**Read categories from .self-review.yaml before generating critique**](practice-read-categories-from-self-review-yaml-before-generating-critique.md) — If .self-review.yaml exists, use only its declared categories; otherwise fall back to the six built-in defaults.
- Open [**self-review-critique skill**](map-self-review-critique-skill.md) — Generate a guide and evidence-based review XML for local or remote diffs.
### #self-review
- Open [**Set viewed="true" on every file in critique output**](../output/practice-set-viewed-true-on-every-file-in-critique-output.md) — When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all.
- Open [**Validate generated review.xml against the XSD before finishing**](../output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #categories
- Open [**Default critique categories**](map-default-critique-categories.md) — Six built-in comment categories used when .self-review.yaml is absent: question, bug, security, style, task, nit.
- Open [**Read categories from .self-review.yaml before generating critique**](practice-read-categories-from-self-review-yaml-before-generating-critique.md) — If .self-review.yaml exists, use only its declared categories; otherwise fall back to the six built-in defaults.
- Open [**Require a category on every comment**](../../../review-xml/comments/practice-require-a-category-on-every-comment.md) — Every comment has exactly one category; the selector cannot deselect, and the first usable configured category is the default.
### #cli
- Open [**Kenkeep CLI**](../../../knowledge-base/tooling/map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**Select the harness for kenkeep launcher commands**](../../../knowledge-base/tooling/practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call.md) — Launchers resolve --harness, environment, then cliDefaultHarness; deterministic commands need no harness.
- Open [**Discover bootstrap documents through finddocs**](../../../knowledge-base/bootstrap/discovery/practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run.md) — Use finddocs hashes and bootstrap-state.json to choose which documents to read.
### #skills
- Open [**kk-bootstrap skill**](../../../knowledge-base/bootstrap/workflow/map-kb-bootstrap-skill.md) — Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
- Open [**Knowledge-base capture and curation workflow**](../../../knowledge-base/curate/map-knowledge-base-capture-curate-review-workflow.md) — Capture sessions, extract proposals, curate nodes and consume topical navigation.
- Open [**self-review-critique skill**](map-self-review-critique-skill.md) — Generate a guide and evidence-based review XML for local or remote diffs.