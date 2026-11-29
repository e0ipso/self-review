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
- Open [**Spawn git with an argv array, never a shell string**](practice-spawn-git-with-an-argv-array-never-a-shell-string.md) to learn about: Diff arguments reach git as an argv array through spawn; joining argv into a command line let a command substitution run. #security #git #subprocess #shell-injection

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
- Open [**Comment author attribution**](../../review-xml/comments/map-comment-author-attribution.md) — An author attribute (the model name) marks a comment or reply as AI-written; without it the UI shows 'You' with a person icon.
- Open [**Treat every review comment as actionable, including questions**](../../skills/apply/practice-treat-every-review-comment-as-actionable-including-questions.md) — Question-category comments often imply a code change is needed; answer purely informational ones in the summary.
- Open [**Pair line-number attributes correctly in review comments**](../../review-xml/line-anchors/practice-pair-line-number-attributes-correctly-in-review-comments.md) — Line comments carry exactly one complete new-line or old-line pair; file-level comments carry neither. The app enforces this, not the XSD.
### #duplication
- Open [**Extract shared logic before duplicating across call sites**](practice-extract-shared-logic-before-duplicating-across-call-sites.md) — Refactor existing code into reusable utilities before building overlapping features; never copy-paste and modify.
- Open [**Use src/shared/types.ts as the single source of truth for shared types**](../../app/architecture/practice-use-src-shared-types-ts-as-the-single-source-of-truth-for-shared-types.md) — Desktop main, preload, and renderer import shared types through src/shared/types.ts, which re-exports packages/types; never duplicate definitions.
- Open [**Keep file-type-utils.ts duplicates in sync across core and react**](../../packages/architecture/boundaries/practice-keep-file-type-utils-ts-duplicates-in-sync-across-core-and-react.md) — The file-type detection utilities are intentionally duplicated in core and react; update both copies together.
### #git
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](../git-workflow/practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Commitlint rejects agent attribution in the message and the author email**](../git-workflow/practice-strip-agent-attribution-from-commit-messages.md) — Any Co-authored-by trailer or AI tool attribution fails commit-msg; so does an author email carrying an assistant keyword.
- Open [**Scrub git's repository env vars before spawning git in tests**](../testing/practice-scrub-git-repository-env-vars-before-spawning-git-in-tests.md) — Git's hook environment outranks cwd and git -C; packages/core/vitest.setup.ts strips it so suites stay hermetic.
### #maintainability
- Open [**Favor simple, maintainable solutions over clever ones**](practice-favor-simple-maintainable-solutions-over-clever-ones.md) — Choose the most straightforward approach. Use standard patterns, minimal dependencies, and readable code over complex abstractions.
### #planning
- Open [**POST_PLAN hook**](../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
- Open [**Score and refine generated task complexity**](../../planning/task-generation/practice-review-every-generated-task-for-complexity-vagueness-and-triviality.md) — Keep tasks single-purpose with runnable acceptance checks and one or two skills.
- Open [**Implement only what the user explicitly requests**](practice-implement-only-what-the-user-explicitly-requests.md) — Build the minimal viable solution. Don't add features, abstractions, or backwards compatibility unless asked.
### #pull-requests
- Open [**Keep code comments short and commit no audit artifacts**](practice-keep-code-comments-short-and-commit-no-audit-artifacts.md) — Code comments state a non-obvious why in one line; design rationale goes in the docs; raw audit or probe evidence is never committed.
### #scope
- Open [**Stick to markdown documentation; do not read code files during bootstrap**](../../knowledge-base/bootstrap/discovery/practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap.md) — Bootstrap extracts what's already been written down — read only markdown docs, not source code.
- Open [**Don't support Windows**](../build-and-release/practice-don-t-support-windows.md) — Windows is explicitly out of scope. Supported platforms are macOS and Linux (x64 and arm64).
- Open [**Limit file writes to the review XML and assets directory**](../../app/practice-limit-file-writes-to-the-review-xml-and-assets-directory.md) — App writes only the output XML, a sibling .self-review-assets/ directory, and (remote mode) a temporary clone or session-owned refs, removed on exit.
### #security
- Open [**Never import electron directly in the renderer**](../../app/architecture/practice-never-import-electron-directly-in-the-renderer.md) — Renderer must only access IPC via the preload contextBridge electronAPI object.
- Open [**Spawn git with an argv array, never a shell string**](practice-spawn-git-with-an-argv-array-never-a-shell-string.md) — Diff arguments reach git as an argv array through spawn; joining argv into a command line let a command substitution run.
### #shell-injection
- Open [**Spawn git with an argv array, never a shell string**](practice-spawn-git-with-an-argv-array-never-a-shell-string.md) — Diff arguments reach git as an argv array through spawn; joining argv into a command line let a command substitution run.
### #simplicity
- Open [**Favor simple, maintainable solutions over clever ones**](practice-favor-simple-maintainable-solutions-over-clever-ones.md) — Choose the most straightforward approach. Use standard patterns, minimal dependencies, and readable code over complex abstractions.
### #strikethroo
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**POST_PLAN hook**](../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
### #subprocess
- Open [**Spawn git with an argv array, never a shell string**](practice-spawn-git-with-an-argv-array-never-a-shell-string.md) — Diff arguments reach git as an argv array through spawn; joining argv into a command line let a command substitution run.
### #yagni
- Open [**Implement only what the user explicitly requests**](practice-implement-only-what-the-user-explicitly-requests.md) — Build the minimal viable solution. Don't add features, abstractions, or backwards compatibility unless asked.