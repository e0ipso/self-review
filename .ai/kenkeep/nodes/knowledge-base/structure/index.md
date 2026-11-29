# kenkeep Index: knowledge-base / structure

↑ Parent: [knowledge-base](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**_sessions/ is gitignored; provenance does not travel with the repo**](practice-sessions-is-gitignored-provenance-does-not-travel-with-the-repo.md) to learn about: Session entries in kk_derived_from only resolve for the original contributor unless _sessions/ is committed. #knowledge-base #sessions #provenance
- Open [**Don't hallucinate rationale in node bodies**](practice-don-t-hallucinate-rationale-in-node-bodies.md) to learn about: Only include "because…" content that is actually present in the source doc; do not generate plausible-sounding rationale. #knowledge-base #node-authoring #rationale
- Open [**Regenerate kenkeep navigation after node changes**](practice-do-not-hand-edit-index-md-or-graph-md.md) to learn about: Use index rebuild for ENTRY.md, GRAPH.md and topical index nodes. #knowledge-base #index #hooks
- Open [**Review knowledge-base changes via git diff before committing**](practice-review-knowledge-base-changes-via-git-diff-before-committing.md) to learn about: Writes land directly in nodes/; accept by committing, reject by deleting new files or restoring changed ones. #knowledge-base #git #review
- Open [**Split combined content across practice and map nodes**](practice-split-combined-content-across-practice-and-map-nodes.md) to learn about: When content has both imperative and named-entity aspects, split it: practice owns the rule; map owns the definition. #knowledge-base #node-authoring #ownership

## Components (what exists)
- Open [**.ai/kenkeep directory**](map-ai-knowledge-base-directory.md) to learn about: Topical nodes, sessions, conflicts, state, prompts and generated navigation. #knowledge-base #structure
- Open [**Knowledge base configuration**](map-knowledge-base-config-locations.md) to learn about: config.yaml holds project settings, including harness-discriminated model choices. #knowledge-base #config
- Open [**Knowledge node kinds and frontmatter**](map-knowledge-base-node-kinds-and-frontmatter.md) to learn about: Leaves use type, description and kk-prefixed identity, provenance and edge fields. #knowledge-base #nodes #schema
- Open [**Knowledge node placement**](map-knowledge-base-node-layout.md) to learn about: Stable IDs in topical folders; adds pick or derive a folder, modifies stay in place. #knowledge-base #layout #nodes

## By topic

### #knowledge-base
- Open [**Kenkeep CLI**](../tooling/map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**kk-bootstrap skill**](../bootstrap/workflow/map-kb-bootstrap-skill.md) — Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
- Open [**Knowledge base configuration**](map-knowledge-base-config-locations.md) — config.yaml holds project settings, including harness-discriminated model choices.
### #node-authoring
- Open [**Do not duplicate or overwrite existing nodes during bootstrap**](../bootstrap/admission/practice-never-overwrite-an-existing-node-during-bootstrap.md) — Skip and report candidates whose scope is already covered.
- Open [**Don't hallucinate rationale in node bodies**](practice-don-t-hallucinate-rationale-in-node-bodies.md) — Only include "because…" content that is actually present in the source doc; do not generate plausible-sounding rationale.
- Open [**Split combined content across practice and map nodes**](practice-split-combined-content-across-practice-and-map-nodes.md) — When content has both imperative and named-entity aspects, split it: practice owns the rule; map owns the definition.
### #nodes
- Open [**Knowledge node kinds and frontmatter**](map-knowledge-base-node-kinds-and-frontmatter.md) — Leaves use type, description and kk-prefixed identity, provenance and edge fields.
- Open [**Knowledge node placement**](map-knowledge-base-node-layout.md) — Stable IDs in topical folders; adds pick or derive a folder, modifies stay in place.
### #config
- Open [**Knowledge base configuration**](map-knowledge-base-config-locations.md) — config.yaml holds project settings, including harness-discriminated model choices.
- Open [**self-review YAML configuration options**](../../app/config/map-self-review-yaml-configuration-options.md) — User (\`~/.config/self-review/config.yaml\`) and project (\`.self-review.yaml\`) configs control theme, diff view, categories, payload limits, and more.
- Open [**Read kenkeep configuration before drafting bootstrap nodes**](../bootstrap/workflow/practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents.md) — Apply project preferences; bootstrapModel only selects the model of the launched harness.
### #git
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](../../engineering/git-workflow/practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Commitlint rejects agent attribution in the message and the author email**](../../engineering/git-workflow/practice-strip-agent-attribution-from-commit-messages.md) — Any Co-authored-by trailer or AI tool attribution fails commit-msg; so does an author email carrying an assistant keyword.
- Open [**Scrub git's repository env vars before spawning git in tests**](../../engineering/testing/practice-scrub-git-repository-env-vars-before-spawning-git-in-tests.md) — Git's hook environment outranks cwd and git -C; packages/core/vitest.setup.ts strips it so suites stay hermetic.
### #hooks
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**PRE_TASK_ASSIGNMENT hook**](../../planning/assignment/map-pre-task-assignment-hook.md) — Match task skills and domain to available agents in the active harness.
### #index
- Open [**Regenerate kenkeep navigation after node changes**](practice-do-not-hand-edit-index-md-or-graph-md.md) — Use index rebuild for ENTRY.md, GRAPH.md and topical index nodes.
- Open [**Report curation results after rebuilding navigation**](../curate/practice-hand-off-curate-runs-via-git-diff-and-optional-pre-commit-index-rebuild.md) — Report counts, placements, failures, open conflicts and structural moves for review.
### #layout
- Open [**Keep all @self-review/types definitions in src/index.ts**](../../packages/types/practice-keep-all-self-review-types-definitions-in-src-index-ts.md) — At current scale, all types live in src/index.ts with no subdirectories.
- Open [**Knowledge node placement**](map-knowledge-base-node-layout.md) — Stable IDs in topical folders; adds pick or derive a folder, modifies stay in place.
### #ownership
- Open [**Split combined content across practice and map nodes**](practice-split-combined-content-across-practice-and-map-nodes.md) — When content has both imperative and named-entity aspects, split it: practice owns the rule; map owns the definition.
### #provenance
- Open [**_sessions/ is gitignored; provenance does not travel with the repo**](practice-sessions-is-gitignored-provenance-does-not-travel-with-the-repo.md) — Session entries in kk_derived_from only resolve for the original contributor unless _sessions/ is committed.
### #rationale
- Open [**Don't hallucinate rationale in node bodies**](practice-don-t-hallucinate-rationale-in-node-bodies.md) — Only include "because…" content that is actually present in the source doc; do not generate plausible-sounding rationale.
### #review
- Open [**Review knowledge-base changes via git diff before committing**](practice-review-knowledge-base-changes-via-git-diff-before-committing.md) — Writes land directly in nodes/; accept by committing, reject by deleting new files or restoring changed ones.
### #schema
- Open [**Emit no wrapper elements in the XML output**](../../review-xml/schema/practice-emit-no-wrapper-elements-in-the-xml-output.md) — file elements are direct children of review; no files or comments wrapper, no summary element.
- Open [**review.xml format and XSD**](../../review-xml/schema/map-review-xml-format-and-xsd.md) — v3 review documents: source metadata on the root, direct file children, comments with suggestions, attachments, and ordered flat replies.
- Open [**Review XML schema versions (v1, v2, v3)**](../../review-xml/schema/map-self-review-v1-xsd-output-format.md) — The app reads v1, v2 and v3 and writes v3; v1 and v2 are frozen, and v3 may gain only optional, backward-compatible additions.
### #sessions
- Open [**_sessions/ is gitignored; provenance does not travel with the repo**](practice-sessions-is-gitignored-provenance-does-not-travel-with-the-repo.md) — Session entries in kk_derived_from only resolve for the original contributor unless _sessions/ is committed.
### #structure
- Open [**.ai/kenkeep directory**](map-ai-knowledge-base-directory.md) — Topical nodes, sessions, conflicts, state, prompts and generated navigation.
- Open [**Keep all @self-review/types definitions in src/index.ts**](../../packages/types/practice-keep-all-self-review-types-definitions-in-src-index-ts.md) — At current scale, all types live in src/index.ts with no subdirectories.