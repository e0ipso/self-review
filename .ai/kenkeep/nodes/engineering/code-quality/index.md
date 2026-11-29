# kenkeep Index: engineering / code-quality

↑ Parent: [engineering](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Favor simple, maintainable solutions over clever ones**](practice-favor-simple-maintainable-solutions-over-clever-ones.md) to learn about: Choose the most straightforward approach. Use standard patterns, minimal dependencies, and readable code over complex abstractions. #simplicity #code-quality #maintainability
- Open [**Extract shared logic before duplicating across call sites**](practice-extract-shared-logic-before-duplicating-across-call-sites.md) to learn about: Refactor existing code into reusable utilities before building overlapping features; never copy-paste and modify. #strikethroo #code-reuse #duplication
- Open [**Implement only what the user explicitly requests**](practice-implement-only-what-the-user-explicitly-requests.md) to learn about: Build the minimal viable solution. Don't add features, abstractions, or backwards compatibility unless asked. #scope #planning #yagni
- Open [**Keep code comments short and commit no audit artifacts**](practice-keep-code-comments-short-and-commit-no-audit-artifacts.md) to learn about: Code comments state a non-obvious why in one line; design rationale goes in the docs; raw audit or probe evidence is never committed. #code-style #comments #pull-requests
- Open [**Spawn git with an argv array, never a shell string**](practice-spawn-git-with-an-argv-array-never-a-shell-string.md) to learn about: Diff arguments reach git through execFile; joining argv into a command line let a command substitution run. #security #git #subprocess #shell-injection

## Components (what exists)
_None yet._

## By topic

### #code-quality
- Open [**Favor simple, maintainable solutions over clever ones**](practice-favor-simple-maintainable-solutions-over-clever-ones.md) — Choose the most straightforward approach. Use standard patterns, minimal dependencies, and readable code over complex abstractions.
### #code-reuse
- Open [**Extract shared logic before duplicating across call sites**](practice-extract-shared-logic-before-duplicating-across-call-sites.md) — Refactor existing code into reusable utilities before building overlapping features; never copy-paste and modify.
- Open [**Keep architecture decisions within the requested plan scope**](../../planning/authoring/practice-check-plans-for-architecture-and-code-reuse-improvements.md) — Use PRE_PLAN simplicity and scope rules when evaluating abstractions.
### #code-style
- Open [**Keep code comments short and commit no audit artifacts**](practice-keep-code-comments-short-and-commit-no-audit-artifacts.md) — Code comments state a non-obvious why in one line; design rationale goes in the docs; raw audit or probe evidence is never committed.
### #comments
- Open [**Pair line-number attributes correctly in review comments**](../../review-xml/line-anchors/practice-pair-line-number-attributes-correctly-in-review-comments.md) — Use exactly one complete new-line or old-line pair on line comments; omit both pairs for file-level comments.
- Open [**Pair line-number attributes correctly on review comments**](../../review-xml/line-anchors/practice-pair-line-number-attributes-correctly-on-review-comments.md) — A comment has exactly one pair: new-line-start/end for added/context lines OR old-line-start/end for deleted lines. Never both.
- Open [**Use old vs new line numbers based on the commented line type**](../../review-xml/line-anchors/practice-use-old-vs-new-line-numbers-based-on-the-commented-line-type.md) — Added/context lines use newLineStart/End; deleted lines use oldLineStart/End; exactly one pair, never both.
### #duplication
- Open [**Extract shared logic before duplicating across call sites**](practice-extract-shared-logic-before-duplicating-across-call-sites.md) — Refactor existing code into reusable utilities before building overlapping features; never copy-paste and modify.
- Open [**Use src/shared/types.ts as the single source of truth for shared types**](../../app/architecture/practice-use-src-shared-types-ts-as-the-single-source-of-truth-for-shared-types.md) — All main and renderer code imports shared types from src/shared/types.ts; never duplicate definitions.
- Open [**Keep file-type-utils.ts duplicates in sync across core and react**](../../packages/architecture/boundaries/practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react.md) — The file-type detection utilities are intentionally duplicated in core and react; update both copies together.
### #git
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](../git-workflow/practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Apply curator conflicts using the selected reply**](../../knowledge-base/curate/practice-apply-curator-conflict-outcomes-via-targeted-git-commands.md) — Accept updates the target and removes the conflict; reject removes only the conflict.
- Open [**Review knowledge-base changes via git diff before committing**](../../knowledge-base/structure/practice-review-knowledge-base-changes-via-git-diff-before-committing.md) — Curator and bootstrap writes land directly in nodes/; accept with git commit, reject with git restore.
### #maintainability
- Open [**Favor simple, maintainable solutions over clever ones**](practice-favor-simple-maintainable-solutions-over-clever-ones.md) — Choose the most straightforward approach. Use standard patterns, minimal dependencies, and readable code over complex abstractions.
### #planning
- Open [**POST_PLAN hook**](../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
- Open [**Specify plan validation and documentation needs**](../../planning/authoring/practice-review-plans-against-prd-and-test-features-updates.md) — Include Self Validation and decide whether documentation or AGENTS.md needs updates.
- Open [**Write PRDs without tasks or phases during plan creation**](../../planning/authoring/practice-write-prds-without-tasks-or-phases-during-plan-creation.md) — Plan creation produces the PRD only. Tasks and phases are generated in a later workflow step.
### #pull-requests
- Open [**Keep code comments short and commit no audit artifacts**](practice-keep-code-comments-short-and-commit-no-audit-artifacts.md) — Code comments state a non-obvious why in one line; design rationale goes in the docs; raw audit or probe evidence is never committed.
### #scope
- Open [**Default bootstrap scope**](../../knowledge-base/bootstrap/discovery/map-default-bootstrap-scope.md) — Without a scope argument, finddocs scans from the repository root.
- Open [**Stick to markdown documentation; do not read code files during bootstrap**](../../knowledge-base/bootstrap/discovery/practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap.md) — Bootstrap extracts what's already been written down — read only markdown docs, not source code.
- Open [**Skip files that look correct rather than forcing comments**](../../skills/critique/review-strategy/practice-skip-files-that-look-correct-rather-than-forcing-comments.md) — Critique should leave a file un-commented when nothing substantive is wrong; do not manufacture review comments on every file.
### #security
- Open [**Never import electron directly in the renderer**](../../app/architecture/practice-never-import-electron-directly-in-the-renderer.md) — Renderer must only access IPC via the preload contextBridge electronAPI object.
- Open [**Spawn git with an argv array, never a shell string**](practice-spawn-git-with-an-argv-array-never-a-shell-string.md) — Diff arguments reach git through execFile; joining argv into a command line let a command substitution run.
### #shell-injection
- Open [**Spawn git with an argv array, never a shell string**](practice-spawn-git-with-an-argv-array-never-a-shell-string.md) — Diff arguments reach git through execFile; joining argv into a command line let a command substitution run.
### #simplicity
- Open [**Favor simple, maintainable solutions over clever ones**](practice-favor-simple-maintainable-solutions-over-clever-ones.md) — Choose the most straightforward approach. Use standard patterns, minimal dependencies, and readable code over complex abstractions.
### #strikethroo
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**POST_PLAN hook**](../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
### #subprocess
- Open [**Spawn git with an argv array, never a shell string**](practice-spawn-git-with-an-argv-array-never-a-shell-string.md) — Diff arguments reach git through execFile; joining argv into a command line let a command substitution run.
### #yagni
- Open [**Implement only what the user explicitly requests**](practice-implement-only-what-the-user-explicitly-requests.md) — Build the minimal viable solution. Don't add features, abstractions, or backwards compatibility unless asked.