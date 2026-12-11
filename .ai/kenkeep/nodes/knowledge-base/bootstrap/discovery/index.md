# kenkeep Index: knowledge-base / bootstrap / discovery

↑ Parent: [bootstrap](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Discover bootstrap documents through finddocs**](practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run.md) to learn about: Use finddocs hashes and bootstrap-state.json to choose which documents to read. #knowledge-base #cli #discovery
- Open [**Read entry points first, then sample and follow cross-references**](practice-read-entry-points-first-then-sample-and-follow-cross-references.md) to learn about: Read top-level entry points completely; sample other docs and follow inter-doc links rather than reading every file end-to-end. #knowledge-base #reading-strategy
- Open [**Stick to markdown documentation; do not read code files during bootstrap**](practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap.md) to learn about: Bootstrap extracts what's already been written down — read only markdown docs, not source code. #knowledge-base #scope

## Components (what exists)
- Open [**Bootstrap discovery scope and exclusions**](map-cli-static-skip-list-for-bootstrap-candidates.md) to learn about: finddocs scans the repo root or a --from scope and skips ignored and static-listed files. #knowledge-base #cli #skip-list #bootstrap #scope

## By topic

### #knowledge-base
- Open [**Kenkeep CLI**](../../tooling/map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**kk-bootstrap skill**](../workflow/map-kb-bootstrap-skill.md) — Supervised seeding from Markdown and memory files through node write, complete-doc and index rebuild.
- Open [**Knowledge base configuration**](../../structure/map-knowledge-base-config-locations.md) — config.yaml holds project settings, including harness-discriminated model choices.
### #cli
- Open [**Kenkeep CLI**](../../tooling/map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**Select the harness for kenkeep launcher commands**](../../tooling/practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call.md) — Launchers resolve --harness, environment, then cliDefaultHarness; deterministic commands need no harness.
- Open [**Discover bootstrap documents through finddocs**](practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run.md) — Use finddocs hashes and bootstrap-state.json to choose which documents to read.
### #scope
- Open [**Stick to markdown documentation; do not read code files during bootstrap**](practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap.md) — Bootstrap extracts what's already been written down — read only markdown docs, not source code.
- Open [**Don't support Windows**](../../../engineering/build-and-release/practice-don-t-support-windows.md) — Windows is explicitly out of scope. Supported platforms are macOS and Linux (x64 and arm64).
- Open [**Limit file writes to the review XML and assets directory**](../../../app/practice-limit-file-writes-to-the-review-xml-and-assets-directory.md) — App writes only the output XML, a sibling .self-review-assets/ directory, and (remote mode) a temporary clone or session-owned refs, removed on exit.
### #bootstrap
- Open [**Bootstrap discovery scope and exclusions**](map-cli-static-skip-list-for-bootstrap-candidates.md) — finddocs scans the repo root or a --from scope and skips ignored and static-listed files.
- Open [**Run bootstrap as a supervised pass**](../workflow/practice-run-kb-bootstrap-as-a-one-pass-supervised-operation.md) — Sample source documentation and let the user review each new node.
### #discovery
- Open [**Discover agents through the active harness**](../../../planning/assignment/practice-detect-sub-agents-across-claude-gemini-and-opencode-directories.md) — Use the current harness agents directory, with general-purpose fallback.
- Open [**Discover bootstrap documents through finddocs**](practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run.md) — Use finddocs hashes and bootstrap-state.json to choose which documents to read.
### #reading-strategy
- Open [**Read entry points first, then sample and follow cross-references**](practice-read-entry-points-first-then-sample-and-follow-cross-references.md) — Read top-level entry points completely; sample other docs and follow inter-doc links rather than reading every file end-to-end.
### #skip-list
- Open [**Bootstrap discovery scope and exclusions**](map-cli-static-skip-list-for-bootstrap-candidates.md) — finddocs scans the repo root or a --from scope and skips ignored and static-listed files.