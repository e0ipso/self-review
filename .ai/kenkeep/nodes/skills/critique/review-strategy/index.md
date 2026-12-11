# kenkeep Index: skills / critique / review-strategy

↑ Parent: [critique](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Read full file contents for added/modified files when critiquing**](practice-read-full-file-contents-for-added-modified-files-when-critiquing.md) to learn about: Read the current file (not just the diff hunks) to understand surrounding code; skip reading for deleted or binary files. #self-review #critique #context
- Open [**Skip files that look correct; do not force comments on every file**](practice-skip-files-that-look-correct-do-not-force-comments-on-every-file.md) to learn about: Critique should be substantive — emit zero comments for files without real issues rather than padding output. #self-review #critique #scope

## Components (what exists)
_None yet._

## By topic

### #critique
- Open [**Default critique categories**](../configuration/map-default-critique-categories.md) — Six built-in comment categories used when .self-review.yaml is absent: question, bug, security, style, task, nit.
- Open [**Read categories from .self-review.yaml before generating critique**](../configuration/practice-read-categories-from-self-review-yaml-before-generating-critique.md) — If .self-review.yaml exists, use only its declared categories; otherwise fall back to the six built-in defaults.
- Open [**self-review-critique skill**](../configuration/map-self-review-critique-skill.md) — Generate a guide and evidence-based review XML for local or remote diffs.
### #self-review
- Open [**Set viewed="true" on every file in critique output**](../output/practice-set-viewed-true-on-every-file-in-critique-output.md) — When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all.
- Open [**Validate generated review.xml against the XSD before finishing**](../output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #context
- Open [**Load the reviewed source before applying feedback**](../../apply/practice-load-the-original-diff-context-before-applying-review-feedback.md) — Reconstruct local git, directory or remote review context from the recorded source.
- Open [**Read full file contents for added/modified files when critiquing**](practice-read-full-file-contents-for-added-modified-files-when-critiquing.md) — Read the current file (not just the diff hunks) to understand surrounding code; skip reading for deleted or binary files.
### #scope
- Open [**Stick to markdown documentation; do not read code files during bootstrap**](../../../knowledge-base/bootstrap/discovery/practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap.md) — Bootstrap extracts what's already been written down — read only markdown docs, not source code.
- Open [**Don't support Windows**](../../../engineering/build-and-release/practice-don-t-support-windows.md) — Windows is explicitly out of scope. Supported platforms are macOS and Linux (x64 and arm64).
- Open [**Limit file writes to the review XML and assets directory**](../../../app/practice-limit-file-writes-to-the-review-xml-and-assets-directory.md) — App writes only the output XML, a sibling .self-review-assets/ directory, and (remote mode) a temporary clone or session-owned refs, removed on exit.