# self-review, Product Requirements Document

**Version:** 1.0
**Date:** 2026-02-10
**Author:** Product & Engineering
**Status:** Draft

---

## 1. Overview

**self-review** is a local-only Electron desktop application that provides a GitHub-style pull request review interface for reviewing code diffs without pushing to a remote repository. It is designed for solo developers who use AI coding agents (such as Claude Code) and need a structured way to review AI-generated code changes, leave feedback (comments, suggestions), and export that feedback in a machine-readable format that can be fed back to the AI agent.

### 1.1 Problem Statement

When working with AI coding agents, developers generate code changes that need careful review before acceptance. The current options are:

- **Push to GitHub and review there.** This works but forces the developer to share potentially unfinished, experimental, or private vibe-coded work on a remote server. It also adds unnecessary steps (commit, push, create PR, review, collect comments, feed back to agent).
- **Review diffs in the terminal or editor.** This works for small changes but lacks the structured commenting, suggestion, and navigation capabilities that make GitHub's review UI effective.

**self-review** eliminates these friction points by bringing GitHub's PR review experience to the local machine, with output specifically designed for AI agent consumption.

### 1.2 Target User

A single developer working locally with AI coding agents. They are comfortable with the command line, use git, and want a fast review-feedback loop with their AI agent. They do not need multi-user collaboration, approvals workflows, or CI/CD integration.

### 1.3 Design Philosophy

- **CLI-first.** The app is launched from the terminal, receives input via CLI arguments, and writes output to a file (default `./review.xml`, configurable via `output-file` in YAML config). It behaves like a Unix tool.
- **One-shot workflow.** Open → review → close → done. No persistent state, no servers running in the background.
- **Machine-readable output.** The primary consumer of the review output is an AI agent, not a human. The format must be structured, validated, and self-documenting.
- **Minimal footprint.** No accounts, no cloud, no telemetry, no auto-updates. A local tool that does one thing well.
- **One glass material.** The comment composer, the toolbar and status chrome, and the overlays use the same Liquid Glass material as the guide dock and sidebar, with frosted and solid fallbacks. The default and prominent buttons are tinted glass capsules: the tint at 95% in light mode, a darkened tint at 88% in dark mode, and a solid tint under reduced transparency or increased contrast. "Finish Review" drops to plain glass while a comment composer is shown or a dialog is open.

---

## 2. Tech Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Desktop shell | Electron | Cross-platform desktop app with CLI integration (same pattern as VS Code) |
| Frontend framework | React | Component-based UI, large ecosystem |
| Language | TypeScript | Type safety across frontend and backend |
| UI components | shadcn/ui | Accessible, composable components built on Radix primitives |
| Syntax highlighting | Prism.js | Broad language coverage, themeable, lightweight |
| Backend | Node.js | Electron's main process, handles CLI, git, IPC, file I/O |
| Rendered text review | react-markdown + remark-gfm, browser HTML parsing | Rendered Markdown and added HTML views with source-line data for line mapping |
| Diagram rendering | mermaid | Renders Mermaid code blocks as inline SVG diagrams |
| Prose styling | @tailwindcss/typography | Typography classes for rendered text content |
| Build system | Electron Forge or electron-builder | Packaging for macOS and Linux |

### 2.1 Platform Support

- **macOS** (primary development platform)
- **Linux** (x64 and arm64)
- **Windows** is explicitly out of scope

---

## 3. Architecture

### 3.1 Process Model

The application follows Electron's standard two-process model:

- **Main process (Node.js):** Handles CLI argument parsing, runs `git diff`, launches the renderer, manages IPC communication, and writes XML output to the configured output file on exit.
- **Renderer process (React):** Renders the review UI, manages review state (comments, suggestions), and communicates with the main process via IPC.

### 3.2 Data Flow

```
┌─────────────────────────────────────────────────────────────────────┐
│ Terminal                                                            │
│                                                                     │
│  $ self-review --staged                                             │
│         │                                                           │
│         ▼                                                           │
│  ┌─────────────┐     ┌──────────────┐     ┌───────────────────┐    │
│  │ CLI Parser   │────▶│ git diff     │────▶│ Diff Parser       │    │
│  │ (main)       │     │ (child proc) │     │ (unified → AST)   │    │
│  └─────────────┘     └──────────────┘     └───────┬───────────┘    │
│                                                    │                │
│                                              IPC (diff data)        │
│                                                    │                │
│                                                    ▼                │
│                                           ┌────────────────┐       │
│                                           │ Electron Window │       │
│                                           │ (React UI)      │       │
│                                           │                 │       │
│                                           │ • File tree     │       │
│                                           │ • Diff viewer   │       │
│                                           │ • Comments      │       │
│                                           │ • Suggestions   │       │
│                                           └───────┬────────┘       │
│                                                   │                 │
│                                          IPC (review data)          │
│                                                   │                 │
│                                                   ▼                 │
│                                          ┌─────────────────┐       │
│                                          │ XML Serializer   │       │
│                                          │ (main process)   │       │
│                                          └────────┬────────┘       │
│                                                   │                 │
│                                          write to output file        │
│                                                   │                 │
│                                                   ▼                 │
│                                      ./review.xml (default)         │
└─────────────────────────────────────────────────────────────────────┘
```

### 3.3 IPC Contract

The main process and renderer process communicate via Electron's `ipcMain` / `ipcRenderer` bridge:

| Channel | Direction | Payload | Purpose |
|---------|-----------|---------|---------|
| `diff:load` | Main → Renderer | Parsed diff data (files, hunks, lines) | Initial data load |
| `review:submit` | Renderer → Main | Complete review state (all comments, suggestions) | Pushed ahead of `app:save-and-quit`; main never requests it |
| `resume:load` | Main → Renderer | Previously exported XML parsed back into review state | Resume from prior review |
| `config:load` | Main → Renderer | Merged configuration (user + project) | Theme, view mode, categories |
| `app:close-requested` | Main → Renderer | (none) | Ask the renderer to show the confirmation (window close, menu Quit, Cmd/Ctrl+Q) |
| `app:save-and-quit` | Renderer → Main | (none) | Publish the pushed review and exit only if that succeeds |
| `app:discard-and-quit` | Renderer → Main | (none) | Exit without saving |

---

## 4. CLI Interface

### 4.1 Command Signature

```
self-review [options] [<git-diff-args>...]
self-review <pr-or-mr-url>
self-review fetch-comments <pr-or-mr-url> [--all-threads]
```

The CLI accepts any arguments that `git diff` accepts. These are passed through directly to `git diff` as a child process. Alternatively, a positional argument can be a path to a non-git directory, in which case the app enters **directory mode** (see Section 4.6), or a GitHub pull request / GitLab merge request URL, in which case the app enters **remote mode** (see Section 4.7). The `fetch-comments` subcommand runs headlessly, without opening a window (see Section 4.7); it is recognized as the first argument, after any leading Electron/Chromium switches such as `--ozone-platform=headless`, which the app consumes rather than passing to `git diff`.

### 4.2 Options

| Flag | Type | Default | Description |
|------|------|---------|-------------|
| `--resume-from <file>` | string |, | Path to a previously exported XML file. Loads prior comments and files marked as done back into the UI overlaid on the same diff. |
| `--help` | boolean |, | Print usage information and exit. |
| `--version` | boolean |, | Print version and exit. |

### 4.3 Usage Examples

```bash
# Review staged changes (writes ./review.xml by default)
self-review --staged

# Review changes between branches
self-review main..feature-branch

# Review last 3 commits
self-review HEAD~3

# Review specific files
self-review --staged -- src/auth.ts src/db.ts

# Resume a previous review
self-review --staged --resume-from review.xml

# Review a non-git directory (all files shown as new additions)
self-review /path/to/generated-code

# Review a remote pull/merge request by URL
self-review https://github.com/owner/repo/pull/42
self-review https://gitlab.com/group/project/-/merge_requests/7

# Headless: fetch PR/MR discussion threads into a review XML file
self-review fetch-comments https://github.com/owner/repo/pull/42
```

### 4.4 Output and Logging

- **XML output** is written to a file (default `./review.xml`, configurable via `output-file` in YAML config). The output file path is logged to stderr on successful write.
- **stdout** is unused. Nothing is written to stdout.
- **stderr** is used for all logging, progress messages, warnings, and errors.

### 4.5 Exit Behavior

There are two exit paths:

**Finish Review button:** Clicking "Finish Review" in the toolbar saves the review to the configured output file and exits immediately with code 0. This is the primary exit path.

**Window close or Quit (X / Cmd+Q / Alt+F4 / menu Quit / Ctrl+Q):** Closing the window or quitting the app by any method, including the menu's Quit item, shows a three-way confirmation dialog (skipped automatically if no comments have been added). All of these paths go through one state machine, so none can end the process while a review is unsaved:

1. **Save & Quit**, collects the review state, serializes to XML, writes to the output file, exits with code 0.
2. **Discard**, exits immediately with code 0, without writing any output.
3. **Cancel**, dismisses the dialog and returns to the review.

In both save paths, the application:

1. Receives the current review state, which the renderer pushes over IPC.
2. Serializes it to XML and validates it against the schema before anything touches the disk.
3. Publishes it to the configured output file (default `./review.xml`): attachments are staged first under fresh names, and the XML is renamed into place last, so an earlier `review.xml` and the assets it references are never damaged by a failed attempt.
4. Logs the output file path to stderr.
5. Exits with code 0.

**A failed save does not exit.** If the review cannot be published (the XML fails validation, a value holds a character XML 1.0 cannot represent, the output path is a directory or a symbolic link, the disk is full, the directory is not writable, an imported attachment is no longer readable), the window stays open with every comment in place, a native error dialog names the cause and the next step, and the previous output file is untouched. The user can fix the cause or change the output path from the file tree footer and save again, or discard explicitly. A second close request while a save is in flight is ignored until it settles.

If the user saves before adding any comments, an empty review XML (valid against the schema, with zero comments) is written to the output file.

### 4.6 App Launcher Behavior

When launched from macOS Finder, a Linux desktop app launcher, or any other method that does not provide CLI arguments, the application cannot run `git diff` (the working directory is typically the user's home directory, not a git repository). Instead of printing an error and exiting, the app opens a **welcome screen** (see Section 5.7).

**macOS `-psn_XXXX` filtering:** macOS Finder passes a process serial number argument (`-psn_XXXX`) when launching apps by double-clicking. The CLI parser filters these arguments out before processing so they do not interfere with argument parsing or get passed to `git diff`.

**Mode determination logic:** On startup, the app determines which mode to use:

1. If the first positional argument is a recognized PR/MR URL, the app enters **remote mode** (see Section 4.7).
2. If the current working directory is inside a git repository, the app enters **git mode** (normal diff review).
3. If not in a git repo but the first positional argument is an existing directory path, the app enters **directory mode** (all files treated as new additions).
4. Otherwise, the app enters **welcome mode** and displays the welcome screen.

### 4.7 Remote PR/MR Review

The app reviews GitHub pull requests and GitLab merge requests directly from their URLs, wrapping the guided walkthrough — the product's differentiator — around remote diffs. The flow is CWD-independent: entry is a URL as the first CLI argument or a URL field on the welcome screen. Forge detection is by URL path shape only (`/pull/N` → GitHub, `/-/merge_requests/N` → GitLab), so self-hosted GitLab instances (e.g. git.drupalcode.org) are recognized with zero configuration.

**Materialization (always clone-backed):** The reviewed diff is materialized through local git, so everything downstream — diff parsing, expand-context, blob previews — is the existing local machinery at full fidelity; there is no degraded mode. If the working directory is inside a clone whose remote matches the URL, the base branch and the PR/MR head ref (`refs/pull/N/head` / `refs/merge-requests/N/head`) are fetched into namespaced local refs with no working-tree changes. Otherwise a temporary blobless clone (`--filter=blob:none`) is created under the OS temp directory and removed on exit. Git's own credential machinery handles all transport and auth for cloning and fetching.

**Discussion threads:** Existing forge discussion threads are fetched through the `gh`/`glab` CLIs (base-branch lookup and thread fetch only) and mapped deterministically to comment threads, with forge usernames as `author` and forge ids as `remote-id`. A thread with no file anchor (a GitLab non-diff discussion) becomes a review-level comment. GitLab fetches unresolved threads by default; `--all-threads` includes resolved ones. When the forge CLI is absent or unauthenticated, the review itself is unaffected (the base branch falls back to `git ls-remote`) and thread sync reports as unavailable on stderr.

**`fetch-comments` subcommand:** `self-review fetch-comments <URL> [--all-threads]` runs the same fetch-and-map flow headlessly and writes a v3 `review.xml` with remote provenance (`remote-url`, `remote-base-sha`, `remote-head-sha`, `remote-forge`) and per-thread `remote-id`s, suitable for `--resume-from` or unattended consumers. It honors the `output-file` config and logs to stderr only.

**Drift detection:** On open and on resume, the head SHA fetched during materialization is compared with the recorded `remote-head-sha`; the UI shows a non-blocking warning when the PR/MR has moved since the review was taken.

**Scope:** Remote mode is strictly **read-only toward the forge**: materialize the diff, show existing threads, produce `review.xml` locally. Posting comments, verdicts, or any other write to the forge is explicitly out of scope (see Section 11).

---

## 5. User Interface

The UI is modeled after GitHub's pull request "Files changed" review interface. The following sections describe each UI element in detail.

### 5.1 Layout

The application window consists of two main panels:

- **Left panel, File tree navigator** (collapsible, resizable)
- **Right panel, Diff viewer** (main content area)

The layout is a horizontal split. The file tree takes approximately 20-25% of the window width by default and can be resized by dragging the divider.

A loading state is displayed during initial render while diff data is being loaded from the main process.

### 5.2 File Tree Navigator

A vertical list of all files in the diff, displayed as a flat list with file paths (not a nested directory tree). Each entry shows:

- **File path** relative to the repository root (e.g., `src/auth/login.ts`)
- **Change type badge**: Added (green), Modified (yellow), Deleted (red), Renamed (blue)
- **Additions / deletions count** (e.g., `+42 -17`)
- **Comment count indicator**, shows the number of comments on this file (if any)

**Behaviors:**

- Clicking a file scrolls the diff viewer to that file.
- The currently visible file in the diff viewer is highlighted in the file tree.
- File order matches the order returned by `git diff` (alphabetical by default).
- The header includes a Split/Unified diff-view toggle that controls the diff viewer's render mode.

**File search/filter:**

- A search input at the top of the file tree filters files by path substring match.
- Typing `auth` would show only files whose path contains "auth."
- Clearing the search restores the full list.

### 5.3 Diff Viewer

The main content area displays diffs for all files in a single scrollable view (similar to GitHub's "Files changed" tab, not one file at a time).

#### 5.3.0 Empty Diff Help Message

When `git diff` returns no changes (zero files), the diff viewer area displays a help message instead of file sections. This message explains:

1. **Why the diff is empty**, the arguments passed to `self-review` produced no changes.
2. **How arguments work**, all arguments (except `--resume-from`, `--help`, `--version`) are passed directly to `git diff`.
3. **Common examples**, a table of example commands with brief explanations to help the user select the right diff scope.

The examples shown:

| Command | Description |
|---------|-------------|
| `self-review` | Unstaged working tree changes (default) |
| `self-review --staged` | Changes staged for commit |
| `self-review HEAD~1` | Changes in the last commit |
| `self-review main..HEAD` | All changes since branching from main |
| `self-review -- src/` | Limit diff to a specific directory |

If the user provided explicit arguments, the help message includes the actual arguments that were used, so the user can see what was passed to `git diff`.

This empty state replaces the minimal "No files to review" placeholder and serves as inline documentation for first-time users or cases where the user forgot `--staged` or used the wrong ref.

**Directory mode variant:** In directory mode, the empty diff help message does not appear because the directory scanner always produces at least a listing of the scanned directory. All files are shown as additions with change type "added."

#### 5.3.1 File Sections

Each file in the diff is rendered as a collapsible section:

- **Header bar** showing the file path, change type, and additions/deletions count.
- **"Viewed" checkbox** in the header bar. When checked, the file is marked as reviewed. This is recorded in the output XML (`viewed="true"`) to let AI agents distinguish "reviewed with no comments" from "not yet reviewed."
- Clicking the header collapses/expands the file's diff content.
- All files are expanded by default.

#### 5.3.2 Diff View Modes

Two view modes, togglable via a control in the file tree header:

- **Split view (side-by-side):** Old file on the left, new file on the right. Lines are aligned. This is the default.
- **Unified view:** Single column showing both old and new lines interleaved, with `-` and `+` prefixes. Traditional unified diff format.

The selected view mode persists for the session and can be set as a default in configuration.

**Added/deleted file override:** Files with change type `added` or `deleted` always render in unified view, regardless of the selected view mode. In split view, these files would waste half the screen, an added file shows content only on the right pane with the left pane empty, and a deleted file shows content only on the left pane with the right pane empty. Forcing unified view for these files uses the full width for the content that matters.

**Rendered text view:** New Markdown files (`.md`/`.markdown` with change type `added`) and new HTML files (`.html`/`.htm` with change type `added`) show a per-file "Raw / Rendered" toggle in the file header. Raw diff mode remains available for these files. In rendered mode, Markdown content is displayed as formatted HTML using `react-markdown`, while HTML content is rendered directly through the same source-line-mapped gutter path. Each rendered block is annotated with its source line range, enabling gutter-based line-range comments mapped to the new-file line numbers. Mermaid code blocks in Markdown render as diagrams shown through an image boundary (a strict-security render whose output cannot restyle or cover the review controls); oversized or malformed diagrams show a contained error in place of the diagram. Raw HTML in rendered text is reduced to passive tags and attributes: inline styles and layout classes are dropped. Comments placed in the rendered text view use the same `LineRange` contract as the raw diff view, so switching between raw and rendered views preserves comment placement. Modified, deleted, or otherwise non-added HTML files do not use rendered HTML mode and remain in the raw diff flow.

#### 5.3.3 Syntax Highlighting

All code in the diff viewer is syntax-highlighted using Prism.js. Language detection is based on the file extension. Prism supports a broad set of languages out of the box; no restriction on which languages are supported. The Prism theme follows the application's light/dark theme.

#### 5.3.4 Line Numbers

Both old and new line numbers are displayed. In split view, each side shows its own line numbers. In unified view, both old and new line numbers are shown in separate gutters.

#### 5.3.5 Hunk Headers

Diff hunks (sections starting with `@@`) are rendered with a visual separator showing the hunk header (e.g., `@@ -10,7 +10,8 @@ function authenticate()`).

#### 5.3.6 Expand Context

In git mode, expand-context bars appear at hunk boundaries (above the first hunk, between consecutive hunks, and below the last hunk) allowing the reviewer to incrementally load more surrounding context lines. Clicking an expand button re-runs `git diff -U<N>` for the single file via IPC and replaces that file's hunks in the renderer. Expansion is directional: clicking "expand up" only adds lines above the hunk, and "expand down" only adds lines below, tracked per-hunk as `{ above, below }` context budgets. When the gap between hunks is small (20 lines or fewer), a single "Show N hidden lines" button replaces the directional buttons. Bars auto-hide when no more lines remain (determined by reading the file's total line count). This feature is scoped to git mode only and is not shown for untracked or binary files.

### 5.4 Commenting System

The commenting system is the core interaction of the application. It closely mirrors GitHub's PR review commenting.

#### 5.4.1 Line Comments

- **Activation:** Hovering over a code line reveals a "+" icon in the line number gutter. Clicking the icon opens a comment input box below that line. The line number text itself is not interactive.
- **Input:** A text area for writing comments in GitHub-flavored markdown (GFM). The input shows a header indicating the target line (e.g., "Comment on line 13").
- **Actions:** "Comment" button to submit. "Cancel" to discard.
- **Post-save behavior:** After saving, the comment input closes. To add another comment, click the "+" icon again. No automatic new input box appears.
- **Display:** Submitted comments appear inline below the line they reference, with a colored left border, "You" author label, a line range indicator (e.g., "line 13"), optional category badge, and the comment body rendered as GitHub-flavored markdown (bold, italic, code blocks, tables, task lists, strikethrough).

#### 5.4.2 Multi-Line Comments

- **Activation:** Click and drag the "+" gutter icon across multiple lines to select a range. The drag interaction provides real-time visual feedback by highlighting the selected lines with a blue tint.
- **Unified code path:** Single-line and multi-line comments share one interaction model and one state (`commentRange`). Clicking the icon is a degenerate case of dragging (start line equals end line).
- **Hunk boundary constraint:** Drag selection cannot span across hunk boundaries (@@ separators). The selection is clamped to lines within the same hunk.
- **Side constraint (split view):** In split view, drag is locked to the side (old/new) where it started. Cannot drag across sides.
- **Display:** The selected line range is visually highlighted, and the comment appears below the last line of the range with a header indicating the range (e.g., "Comment on lines 6 to 10").

#### 5.4.3 File-Level Comments

- **Activation:** A "Add file comment" button in each file section header.
- **Display:** File-level comments appear at the top of the file's diff section, above the code.

#### 5.4.3.1 Review-Level Comments

- **Purpose:** Feedback about the change as a whole, or about code the diff does not touch. A review-level comment has no file or line anchor and no suggestion. To point outside the diff, write the location in the body (e.g., `utils/retry.ts:40`).
- **Dock:** An always-present Liquid Glass dock at the bottom of the viewport holds a "Review comments" pill showing the comment total. In Guided mode the same pill is a separate button next to Journey.
- **Comments sheet:** The pill opens a Liquid Glass sheet with two parts. The Review part lists review-level threads, with "Add review comment", reply, edit and delete. The Inline part lists file and line comments grouped by file, with links that jump to the line.
- **Counts:** The pill and the status bar show the same total: review-level threads plus every inline thread, including those on files that "Show New Files" hides. The Inline part lists those threads too, and a jump to one shows the file again.

#### 5.4.4 Suggestions (Code Replacement Proposals)

GitHub-style suggestions allow the reviewer to propose literal code replacements:

- **Activation:** Within any comment (line, multi-line, or file-level), the user can insert a suggestion block.
- **Format:** A code block prefixed with `suggestion` (mimicking GitHub's triple-backtick suggestion syntax).
- **Semantics:** The suggestion represents "replace the selected line(s) with this code." The original lines and the proposed replacement are both preserved in the output XML.
- **Prefill:** When the user activates a suggestion, the proposed-code editor is prefilled with the original code so the user can edit in place rather than retyping (matching GitHub/GitLab behavior).
- **Display:** Suggestions are rendered as a diff-within-a-diff: the original lines shown as removed (red), the suggestion shown as added (green), within the comment body.
- **Applying:** the reviewer can press Apply to write a suggestion into the working file. Section 5.4.8 sets the boundaries.

#### 5.4.5 Comment Categories / Tags

Every comment must be assigned a category (e.g., `bug`, `style`, `question`, `nit`, `security`). Categories are defined in the project-level configuration (see Section 7) and the first category is selected by default when creating a new comment. The category selector uses radio-button semantics, exactly one category is always selected and cannot be deselected. Categories are included in the XML output to help AI agents prioritize and categorize feedback.

#### 5.4.6 Editing and Deleting Comments

- Comments can be edited after submission by clicking an "Edit" control.
- Comments can be deleted by clicking a "Delete" control, with no confirmation dialog.

#### 5.4.7 Replies

- An expanded comment shows a "Reply" control that opens a short composer under the thread. Collapsing the comment hides its replies and the control along with the body.
- Replies render in document order beneath their comment, each with its own Edit and Delete controls. A reply written in the UI carries no author, so it reads as the human's turn.
- A reply takes a body and image attachments. Category, severity, confidence and suggestions stay on the root comment, which owns the finding (Section 6.2, Threaded Replies).
- Replies are flat. A reply cannot be replied to.

#### 5.4.8 Applying Suggestions to Working Files

The app writes a suggestion's proposed code into a local working file when the reviewer presses Apply on that suggestion. The reason the product owner accepted this is narrow. The reviewer already has the replacement on screen, and retyping it or handing the whole `review.xml` to an assistant is the slow path for a one-line fix. The boundaries below were the condition of that acceptance and are what the code does.

- **Eligible reviews and destinations.** Applying is offered when the reviewed files sit on disk in a destination the user controls. A git-mode review writes into the repository root, a directory-mode review into the reviewed directory, a single-file review into that file's parent. A remote PR/MR review that reuses an existing local clone applies into that clone, which materialization otherwise never checks out or touches. A remote review materialized into a temporary clone must not write into that clone. Every apply is refused until the user names an explicit destination directory in a native picker, each later apply resolves against the directory they named, and a directory inside the temporary clone is rejected however it was picked. A session with no destination at all refuses too, and writes nothing.
- **What can be applied.** Only a structured `<suggestion>` carrying a line anchor on the new side. An anchor on deleted lines is refused, because those lines are not in the working file and the app holds no old-to-new mapping. A forge thread arrives as such a suggestion when `mapThreadsToReviewComments` can anchor its single `suggestion` fence against the reviewed diff (Section 4.7); a thread with no anchor, one that degraded to file level, and one whose fence the mapper cannot verify carry `suggestion: null` and are never applied.
- **Refusal on changed context.** Before writing, the app reads the target lines from disk and compares them with the suggestion's recorded original code, byte for byte. A mismatch refuses the apply and says so, as does a file that is missing, unreadable, not UTF-8, shorter than the anchor, or outside the destination. There is no fuzzy matching and no force flag, and a refused apply leaves the file untouched.
- **Authorization against the reviewed diff.** The context match is a staleness check, not permission. A file may be written only if it was in the diff the session reviewed (the set of paths is captured when the diff is loaded and never grows from a resumed document, submitted review state or the UI's placeholder entries), and never if its path names repository metadata (`.git` at any depth). The anchor must be a real range (positive integers, start no later than end, on the new side) before any file is opened. An empty proposal deletes the anchored lines and inserts nothing; one trailing newline on a proposal is a terminator, not an extra blank line. Suggestions on files outside the reviewed diff show no Apply button.
- **Physical containment and transactional write.** The destination root is resolved to its real path, every directory on the way to the file is refused if it is a symbolic link, and the file itself is opened without following links; only a regular file with a single hard link is written. The replacement is written to a temporary file beside the target with the target's permissions and owner, synced, and renamed into place only after the target is confirmed to be the same unmodified file that was read. Any failure removes the temporary file and leaves the target byte for byte as it was, so a refusal is never reported after a change.
- **Visible outcome.** Every attempt reports its result under the suggestion it came from: how many lines were replaced, or the refusal in a sentence. Nothing is written silently, and a batch never hides a failure.
- **Still out of scope.** Staging, committing, any write to the forge, and free-form inline editing of the diff.
- **Unchanged.** File contents never leave the machine, and the v3 XML is untouched. Applying a suggestion records nothing in `review.xml` and needs no schema change.

### 5.5 Toolbar

A top toolbar provides global controls:

| Control | Type | Description |
|---------|------|-------------|
| Expand/Collapse all | Button | Expand or collapse all file sections at once |
| Show/hide untracked | Toggle button | Show or hide untracked files (new files not yet added to git). Default: on, except for `--staged` / `--cached` reviews where untracked files are hidden by default. |
| Line wrap toggle | Toggle button | Wrap or unwrap long lines in the code content area. When off, long lines scroll horizontally. Default: on. |
| Diff stats summary | Text | Shows total files changed, additions (+N in green), and deletions (-N in red). Computed from the parsed diff data. |
| Theme toggle | Button or dropdown | Switch between Light, Dark, and System theme |

### 5.6 Theming

The application supports three theme modes:

- **Light**, light background, dark text
- **Dark**, dark background, light text
- **System**, follows the operating system's appearance preference (via `prefers-color-scheme`)

The theme affects all UI elements including the Prism syntax highlighting theme. shadcn/ui provides built-in light/dark support. The Prism theme should be swapped to match (e.g., `prism-one-light` / `prism-one-dark` or similar).

The default is **System**.

### 5.7 Welcome Screen

The welcome screen is displayed when the app is launched outside a git repository with no directory argument (e.g., from macOS Finder or a Linux app launcher). It provides a centered, single-column layout with:

- **App title and tagline**, "self-review" heading with a short description.
- **Walkthrough Guide card**, a **Browse...** button that opens a file picker for a guide XML file and opens the diff the guide pins (Section 5.8). Errors appear in the card. The card accepts only a path its own picker returned.
- **Directory Mode card**, an interactive card with:
  - A **Browse...** button that opens a native directory picker dialog.
  - The selected directory path displayed next to the button.
  - A **Start Review** button (appears after selecting a directory) that initiates a directory review, scanning all files recursively and treating them as new additions.
- **Remote PR/MR URL field**, a text input accepting a GitHub PR or GitLab MR URL. Submitting it starts a remote review session (see Section 4.7) in the same window.

Selecting a directory and clicking "Start Review" transitions the app from the welcome screen to the standard review UI with all files shown as additions.


### 5.8 Guided Mode

`self-review <guide.xml>` opens a walkthrough guide (schema `urn:self-review-guide:v2`) in Guided mode. Guide mode applies when the only argument before `--` is a regular file whose root element is in the guide namespace; `self-review -- <file>` keeps the git-diff meaning. The guide records the commits it describes (`base-sha`/`head-sha`, or the remote URL and PR/MR commits), and the app loads exactly that diff. A guide for uncommitted changes records its base commit and a diff fingerprint; a mismatch shows a "Working tree changed" warning. An invalid guide, unavailable commits, or extra diff arguments stop startup with the reason. The desktop Welcome screen opens a guide from a file picker. `self-review-serve` refuses PR/MR guides. The guide is read-only orientation. It orders and labels content and never hides it, and it carries no verdicts. Guides are no longer discovered next to the output path, and the `guide-file` option is removed.

- **Sub-file slicing.** A `<slice>` names a file, optionally narrowed to a new-side and/or old-side line range. A whole-file slice claims all remaining hunks of the file. A ranged slice claims the hunks whose span intersects the range. The first claim wins, so a hunk is never shown twice. Hunks no slice claims go to an implicit trailing "Everything else" chapter. Slices whose path is not in the diff are dropped. A slice that claims no hunk is dropped too, but its notes move to the slice that shows the hunk nearest their line.
- **Inline notes and local checks.** A `<note>` anchors to one new-side or old-side line and renders between the diff rows on a distinct surface. A note whose anchor is not shown appears at the top of its slice. A note may carry one `<check>`; an empty check means none. Check state lives in the session only and is never written to `review.xml`.
- **Chapter Stage.** The diff viewport shows one chapter at a time under a compact header (title, `N of M`, rationale). A file split across chapters shows which part is in view. A footer links to the next chapter, or back to the Journey on the last one.
- **Floating dock.** A Liquid Glass dock at the bottom center of the viewport holds the Journey toggle and the chapter steps. The Journey/Checks sheet morphs up from it and holds the overview, the chapter list and the checks. Non-Chromium browsers get a frosted CSS fallback, and `prefers-reduced-transparency` gets a solid one.
- **Flat view.** The reviewer can switch to the flat file view at any time.

---

## 6. Output Format

### 6.1 XML with XSD Schema

The review output is an XML document conforming to a published XSD schema. The schema serves two purposes:

1. **Validation:** The application validates its own output against the schema before writing to the output file. If validation fails, the application writes an error to stderr and exits with code 1.
2. **LLM grounding:** The XSD is designed to be fed to an AI agent alongside the review XML, so the agent can understand the structure, semantics, and constraints of the feedback it receives.

### 6.2 XML Structure

The following is the target structure. The exact XSD will be generated as part of implementation, but this defines the conceptual schema.

```xml
<?xml version="1.0" encoding="UTF-8"?>
<review
  xmlns="urn:self-review:v3"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="urn:self-review:v3 self-review-v3.xsd"
  timestamp="2026-02-10T14:30:00Z"
  git-diff-args="--staged"
  repository="/path/to/repo"
>
  <!-- In directory mode, git-diff-args and repository are absent; source-path is used instead:
       <review ... source-path="/path/to/directory"> -->

  <!-- Review-level comment: before every <file>; no line attributes, no suggestion -->
  <comment>
    <body>Retries are unbounded. utils/retry.ts:40 never gives up.</body>
    <category>bug</category>
  </comment>

  <file path="src/auth/login.ts" change-type="modified" viewed="true">
    <!-- File-level comment: no line attributes -->
    <comment>
      <body>This file needs a general refactor for error handling consistency.</body>
      <category>style</category>
    </comment>

    <!-- Single-line comment on a new/added line, with a reply thread -->
    <comment new-line-start="15" new-line-end="15">
      <body>This variable name is misleading. Consider renaming to `isAuthenticated`.</body>
      <category>nit</category>
      <reply author="Claude Opus 5">
        <body>Agreed, renamed in the latest commit.</body>
      </reply>
      <reply>
        <body>Thanks — looks good now.</body>
      </reply>
    </comment>

    <!-- Comment on a deleted line -->
    <comment old-line-start="23" old-line-end="23">
      <body>Why was this validation removed? It guards against null input.</body>
      <category>bug</category>
    </comment>

    <!-- Multi-line comment with suggestion on new lines -->
    <comment new-line-start="42" new-line-end="48">
      <body>This entire block should be wrapped in a try-catch.</body>
      <category>bug</category>
      <suggestion>
        <original-code>const result = await db.query(sql);
const user = result.rows[0];
if (!user) throw new Error("not found");
return user;</original-code>
        <proposed-code>try {
  const result = await db.query(sql);
  const user = result.rows[0];
  if (!user) throw new Error("not found");
  return user;
} catch (err) {
  logger.error("Query failed", err);
  throw new DatabaseError("User lookup failed", { cause: err });
}</proposed-code>
      </suggestion>
    </comment>
  </file>

  <file path="src/config.ts" change-type="added" viewed="false" />
</review>
```

#### Threaded Replies

A review comment can be answered. Replies nest inside the comment they answer, forming a single
thread: the comment states a finding, and each reply is a later turn in the conversation about it.
Both the human reviewer in the UI and an LLM writing the XML directly can add replies, so a
disagreement can be recorded as a conversation instead of by overwriting the original finding or
adding a disconnected comment on the same line.

A reply carries a body, an optional author, and optional image attachments. It deliberately carries
no category, severity, confidence or code suggestion: those describe the finding, and the finding is
the root comment. Replies are flat rather than nested, and their order in the document *is* the
conversation order — there is no timestamp and no identifier to sort by.

### 6.3 Schema Design Principles

- **All files from the diff are listed**, even those with no comments, to provide a complete picture.
- **The `viewed` attribute** on each `<file>` records whether the reviewer marked the file as reviewed. This lets an AI agent distinguish "reviewed with no comments" from "not yet reviewed."
- **Comments are unified.** A `<comment>` with no line attributes is a file-level comment. A `<comment>` with line attributes is a line or multi-line comment. There is no separate element for file-level comments.
- **Line comments reference either old or new line numbers.** Comments on added or context lines use `new-line-start` / `new-line-end` (line numbers from the post-change version). Comments on deleted lines use `old-line-start` / `old-line-end` (line numbers from the pre-change version). Exactly one pair should be present for line-level comments; this constraint is enforced by the application (not expressible in XSD 1.0). For single-line comments, start equals end.
- **Suggestions** include both the original code (from the diff) and the proposed replacement, as literal text. The AI agent can apply the suggestion by performing a text replacement.
- **Categories** are required on every comment. The first configured category is selected by default.
- **Severity and confidence are optional and independent.** `severity` says how consequential a finding is if real (`critical`, `major`, `minor`, `info`); `confidence` says how sure the author is that it is real (`high`, `medium`, `low`). They exist so an unattended consumer can threshold on findings instead of applying all or none. Neither carries a schema default: an absent attribute means the author took no position and must be read as below every threshold floor. Comments authored by a human in the UI normally carry neither.
- **Review-level comments are unified too.** A `<comment>` directly under `<review>`, before every `<file>`, is a review-level comment. It has no line attributes and no `<suggestion>`; the other comment fields (body, category, attachments, replies, `author`, `severity`, `confidence`, `remote-id`) are the same. An off-diff location goes in the body as plain text.
- **No wrapper elements.** `<comment>` and `<file>` elements are direct children of `<review>`, comments first. No `<files>` or `<summary>` wrappers.
- **Source attributes are mode-dependent.** In git mode, the `<review>` element carries `git-diff-args` and `repository` attributes. In directory mode, it carries a `source-path` attribute (the absolute path to the scanned directory) and omits `git-diff-args` and `repository`. All three attributes are optional in the XSD.

### 6.4 XSD Schema File

The XSD schema file (`self-review-v3.xsd`) is bundled with the application and with the `self-review-apply` skill. The application does not write it alongside the XML output. The schema is versioned in both its namespace URI and its filename to allow future evolution without breaking existing consumers.

`v3` added the optional, ordered `<reply>` list on `<comment>` (see Threaded Replies above). The v3 schema was later amended in place with the optional review-level `<comment>` elements under `<review>`; it is purely additive, so existing v3 documents stay valid. `v2` added the optional `severity` and `confidence` attributes on `<comment>`. Both previous schemas are kept on disk, as `self-review-v1.xsd` and `self-review-v2.xsd`, so consumers holding older documents retain a validator. The application emits v3 and validates against v3; the `--resume-from` parser is namespace-agnostic and still reads v1 and v2 documents, but re-saving one writes it back as v3.

---

## 7. Configuration

### 7.1 Configuration Files

| Scope | Location | Purpose |
|-------|----------|---------|
| User-level | `~/.config/self-review/config.yaml` | Personal preferences that apply across all repos |
| Project-level | `.self-review.yaml` in the launch directory | Per-project settings shared with the repo (committable) |

### 7.2 Configuration Precedence

From highest to lowest priority:

1. **CLI arguments.** Git diff arguments replace `default-diff-args`. Both hosts use `--output` to override the initial `output-file` path.
2. **Project-level config** (`.self-review.yaml`)
3. **User-level config** (`~/.config/self-review/config.yaml`)
4. **Built-in defaults**

Higher-priority values override lower-priority ones on a per-key basis (shallow merge).

### 7.3 User-Level Configuration

```yaml
# ~/.config/self-review/config.yaml

# Theme preference: "light", "dark", or "system"
theme: system

# Default diff view mode: "split" or "unified"
diff-view: split

# Editor font size in pixels
font-size: 14

# Output file path for the review XML. From a project file (or by default)
# it must stay inside the launch directory and may not be a symlink; from the
# user-level config it is the reviewer's own choice and may point anywhere.
output-file: ./review.xml

# Deprecated. Output is always XML; a value other than `xml` only warns.
output-format: xml

# Show untracked files in the diff viewer: true or false.
# In --staged / --cached reviews untracked files are hidden by default;
# set this to `true` explicitly to show them from the start.
show-untracked: true

# Wrap long lines in the diff viewer: true or false
word-wrap: true
```

### 7.4 Project-Level Configuration

```yaml
# .self-review.yaml (in the launch directory)

# File patterns to ignore (gitignore-compatible syntax via the `ignore` npm package)
# Defaults include common vendor/build directories and lock files:
#   .git, node_modules, vendor, .vendor, __pycache__, .venv, venv, .env,
#   dist, build, .next, .nuxt, .svelte-kit, target, *.min.js, *.min.css,
#   package-lock.json, yarn.lock, pnpm-lock.yaml, composer.lock,
#   Gemfile.lock, Cargo.lock, poetry.lock, go.sum
# Setting this replaces the defaults entirely. Use `ignore: []` to disable.
ignore:
  - "*.generated.ts"
  - "some-custom-dir/"

# Custom comment categories/tags available in the UI
categories:
  - name: bug
    description: "Likely defect or incorrect behavior"
    color: "#e53e3e"
  - name: security
    description: "Security vulnerability or concern"
    color: "#dd6b20"
  - name: style
    description: "Code style, naming, or formatting issue"
    color: "#3182ce"
  - name: question
    description: "Clarification needed, not necessarily a problem"
    color: "#805ad5"
  - name: nit
    description: "Minor nitpick, low priority"
    color: "#718096"

# Default git diff arguments for this project. Split with shell quoting
# rules, so an argument with a space must be quoted to stay one argument.
# A project file may not supply --output, --ext-diff or --textconv (git
# options that write a file or run an external program); the app refuses to
# start and names the option. The reviewer's own arguments and user-level
# config are not restricted.
default-diff-args: "--staged"

# Show untracked files (new files not yet added to git): true or false.
# When set to `true` explicitly, untracked files are shown from the start
# for `--staged` / `--cached` reviews, which otherwise hide them by default
# (they can still be revealed at runtime via the toolbar toggle).
show-untracked: true

# Wrap long lines in the diff viewer: true or false
word-wrap: true
```

### 7.5 Configuration Validation

Both configuration files are validated on load. Unknown keys are ignored. Invalid values for `theme`, `diff-view`, `categories`, `default-diff-args`, `max-files`, `max-total-lines` and a non-finite `font-size` produce a warning on stderr and keep the inherited value. Values of the wrong type for other keys (e.g., `show-untracked: yes-please`) are ignored without a warning.

The application must not crash due to malformed configuration.

---

## 8. Resume from Prior Review

### 8.1 Mechanism

The `--resume-from` flag accepts a path to a previously exported XML file. The application:

1. Parses the XML file and extracts all comments, suggestions, categories, and the
   per-file `viewed` flags.
2. Runs `git diff` with the provided arguments to generate the current diff.
3. Launches the Electron window with the diff data and the prior review state overlaid.
4. The user can edit, delete, or add new comments.
5. On save (via "Finish Review" or "Save & Quit"), the updated review state is written to the output file.

### 8.2 Conflict Handling

If the diff has changed since the prior review (e.g., the developer made additional changes), line numbers may no longer match. The application should:

- **Exact anchor matching:** Place prior comments inline when their recorded range endpoints exist on the recorded old or new side. Do not remap line numbers heuristically.
- **Orphaned comments:** Comments whose recorded range endpoints are absent from the loaded diff appear in a labeled section above the relevant file diff. Files absent from the current diff retain a reviewable section. Saving preserves the original anchors and comment data in XML v3.
- **Review-level comments:** They have no file or anchor, so they always resume into the comments sheet.
- **No silent data loss:** Prior comments are never silently dropped.
- **Lossless text:** Text survives the round trip byte for byte. Values such as `007` or `1e3`, CRLF line endings, tabs and newlines in attributes, and literal text that looks like an entity reference are neither coerced nor decoded twice, so a suggestion's recorded original code still matches the file it was taken from.
- **Unusable anchors are downgraded, not dropped:** A comment whose line range is not a real anchor (non-positive or non-integer numbers, both sides at once, start after end), and a suggestion the app cannot apply (no anchor, missing code), is kept as file-level feedback with the suggestion text folded into the body, and a non-blocking banner lists what was changed.
- **Attachments follow the resumed document:** Image attachments are resolved against the directory of the document that was resumed, not the working directory or the new output path. Saving beside that document keeps the references; saving elsewhere copies the imported images beside the new output as new assets, and a save that would leave a reference to an unreadable image is refused instead of writing a dangling one. Only `.self-review-assets/<name>` references to regular files within the size limit are ever read.

---

## 9. Git Integration

### 9.1 Git Diff Execution

The CLI runs `git diff` as a child process with the arguments provided by the user. The working directory is the current working directory of the CLI process, which can be any directory inside the repository. `git diff` covers the whole repository and reports paths relative to its root from anywhere within it.

```bash
# Internal execution (simplified)
const diffOutput = execSync(`git diff ${userArgs.join(' ')}`, { cwd: process.cwd() });
```

In addition to tracked changes, the application discovers **untracked files** (new files not yet added to git) via `git ls-files --others --exclude-standard -z`, run at the repository root so the names share the root-relative coordinate system of the diff. `git ls-files` reports cwd-relative paths for the cwd subtree only, so a review launched in a subdirectory would otherwise miss files and resolve a nested name against the root. `-z` keeps the names literal. NUL termination survives newlines in filenames, and it turns off the C-style quoting git otherwise applies to control characters and non-ASCII bytes. For each untracked file, a synthetic unified diff is generated showing all lines as additions, with the paths in its headers quoted exactly as git would quote them. These files are tagged with `isUntracked` internally and can be shown or hidden via a toolbar toggle (default: on) or the `show-untracked` configuration option. Untracked files respect `.gitignore` rules. When the diff is invoked with `--staged` or `--cached` (index-vs-HEAD reviews), untracked files are **hidden by default** since they are not part of the index; they remain preloaded and can be revealed instantly by clicking the "Show New Files" toolbar toggle. Setting `show-untracked: true` explicitly in the YAML config overrides this default and shows them from the start.

### 9.2 Diff Parsing

The raw unified diff output from `git diff` is parsed into a structured AST:

```typescript
interface DiffFile {
  oldPath: string;          // e.g., "a/src/auth.ts"
  newPath: string;          // e.g., "b/src/auth.ts"
  changeType: 'added' | 'modified' | 'deleted' | 'renamed' | 'copied';
  hunks: DiffHunk[];
}

interface DiffHunk {
  header: string;           // e.g., "@@ -10,7 +10,8 @@ function auth()"
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

interface DiffLine {
  type: 'context' | 'addition' | 'deletion';
  oldLineNumber: number | null;
  newLineNumber: number | null;
  content: string;
}
```

### 9.3 Binary Files

Binary files in the diff (e.g., images) are listed in the file tree with a "Binary file" indicator. No diff content is displayed. File-level comments can still be added. A `GIT binary patch` is a binary change like any other, and a file git reports as a copy (`copy from` / `copy to`) is listed with the `copied` change type.

**Git output the parser can consume.** Every `git diff` the app runs is forced into one parser-compatible shape regardless of user or repository git configuration (no color, no external diff driver, no textconv, explicit `a/` and `b/` prefixes). A `git diff` output-format option the parser does not consume (`--stat`, `--name-only`, `--word-diff`, and similar) is rejected before git runs, naming the flag. Output the parser cannot represent (`diff --cc` merge-conflict sections, hunks whose line counts disagree with their `@@` header) is reported as a load diagnostic instead of being dropped. The UI shows diagnostics in place of "No changes found" when nothing loaded and as a banner above the files otherwise, so a review is never silently shorter than the change. When a tracked change and a synthetic untracked-file entry share a path, the review keeps one entry for the path (the tracked one).

### 9.4 Directory Mode (Non-Git Alternative)

When the app is invoked with a path to a non-git directory (either via the CLI or via the welcome screen's Browse button), it bypasses git entirely and uses a recursive directory scanner. The scanner:

- Reads every file in the directory tree recursively.
- Treats each file as a new addition (`changeType: 'added'`), with all lines shown as additions.
- Generates synthetic `DiffFile[]` entries identical in structure to parsed git diffs, so the renderer handles them uniformly.

This mode is useful for reviewing AI-generated code that exists as standalone files outside a git repository. The XML output uses `source-path` instead of `git-diff-args` and `repository` to identify the reviewed directory.

### 9.5 Large Diffs

The application includes a configurable **large payload guard** with dual thresholds:

```yaml
# .self-review.yaml or ~/.config/self-review/config.yaml
max-files: 500
max-total-lines: 100000
```

| Key | Default | Description |
|-----|---------|-------------|
| `max-files` | `500` | Maximum number of files before the guard triggers. Set to `0` to disable this dimension. |
| `max-total-lines` | `100000` | Maximum total diff lines before the guard triggers. Set to `0` to disable this dimension. |

When either threshold is exceeded, a confirmation dialog appears showing the payload stats (file count and total lines). The user can:

- **Cancel**, exit the application without loading the diff.
- **Continue**, enter large-payload mode, where file content is loaded lazily. The initial `diff:load` payload includes file metadata (paths, change types, stats) but omits hunks. Hunks are fetched on demand through the host adapter (`content:read` with kind `file` in the desktop app) as the user opens each file; every file section starts collapsed in this mode, so nothing is requested until the reviewer expands it. A load that fails shows its error and a Retry button and is not repeated automatically.

Separately from these transport thresholds, the backend enforces fixed safety budgets on input it did not author (directory entries walked, bytes read per file and in total, git output size, guide and resume document size, attachment size). They are checked before the expensive step, are not configurable, and an exceeded budget is reported as a load diagnostic or a typed error, never as a complete review.

This prevents the renderer from being overwhelmed by very large diffs while still allowing full review capability.

---

## 10. Non-Functional Requirements

### 10.1 Performance

- **Startup time:** The Electron window should be visible within 2 seconds of CLI invocation for diffs under 100 files.
- **Scrolling:** Diff viewer should scroll at 60fps for diffs under 1,000 changed lines.
- **XML serialization:** Output should be written within 500ms of window close.

### 10.2 Accessibility

- Keyboard navigation for the file tree and diff viewer.
- Focus management when opening/closing comment inputs.
- Sufficient color contrast in both light and dark themes.
- Screen reader compatibility is a nice-to-have for v1 but not required.

### Keyboard Navigation

The app supports keyboard-driven code review via Vimium-style hint labels (`f` for line comments, `g` for file jumps) and instant scrolling (`j`/`k`). All shortcuts are suppressed when text inputs have focus.

- `Ctrl/Cmd+F` (desktop app only), Open the app's find bar, backed by Electron's find-in-page, with match counter, prev/next navigation (Enter/Shift+Enter), and search highlighting
- `Ctrl/Cmd+Z`, Restore the last deleted comment or reply while its undo notice is offered. Text fields keep the key for their own text undo. The desktop app also offers it as Edit › Undo Delete Comment (or Reply).

### 10.3 Error Handling

- If `git` is not installed or not in PATH, the CLI prints a clear error to stderr and exits with code 1.
- If the current directory is not a git repository and no directory path argument is provided, the app displays the welcome screen instead of exiting with an error. This allows the user to browse for a directory to review or to see instructions for CLI usage.
- If the `git diff` command fails (e.g., invalid ref), the error message from git is printed to stderr and the app exits with code 1.
- If the `--resume-from` file does not exist or is not valid XML, the app prints an error to stderr and exits with code 1.
- The Electron window must never show a blank white screen due to an uncaught exception. Errors should be caught and displayed inline.

### 10.4 Security

- The application does not open any network connections, with two documented exceptions: a non-blocking startup version check against the GitHub Releases API, and remote PR/MR review (Section 4.7), where the network is touched only for a user-supplied forge URL — git clone/fetch through git's own credentials, and the `gh`/`glab` CLIs for base-branch lookup and thread fetch. All other operations are local, and nothing is ever sent to the forge.
- The application does not execute arbitrary code from the diff content. Syntax highlighting is purely visual.
- The application writes the review XML output at the configured `output-file` path (default `./review.xml`). When comments include image attachments, it also creates a `.self-review-assets/` directory alongside the output file containing the referenced image files. In remote mode without a matching local clone, it creates a temporary blobless clone under the OS temp directory, removed on exit. No hidden files, no analytics. The one source file the app writes is the working file behind an applied suggestion, bounded by Section 5.4.8 and never written without the reviewer pressing Apply on that suggestion.

---

## 11. Out of Scope (v1)

The following are explicitly not part of the v1 release:

- Multi-user collaboration or team features
- Approval/request-changes workflow
- Writing to GitHub, GitLab, or any remote platform. Remote PR/MR review (Section 4.7) is strictly read-only toward the forge: posting comments or reviews back to the forge is explicitly out of scope (a possible future feature; the `remote-id` attribute exists as forward machinery for it)
- Markdown or JSON output formats (future, but not v1)
- Windows support
- Auto-update mechanism
- Plugin system
- Nested reply threads and thread resolution. A comment owns a flat, ordered list of replies (Sections 5.4.7 and 6.2); replying to a reply is not possible, and no comment carries resolved/unresolved state
- Side-by-side file comparison (comparing two arbitrary files, not a git diff)
- Commit or staging from within the app
- Inline code editing of the diff. The only source write is an explicit Apply of a suggestion, bounded by Section 5.4.8

---

## 12. Glossary

| Term | Definition |
|------|-----------|
| **Diff** | The output of `git diff`, showing changes between two states of a repository |
| **Hunk** | A contiguous block of changes within a file diff, delimited by `@@` headers |
| **Line comment** | A review comment attached to a specific line in the diff |
| **Multi-line comment** | A review comment attached to a range of lines in the diff |
| **File-level comment** | A review comment attached to a file as a whole, not to specific lines |
| **Suggestion** | A proposed code replacement within a comment, specifying both the original code and the replacement code |
| **Category** | A required tag on every comment (e.g., "bug", "nit") used to help AI agents prioritize feedback |
| **Resume** | Loading a prior XML review output back into the UI to continue reviewing |
| **XSD** | XML Schema Definition, a formal description of the structure of the XML output |

---

## 13. Open Questions

| # | Question | Status |
|---|----------|--------|
| 1 | Should the XSD schema file be written alongside the XML output, or only bundled within the app? | Open |
| 2 | For `--resume-from`, how aggressive should the line-matching heuristic be? Simple line-number-based or context-aware? | Open, start with line-number-based, iterate |
| 3 | Should the app support reviewing diffs from sources other than `git diff` (e.g., piped unified diff from any tool)? | Deferred to v2 |
