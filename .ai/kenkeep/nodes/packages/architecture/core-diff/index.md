# kenkeep Index: packages / architecture / core-diff

↑ Parent: [architecture](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Encode diff header paths with quoteGitPath**](practice-encode-diff-header-paths-with-quotegitpath.md) to learn about: quoteGitPath in git-path-quote.ts reproduces git's C-style quoting and inverts decodeGitPath in diff-parser-core.ts. #git #diff #paths #encoding
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) to learn about: The diff parser, the thread mapper and the suggestion byte compare all carry a CRLF file's \\r inside the line, which is what makes the compare work. #core #apply-suggestion #line-endings #diff-parser
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) to learn about: startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter. #core #remote-mode #ordering #gotcha

## Components (what exists)
_None yet._

## By topic

### #core
- Open [**Suggestion-apply write boundary**](../../../app/map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; applySuggestionForSession authorizes the path; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — The diff parser, the thread mapper and the suggestion byte compare all carry a CRLF file's \\r inside the line, which is what makes the compare work.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #apply-suggestion
- Open [**Suggestion-apply write boundary**](../../../app/map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; applySuggestionForSession authorizes the path; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — The diff parser, the thread mapper and the suggestion byte compare all carry a CRLF file's \\r inside the line, which is what makes the compare work.
### #diff
- Open [**Encode diff header paths with quoteGitPath**](practice-encode-diff-header-paths-with-quotegitpath.md) — quoteGitPath in git-path-quote.ts reproduces git's C-style quoting and inverts decodeGitPath in diff-parser-core.ts.
### #diff-parser
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — The diff parser, the thread mapper and the suggestion byte compare all carry a CRLF file's \\r inside the line, which is what makes the compare work.
### #encoding
- Open [**Encode diff header paths with quoteGitPath**](practice-encode-diff-header-paths-with-quotegitpath.md) — quoteGitPath in git-path-quote.ts reproduces git's C-style quoting and inverts decodeGitPath in diff-parser-core.ts.
### #git
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](../../../engineering/git-workflow/practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Commitlint rejects agent attribution in the message and the author email**](../../../engineering/git-workflow/practice-strip-agent-attribution-from-commit-messages.md) — Any Co-authored-by trailer or AI tool attribution fails commit-msg; so does an author email carrying an assistant keyword.
- Open [**Scrub git's repository env vars before spawning git in tests**](../../../engineering/testing/practice-scrub-git-repository-env-vars-before-spawning-git-in-tests.md) — Git's hook environment outranks cwd and git -C; packages/core/vitest.setup.ts strips it so suites stay hermetic.
### #gotcha
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](../../../engineering/git-workflow/practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #line-endings
- Open [**Split file text on \\n only and keep each line's trailing \\r**](practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — The diff parser, the thread mapper and the suggestion byte compare all carry a CRLF file's \\r inside the line, which is what makes the compare work.
### #ordering
- Open [**Apply review suggestions bottom-to-top by line number**](../../../skills/apply/practice-apply-review-suggestions-bottom-to-top-by-line-number.md) — Sort suggestions by line number descending before applying so earlier edits don't invalidate later line references.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #paths
- Open [**Encode diff header paths with quoteGitPath**](practice-encode-diff-header-paths-with-quotegitpath.md) — quoteGitPath in git-path-quote.ts reproduces git's C-style quoting and inverts decodeGitPath in diff-parser-core.ts.
### #remote-mode
- Open [**Suggestion-apply write boundary**](../../../app/map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; applySuggestionForSession authorizes the path; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.