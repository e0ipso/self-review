# kenkeep Index: app / cli

↑ Parent: [app](../index.md)

> kenkeep navigation: the injected body above is the root index node, the top-level catalog of branches and root-level leaves. Do not expect the whole knowledge base here; descend on demand. Read the root index node, pick one or more branches whose intent and tags match your task (several branches can be relevant), and read those branch `index.md` nodes. Descend further only where the task needs it, opening only the leaves you have confirmed are relevant. Follow each leaf's `relates_to` and `depends_on` cross edges to reach related leaves in other branches. You decide how deep to go per branch.

> This index only orients you; leaves hold the durable guidance. Open at least one relevant leaf before acting.

## Subfolders
_None._

## Conventions (how we build)
- Open [**Convert git diff args only through format/tokenize**](practice-convert-git-diff-args-only-through-format-and-tokenize.md) to learn about: formatGitDiffArgs and tokenizeGitDiffArgs are the sanctioned argv-to-string conversion in both directions. #cli #git #review-xml #round-trip
- Open [**Hide untracked files by default for --staged/--cached reviews**](practice-hide-untracked-files-by-default-for-staged-cached-reviews.md) to learn about: Index-vs-HEAD reviews hide untracked files by default since they aren't part of the index; users can reveal them via toolbar toggle. #staged #untracked #defaults
- Open [**Never write to stdout; use stderr for all logging**](practice-never-write-to-stdout-use-stderr-for-all-logging.md) to learn about: stdout is unused. XML goes to a file; all progress, warnings, errors go to stderr. #logging #stdout #cli
- Open [**Preserve orphaned comments on resume; never silently drop them**](practice-preserve-orphaned-comments-on-resume-never-silently-drop-them.md) to learn about: Resumed comments whose anchors are outside the loaded diff stay in state, show in a labeled section, and keep their anchors on save. #resume #comments #data-integrity
- Open [**Show welcome screen when launched outside a git repo with no directory arg**](practice-show-welcome-screen-when-launched-outside-a-git-repo-with-no-directory-arg.md) to learn about: Don't error-exit when launched from Finder or an app launcher; show the welcome screen with a directory picker instead. #startup #launcher #welcome
- Open [**Treat self-review as a CLI-first, one-shot tool**](practice-treat-self-review-as-a-cli-first-one-shot-tool.md) to learn about: self-review launches from the terminal, writes review output to a file, then exits. No persistent state; serve listens only for one review. #cli #workflow #output
- Open [**Re-exec with headless Ozone for windowless subcommands**](practice-re-exec-with-headless-ozone-for-windowless-subcommands.md) to learn about: Packaged fuses disable RunAsNode, so ELECTRON_RUN_AS_NODE cannot make a subcommand headless; cli-dispatch re-execs. #electron #cli #packaging #headless

## Components (what exists)
- Open [**self-review CLI invocations**](map-self-review-cli-invocations.md) to learn about: Review local diffs, files, directories or forge URLs, or fetch comments headlessly; self-review-serve adds --output. #cli #flags
- Open [**--resume-from for continuing a prior review**](map-resume-from-for-continuing-a-prior-review.md) to learn about: Resume overlays recorded comments and viewed state; unanchored comments show in a labeled section. No line remapping. #resume #cli
- Open [**Local startup modes: git, file, directory, welcome**](map-three-startup-modes-git-directory-welcome.md) to learn about: resolveStartupSource picks git, file, directory or welcome mode from the first positional argument and the cwd; a forge URL selects remote mode first. #mode #git #directory #welcome #file

## By topic

### #cli
- Open [**Kenkeep CLI**](../../knowledge-base/tooling/map-ai-knowledge-base-cli.md) — Deterministic commands discover documents, validate schemas, persist nodes and rebuild navigation.
- Open [**Select the harness for kenkeep launcher commands**](../../knowledge-base/tooling/practice-resolve-the-active-kb-harness-and-pass-harness-harness-to-every-cli-call.md) — Launchers resolve --harness, environment, then cliDefaultHarness; deterministic commands need no harness.
- Open [**Discover bootstrap documents through finddocs**](../../knowledge-base/bootstrap/discovery/practice-defer-file-discovery-to-the-cli-s-bootstrap-incremental-dry-run.md) — Use finddocs hashes and bootstrap-state.json to choose which documents to read.
### #git
- Open [**Run npm run prepare in a fresh worktree or the pre-commit hook silently skips**](../../engineering/git-workflow/practice-run-npm-run-prepare-in-a-fresh-worktree-or-the-pre-commit-hook-is-silently-skipped.md) — core.hooksPath points at .husky/_, which husky generates and git never tracks, so a new worktree commits with no hook and no warning.
- Open [**Commitlint rejects agent attribution in the message and the author email**](../../engineering/git-workflow/practice-strip-agent-attribution-from-commit-messages.md) — Any Co-authored-by trailer or AI tool attribution fails commit-msg; so does an author email carrying an assistant keyword.
- Open [**Scrub git's repository env vars before spawning git in tests**](../../engineering/testing/practice-scrub-git-repository-env-vars-before-spawning-git-in-tests.md) — Git's hook environment outranks cwd and git -C; packages/core/vitest.setup.ts strips it so suites stay hermetic.
### #resume
- Open [**--resume-from for continuing a prior review**](map-resume-from-for-continuing-a-prior-review.md) — Resume overlays recorded comments and viewed state; unanchored comments show in a labeled section. No line remapping.
- Open [**Preserve orphaned comments on resume; never silently drop them**](practice-preserve-orphaned-comments-on-resume-never-silently-drop-them.md) — Resumed comments whose anchors are outside the loaded diff stay in state, show in a labeled section, and keep their anchors on save.
### #welcome
- Open [**Local startup modes: git, file, directory, welcome**](map-three-startup-modes-git-directory-welcome.md) — resolveStartupSource picks git, file, directory or welcome mode from the first positional argument and the cwd; a forge URL selects remote mode first.
- Open [**Show welcome screen when launched outside a git repo with no directory arg**](practice-show-welcome-screen-when-launched-outside-a-git-repo-with-no-directory-arg.md) — Don't error-exit when launched from Finder or an app launcher; show the welcome screen with a directory picker instead.
### #comments
- Open [**Comment author attribution**](../../review-xml/comments/map-comment-author-attribution.md) — An author attribute (the model name) marks a comment or reply as AI-written; without it the UI shows 'You' with a person icon.
- Open [**Treat every review comment as actionable, including questions**](../../skills/apply/practice-treat-every-review-comment-as-actionable-including-questions.md) — Question-category comments often imply a code change is needed; answer purely informational ones in the summary.
- Open [**Pair line-number attributes correctly in review comments**](../../review-xml/line-anchors/practice-pair-line-number-attributes-correctly-in-review-comments.md) — Line comments carry exactly one complete new-line or old-line pair; file-level comments carry neither. The app enforces this, not the XSD.
### #data-integrity
- Open [**Preserve orphaned comments on resume; never silently drop them**](practice-preserve-orphaned-comments-on-resume-never-silently-drop-them.md) — Resumed comments whose anchors are outside the loaded diff stay in state, show in a labeled section, and keep their anchors on save.
### #defaults
- Open [**Hide untracked files by default for --staged/--cached reviews**](practice-hide-untracked-files-by-default-for-staged-cached-reviews.md) — Index-vs-HEAD reviews hide untracked files by default since they aren't part of the index; users can reveal them via toolbar toggle.
- Open [**Use the conflict defaults computed from diff ratio and confidence**](../../knowledge-base/curate/practice-compute-conflict-resolution-defaults-from-diff-ratio-and-confidence.md) — conflict prepare defaults to accept below 5 changed lines at high confidence, reject above 50% change, otherwise skip.
### #directory
- Open [**Local startup modes: git, file, directory, welcome**](map-three-startup-modes-git-directory-welcome.md) — resolveStartupSource picks git, file, directory or welcome mode from the first positional argument and the cwd; a forge URL selects remote mode first.
### #electron
- Open [**Re-exec with headless Ozone for windowless subcommands**](practice-re-exec-with-headless-ozone-for-windowless-subcommands.md) — Packaged fuses disable RunAsNode, so ELECTRON_RUN_AS_NODE cannot make a subcommand headless; cli-dispatch re-execs.
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](../../engineering/build-and-release/practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.
- Open [**Two-process Electron architecture**](../architecture/map-two-process-electron-architecture.md) — Main process owns startup, the core review session, IPC, and publication; the sandboxed renderer hosts the shared React UI through the preload electronAPI bridge.
### #file
- Open [**Local startup modes: git, file, directory, welcome**](map-three-startup-modes-git-directory-welcome.md) — resolveStartupSource picks git, file, directory or welcome mode from the first positional argument and the cwd; a forge URL selects remote mode first.
### #flags
- Open [**self-review CLI invocations**](map-self-review-cli-invocations.md) — Review local diffs, files, directories or forge URLs, or fetch comments headlessly; self-review-serve adds --output.
### #headless
- Open [**Re-exec with headless Ozone for windowless subcommands**](practice-re-exec-with-headless-ozone-for-windowless-subcommands.md) — Packaged fuses disable RunAsNode, so ELECTRON_RUN_AS_NODE cannot make a subcommand headless; cli-dispatch re-execs.
### #launcher
- Open [**Show welcome screen when launched outside a git repo with no directory arg**](practice-show-welcome-screen-when-launched-outside-a-git-repo-with-no-directory-arg.md) — Don't error-exit when launched from Finder or an app launcher; show the welcome screen with a directory picker instead.
### #logging
- Open [**Never write to stdout; use stderr for all logging**](practice-never-write-to-stdout-use-stderr-for-all-logging.md) — stdout is unused. XML goes to a file; all progress, warnings, errors go to stderr.
### #mode
- Open [**Local startup modes: git, file, directory, welcome**](map-three-startup-modes-git-directory-welcome.md) — resolveStartupSource picks git, file, directory or welcome mode from the first positional argument and the cwd; a forge URL selects remote mode first.
### #output
- Open [**Design XML output to be parsed by LLMs**](../../review-xml/schema/practice-design-xml-output-to-be-parsed-by-llms.md) — Review output is structured XML with an XSD schema so LLMs can reliably parse and act on feedback.
- Open [**Review XML schema versions (v1, v2, v3)**](../../review-xml/schema/map-self-review-v1-xsd-output-format.md) — The app reads v1, v2 and v3 and writes v3; v1 and v2 are frozen, and v3 may gain only optional, backward-compatible additions.
- Open [**Treat self-review as a CLI-first, one-shot tool**](practice-treat-self-review-as-a-cli-first-one-shot-tool.md) — self-review launches from the terminal, writes review output to a file, then exits. No persistent state; serve listens only for one review.
### #packaging
- Open [**Re-exec with headless Ozone for windowless subcommands**](practice-re-exec-with-headless-ozone-for-windowless-subcommands.md) — Packaged fuses disable RunAsNode, so ELECTRON_RUN_AS_NODE cannot make a subcommand headless; cli-dispatch re-execs.
- Open [**Upload release ZIPs using the MakerZIP filenames**](../../engineering/build-and-release/practice-upload-release-zips-using-the-makerzip-filenames.md) — Upload MakerZIP archives directly by glob without renaming them.
- Open [**asarUnpack is electron-builder's key; @electron/packager spells it asar.unpack**](../../engineering/build-and-release/practice-use-asar-unpack-not-asarunpack-in-forge-config.md) — Forge drops an asarUnpack key on the floor. The packager option is asar: { unpack }, and this repo needs neither.
### #review-xml
- Open [**Convert git diff args only through format/tokenize**](practice-convert-git-diff-args-only-through-format-and-tokenize.md) — formatGitDiffArgs and tokenizeGitDiffArgs are the sanctioned argv-to-string conversion in both directions.
### #round-trip
- Open [**Convert git diff args only through format/tokenize**](practice-convert-git-diff-args-only-through-format-and-tokenize.md) — formatGitDiffArgs and tokenizeGitDiffArgs are the sanctioned argv-to-string conversion in both directions.
### #staged
- Open [**Hide untracked files by default for --staged/--cached reviews**](practice-hide-untracked-files-by-default-for-staged-cached-reviews.md) — Index-vs-HEAD reviews hide untracked files by default since they aren't part of the index; users can reveal them via toolbar toggle.
### #startup
- Open [**Show welcome screen when launched outside a git repo with no directory arg**](practice-show-welcome-screen-when-launched-outside-a-git-repo-with-no-directory-arg.md) — Don't error-exit when launched from Finder or an app launcher; show the welcome screen with a directory picker instead.
### #stdout
- Open [**Never write to stdout; use stderr for all logging**](practice-never-write-to-stdout-use-stderr-for-all-logging.md) — stdout is unused. XML goes to a file; all progress, warnings, errors go to stderr.
### #untracked
- Open [**Hide untracked files by default for --staged/--cached reviews**](practice-hide-untracked-files-by-default-for-staged-cached-reviews.md) — Index-vs-HEAD reviews hide untracked files by default since they aren't part of the index; users can reveal them via toolbar toggle.
### #workflow
- Open [**PRE_PLAN hook**](../../planning/authoring/map-pre-plan-hook.md) — Pre-planning hook that establishes scope control, simplicity principles, and PRD-only output before plan creation.
- Open [**POST_PHASE hook**](../../planning/execution/map-post-phase-hook.md) — Create a phase commit and update blueprint progress before advancing.
- Open [**Follow the allowed task status transitions**](../../planning/execution/practice-follow-the-allowed-task-status-transitions.md) — Use only the defined transitions: pending→in-progress, in-progress→completed, in-progress→failed, failed→in-progress.