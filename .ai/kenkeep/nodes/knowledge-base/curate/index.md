# kenkeep Index: knowledge-base / curate

↑ Parent: [knowledge-base](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Accept only y/n/s/k tokens when resolving curator conflicts**](practice-accept-only-y-n-s-k-tokens-when-resolving-curator-conflicts.md) to learn about: Parse conflict replies strictly as y/n/s/k or long forms; empty applies the displayed default; re-prompt otherwise. #kk-curate #conflicts #reply-contract
- Open [**Apply curator conflict decisions through conflict resolve**](practice-apply-curator-conflict-outcomes-via-targeted-git-commands.md) to learn about: Accept rewrites the target in place; decided conflict files stay on disk as records. #kk-curate #outcomes #conflicts
- Open [**End curation early only when nothing is pending or open**](practice-short-circuit-kb-curate-with-one-line-summary-when-no-conflicts-and-no-failures.md) to learn about: With no pending logs, still review open conflicts; stop with Nothing to do. only when none remain. #kk-curate #fast-path #summary
- Open [**Report curation results after rebuilding navigation**](practice-hand-off-curate-runs-via-git-diff-and-optional-pre-commit-index-rebuild.md) to learn about: Report counts, placements, failures, open conflicts and structural moves for review. #kk-curate #handoff #index
- Open [**Run curation in the current session**](practice-run-kb-curator-via-npx-with-explicit-harness-id.md) to learn about: Use kk-curate and its deterministic primitives without spawning a nested CLI. #kk-curate #cli #harness
- Open [**Use the conflict defaults computed from diff ratio and confidence**](practice-compute-conflict-resolution-defaults-from-diff-ratio-and-confidence.md) to learn about: conflict prepare defaults to accept below 5 changed lines at high confidence, reject above 50% change, otherwise skip. #kk-curate #conflicts #defaults
- Open [**Walk open conflicts in the order conflict prepare gives**](practice-sort-and-group-pending-conflicts-before-resolving.md) to learn about: conflict prepare sorts open conflicts by target_node_id, proposal type and detected_at, grouped by target. #kk-curate #conflicts #grouping

## Components (what exists)
- Open [**Knowledge-base capture and curation workflow**](map-knowledge-base-capture-curate-review-workflow.md) to learn about: Capture sessions, extract proposals, curate nodes and consume topical navigation. #knowledge-base #workflow #skills
- Open [**Curator persistence results**](map-curator-failure-modes-add-collision-and-modify-missing-target.md) to learn about: curate-persist reports written, dropped, failed and already-applied actions with per-action results. #kk-curate #failures #reasons
- Open [**Kenkeep curation commands**](map-e0ipso-ai-knowledge-base-cli-commands-used-by-kb-curate.md) to learn about: Extract, validate, deduplicate, persist and rebuild through deterministic commands. #kk-curate #cli #subcommands

## By topic

### #kk-curate
- Open [**Walk open conflicts in the order conflict prepare gives**](practice-sort-and-group-pending-conflicts-before-resolving.md) — conflict prepare sorts open conflicts by target_node_id, proposal type and detected_at, grouped by target.
- Open [**Accept only y/n/s/k tokens when resolving curator conflicts**](practice-accept-only-y-n-s-k-tokens-when-resolving-curator-conflicts.md) — Parse conflict replies strictly as y/n/s/k or long forms; empty applies the displayed default; re-prompt otherwise.
- Open [**Apply curator conflict decisions through conflict resolve**](practice-apply-curator-conflict-outcomes-via-targeted-git-commands.md) — Accept rewrites the target in place; decided conflict files stay on disk as records.
### #conflicts
- Open [**Accept only y/n/s/k tokens when resolving curator conflicts**](practice-accept-only-y-n-s-k-tokens-when-resolving-curator-conflicts.md) — Parse conflict replies strictly as y/n/s/k or long forms; empty applies the displayed default; re-prompt otherwise.
- Open [**Apply curator conflict decisions through conflict resolve**](practice-apply-curator-conflict-outcomes-via-targeted-git-commands.md) — Accept rewrites the target in place; decided conflict files stay on disk as records.
- Open [**Use the conflict defaults computed from diff ratio and confidence**](practice-compute-conflict-resolution-defaults-from-diff-ratio-and-confidence.md) — conflict prepare defaults to accept below 5 changed lines at high confidence, reject above 50% change, otherwise skip.
### #cli
- Open [**Kenkeep CLI**](../tooling/map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**Select the harness for kenkeep launcher commands**](../tooling/practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call.md) — Launchers resolve --harness, environment, then cliDefaultHarness; deterministic commands need no harness.
- Open [**Discover bootstrap documents through finddocs**](../bootstrap/discovery/practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run.md) — Use finddocs hashes and bootstrap-state.json to choose which documents to read.
### #defaults
- Open [**Hide untracked files by default for --staged/--cached reviews**](../../app/cli/practice-hide-untracked-files-by-default-for-staged-cached-reviews.md) — Index-vs-HEAD reviews hide untracked files by default since they aren't part of the index; users can reveal them via toolbar toggle.
- Open [**Use the conflict defaults computed from diff ratio and confidence**](practice-compute-conflict-resolution-defaults-from-diff-ratio-and-confidence.md) — conflict prepare defaults to accept below 5 changed lines at high confidence, reject above 50% change, otherwise skip.
### #failures
- Open [**Curator persistence results**](map-curator-failure-modes-add-collision-and-modify-missing-target.md) — curate-persist reports written, dropped, failed and already-applied actions with per-action results.
### #fast-path
- Open [**End curation early only when nothing is pending or open**](practice-short-circuit-kb-curate-with-one-line-summary-when-no-conflicts-and-no-failures.md) — With no pending logs, still review open conflicts; stop with Nothing to do. only when none remain.
### #grouping
- Open [**Walk open conflicts in the order conflict prepare gives**](practice-sort-and-group-pending-conflicts-before-resolving.md) — conflict prepare sorts open conflicts by target_node_id, proposal type and detected_at, grouped by target.
### #handoff
- Open [**Report curation results after rebuilding navigation**](practice-hand-off-curate-runs-via-git-diff-and-optional-pre-commit-index-rebuild.md) — Report counts, placements, failures, open conflicts and structural moves for review.
### #harness
- Open [**Select the harness for kenkeep launcher commands**](../tooling/practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call.md) — Launchers resolve --harness, environment, then cliDefaultHarness; deterministic commands need no harness.
- Open [**Legacy kk-detect-harness.mjs script**](../tooling/map-kb-detect-harness-helper-script.md) — A tracked leftover detector that the current kk skills and CLI launchers do not use.
- Open [**Run curation in the current session**](practice-run-kb-curator-via-npx-with-explicit-harness-id.md) — Use kk-curate and its deterministic primitives without spawning a nested CLI.
### #index
- Open [**Regenerate kenkeep navigation after node changes**](../structure/practice-do-not-hand-edit-index-md-or-graph-md.md) — Use index rebuild for ENTRY.md, GRAPH.md and topical index nodes.
- Open [**Report curation results after rebuilding navigation**](practice-hand-off-curate-runs-via-git-diff-and-optional-pre-commit-index-rebuild.md) — Report counts, placements, failures, open conflicts and structural moves for review.
### #knowledge-base
- Open [**Kenkeep CLI**](../tooling/map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**kk-bootstrap skill**](../bootstrap/workflow/map-kb-bootstrap-skill.md) — Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
- Open [**Knowledge base configuration**](../structure/map-knowledge-base-config-locations.md) — config.yaml holds project settings, including harness-discriminated model choices.
### #outcomes
- Open [**Apply curator conflict decisions through conflict resolve**](practice-apply-curator-conflict-outcomes-via-targeted-git-commands.md) — Accept rewrites the target in place; decided conflict files stay on disk as records.
### #reasons
- Open [**Curator persistence results**](map-curator-failure-modes-add-collision-and-modify-missing-target.md) — curate-persist reports written, dropped, failed and already-applied actions with per-action results.
### #reply-contract
- Open [**Accept only y/n/s/k tokens when resolving curator conflicts**](practice-accept-only-y-n-s-k-tokens-when-resolving-curator-conflicts.md) — Parse conflict replies strictly as y/n/s/k or long forms; empty applies the displayed default; re-prompt otherwise.
### #skills
- Open [**kk-bootstrap skill**](../bootstrap/workflow/map-kb-bootstrap-skill.md) — Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
- Open [**Knowledge-base capture and curation workflow**](map-knowledge-base-capture-curate-review-workflow.md) — Capture sessions, extract proposals, curate nodes and consume topical navigation.
- Open [**self-review-critique skill**](../../skills/critique/configuration/map-self-review-critique-skill.md) — Generate a guide and evidence-based review XML for local or remote diffs.
### #subcommands
- Open [**Kenkeep curation commands**](map-e0ipso-ai-knowledge-base-cli-commands-used-by-kb-curate.md) — Extract, validate, deduplicate, persist and rebuild through deterministic commands.
### #summary
- Open [**End curation early only when nothing is pending or open**](practice-short-circuit-kb-curate-with-one-line-summary-when-no-conflicts-and-no-failures.md) — With no pending logs, still review open conflicts; stop with Nothing to do. only when none remain.
### #workflow
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**Follow the allowed task status transitions**](../../planning/execution/practice-follow-the-allowed-task-status-transitions.md) — Use only the defined transitions: pending→in-progress, in-progress→completed, in-progress→failed, failed→in-progress.