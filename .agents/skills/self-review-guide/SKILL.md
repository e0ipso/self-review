---
name: self-review-guide
description: Analyze a git diff and generate a walkthrough guide sidecar (review.guide.xml) that orders the files into named reading groups with rationales, one-liners, and an overview for self-review's guided mode
metadata:
  argument-hint: "[--guide-output <file>] [--content-ref <ref>] [git-diff-args... | pr-or-mr-url]"
---

# Generate a Review Walkthrough Guide

Analyze a git diff and produce a guide XML sidecar that self-review discovers next to its output
file. The guide reorganizes the diff from alphabetical order into named, ordered chapters with
rationales, gives each slice (a whole file or part of one) a one-line description of its role in
the change, anchors short notes and optional checks to lines, and provides a review-level overview
shown before the first chapter.

The guide asserts **reading order, never review verdicts**. It carries no severity, no confidence,
no findings, and no comments — that is `self-review-critique`'s job. This skill only answers one
question: *in what order, and with what orientation, should a human read this diff?*

## XML Reference

The guide namespace is `urn:self-review-guide:v2`. v1 guides are rejected; the app then shows the
flat view. Non-obvious semantics (keep in sync with `assets/self-review-guide-v2.xsd`):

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
- **Provenance attributes are optional.** `timestamp`, `git-diff-args`, and `repository` mirror
  the review schema's provenance; they help a consumer sanity-check freshness but never affect
  presentation.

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

Read `$ARGUMENTS` for git diff args. If empty, default to unstaged changes (plain `git diff`).
The arguments support the same format as self-review CLI: `--staged`, `HEAD~3`,
`main..feature-branch`, `-- path/to/file`, etc.

Extract these optional inputs before `--`. Accept `--name <value>` and `--name=<value>`.
Keep git option values with their options. Use the remaining arguments for the diff.

- `--guide-output <file>` sets the guide path.
- `--content-ref <ref>` names the snapshot for file reads.

If the argument is a GitHub PR URL (`https://<host>/<owner>/<repo>/pull/<N>`) or a GitLab MR
URL (`https://<host>/<namespace>/<repo>/-/merge_requests/<N>`, any host — self-hosted GitLab
included), this is a **URL source**: follow the "URL source" recipe in step 3 to materialize
the diff, then continue with the remaining steps unchanged.

## 2. Load Configuration

If `--guide-output` was given, it is the guide output path: use it and skip the rest of this
step.

Check if `.self-review.yaml` exists in the current directory. If it does, read it to extract:

- **`output-file`**: The review output path (default `./review.xml`)
- **`guide-file`**: Explicit guide output path, if set

Determine the guide output path:

1. If `guide-file` is set, use it.
2. Otherwise derive it from the review output path by stripping the last extension (whatever it
   is) and appending `.guide.xml`: `review.xml` → `review.guide.xml`, `out/my-review.xml` →
   `out/my-review.guide.xml`, `review.out` → `review.guide.xml`. An output filename with no
   extension gets `.guide.xml` appended verbatim.

This pairing is how self-review discovers the guide at launch — it looks for
`<output-basename>.guide.xml` next to its configured output path, with no CLI flag.

## 3. Get the Diff

Use the Bash tool to run:
```bash
git diff $ARGUMENTS
```

If the diff output is empty, report "No changes to guide." and stop.

### URL source: materialize the PR/MR first

For a PR/MR URL, materialize the diff through the same clone-aware model the self-review app
uses, so steps 4–5 can read surrounding code from a real checkout instead of the bare diff:

1. **Head ref.** From the URL: `refs/pull/N/head` (GitHub) or `refs/merge-requests/N/head`
   (GitLab).
2. **Base branch.** Ask the forge CLI:
   `gh pr view N --repo <host>/<owner>/<repo> --json baseRefName -q .baseRefName` (GitHub) or
   `glab mr view N --repo <host>/<namespace>/<repo> --output json` and read `target_branch`
   (GitLab). If the CLI is unavailable, fall back to the remote default branch:
   `git ls-remote --symref https://<host>/<owner>/<repo>.git HEAD` (the `ref:` line names it).
3. **Materialize.** If the current directory is inside a clone whose remote matches the URL's
   host and owner/repo (check `git remote -v`), fetch into it — read-only for the working tree:
   `git fetch <remote> "+refs/heads/<base>:refs/self-review/base" "+<head-ref>:refs/self-review/head"`.
   Otherwise create a temporary blobless clone (never `--depth`, which breaks merge-base
   computation): `git clone --filter=blob:none https://<host>/<owner>/<repo>.git <tmpdir>`,
   then `git -C <tmpdir> fetch origin "+<head-ref>:refs/self-review/head"`; the base is
   `origin/<base>`. Private repositories rely on git's own credentials (`gh auth setup-git` /
   `glab auth git-credential` wire the forge CLI login into git).
4. **Diff.** Run the three-dot diff (from the merge base, matching how the forge presents the
   PR/MR) inside the checkout: `git -C <repo> diff <base-ref>...refs/self-review/head`.
5. **Read file content** as with `--content-ref refs/self-review/head`, run inside the checkout
   (`git -C <repo> show refs/self-review/head:<path>`) — in a temporary clone the working tree
   is the default branch, not the PR head, and blobs fetch lazily on demand.

Set `git-diff-args` to the `<base-ref>...refs/self-review/head` range you diffed, and leave the
optional `repository` attribute unset. The checkout is often a temporary clone under the OS
temp directory, and even a reused local clone's path is specific to this machine; recording it
would mislead anyone opening the guide from a different checkout. Remove a temporary clone
when the whole run is finished — when invoked from `self-review-critique`, leave it in place so
the critique steps can reuse the same checkout, and let the outer run clean it up.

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

Construct the XML using the Write tool at the output path from step 2. Minimal example:

````xml
<?xml version="1.0" encoding="UTF-8"?>
<guide xmlns="urn:self-review-guide:v2" timestamp="2026-08-01T14:30:00.000Z" git-diff-args="--staged">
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
- `repository`: Optional; normally omit it. It records an absolute checkout path, which is
  stale or misleading once the guide moves to a different checkout (a teammate's clone, the
  host machine, CI). Set it only when the guide stays in this exact checkout. Get the value
  with `git rev-parse --show-toplevel`.
- Line numbers in `<slice>` ranges and `<note>` anchors come from the hunk headers
  (`@@ -old,len +new,len @@`) of the diff you read.
- `git-diff-args`: The same arguments from step 1 (empty string if none). It records the diff
  arguments only; `--guide-output` and `--content-ref` are never written into it.
- XML-escape all text content: `&` → `&amp;`, `<` → `&lt;`, `>` → `&gt;`, `"` → `&quot;`,
  `'` → `&apos;`

## 7. Validate the XML

Use the Bash tool to run:
```bash
xmllint --noout --schema .agents/skills/self-review-guide/assets/self-review-guide-v2.xsd GUIDE_XML_PATH
```

Where `GUIDE_XML_PATH` is the output path from step 2.

- If validation **passes**: proceed to step 8.
- If validation **fails**: read the xmllint errors, fix the XML, and re-validate. An invalid
  guide is silently ignored by self-review (it degrades to the flat view with only a stderr
  warning), so an unvalidated guide risks being a no-op.
- If `xmllint` is **not installed**: warn the user and continue without validation.

## 8. Output Summary

After writing the file, print a summary:
- Number of files in the diff, and how many were claimed by slices vs. left to
  "Everything else"
- The chapter names in reading order
- Output file path

Then remind the user how the guide is picked up:
```
self-review discovers the guide automatically:
  self-review <same-diff-args>
(the guide is loaded when GUIDE_XML_PATH sits next to the review output path)
```
