# kenkeep Index: knowledge-base / bootstrap / workflow

↑ Parent: [bootstrap](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Read kenkeep configuration before drafting bootstrap nodes**](practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents.md) to learn about: Apply project preferences; bootstrapModel only selects the model of the launched harness. #knowledge-base #config #subagents
- Open [**Report bootstrap writes and omissions**](practice-conclude-bootstrap-with-a-structured-final-report.md) to learn about: Report sources read, skipped candidates, node counts and index refresh. #knowledge-base #reporting
- Open [**Run bootstrap as a supervised pass**](practice-run-kb-bootstrap-as-a-one-pass-supervised-operation.md) to learn about: Sample source documentation and let the user review each new node. #knowledge-base #bootstrap #workflow
- Open [**Stop and ask the user when bootstrap conditions go off-track**](practice-stop-and-ask-the-user-when-bootstrap-conditions-go-off-track.md) to learn about: Ask the user when finddocs lists over ~100 files, a doc is contentious or version-specific, you over-extract, or confidence drops. #knowledge-base #escalation

## Components (what exists)
- Open [**kk-bootstrap skill**](map-kb-bootstrap-skill.md) to learn about: Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild. #knowledge-base #skills

## By topic

### #knowledge-base
- Open [**Kenkeep CLI**](../../tooling/map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**kk-bootstrap skill**](map-kb-bootstrap-skill.md) — Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
- Open [**Knowledge base configuration**](../../structure/map-knowledge-base-config-locations.md) — config.yaml holds project settings, including harness-discriminated model choices.
### #bootstrap
- Open [**Bootstrap discovery scope and exclusions**](../discovery/map-cli-static-skip-list-for-bootstrap-candidates.md) — finddocs scans the repo root or a --from scope and skips ignored and static-listed files.
- Open [**Run bootstrap as a supervised pass**](practice-run-kb-bootstrap-as-a-one-pass-supervised-operation.md) — Sample source documentation and let the user review each new node.
### #config
- Open [**Knowledge base configuration**](../../structure/map-knowledge-base-config-locations.md) — config.yaml holds project settings, including harness-discriminated model choices.
- Open [**self-review YAML configuration options**](../../../app/config/map-self-review-yaml-configuration-options.md) — User (\`~/.config/self-review/config.yaml\`) and project (\`.self-review.yaml\`) configs control theme, diff view, categories, payload limits, and more.
- Open [**Read kenkeep configuration before drafting bootstrap nodes**](practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents.md) — Apply project preferences; bootstrapModel only selects the model of the launched harness.
### #escalation
- Open [**Stop and ask the user when bootstrap conditions go off-track**](practice-stop-and-ask-the-user-when-bootstrap-conditions-go-off-track.md) — Ask the user when finddocs lists over ~100 files, a doc is contentious or version-specific, you over-extract, or confidence drops.
### #reporting
- Open [**Report bootstrap writes and omissions**](practice-conclude-bootstrap-with-a-structured-final-report.md) — Report sources read, skipped candidates, node counts and index refresh.
### #skills
- Open [**kk-bootstrap skill**](map-kb-bootstrap-skill.md) — Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
- Open [**Knowledge-base capture and curation workflow**](../../curate/map-knowledge-base-capture-curate-review-workflow.md) — Capture sessions, extract proposals, curate nodes and consume topical navigation.
- Open [**self-review-critique skill**](../../../skills/critique/configuration/map-self-review-critique-skill.md) — Generate a guide and evidence-based review XML for local or remote diffs.
### #subagents
- Open [**Parallelize self-review application per file above a 3-file threshold**](../../../skills/apply/practice-parallelize-self-review-application-per-file-above-a-3-file-threshold.md) — For reviews with >3 commented files, spawn one subagent per file; for ≤3, apply changes directly.
- Open [**Read kenkeep configuration before drafting bootstrap nodes**](practice-honor-bootstrapmodel-name-from-kb-config-when-delegating-to-sub-agents.md) — Apply project preferences; bootstrapModel only selects the model of the launched harness.
### #workflow
- Open [**PRE_PLAN hook**](../../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**Follow the allowed task status transitions**](../../../planning/execution/practice-follow-the-allowed-task-status-transitions.md) — Use only the defined transitions: pending→in-progress, in-progress→completed, in-progress→failed, failed→in-progress.