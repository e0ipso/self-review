# kenkeep Index: knowledge-base / tooling

↑ Parent: [knowledge-base](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Select the harness for kenkeep launcher commands**](practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call.md) to learn about: Launchers resolve --harness, environment, then cliDefaultHarness; deterministic commands need no harness. #knowledge-base #harness #cli

## Components (what exists)
- Open [**Kenkeep CLI**](map-ai-knowledge-base-cli.md) to learn about: Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation. #knowledge-base #cli
- Open [**Legacy kk-detect-harness.mjs script**](map-kb-detect-harness-helper-script.md) to learn about: A tracked leftover detector that the current kk skills and CLI launchers do not use. #knowledge-base #harness #detection

## By topic

### #knowledge-base
- Open [**Kenkeep CLI**](map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**kk-bootstrap skill**](../bootstrap/workflow/map-kb-bootstrap-skill.md) — Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
- Open [**Knowledge base configuration**](../structure/map-knowledge-base-config-locations.md) — config.yaml holds project settings, including harness-discriminated model choices.
### #cli
- Open [**Kenkeep CLI**](map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**Select the harness for kenkeep launcher commands**](practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call.md) — Launchers resolve --harness, environment, then cliDefaultHarness; deterministic commands need no harness.
- Open [**Discover bootstrap documents through finddocs**](../bootstrap/discovery/practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run.md) — Use finddocs hashes and bootstrap-state.json to choose which documents to read.
### #harness
- Open [**Select the harness for kenkeep launcher commands**](practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call.md) — Launchers resolve --harness, environment, then cliDefaultHarness; deterministic commands need no harness.
- Open [**Legacy kk-detect-harness.mjs script**](map-kb-detect-harness-helper-script.md) — A tracked leftover detector that the current kk skills and CLI launchers do not use.
- Open [**Run curation in the current session**](../curate/practice-run-kb-curator-via-npx-with-explicit-harness-id.md) — Use kk-curate and its deterministic primitives without spawning a nested CLI.
### #detection
- Open [**Legacy kk-detect-harness.mjs script**](map-kb-detect-harness-helper-script.md) — A tracked leftover detector that the current kk skills and CLI launchers do not use.