# kenkeep Index: app

↑ Parent: [kenkeep](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
- Load [`architecture/`](architecture/index.md) for more information on the two-process Electron model, IPC channel contract, renderer state rules, and large-payload lazy loading; read when changing the main/renderer boundary or how diffs are delivered.
- Load [`cli/`](cli/index.md) for more information on CLI invocation, startup modes, resume, and stderr-only logging; read when changing how the app is launched or what it emits.
- Load [`config/`](config/index.md) for more information on the user and project .self-review.yaml files and their precedence rules; read when adding or resolving a configuration option.
- Load [`ui/`](ui/index.md) for more information on diff viewer rendering, rendered file previews, keyboard navigation, comment editing, and exit UX; read when changing renderer components or review interactions.

## Conventions (how we build)
- Open [**Limit file writes to the review XML and assets directory**](practice-limit-file-writes-to-the-review-xml-and-assets-directory.md) to learn about: App writes only the output XML, a sibling .self-review-assets/ directory, and (remote mode) a temporary clone or session-owned refs, removed on exit. #strikethroo #filesystem #scope
- Open [**Limit network access to the update check and remote PR/MR review**](practice-make-no-network-connections-at-runtime.md) to learn about: No telemetry, accounts, analytics, or CDN fetches; only the desktop startup version check and user-requested remote PR/MR loading touch the network, and nothing is sent to the forge. #network #privacy #local-only

## Components (what exists)
- Open [**self-review**](map-self-review.md) to learn about: Local review app with a GitHub-style PR review UI for git diffs, files, directories, and remote GitHub PRs or GitLab MRs; desktop (Electron) and loopback HTTP CLI hosts write feedback as XML. #strikethroo #app #overview
- Open [**Suggestion-apply write boundary**](map-suggestion-apply-write-boundary.md) to learn about: applySuggestion does the byte-compare and the write; applySuggestionForSession authorizes the path; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone. #core #apply-suggestion #file-writes #remote-mode

## By topic

### #strikethroo
- Open [**PRE_PLAN hook**](../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**POST_PLAN hook**](../planning/authoring/map-post-plan-hook.md) — Require self-validation steps and decide whether docs or AGENTS.md need updates.
### #app
- Open [**self-review**](map-self-review.md) — Local review app with a GitHub-style PR review UI for git diffs, files, directories, and remote GitHub PRs or GitLab MRs; desktop (Electron) and loopback HTTP CLI hosts write feedback as XML.
### #apply-suggestion
- Open [**Suggestion-apply write boundary**](map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; applySuggestionForSession authorizes the path; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
- Open [**Split file text on \\n only and keep each line's trailing \\r**](../packages/architecture/core-diff/practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — The diff parser, the thread mapper and the suggestion byte compare all carry a CRLF file's \\r inside the line, which is what makes the compare work.
### #core
- Open [**Suggestion-apply write boundary**](map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; applySuggestionForSession authorizes the path; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
- Open [**Split file text on \\n only and keep each line's trailing \\r**](../packages/architecture/core-diff/practice-split-file-text-on-n-only-and-keep-each-line-s-trailing-r.md) — The diff parser, the thread mapper and the suggestion byte compare all carry a CRLF file's \\r inside the line, which is what makes the compare work.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](../packages/architecture/core-diff/practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #file-writes
- Open [**Suggestion-apply write boundary**](map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; applySuggestionForSession authorizes the path; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
### #filesystem
- Open [**Limit file writes to the review XML and assets directory**](practice-limit-file-writes-to-the-review-xml-and-assets-directory.md) — App writes only the output XML, a sibling .self-review-assets/ directory, and (remote mode) a temporary clone or session-owned refs, removed on exit.
### #local-only
- Open [**Limit network access to the update check and remote PR/MR review**](practice-make-no-network-connections-at-runtime.md) — No telemetry, accounts, analytics, or CDN fetches; only the desktop startup version check and user-requested remote PR/MR loading touch the network, and nothing is sent to the forge.
### #network
- Open [**Limit network access to the update check and remote PR/MR review**](practice-make-no-network-connections-at-runtime.md) — No telemetry, accounts, analytics, or CDN fetches; only the desktop startup version check and user-requested remote PR/MR loading touch the network, and nothing is sent to the forge.
### #overview
- Open [**self-review**](map-self-review.md) — Local review app with a GitHub-style PR review UI for git diffs, files, directories, and remote GitHub PRs or GitLab MRs; desktop (Electron) and loopback HTTP CLI hosts write feedback as XML.
### #privacy
- Open [**Limit network access to the update check and remote PR/MR review**](practice-make-no-network-connections-at-runtime.md) — No telemetry, accounts, analytics, or CDN fetches; only the desktop startup version check and user-requested remote PR/MR loading touch the network, and nothing is sent to the forge.
### #remote-mode
- Open [**Suggestion-apply write boundary**](map-suggestion-apply-write-boundary.md) — applySuggestion does the byte-compare and the write; applySuggestionForSession authorizes the path; resolveApplyDestination and setApplyDestination decide where, and never inside a temporary clone.
- Open [**Put work that needs the reviewed diff after loadDiff in loadRemoteReview**](../packages/architecture/core-diff/practice-put-work-that-needs-the-reviewed-diff-after-loaddiff-in-bootstrapremotediff.md) — startRemoteSession runs before any diff exists; anything that anchors against files belongs in loadRemoteReview after loadDiff and the ignore filter.
### #scope
- Open [**Stick to markdown documentation; do not read code files during bootstrap**](../knowledge-base/bootstrap/discovery/practice-stick-to-markdown-documentation-do-not-read-code-files-during-bootstrap.md) — Bootstrap extracts what's already been written down — read only markdown docs, not source code.
- Open [**Don't support Windows**](../engineering/build-and-release/practice-don-t-support-windows.md) — Windows is explicitly out of scope. Supported platforms are macOS and Linux (x64 and arm64).
- Open [**Limit file writes to the review XML and assets directory**](practice-limit-file-writes-to-the-review-xml-and-assets-directory.md) — App writes only the output XML, a sibling .self-review-assets/ directory, and (remote mode) a temporary clone or session-owned refs, removed on exit.