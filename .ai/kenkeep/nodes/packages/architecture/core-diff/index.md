# kenkeep Index: packages / architecture / core-diff

↑ Parent: [architecture](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Encode diff header paths with quoteGitPath**](practice-encode-diff-header-paths-with-quotegitpath.md) to learn about: quoteGitPath in synthetic-diff.ts reproduces git's C-style quoting and inverts decodeGitPath in diff-parser.ts. #git #diff #paths #encoding
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) to learn about: apply-suggestion, the diff parser and the thread mapper all carry a CRLF file's \\r inside the line, which is what makes the byte compare work. #core #apply-suggestion #line-endings #diff-parser
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) to learn about: startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter. #core #remote-mode #ordering #gotcha

## Components (what exists)
_None yet._

## By topic

### #core
- Open [**Suggestion-apply write boundary**](../../../app/map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — apply-suggestion, the diff parser and the thread mapper all carry a CRLF file's \\r inside the line, which is what makes the byte compare work.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #apply-suggestion
- Open [**Suggestion-apply write boundary**](../../../app/map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — apply-suggestion, the diff parser and the thread mapper all carry a CRLF file's \\r inside the line, which is what makes the byte compare work.
### #diff
- Open [**Encode diff header paths with quoteGitPath**](practice-encode-diff-header-paths-with-quotegitpath.md) — quoteGitPath in synthetic-diff.ts reproduces git's C-style quoting and inverts decodeGitPath in diff-parser.ts.
### #diff-parser
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — apply-suggestion, the diff parser and the thread mapper all carry a CRLF file's \\r inside the line, which is what makes the byte compare work.
### #encoding
- Open [**Encode diff header paths with quoteGitPath**](practice-encode-diff-header-paths-with-quotegitpath.md) — quoteGitPath in synthetic-diff.ts reproduces git's C-style quoting and inverts decodeGitPath in diff-parser.ts.
### #git
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](../../../engineering/git-workflow/practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Apply curator conflicts using the selected reply**](../../../knowledge-base/curate/practice-apply-curator-conflict-outcomes-via-targeted-git-commands.md) — Accept updates the target and removes the conflict; reject removes only the conflict.
- Open [**Review knowledge-base changes via git diff before committing**](../../../knowledge-base/structure/practice-review-knowledge-base-changes-via-git-diff-before-committing.md) — Curator and bootstrap writes land directly in nodes/; accept with git commit, reject with git restore.
### #gotcha
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](../../../engineering/git-workflow/practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #line-endings
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — apply-suggestion, the diff parser and the thread mapper all carry a CRLF file's \\r inside the line, which is what makes the byte compare work.
### #ordering
- Open [**Apply review suggestions bottom-to-top by line number**](../../../skills/apply/practice-apply-review-suggestions-bottom-to-top-by-line-number.md) — Sort suggestions by line number descending before applying so earlier edits don't invalidate later line references.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #paths
- Open [**Encode diff header paths with quoteGitPath**](practice-encode-diff-header-paths-with-quotegitpath.md) — quoteGitPath in synthetic-diff.ts reproduces git's C-style quoting and inverts decodeGitPath in diff-parser.ts.
- Open [**Kenkeep directory layout**](../../../knowledge-base/structure/map-knowledge-base-directory-layout-under-ai-knowledge-base.md) — Nodes use topical folders; sessions, conflicts and logs have separate directories.
### #remote-mode
- Open [**Suggestion-apply write boundary**](../../../app/map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.