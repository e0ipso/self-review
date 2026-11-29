# kenkeep Index: skills / apply

↑ Parent: [skills](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Apply review suggestions bottom-to-top by line number**](practice-apply-review-suggestions-bottom-to-top-by-line-number.md) to learn about: Sort suggestions by line number descending before applying so earlier edits don't invalidate later line references. #self-review #suggestions #ordering
- Open [**Convert v2 gate reviews to v3 before applying**](practice-convert-v2-gate-reviews-to-v3-before-applying.md) to learn about: st-code-review emits v2 XML while self-review-apply validates v3; retarget and validate the document before applying it. #self-review #xml #compatibility #workflow
- Open [**Load the reviewed source before applying feedback**](practice-load-the-original-diff-context-before-applying-review-feedback.md) to learn about: Reconstruct local git, directory or remote review context from the recorded source. #self-review #git-diff #context
- Open [**Parallelize self-review application per file above a 3-file threshold**](practice-parallelize-self-review-application-per-file-above-a-3-file-threshold.md) to learn about: For reviews with >3 commented files, spawn one subagent per file; for ≤3, apply changes directly. #self-review #workflow #subagents
- Open [**Treat every review comment as actionable, including questions**](practice-treat-every-review-comment-as-actionable-including-questions.md) to learn about: Question-category comments often imply a code change is needed; answer purely informational ones in the summary. #self-review #comments #questions
- Open [**Validate self-review XML against the XSD before applying**](practice-validate-self-review-xml-against-the-xsd-before-applying.md) to learn about: Run xmllint against assets/self-review-v3.xsd before processing review feedback; stop on failure. #self-review #validation #xmllint

## Components (what exists)
- Open [**self-review-apply skill**](map-self-review-apply-skill.md) to learn about: Slash command that consumes a v3 review.xml, reads threaded replies in order, and applies accepted feedback to the codebase. #self-review #skills #apply

## By topic

### #self-review
- Open [**Set viewed="true" on every file in critique output**](../critique/output/practice-set-viewed-true-on-every-file-in-critique-output.md) — When generating review.xml from /self-review-critique, mark all files with viewed="true" since the assistant "viewed" them all.
- Open [**Validate generated review.xml against the XSD before finishing**](../critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #workflow
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**Follow the allowed task status transitions**](../../planning/execution/practice-follow-the-allowed-task-status-transitions.md) — Use only the defined transitions: pending→in-progress, in-progress→completed, in-progress→failed, failed→in-progress.
### #apply
- Open [**self-review-apply skill**](map-self-review-apply-skill.md) — Slash command that consumes a v3 review.xml, reads threaded replies in order, and applies accepted feedback to the codebase.
### #comments
- Open [**Comment author attribution**](../../review-xml/comments/map-comment-author-attribution.md) — An author attribute (the model name) marks a comment or reply as AI-written; without it the UI shows 'You' with a person icon.
- Open [**Treat every review comment as actionable, including questions**](practice-treat-every-review-comment-as-actionable-including-questions.md) — Question-category comments often imply a code change is needed; answer purely informational ones in the summary.
- Open [**Pair line-number attributes correctly in review comments**](../../review-xml/line-anchors/practice-pair-line-number-attributes-correctly-in-review-comments.md) — Line comments carry exactly one complete new-line or old-line pair; file-level comments carry neither. The app enforces this, not the XSD.
### #compatibility
- Open [**Convert v2 gate reviews to v3 before applying**](practice-convert-v2-gate-reviews-to-v3-before-applying.md) — st-code-review emits v2 XML while self-review-apply validates v3; retarget and validate the document before applying it.
### #context
- Open [**Load the reviewed source before applying feedback**](practice-load-the-original-diff-context-before-applying-review-feedback.md) — Reconstruct local git, directory or remote review context from the recorded source.
- Open [**Read full file contents for added/modified files when critiquing**](../critique/review-strategy/practice-read-full-file-contents-for-added-modified-files-when-critiquing.md) — Read the current file (not just the diff hunks) to understand surrounding code; skip reading for deleted or binary files.
### #git-diff
- Open [**Load the reviewed source before applying feedback**](practice-load-the-original-diff-context-before-applying-review-feedback.md) — Reconstruct local git, directory or remote review context from the recorded source.
### #ordering
- Open [**Apply review suggestions bottom-to-top by line number**](practice-apply-review-suggestions-bottom-to-top-by-line-number.md) — Sort suggestions by line number descending before applying so earlier edits don't invalidate later line references.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](../../packages/architecture/core-diff/practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #questions
- Open [**Treat every review comment as actionable, including questions**](practice-treat-every-review-comment-as-actionable-including-questions.md) — Question-category comments often imply a code change is needed; answer purely informational ones in the summary.
### #skills
- Open [**kk-bootstrap skill**](../../knowledge-base/bootstrap/workflow/map-kb-bootstrap-skill.md) — Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
- Open [**Knowledge-base capture and curation workflow**](../../knowledge-base/curate/map-knowledge-base-capture-curate-review-workflow.md) — Capture sessions, extract proposals, curate nodes and consume topical navigation.
- Open [**self-review-critique skill**](../critique/configuration/map-self-review-critique-skill.md) — Generate a guide and evidence-based review XML for local or remote diffs.
### #subagents
- Open [**Parallelize self-review application per file above a 3-file threshold**](practice-parallelize-self-review-application-per-file-above-a-3-file-threshold.md) — For reviews with >3 commented files, spawn one subagent per file; for ≤3, apply changes directly.
- Open [**Read kenkeep configuration before drafting bootstrap nodes**](../../knowledge-base/bootstrap/workflow/practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents.md) — Apply project preferences; bootstrapModel only selects the model of the launched harness.
### #suggestions
- Open [**Apply review suggestions bottom-to-top by line number**](practice-apply-review-suggestions-bottom-to-top-by-line-number.md) — Sort suggestions by line number descending before applying so earlier edits don't invalidate later line references.
- Open [**Copy original-code verbatim from the source file**](../critique/suggestions/practice-copy-original-code-verbatim-from-the-source-file.md) — The <original-code> in a suggestion must match the file content exactly; the applying agent locates the replacement target via text matching.
- Open [**Use <suggestion> blocks whenever a concrete fix can be proposed**](../critique/suggestions/practice-use-suggestion-blocks-whenever-a-concrete-fix-can-be-proposed.md) — For each comment with an actionable fix, include a <suggestion> so the human reviewer can accept or reject the change individually.
### #validation
- Open [**Validate generated review.xml against the XSD before finishing**](../critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
- Open [**Validate self-review XML against the XSD before applying**](practice-validate-self-review-xml-against-the-xsd-before-applying.md) — Run xmllint against assets/self-review-v3.xsd before processing review feedback; stop on failure.
### #xml
- Open [**review.xml format and XSD**](../../review-xml/schema/map-review-xml-format-and-xsd.md) — v3 review documents: source metadata on the root, direct file children, comments with suggestions, attachments, and ordered flat replies.
- Open [**Validate generated review.xml against the XSD before finishing**](../critique/output/practice-validate-generated-review-xml-against-the-xsd-before-finishing.md) — Run xmllint against .agents/skills/self-review-apply/assets/self-review-v3.xsd after writing the file; fix and re-validate on failure.
- Open [**Validate XML output against the XSD before writing**](../../review-xml/schema/practice-validate-xml-output-against-the-xsd-before-writing.md) — A schema violation throws and nothing is written; a validator that fails to load only warns, and the XML is written without validation.
### #xmllint
- Open [**Validate self-review XML against the XSD before applying**](practice-validate-self-review-xml-against-the-xsd-before-applying.md) — Run xmllint against assets/self-review-v3.xsd before processing review feedback; stop on failure.
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](../../engineering/build-and-release/practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.