# self-review <img align="right" src="./assets/icon.png" alt="self-review logo" width="92">

[![CI](https://github.com/e0ipso/self-review/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/e0ipso/self-review/actions/workflows/ci.yml)

**Review AI-generated code before you push.** Get the familiar pull request experience on your
machine. Comment on a line, suggest a fix, and send your coding agent one file with all your
feedback. No account or remote repository required.

[**▶ Watch a local review**](docs/demo-recording.webm?raw=true) ·
[**▶ Watch Self Review Guide and stacks**](docs/guide-recording.webm?raw=true)

[![A reviewer suggests removing a username from a log message in a split diff](docs/screenshot.png)](docs/demo-recording.webm?raw=true)

## Try it on your changes

Run this in a Git repository to review staged changes in your browser.

```bash
npx @self-review/serve --staged
```

Open the URL printed in your terminal. Leave a comment or suggest replacement code, or open the
**Review comments** pill for notes on the whole change, then click **Finish Review**. Your feedback
lands in `review.xml`, complete with file paths, line numbers, and proposed edits. Give it to your
agent or use [`/self-review-apply review.xml`](.agents/skills/self-review-apply/SKILL.md).

Prefer a desktop window? [Install with Homebrew](docs/user-guide.md#installation) or
[download a release](https://github.com/e0ipso/self-review/releases).

| Platform | Install                                              |
| -------- | ---------------------------------------------------- |
| macOS    | `brew install --cask e0ipso/self-review/self-review` |
| Linux    | `brew install e0ipso/self-review/self-review`        |

```bash
self-review                           # Working tree
self-review main...HEAD               # Changes on your branch
self-review --resume-from review.xml  # Pick up where you left off
```

## Know where to start with Self Review Guide

Ask your agent to run `/self-review-guide main...HEAD`, then open `self-review review.guide.xml`.
The guide explains the change and gives you a reading order. It splits a file across chapters when
its hunks tell different stories, pins short notes to lines, and offers checks you can tick off
(kept in the session, never written to `review.xml`). Guided mode shows one chapter at a time on a
Chapter Stage. A floating dock at the bottom steps between chapters, and its Journey/Checks sheet
holds the overview and your checks. Hunks the guide leaves out stay visible under Everything else.

Guides now open only from an explicit path; see the
[breaking-change note](docs/user-guide.md#follow-a-guide).

[![Self Review Guide maps the retry policy to its boundary tests and diagrams the decision to retry](docs/guide.png)](docs/guide-recording.webm?raw=true)

**Too much for one sitting?** Run `/self-review-stack main...HEAD` in your agent. It splits the diff
into local branches, each with its own guide and feedback file. Your working tree and index stay
untouched.

[**▶ Watch a two-step stack**](docs/guide-recording.webm?raw=true) ·
[Install the assistant skills](docs/user-guide.md#install)

## More ways to review

- **Review a plan** in [rendered Markdown](docs/screenshots/uc1-rendered.png) and
  [comment on a paragraph](docs/screenshots/uc1-inline-comment.png) before your agent starts coding.
- **Get a second opinion** with
  [`/self-review-critique`](.agents/skills/self-review-critique/SKILL.md).
  [Read the findings](docs/screenshots/uc4-ai-comments.png), edit or discard them, and
  [add your own feedback](docs/screenshots/uc4-mixed-comments.png).
- **Comment on the whole change** from the **Review comments** pill at the bottom of the window. The
  sheet also lists your inline comments, with links that jump to each line. Agents read these
  review-level comments from `/self-review-apply` and write them with `/self-review-critique`.
- **Review a [GitHub PR or GitLab MR](docs/user-guide.md#reviewing-a-remote-prmr)** with its
  discussion alongside the diff. Your comments stay local until you choose to share them.

<details>
<summary>Explore more screenshots</summary>

| Read the change                                   | Leave feedback                                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| [Plan source](docs/screenshots/uc1-plan-diff.png) | [Inline comment](docs/screenshots/uc2-comment.png)                                                                        |
| [Split diff](docs/screenshots/uc2-split-diff.png) | [Code suggestion](docs/screenshots/uc2-suggestion.png)                                                                    |
| [File tree](docs/screenshots/uc3-file-tree.png)   | [Categorized comments](docs/screenshots/uc3-categorized.png) and [custom categories](docs/screenshots/uc3-categories.png) |

</details>

[User guide](docs/user-guide.md) · [Configuration](docs/user-guide.md#configuration) ·
[Browser and container setup](packages/serve/README.md)
