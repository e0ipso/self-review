---
name: self-review-guide
description: Analyze a git diff and generate a walkthrough guide (review.guide.xml) that pins the exact diff it describes and orders the files into named reading groups with rationales, one-liners, and an overview; the reviewer opens it with `self-review <guide.xml>`
metadata:
  argument-hint: "[--guide-output <file>] [--review-output <file>] [--content-ref <ref>] [revisions | --staged | pr-or-mr-url]"
---

# Generate a Review Walkthrough Guide

Analyze a git diff and produce a guide XML file. The reviewer opens it with
`self-review <guide.xml>`, and self-review loads exactly the diff that the guide pins: the commits
or the uncommitted changes the guide was written for, never whatever the working tree holds
later. The guide reorganizes the diff from alphabetical order into named, ordered chapters with
rationales, gives each slice (a whole file or part of one) a one-line description of its role in
the change, anchors short notes and optional checks to lines, and provides a review-level overview
shown before the first chapter.

The guide asserts **reading order, never review verdicts**. It carries no severity, no confidence,
no findings, and no comments — that is `self-review-critique`'s job. This skill only answers one
question: *in what order, and with what orientation, should a human read this diff?*

## XML Reference

The guide namespace is `urn:self-review-guide:v2`. self-review does not load v1 guides.
Non-obvious semantics (keep in sync with `assets/self-review-guide-v2.xsd`):

- **Document order IS reading order.** Chapters (`<group>`) are presented in the order they
  appear, slices within a chapter in the order they appear, and notes in line order. There are no
  ordering attributes; to reorder, reorder the elements.
- **Presentation only, never suppression.** The vocabulary has no way to hide, collapse, or mark
  anything as skippable, and the consumer shows every hunk regardless. Hunks that no slice claims
  are not hidden: self-review shows them in an implicit trailing "Everything else" chapter.
- **A `<slice>` is a whole file or part of one.** Without line attributes it claims every hunk
  of the file not claimed earlier. With `new-start`/`new-end` and/or `old-start`/`old-end`
  (1-based, inclusive) it claims each hunk whose span on that side intersects the range. A side
  needs both bounds, with start not greater than end; a half range or a reversed range makes the
  whole guide invalid.
- **First claim wins.** Slices are matched in document order and a claimed hunk is never shown
  twice, so overlapping ranges are safe. The same path may appear in several slices.
- **Stale entries degrade silently.** A `<slice>` whose `path` matches nothing in the diff is
  silently dropped. Paths are repository-relative, same convention as `review.xml`; for renamed
  files, use the **new** path. A `<note>` whose line is not shown in its slice appears at the top
  of that slice. A slice that claims no hunk is dropped, and its notes move to the slice that
  shows the hunk nearest their line, so no note is lost.
- **`<note line side>`** anchors one line: `side="new"` (the default) for added and context lines,
  `side="old"` for deleted lines. Its `<text>` is plain text.
- **`<check>`** is an optional child of a note: one prompt the reviewer can tick off. An empty
  `<check>` counts as no check. Check state is session-local and never written to `review.xml`.
- **`rationale` and `description` are single plain-text sentences.** No Markdown, no line breaks.
- **`overview` is Markdown.** Fenced code blocks are allowed, including a ```` ```mermaid ````
  fence for a diagram of the change.
- **Diff identity attributes are required in practice.** The XSD makes them optional, but
  `self-review <guide.xml>` refuses a guide without them. Which ones you write depends on the
  source (step 3): `base-sha` + `head-sha` for commits, `base-sha` + `diff-fingerprint` for
  uncommitted changes, and the four `remote-*` attributes for a PR/MR. Never mix the sets.
- **`git-diff-args` is a display label.** It never defines the diff. Write plain revisions and
  `--staged`/`--cached` only: no `--`, no pathspecs, no other options. self-review refuses any
  other label.

## Hard Rules

These are invariants, not style preferences. A guide that breaks them is wrong even if it
validates:

1. **Account for every file.** Every file in the diff is claimed by a slice or knowingly left to
   the implicit "Everything else" chapter. Never lose track of a file; before writing the XML,
   reconcile your slices against the full diff file list.
2. **Describe and order, never judge skippable.** You may say a group is mechanical churn and
   place it last; you may never say or imply it need not be read. Words like "skip", "ignore",
   "can be skimmed", "no need to review", "safe to ignore" are forbidden in rationales,
   descriptions, notes, checks, and the overview.
3. **No review verdicts.** No bug claims, no severity language, no "looks correct", no "needs
   attention because it is risky code". The guide orients; critique judges.
4. **Notes and checks stay neutral.** A note says what a line does or why it matters ("Retries
   only on 5xx; 4xx falls through"). A check asks the reviewer to verify one thing ("Confirm the
   backoff cap matches the config default"). Neither states that the code is right or wrong, and
   neither tells the reviewer what to conclude or what to leave unread.

## 1. Parse Arguments

Read `$ARGUMENTS`. Extract these optional inputs first. Accept `--name <value>` and
`--name=<value>`.

- `--guide-output <file>` sets the guide path.
- `--review-output <file>` is the review output path the reviewer will pass with `-o`. Use it
  only for an uncommitted diff (step 3).
- `--content-ref <ref>` names the snapshot for file reads.

If the remaining argument is a GitHub PR URL (`https://<host>/<owner>/<repo>/pull/<N>`) or a
GitLab MR URL (`https://<host>/<namespace>/<repo>/-/merge_requests/<N>`, any host, self-hosted
GitLab included), this is a **URL source**. Follow the "URL source" recipe in step 3.

Otherwise the remaining arguments select a git diff. If there are none, use the unstaged
changes. self-review can load only these forms:

| Arguments                                    | Source                      |
| -------------------------------------------- | --------------------------- |
| (none), `--staged`, `--cached`               | uncommitted, base `HEAD`    |
| `<rev>`, `--staged <rev>`                    | uncommitted, base `<rev>`   |
| `<a>..<b>`, `<a>...<b>`, `<a> <b>`           | committed                   |

An empty side of a range means `HEAD` (`main..` is `main..HEAD`). If the arguments contain
anything else (`--`, a pathspec, `-w`, `-U10`, `--merge-base`, `-R`, or more than two revisions),
stop. Tell the user that guide mode loads only plain revisions, ranges and `--staged`/`--cached`,
and ask for a diff in one of these forms.

## 2. Find the Repository and the Guide Path

Use the Bash tool to run:
```bash
git rev-parse --show-toplevel
```

It prints the repository root, `<root>`. Run every later command from `<root>`. Skip this command
for a URL source; the recipe in step 3 chooses the checkout.

If `--guide-output` was given, it is the guide path. Otherwise, check if `.self-review.yaml`
exists in `<root>`. If it does, read its `output-file` (the review output path, default
`./review.xml`). Derive the guide path from the review output path: strip the last extension
(whatever it is) and append `.guide.xml`. For example, `review.xml` → `review.guide.xml`,
`out/my-review.xml` → `out/my-review.guide.xml`, and `review.out` → `review.guide.xml`. An
output filename with no extension gets `.guide.xml` appended verbatim.

## 3. Pin the Diff

The guide records the exact diff it describes. Do the part for your source, then read the diff
with the command that part gives. Read only that diff: it is the diff self-review shows.

If the diff is empty, report "No changes to guide." and stop.

### Committed: a range or two revisions

For `<a>..<b>`, `<a>...<b>` or `<a> <b>`, use the Bash tool to run:
```bash
git merge-base <a> <b>
git rev-parse --verify '<b>^{commit}'
```

- `base-sha` is the merge-base, also for a two-dot range `<a>..<b>`. Do not ask the user.
- `head-sha` is the commit that `<b>` names.
- Read the diff with `git diff <base-sha> <head-sha>`. When the merge-base is not the commit
  that `<a>` names, the guide shows only the changes on the `<b>` side. Say so in the summary.
- Read file content from `head-sha` (`git show <head-sha>:<path>`) or from `--content-ref`.
- `git-diff-args` is the range or revisions as the user typed them, for example `main..feature`.

### Uncommitted: the working tree or the index

From `<root>`, set the first line's variables, then run the block with the Bash tool:

<!-- guide-fingerprint -->
```sh
rev=HEAD flags= guide=review.guide.xml output=review.xml
base=$(git rev-parse --verify "$rev^{commit}") && echo "base-sha $base" && { git -c core.quotePath=true diff --no-color --no-ext-diff --no-textconv --binary --full-index --no-renames --diff-algorithm=myers -U3 --src-prefix=a/ --dst-prefix=b/ $flags "$base"; [ -n "$flags" ] || git ls-files --others --exclude-standard -z -- . ":(exclude,literal)$guide" ":(exclude,literal)$output" | while IFS= read -r -d '' p; do printf '%s %s\n' "$(git hash-object -- "$p")" "$p"; done; } | shasum -a 256 | cut -d' ' -f1 | sed 's/^/diff-fingerprint /'
```

- `rev` is the user's `<rev>`, or `HEAD` when they gave none.
- `flags` is `--staged` or `--cached` when the user gave it. Otherwise leave it empty.
- `guide` is the guide path and `output` is the review output path (`--review-output`, else the
  configured `output-file`), both relative to `<root>`. Quote a value that has spaces.
- The block prints two lines, `base-sha <sha>` and `diff-fingerprint <sha256>`. Copy both values
  into the guide exactly. If it prints no `base-sha` line, `rev` is not a commit: report the
  error and stop.

self-review loads the guide's diff with the base pinned: `git diff <base-sha>` for the working
tree, `git diff --staged <base-sha>` for the index. Read the diff with that same command. Note
that `git diff <base-sha>` compares the working tree with the commit, so it includes staged
changes too. Untracked files are part of the diff as well when self-review shows them (the
`show-untracked` setting, on by default): list them with
`git ls-files --others --exclude-standard`.

The fingerprint is a hash of that diff, so the reviewer must open the guide before the files
change. If they change, self-review still loads the guide and shows "Working tree changed since
the guide was written." Never edit files between running the block and finishing the guide.

`git-diff-args` is `--staged`, `--cached`, `<rev>`, `--staged <rev>`, or an empty string for
the plain working tree.

### URL source: materialize the PR/MR first

For a PR/MR URL, materialize the diff through the same clone-aware model the self-review app
uses, so steps 4–5 can read surrounding code from a real checkout instead of the bare diff:

1. **Head ref.** From the URL: `refs/pull/N/head` (GitHub) or `refs/merge-requests/N/head`
   (GitLab).
2. **Base branch.** Ask the forge CLI:
   `gh pr view N --repo <host>/<owner>/<repo> --json baseRefName,baseRefOid,headRefOid,url`
   (GitHub; read `baseRefName`) or
   `glab mr view N --repo <host>/<namespace>/<repo> --output json` (GitLab; read
   `target_branch`). If the CLI is unavailable, fall back to the remote default branch:
   `git ls-remote --symref https://<host>/<owner>/<repo>.git HEAD` (the `ref:` line names it).
3. **Materialize.** If the current directory is inside a clone whose remote matches the URL's
   host and owner/repo (check `git remote -v`), fetch into it — read-only for the working tree:
   `git fetch <remote> "+refs/heads/<base>:refs/self-review/base" "+<head-ref>:refs/self-review/head"`.
   The base ref is then `refs/self-review/base`. Otherwise create a temporary blobless clone
   (never `--depth`, which breaks merge-base computation):
   `git clone --filter=blob:none https://<host>/<owner>/<repo>.git <tmpdir>`, then
   `git -C <tmpdir> fetch origin "+<head-ref>:refs/self-review/head"`; the base ref is
   `origin/<base>`. Private repositories rely on git's own credentials (`gh auth setup-git` /
   `glab auth git-credential` wire the forge CLI login into git).
4. **Pin.** Inside the checkout, run:
   ```bash
   git -C <repo> rev-parse --verify '<base-ref>^{commit}'
   git -C <repo> rev-parse --verify 'refs/self-review/head^{commit}'
   ```
   They print `remote-base-sha` and `remote-head-sha`. Right after the fetch they are the
   `baseRefOid` and `headRefOid` that `gh pr view` reports (GitLab: `diff_refs.start_sha` and
   `sha` from `glab mr view`). If they differ, the PR/MR moved: fetch again.
5. **Diff.** Run the three-dot diff (from the merge base, as the forge presents the PR/MR and
   as self-review loads it) inside the checkout:
   `git -C <repo> diff <remote-base-sha>...<remote-head-sha>`.
6. **Read file content** as with `--content-ref <remote-head-sha>`, run inside the checkout
   (`git -C <repo> show <remote-head-sha>:<path>`). In a temporary clone the working tree is the
   default branch, not the PR head, and blobs fetch lazily on demand.

Write `remote-url` (the PR/MR URL; `url` from `gh pr view` or `web_url` from `glab mr view`),
`remote-forge` (`github` or `gitlab`), `remote-base-sha` and `remote-head-sha`. Write no
`git-diff-args`, `repository`, `base-sha`, `head-sha` or `diff-fingerprint`: the URL and the
remote SHAs identify the diff, and a checkout path is specific to this machine. Remove a
temporary clone when the whole run is finished. When invoked from `self-review-critique`, leave
it in place so the critique steps can reuse the same checkout, and let the outer run clean it up.

## 4. Understand the Change

You need enough context to say what role each file plays, not to judge its correctness:

- Read the diff hunks of every file. For most files this is sufficient.
- When a file's role is unclear from its hunks alone (e.g., a small edit whose purpose depends on
  its callers), use the Read tool on the relevant region of the file. When `--content-ref` was
  given, read it with `git show <ref>:<path>` instead; the working tree is not the reviewed
  snapshot.
- Binary files and generated/lockfile churn rarely need reading beyond their paths and stats.

Identify the center of gravity: which file(s) contain the change everything else exists for?
Which files are consequences (call-site updates, type fallout)? Which are verification (tests,
fixtures)? Which are mechanical (lockfiles, generated output, formatting)?

## 5. Group and Order

Build the reading path:

- **Aim for 2–5 chapters.** One group means you found no structure; more than five means the
  structure is noise.
- **Lead with the core.** The first group holds the files the reviewer must understand first —
  the "Core change" — with a rationale saying why they anchor everything else.
- **Mechanical churn goes late, labeled honestly.** Lockfiles, generated code, and formatting
  fallout belong in a later group whose rationale says what produced them (e.g., "Lockfile and
  generated types regenerated by the dependency bump") — an honest label, never a dismissal.
- **When unsure, promote.** A file you cannot confidently classify goes in an *earlier* group,
  not a later one. Bias toward attention: the cost of over-promoting a boring file is seconds;
  the cost of demoting a load-bearing one is a missed defect.
- **One-liners describe the slice's role in *this change***, not what the file is in general.
  "Adds the retry wrapper the other files call" — not "Utility module for HTTP retries".
- **Split a file across chapters only when it has distinct concerns.** If one file holds, say, a
  new function the core chapter explains and an unrelated call-site fix, give each a `<slice>`
  with a line range in its own chapter. Read the hunk headers to pick ranges; a range selects
  whole hunks, so it need not be exact. Leave a file whole when its hunks tell one story.
- **Notes are sparse.** Add one only where a short explanation saves the reviewer real effort;
  most slices need none. Add a `<check>` only for something the reviewer can confirm in the code
  in front of them.
- **Overview orients, then stops.** A few sentences: what the change does, where to start
  reading, how the groups relate. Include a ```` ```mermaid ```` diagram only when a picture
  genuinely orients — a dependency direction, a before/after flow — not as decoration. Do not
  restate every file.

## 6. Build the Guide XML

Read the XSD schema at `assets/self-review-guide-v2.xsd` (relative to this skill's directory) for
the complete structure and validation rules. The `<xs:documentation>` annotations describe all
element and attribute semantics.

Construct the XML using the Write tool at the guide path from step 2. Minimal example, for
`--staged`:

````xml
<?xml version="1.0" encoding="UTF-8"?>
<guide xmlns="urn:self-review-guide:v2" timestamp="2026-08-01T14:30:00.000Z"
  git-diff-args="--staged" repository="/home/dev/http-client"
  base-sha="4f2a9c1e8b7d6a5f4e3d2c1b0a9f8e7d6c5b4a39"
  diff-fingerprint="9b1d0c6e2f4a8d3b7e5c1a9f0d2b4e6c8a1f3d5b7e9c0a2d4f6b8e1c3a5d7f90">
  <overview>Adds retry-with-backoff to the HTTP client. Start with the wrapper in `src/retry.ts`; everything else adopts it.

```mermaid
graph LR
  client[src/client.ts] --> retry[src/retry.ts]
  jobs[src/jobs.ts] --> retry
```</overview>
  <group name="Core change">
    <rationale>The retry wrapper everything else calls; read this first.</rationale>
    <slice path="src/retry.ts">
      <description>Adds the retry wrapper the other files call.</description>
      <note line="14" side="new">
        <text>Delay doubles on each attempt up to the cap on the next line.</text>
        <check>Confirm the cap matches the default in the config.</check>
      </note>
    </slice>
    <slice path="src/client.ts" new-start="1" new-end="40">
      <description>Switches the request path onto the wrapper.</description>
    </slice>
  </group>
  <group name="Call sites">
    <rationale>Jobs and the client's error handling adopt the wrapper.</rationale>
    <slice path="src/client.ts" new-start="41" new-end="90">
      <description>Maps wrapper failures to the client's existing error type.</description>
    </slice>
    <slice path="src/jobs.ts">
      <description>Wraps the job runner's fetch in the retry wrapper.</description>
      <note line="22" side="old">
        <text>The previous code retried by re-queueing the whole job.</text>
      </note>
    </slice>
  </group>
  <group name="Tests">
    <rationale>Coverage for the new wrapper and the migrated call sites.</rationale>
    <slice path="src/retry.test.ts">
      <description>Unit tests for backoff timing and give-up behavior.</description>
    </slice>
  </group>
</guide>
````

**Additional notes not in the schema:**
- `timestamp`: Get current time with `node -e "console.log(new Date().toISOString())"`
- Root attributes by source (step 3). Write every one in the row, and no other diff identity
  attribute:

  | Source      | Attributes                                                              |
  | ----------- | ----------------------------------------------------------------------- |
  | Committed   | `git-diff-args`, `repository`, `base-sha`, `head-sha`                   |
  | Uncommitted | `git-diff-args`, `repository`, `base-sha`, `diff-fingerprint`           |
  | PR/MR       | `remote-url`, `remote-forge`, `remote-base-sha`, `remote-head-sha`      |

- `repository`: `<root>` from step 2. self-review looks there for the pinned commits when the
  directory it starts in does not hold them.
- SHAs are full 40-character (or 64-character) lowercase object names, exactly as git printed
  them. Never abbreviate them.
- Line numbers in `<slice>` ranges and `<note>` anchors come from the hunk headers
  (`@@ -old,len +new,len @@`) of the diff you read.
- `git-diff-args`: The label from step 3. `--guide-output`, `--review-output` and
  `--content-ref` are never written into it.
- XML-escape all text content: `&` → `&amp;`, `<` → `&lt;`, `>` → `&gt;`, `"` → `&quot;`,
  `'` → `&apos;`

## 7. Validate the XML

Use the Bash tool to run:
```bash
xmllint --noout --schema .agents/skills/self-review-guide/assets/self-review-guide-v2.xsd GUIDE_XML_PATH
```

Where `GUIDE_XML_PATH` is the output path from step 2.

- If validation **passes**: proceed to step 8.
- If validation **fails**: read the xmllint errors, fix the XML, and re-validate. self-review
  refuses to start with an invalid guide.
- If `xmllint` is **not installed**: warn the user and continue without validation.

## 8. Output Summary

After writing the file, print a summary:
- Number of files in the diff, and how many were claimed by slices vs. left to
  "Everything else"
- The chapter names in reading order
- Output file path

- For a committed range whose merge-base is not the commit `<a>` names, that the guide shows
  the changes since the merge-base

Then tell the user how to open it. The guide path is the only diff argument:
```
self-review GUIDE_XML_PATH
```

- A committed guide opens from any directory in a clone that holds both commits.
- An uncommitted guide opens from `<root>`. Add `-o "<review path>"` when `--review-output` was
  given. Open it before the files change.
- A PR/MR guide opens from any directory, in the desktop app only. `self-review-serve` refuses
  PR/MR guides.
- To resume an earlier review, add `--resume-from <review.xml>`.
