# [self-review](../README.md) user guide

## Installation

### macOS

Install with [Homebrew](https://brew.sh/):

```bash
brew install --cask e0ipso/self-review/self-review
```

To upgrade later:

```bash
brew upgrade --cask self-review
```

<details>
<summary>Advanced Installation Instructions</summary>

Prefer to install manually? Download the latest release from
[GitHub Releases](https://github.com/e0ipso/self-review/releases).

Download the `.zip` archive, extract it, and move the app to your Applications folder:

```bash
unzip Self.Review-darwin-*.zip -d /Applications
```

</details>

To use the `self-review` command from the terminal, create a wrapper script:

```bash
sudo tee /usr/local/bin/self-review > /dev/null << 'SCRIPT'
#!/bin/bash
exec "/Applications/Self Review.app/Contents/MacOS/Self Review" "$@"
SCRIPT
sudo chmod +x /usr/local/bin/self-review
```

### Linux

Install with [Homebrew](https://brew.sh/):

```bash
brew install e0ipso/self-review/self-review
```

To upgrade later:

```bash
brew upgrade self-review
```

<details>
<summary>Advanced Installation Instructions</summary>

Prefer to install manually? Download the latest release from
[GitHub Releases](https://github.com/e0ipso/self-review/releases).

Linux release assets ship an x64 build of each package; an arm64 build joins them starting with the
first release cut from the new arm64 pipeline, so `aarch64` readers find no matching asset before
that. Run `uname -m` and take the asset that matches your architecture: `amd64` / `x86_64`, or
`arm64` once it is published.

**Debian/Ubuntu** — download the `.deb` package and install it:

```bash
# Replace X.Y.Z with the version you downloaded, and amd64 with arm64 on arm hardware
sudo dpkg -i self-review_X.Y.Z_amd64.deb
```

**Fedora/RHEL** — download the `.rpm` package and install it:

```bash
# Replace X.Y.Z with the version you downloaded, and x86_64 with arm64 on arm hardware
sudo rpm -i self-review-X.Y.Z-1.x86_64.rpm
```

The `self-review` command will be available system-wide.

</details>

### Upgrading from 1.x

- Menu Quit (Cmd/Ctrl+Q) now asks Save & Quit / Discard / Cancel, like closing the window. A save
  that fails keeps the window open and shows the error.
- An `output-file` from a project's `.self-review.yaml` must stay inside the directory you launch
  from. Put an output path elsewhere in `~/.config/self-review/config.yaml`, or pick it in the save
  dialog. Project `default-diff-args` may not use `--output`, `--ext-diff` or `--textconv`.
- `self-review-serve` prints a URL that carries a session key. Open that URL; API clients send the
  key as `Authorization: Bearer <key>`.
- `@self-review/core`, `@self-review/react` and `@self-review/serve` changed their APIs. The 2.0.0
  release notes list every change.

## How it works

Instead of seeing your changes with `git diff <arguments>` execute `self-review <arguments>`. This
will open the app and will record all the feedback in an XML file (`review.xml` by default).

You can continue your saved review if you didn't finish it:

```bash
# Resume a previous review
self-review --staged --resume-from review.xml

# Write the review somewhere other than ./review.xml
self-review -o /tmp/step.review.xml main..feature-branch
```

`-o <file>` (also `--output <file>` or `--output=<file>`) sets where the review is written. It is
treated like a path you typed, so it may point outside the repository. It is only the starting
path: the save dialog in the footer of the file tree can still change it.

Arguments that are not self-review's own go straight to `git diff`. `--resume-from <file>` also
takes the `--resume-from=<file>` form, a `--` ends self-review's own options (everything after it,
and the value of a git option such as `-S`, is passed to git as written), and options that change
what git prints (`--stat`, `--name-only`, `--word-diff`, ...) are refused with the flag named,
because the review needs a patch it can parse. Git output the app cannot show faithfully, such as a
merge-conflict section, is reported in the window instead of being left out of the review.

### Saving and quitting

**Finish Review** writes the review and exits. Closing the window, or choosing Quit from the menu
(Ctrl+Q / Cmd+Q), asks first: **Save & Quit**, **Discard** or **Cancel**. The app only exits after a
successful save or an explicit Discard. If the save fails, for example because the output path is a
directory, the disk is full or the file is not writable, the window stays open with all your
comments, a dialog says why, and any earlier `review.xml` is left exactly as it was. Fix the cause
or pick another path from the footer of the file tree and save again.

### Desktop language

The desktop app uses the system locale for its native dialogs, shell, and shared review UI. Spanish
is built in, including regional locales such as `es-ES` and `es-MX`. English is the fallback for
other languages and missing messages. Invalid locale identifiers fall back to English. Numbers,
dates, and text direction still follow the resolved system locale even when the messages use
English. No language setting or locale data is saved.

Review content, filenames, Git output, and engine or transport diagnostics keep their original text.
Standard menu roles use Electron's native menu localization; the app's View, Documentation, and
About labels use the same catalog as the renderer. Embedded users of `@self-review/react` can
continue supplying their own messages through `LocalizationProvider`.

### Examples

```bash
# Review staged changes, produces ./review.xml by default
self-review --staged

# Review changes between branches
self-review main

# Review the last commit
self-review HEAD^

# Review the current changes
self-review

# Review a remote pull/merge request by URL
self-review https://github.com/owner/repo/pull/42
self-review https://gitlab.com/group/project/-/merge_requests/7
```

### Reviewing a remote PR/MR

Hand self-review a GitHub pull request or GitLab merge request URL (self-hosted GitLab works too —
the forge is detected from the URL shape) and review it in the same UI, existing discussion threads
included. The review is still written to a local `review.xml`; nothing is ever sent back to the
forge.

Under the hood the diff is materialized through local git: if you run the command from inside a
clone of that repository, self-review reuses it (it only fetches into refs of its own under
`refs/self-review/`, which it deletes when you close the app — your working tree and branches are
untouched, and several self-review sessions can share the clone); otherwise it creates a temporary
blobless clone under your system temp directory and removes it when you close the app. Each git
command is bounded (10 minutes), the desktop app gives the whole startup 45 seconds, a URL opened
from the welcome screen gets 10 minutes, and Ctrl+C on `fetch-comments` cancels the clone in
progress and removes it before exiting. Private repositories work through git's own credentials (SSH
keys or credential helpers — `gh auth setup-git` / `glab auth git-credential` wire your forge CLI
login into git). The `gh` / `glab` CLIs are only needed to sync the PR/MR discussion threads;
without them the review itself still works at full fidelity, just without the threads.

There is also a headless subcommand that fetches the discussion threads into a review file without
opening a window:

```bash
# Write the PR's discussion threads to ./review.xml (no window)
self-review fetch-comments https://github.com/owner/repo/pull/42

# Include threads GitLab marks resolved (default is unresolved only)
self-review fetch-comments https://gitlab.com/group/project/-/merge_requests/7 --all-threads
```

It needs no display. On Linux the command picks a headless graphics platform for itself, so it runs
over SSH, in CI and in a container with `$DISPLAY` unset and no `xvfb-run` wrapper.

### Serve mode

The same review UI also runs in your browser, through `self-review-serve`, for when opening an
Electron window is not an option: a remote box, a container, or a machine with no display.

```bash
npx @self-review/serve --staged
```

Both commands accept the same git diff arguments, `-o`/`--output` to set the output path, and
`--resume-from` to continue a review.

```bash
npx @self-review/serve                            # unstaged changes
npx @self-review/serve --staged
npx @self-review/serve main..feature-branch
npx @self-review/serve --resume-from review.xml   # continue a previous review
npx @self-review/serve -o my-review.xml --staged  # write somewhere other than ./review.xml
```

The URL goes to stderr when the process starts. Open it in a browser exactly as printed: the part
after `#` is this session's key, and the page does not work without it.

The output path is set once, at startup, by `--output`/`-o` or by `output-file` in
`.self-review.yaml`. No control in the browser changes it afterward. Finishing the review writes
that file and stops the process.

Closing the tab warns you first, once you have entered something. Comments live only in the page
until you finish, so closing without finishing loses them. The desktop application asks the same
question with more options, since it can offer to save on the way out and a browser cannot. Nothing
is auto-saved either way.

Walkthrough guides open as they do in the desktop application:
`npx @self-review/serve review.guide.xml`. Serve refuses PR/MR guides; open those in the desktop
application.

The listener binds to `127.0.0.1`, will not answer a request that names anything but itself (so a
web page you happen to be visiting cannot reach it), and requires the session key on every API
request (so another account on the same host cannot either). The key is drawn fresh each start and
exists only in the printed URL's fragment: a reloaded or retyped address does not have it and gets a
page saying so, and a lost URL means starting the process again. Reaching it over an `ssh -L`
forward works as you would expect — open the printed URL against the forwarded port, fragment and
all. Anyone who can reach that forwarded port and has the URL has the access you do, so treat the
URL like a password.

See [`packages/serve/README.md`](../packages/serve/README.md) for the package itself.

## Assistant skills

Use these commands in a coding agent that supports skills. The exact invocation depends on the agent.

### Install

From a clone of self-review, copy all four skills into your project so companion skills can find
one another. For agents that use a different skills directory, adjust the destination.

```bash
mkdir -p /path/to/your/project/.agents/skills
cp -R .agents/skills/self-review-* /path/to/your/project/.agents/skills/
```

### Follow a guide

1. Ask your agent to run [`/self-review-guide main...HEAD`](../.agents/skills/self-review-guide/SKILL.md).
   It writes `review.guide.xml`.
2. Run `self-review review.guide.xml` or `npx @self-review/serve review.guide.xml` in your
   terminal, or click **Browse...** on the **Walkthrough Guide** card of the desktop welcome screen.
3. Guided mode shows one chapter at a time. Use the floating dock to step between chapters, and
   open **Journey** for the overview and your checks. Notes in the diff explain single lines, and a
   check can be ticked off for the session only. Switch to **Flat** to browse alphabetically.
   Hunks outside the guide remain visible under **Everything else**.

The guide records the commits it was written for, so self-review shows exactly that diff, from any
directory in a clone that has those commits. A guide for a PR/MR fetches the recorded commits, which
still works after a force-push while the forge keeps them. A guide for uncommitted changes records its base commit and a fingerprint of
the changes; if the working tree changed since the guide was written, the review opens with a
"Working tree changed" warning. Missing commits or an invalid guide stop startup with the reason.
To pass an XML file to `git diff` instead, put it after `--`: `self-review -- review.guide.xml`.

> **Breaking change:** self-review no longer looks for a guide next to the output file, and the
> `guide-file` option is gone (a leftover entry is ignored with a warning). Pass the guide path
> instead. `self-review foo.guide.xml` now opens the guide rather than the file's git diff.

For a first pass with suggested feedback, use
[`/self-review-critique main...HEAD`](../.agents/skills/self-review-critique/SKILL.md).
It generates both a guide and a review. Open them with
`self-review review.guide.xml --resume-from review.xml` and decide which comments to keep.

### Reviewing a large diff as a stack

[`self-review-stack`](../.agents/skills/self-review-stack/SKILL.md) splits a diff into small,
ordered steps. Each step is a local branch one commit ahead of the previous step. The skill writes
a guide for each step and opens it for review. The stack reproduces the original diff without
changing your working tree, index, or existing branches. Pass git diff arguments or a PR/MR URL.

```
/self-review-stack main...HEAD
```

By default each step gets its own `self-review-serve` server, all open at once, and the skill ends
with a table of the steps and their review URLs. Ask for the desktop app instead and it opens
`self-review` on one step at a time, waiting for each review to finish. Ask for a critique as well
and each step opens with `self-review-critique`'s comments pre-seeded. Each step's review is written
under `.self-review/.stack/<stack-name>/` in the repository, a directory git ignores, ready for
`self-review-apply`.

The skill calls `self-review-guide` (and `self-review-critique` when asked), so install those
alongside it; its helper, `scripts/stack.cjs`, needs only Node.js.

### Apply feedback

After saving your review, ask your agent to run
[`self-review-apply`](../.agents/skills/self-review-apply/SKILL.md) with the output file.

```
/self-review-apply review.xml
```

<details>
<summary>What the apply skill includes and how it works</summary>

```text
your-project/
└── .agents/
    └── skills/
        └── self-review-apply/
            ├── SKILL.md
            └── assets/
                ├── self-review-v1.xsd
                ├── self-review-v2.xsd
                └── self-review-v3.xsd
```

The skill follows these steps.

1. Read your review XML and validate it against the bundled XSD with `xmllint`
2. Load the reviewed diff or files for context
3. Apply `--min-severity` / `--min-confidence` floors when given, parking the comments below them
4. Create one task per file with comments, plus one for the review-level comments, and work on
   independent files in parallel, applying suggestions first, then addressing open-ended feedback
5. Summarize the applied changes, answers, and parked comments

</details>

## Configuration

Customize **self-review** with YAML configuration files:

- **User config:** `~/.config/self-review/config.yaml`, personal preferences for all projects
- **Project config:** `.self-review.yaml`, per-project settings (committable)

Project config overrides user config, which overrides built-in defaults.

The two files are trusted differently, because a project file is committed by whoever owns the
repository while the user file is yours. An `output-file` from your user config is treated like a
path you typed and may point anywhere, such as a reviews directory outside the repository; an
`output-file` from a project config, or the default `./review.xml`, must stay inside the directory
you launched from and may not be a symlink, so a repository cannot redirect where the review is
saved. Likewise `default-diff-args` from a project config may not contain `--output`, `--ext-diff`
or `--textconv` (git options that write a file or run an external program); the app refuses to start
and names the option and the file. Your own arguments and user config are not restricted.

### Available options

- `theme`: light, dark, or system (default: system)
- `diff-view`: split or unified (default: split)
- `font-size`: font size in pixels for diff code (default: 14; the row height grows with it, and a
  value that is not a positive number displays at the default size)
- `output-file`: path for the review XML output (default: `./review.xml`)
- `ignore`: file patterns to exclude from diff (gitignore-compatible syntax; defaults cover common
  vendor/build dirs and lock files)
- `categories`: custom comment tags (see example above)
- `default-diff-args`: default arguments passed to `git diff`, split with shell quoting rules, so
  `-- "my file.txt"` keeps the path as a single argument. An unmatched single or double quote, or a
  trailing unquoted backslash, rejects that setting with a warning and keeps the inherited
  user/default value. Other settings in the same file still apply. Persisted review argument strings
  retain tolerant parsing for compatibility.
- `show-untracked`: show new files not yet added to git (default: true)
- `word-wrap`: wrap long lines in the diff viewer (default: true)
- `max-files`: maximum number of files before the large payload guard triggers (default: 500). Set
  to `0` to disable.
- `max-total-lines`: maximum total diff lines before the large payload guard triggers (default:
  100000). Set to `0` to disable.

When either threshold is exceeded, a confirmation dialog appears. Cancelling at startup exits the
app; cancelling a directory or PR/MR opened from the window keeps the current review; continuing
enters large-payload mode with lazy content loading: every file starts collapsed, and a file's hunks
are fetched when you open it. A fetch that fails shows its error with a Retry button and is not
retried on its own.

<details>
<summary>Example: Custom comment categories</summary>

```yaml
# .self-review.yaml
categories:
  - name: bug
    description: 'Likely defect or incorrect behavior'
    color: '#e53e3e'
  - name: security
    description: 'Potential security vulnerability'
    color: '#d69e2e'
  - name: nit
    description: 'Minor style or formatting suggestion'
    color: '#718096'
  - name: question
    description: 'Clarification needed'
    color: '#3182ce'
```

</details>

See [docs/PRD.md](PRD.md#7-configuration) for complete documentation.

## Design principles

- **CLI-first.** Launched from the terminal, writes review output to a file. Behaves like a Unix
  tool.
- **One-shot.** Open → review → close → done. No persistent state. Serve mode does run a listener,
  but only on loopback and only for the duration of one review: submitting writes the output file
  and stops the process, so the principle holds even there.
- **Local review.** No account or telemetry. The app checks for updates at startup. Opening a
  remote PR or MR fetches the repository and its discussion. Feedback stays local.
- **AI-native output.** The XML format is designed to be parsed by LLMs, with an XSD schema they can
  reference for structure.

### macOS packages and signing

The macOS release workflow builds signed, notarized and stapled ZIP archives. Before uploading an
archive, it checks that the ZIP contains exactly one application and the executable declared by its
`Info.plist`, and that the app passes `codesign --verify --deep --strict`, `spctl --assess` and
`xcrun stapler validate`. If any credential is missing or signing fails, the release fails and
uploads nothing.

The workflow reads these values from the `macos-signing` GitHub environment:

| Name                           | Kind     | Value                                                      |
| ------------------------------ | -------- | ---------------------------------------------------------- |
| `APPLE_CERTIFICATE_P12_BASE64` | secret   | Base64 of the Developer ID Application certificate and key |
| `APPLE_CERTIFICATE_PASSWORD`   | secret   | Password of that `.p12` export                             |
| `APPLE_ID`                     | secret   | Apple ID used for notarization                             |
| `APPLE_APP_SPECIFIC_PASSWORD`  | secret   | App-specific password of that Apple ID                     |
| `APPLE_SIGNING_IDENTITY`       | variable | `Developer ID Application: <name> (<team ID>)`             |
| `APPLE_TEAM_ID`                | variable | Apple Developer team ID                                    |

The Developer ID portal accepts only RSA 2048 signing requests. Create the `.p12` value with
`base64 -w0 certificate.p12` on Linux or `base64 -i certificate.p12` on macOS. The workflow imports
the certificate into a temporary keychain and deletes that keychain when the job ends.
[docs/release-security.md](release-security.md) describes the environment settings.

For a local signed build, set `SELF_REVIEW_MAC_RELEASE=1`, `APPLE_SIGNING_KEYCHAIN`,
`APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID`. Use an
existing unlocked keychain with a Developer ID Application certificate. Xcode with `notarytool` and
an enrolled Apple Developer account are required. Without `SELF_REVIEW_MAC_RELEASE=1`, builds are
unsigned and need no Apple credentials.

Signed builds enable hardened runtime and the JIT entitlement needed by Electron's V8 runtime. Forge
notarizes and staples the app during packaging. See
[Forge's macOS signing guide](https://www.electronforge.io/guides/code-signing/code-signing-macos)
for certificate and notarization setup.

### Desktop review message limits

Desktop submission, handoff, and save messages pass a workload check before detailed review
validation. One message may contain at most 16 MiB of UTF-16 text, including property names and
extension fields, 50,000 items in any collection, 800,000 visited values including repeated
references, and 64 nesting levels. Attachment data retains the 10 MiB per-buffer and 64 MiB total
publication limits, with the canonical limit of 1,000 attachment occurrences. These limits reuse the
source-entry, resume-document, and publication budgets; they do not depend on configurable
large-payload UI thresholds. Cyclic message structures are refused.

A refused save leaves the review editable and the window open. A refused legacy submission clears
the cached main-process snapshot so the following Save & Quit cannot publish older feedback; the
renderer retains its comments and receives the existing save-failure flow. This check bounds
validation work after receipt. It cannot prevent Electron from allocating the inbound structured
clone. The legacy `stopFindInPage(action: string)` bridge signature remains supported; runtime
validation accepts only `clearSelection`, `keepSelection`, and `activateSelection`.
