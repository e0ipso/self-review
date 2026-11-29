# kenkeep Index: engineering / git-workflow

↑ Parent: [engineering](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Formatting is enforced by lint-staged and CI**](practice-formatting-is-enforced-by-lint-staged-and-ci.md) to learn about: Prettier runs on staged files via .husky/pre-commit and CI runs npm run format:check; printWidth is 100. #formatting #prettier #husky #ci
- Open [**Use conventional commit naming for PR titles**](practice-use-conventional-commit-naming-for-pr-titles.md) to learn about: PR titles must follow the conventional commit convention. #strikethroo #pr #conventional-commits
- Open [**Keep extra worktrees out of the repo root**](practice-keep-extra-worktrees-out-of-the-repo-root.md) to learn about: ESLint and Prettier walk a nested worktree even when git excludes it, and a hardlinked node_modules is shared. #worktree #tooling #lint #node-modules
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) to learn about: core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning. #git #worktree #husky #hooks #gotcha
- Open [**Exclude generated assistant tooling from ESLint**](practice-exclude-generated-assistant-tooling-from-eslint.md) to learn about: Ignore bundled assistant tooling directories in ESLint. #lint #tooling
- Open [**Commitlint rejects agent attribution in the message and the author email**](practice-strip-agent-attribution-from-commit-messages.md) to learn about: Any Co-authored-by trailer or AI tool attribution fails commit-msg; so does an author email carrying an assistant keyword. #git #commitlint #husky #commits
- Open [**Write node_modules without a trailing slash in .gitignore**](practice-write-node-modules-without-a-trailing-slash-in-gitignore.md) to learn about: A trailing slash matches directories only, so the symlinked node_modules a prepared worktree gets shows up as untracked. #git #gitignore #worktree #tooling

## Components (what exists)
_None yet._

## By topic

### #git
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Apply curator conflicts using the selected reply**](../../knowledge-base/curate/practice-apply-curator-conflict-outcomes-via-targeted-git-commands.md) — Accept updates the target and removes the conflict; reject removes only the conflict.
- Open [**Review knowledge-base changes via git diff before committing**](../../knowledge-base/structure/practice-review-knowledge-base-changes-via-git-diff-before-committing.md) — Curator and bootstrap writes land directly in nodes/; accept with git commit, reject with git restore.
### #husky
- Open [**Commitlint rejects agent attribution in the message and the author email**](practice-strip-agent-attribution-from-commit-messages.md) — Any Co-authored-by trailer or AI tool attribution fails commit-msg; so does an author email carrying an assistant keyword.
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Formatting is enforced by lint-staged and CI**](practice-formatting-is-enforced-by-lint-staged-and-ci.md) — Prettier runs on staged files via .husky/pre-commit and CI runs npm run format:check; printWidth is 100.
### #tooling
- Open [**Keep extra worktrees out of the repo root**](practice-keep-extra-worktrees-out-of-the-repo-root.md) — ESLint and Prettier walk a nested worktree even when git excludes it, and a hardlinked node_modules is shared.
- Open [**Exclude generated assistant tooling from ESLint**](practice-exclude-generated-assistant-tooling-from-eslint.md) — Ignore bundled assistant tooling directories in ESLint.
- Open [**Write node_modules without a trailing slash in .gitignore**](practice-write-node-modules-without-a-trailing-slash-in-gitignore.md) — A trailing slash matches directories only, so the symlinked node_modules a prepared worktree gets shows up as untracked.
### #worktree
- Open [**Write node_modules without a trailing slash in .gitignore**](practice-write-node-modules-without-a-trailing-slash-in-gitignore.md) — A trailing slash matches directories only, so the symlinked node_modules a prepared worktree gets shows up as untracked.
- Open [**Keep extra worktrees out of the repo root**](practice-keep-extra-worktrees-out-of-the-repo-root.md) — ESLint and Prettier walk a nested worktree even when git excludes it, and a hardlinked node_modules is shared.
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
### #lint
- Open [**Keep extra worktrees out of the repo root**](practice-keep-extra-worktrees-out-of-the-repo-root.md) — ESLint and Prettier walk a nested worktree even when git excludes it, and a hardlinked node_modules is shared.
- Open [**Exclude generated assistant tooling from ESLint**](practice-exclude-generated-assistant-tooling-from-eslint.md) — Ignore bundled assistant tooling directories in ESLint.
### #ci
- Open [**Seven tsc programs behind five typecheck npm scripts**](../build-and-release/map-type-check-programs-and-scripts.md) — typecheck, typecheck:tests, typecheck:unit, typecheck:packages and typecheck:configs cover seven tsconfig programs; the CI lint job gates on all five.
- Open [**Check each package with its own tsconfig; the root program only follows imports**](../build-and-release/practice-check-each-package-with-its-own-tsconfig.md) — The root program includes only src/**/*, so package files the app never imports are covered by typecheck:packages alone.
- Open [**Formatting is enforced by lint-staged and CI**](practice-formatting-is-enforced-by-lint-staged-and-ci.md) — Prettier runs on staged files via .husky/pre-commit and CI runs npm run format:check; printWidth is 100.
### #commitlint
- Open [**Commitlint rejects agent attribution in the message and the author email**](practice-strip-agent-attribution-from-commit-messages.md) — Any Co-authored-by trailer or AI tool attribution fails commit-msg; so does an author email carrying an assistant keyword.
### #commits
- Open [**Complete configured checks and commit each phase**](../../planning/execution/practice-pass-linting-and-create-a-descriptive-conventional-commit-at-the-end-of-each-phase.md) — Run checks defined by the phase hook and create a descriptive conventional commit.
- Open [**Commitlint rejects agent attribution in the message and the author email**](practice-strip-agent-attribution-from-commit-messages.md) — Any Co-authored-by trailer or AI tool attribution fails commit-msg; so does an author email carrying an assistant keyword.
### #conventional-commits
- Open [**Use conventional commit naming for PR titles**](practice-use-conventional-commit-naming-for-pr-titles.md) — PR titles must follow the conventional commit convention.
### #formatting
- Open [**Formatting is enforced by lint-staged and CI**](practice-formatting-is-enforced-by-lint-staged-and-ci.md) — Prettier runs on staged files via .husky/pre-commit and CI runs npm run format:check; printWidth is 100.
### #gitignore
- Open [**Write node_modules without a trailing slash in .gitignore**](practice-write-node-modules-without-a-trailing-slash-in-gitignore.md) — A trailing slash matches directories only, so the symlinked node_modules a prepared worktree gets shows up as untracked.
### #gotcha
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](../../packages/architecture/core-diff/practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #hooks
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**PRE_TASK_ASSIGNMENT hook**](../../planning/assignment/map-pre-task-assignment-hook.md) — Match task skills and domain to available agents in the active harness.
### #node-modules
- Open [**Keep extra worktrees out of the repo root**](practice-keep-extra-worktrees-out-of-the-repo-root.md) — ESLint and Prettier walk a nested worktree even when git excludes it, and a hardlinked node_modules is shared.
### #pr
- Open [**Use conventional commit naming for PR titles**](practice-use-conventional-commit-naming-for-pr-titles.md) — PR titles must follow the conventional commit convention.
### #prettier
- Open [**Formatting is enforced by lint-staged and CI**](practice-formatting-is-enforced-by-lint-staged-and-ci.md) — Prettier runs on staged files via .husky/pre-commit and CI runs npm run format:check; printWidth is 100.
### #strikethroo
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**POST_PLAN hook**](../../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.