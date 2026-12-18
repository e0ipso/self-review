---
name: self-review-critique
description: Critique a git diff and generate review.xml with comments and suggestions for human validation in self-review
metadata:
  argument-hint: "[--review-output <file>] [--content-ref <ref>] [git-diff-args...]"
---

# Critique a Git Diff

Analyze a git diff, identify issues, and produce a `review.xml` file that can be loaded into
self-review via `--resume-from` for human validation. The first step generates the walkthrough
guide via the `self-review-guide` skill, so a critique run yields both artifacts.

## XML Reference

Non-obvious semantics (keep in sync with `../self-review-apply/assets/self-review-v3.xsd`):

- **Line number pairing:** A comment has exactly one pair, `new-line-start`/`new-line-end` (for
  added/context lines) OR `old-line-start`/`old-line-end` (for deleted lines). Never both. If
  neither pair is present, it's a file-level comment.
- **Review-level comments:** A `<comment>` directly under `<review>`, before every `<file>`, holds a
  concern about the change as a whole or about code the diff does not touch. It has no line
  attributes and no `<suggestion>`. Name an off-diff location in the body, for example
  `utils/retry.ts:40`. Everything else matches a file comment.
- **`viewed` attribute:** Set to `true` for all files (the AI "viewed" them all).
- **`path` on renames:** For renamed files (`change-type="renamed"`), `path` is the **new** path.
- **`change-type` values:** `added`, `modified`, `deleted`, `renamed`, `copied`. For copied
  files (`change-type="copied"`), `path` is the **new** path, like renames.
- **`original-code`:** Must be the exact text at the referenced lines, copied verbatim from the
  file content. The applying agent uses text matching to locate the replacement target.
- **`author`:** Set to your model name on every comment you generate (e.g., "Claude Sonnet 4.6").
- **`severity`:** How consequential the finding is **if it is real**: `critical` (data loss,
  security hole, or a crash on a path real usage reaches), `major` (wrong behaviour or a broken
  contract on a path real usage reaches), `minor` (real but bounded; behaviour is correct today),
  `info` (no defect at all: style, naming, a question, a note). Judge impact, not effort.
- **`confidence`:** How sure you are the finding is **real**, not how strongly you worded it:
  `high` (traceable from the diff itself, no assumption about unseen code needed), `medium`
  (rests on one assumption you did not verify, which you must state in the body), `low`
  (speculative: you imagined the failure rather than traced it, or you could not tell intent).
- **A `<comment>` may carry an ordered list of `<reply>` children.** The comment is the root of the
  thread; each reply is a later turn in the conversation about it.
- **Document order is conversation order.** There are no timestamps and no identifiers, the earlier
  reply is the earlier turn, and nothing else sorts them.
- **Replies are flat.** A reply is never nested inside another reply. A reply that answers an
  earlier reply says so in prose.
- **A reply carries `<body>`, an optional `author`, and optional `<attachment>` children.** It
  carries no category, no severity, no confidence and no `<suggestion>`, all four are properties of
  the finding, and the finding is the root comment.

## 1. Generate the Walkthrough Guide

Run the `self-review-guide` skill (`../self-review-guide/SKILL.md`) with the same diff arguments
you received, without this skill's optional inputs (see step 2). When `--review-output` was
given, pass it through, so the guide's fingerprint ignores the review file, and also pass
`--guide-output` with the review path's last extension replaced by `.guide.xml`
(`out/a.review.xml` → `out/a.review.guide.xml`). When `--content-ref` was given, pass it through
unchanged.

The guide skill analyzes the diff and writes the guide (`review.guide.xml` by default). The guide
pins the diff it describes, and self-review opens it when the guide path is the launch argument.
Then proceed to critique.
A critique run therefore produces both artifacts; the guide skill also runs standalone when a
walkthrough without pre-seeded comments is wanted. If the user explicitly asked to skip the
guide, continue without it — the guide is orientation, never a prerequisite.

## 2. Parse Arguments

Read `$ARGUMENTS` for git diff args. If empty, default to unstaged changes (plain `git diff`).
The arguments support the same format as self-review CLI: `--staged`, `HEAD~3`,
`main..feature-branch`, `-- path/to/file`, etc.

Extract these optional inputs before `--`. Accept `--name <value>` and `--name=<value>`.
Keep git option values with their options. Use the remaining arguments for the diff.

- `--review-output <file>` sets the review path.
- `--content-ref <ref>` names the snapshot for file reads, including `original-code` in step 7.

A GitHub PR / GitLab MR URL is also accepted, inherited through the guide-first step: the guide
skill's "URL source" recipe (`../self-review-guide/SKILL.md`, step 3) materializes the URL into
a local checkout. Reuse that same checkout here — run the diff (step 4) and read file context
(step 5) inside it, reading file content as with `--content-ref refs/self-review/head` — and
remove a temporary clone when the whole critique run is finished.

## 3. Load Configuration

Check if `.self-review.yaml` exists in the current directory. If it does, read it to extract:
- **`categories`**: Array of `{name, description, color}` objects, use only these category names
  in your comments
- **`output-file`**: Output path (default `./review.xml`)

If no config file exists, use these default categories:
- `question`, Clarification needed
- `bug`, Likely defect or incorrect behavior
- `security`, Security vulnerability or concern
- `style`, Code style, naming, or formatting issue
- `task`, Action item or follow-up task
- `nit`, Minor nitpick, low priority

When `--review-output` was given, it is the output path, whether or not the config file exists
or sets `output-file`.

## 4. Get the Diff

Use the Bash tool to run:
```bash
git diff $ARGUMENTS
```

When step 1 wrote a guide, critique the diff the guide pins instead, because the reviewer opens
that diff: `git diff <base-sha> <head-sha>` for a committed guide, so a two-dot range uses its
merge-base. Uncommitted guides pin the same diff as `$ARGUMENTS`.

If the diff output is empty, report "No changes to review." and stop.

Also capture the repository root for the XML header:
```bash
git rev-parse --show-toplevel
```

## 5. Read File Context

For each file in the diff:
- **Added/Modified files**: Use the Read tool to read the full current file content. This gives
  you context beyond just the changed lines to understand the surrounding code.
- **Deleted files**: Skip reading, the diff contains all the content you need.
- **Binary files**: Skip, note them but don't attempt to review.
- **Renamed files**: Read the file at its new path.

When `--content-ref` was given, every read above uses `git show <ref>:<path>` instead of the Read
tool, because the working tree is not the reviewed snapshot.

If there are many files (>15), prioritize reading files with the largest diffs first. For very
large files, read only the regions around the changed lines (with 50 lines of surrounding context).

## 6. Critique the Changes

Review each file's changes. Look for:
- **Bugs**: Logic errors, off-by-one errors, null/undefined access, race conditions
- **Security**: Injection vulnerabilities, exposed secrets, missing auth checks, unsafe operations
- **Error handling**: Missing try/catch, unhandled promise rejections, silent failures
- **Types**: Incorrect types, missing type narrowing, unsafe casts
- **Performance**: Unnecessary re-renders, N+1 queries, missing memoization
- **Style**: Unclear naming, inconsistent patterns, dead code

### The evidence bar

Every comment must name the concrete trigger, the line, value, call path, or condition that
makes the problem real in *this* code, on a path that is actually reachable. If the failure
needs a caller, config value, or type you never opened, open it. "This could theoretically fail
if X" where X appears nowhere you read is rejected, not emitted, and a file with no evidenced
problems gets no comments.

| If you find yourself thinking…                 | What it actually signals                       |
| ---------------------------------------------- | ---------------------------------------------- |
| "Defensive coding never hurts."                | No defect found; you invented the requirement. |
| "The caller might pass null."                  | You did not open the caller. Go open it.       |
| "This isn't wrong, but it would be better if…" | Preference, not a defect. `info` at most.      |
| "A future refactor would break this."          | That refactor is not in the diff. Drop it.     |
| "I should flag something in this file."        | Quota-filling. Clean files get no comments.    |
| "It's cheap for the human to dismiss."         | It is not; curator attention is scarce.        |

Evidenced but unconfirmed is a downgrade, not a deletion: keep it at `confidence="low"` under
`question` or `nit`, with the unverified assumption in the body. Unevidenced is a drop,
`confidence="low"` is not a parking spot for speculation.

**Guidelines:**
- Focus on substantive issues. Prioritize bugs and security over style nitpicks.
- Use `suggestion` blocks for every comment where you can propose a concrete fix. The human
  reviewer can then accept or reject each suggestion individually.
- Skip files that look correct, do not force comments on every file.
- Keep comment bodies concise and actionable (1-3 sentences).
- Lead the body with the evidence, the line, value, or path that triggers the problem, then the
  consequence.
- Use file-level comments (no line attributes) for architectural or design concerns that span
  the whole file.
- Use review-level comments for cross-cutting concerns that span several files, or that point at
  code outside the diff. Do not repeat the same concern on each file.

## Replying to an existing review

Before building the XML, check whether the target output file already exists. If it does — a
second critique round, or a document a human has answered — you are joining a conversation, not
starting one.

- **Do not re-raise a finding that is already in the document.** If a comment already covers the
  issue you found, append a `<reply>` to that comment. Emitting a fresh root comment for a finding
  already present is a duplicate, and duplicates are the failure mode this rule exists to prevent.
- Set `author` to your model name on **every** reply you write, exactly as you already do for
  comments. A reply with no `author` is read as the human's, so omitting it misattributes your
  words.
- A reply carries no `<suggestion>` and no `severity`/`confidence`/`<category>`. If you want to
  propose concrete code, put it in the reply body as a fenced code block.
- Review-level threads work the same way: reply to a review-level comment instead of raising it
  again.
- Replies go at the end of the comment's children, after any `<attachment>`, and in the order the
  conversation happened.
- **A human reply that refutes your finding is evidence your finding was wrong.** Read it as
  evidence, not as an obstacle. Conceding — "Confirmed, withdrawing" — is a valid and expected
  turn, and it is more useful than restating the original claim in different words.

**Exit criterion:** when run against a document that already contains comments, the output
contains no duplicate root comment for a finding already present, and every `<reply>` you added
carries an `author` attribute.

## 7. Build the Review XML

Read the XSD schema at `.agents/skills/self-review-apply/assets/self-review-v3.xsd` for the
complete XML structure and validation rules. The `<xs:documentation>` annotations in the schema
describe all element and attribute semantics.

Construct the XML using the Write tool. Here is a minimal example for reference:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<review xmlns="urn:self-review:v3" timestamp="2026-02-28T14:30:00.000Z" git-diff-args="--staged" repository="/absolute/path/to/repo">
  <comment author="Claude Sonnet 4.6" severity="minor" confidence="medium">
    <body>No caller of `average` handles the new early return. `utils/stats.ts:12` still assumes a non-empty list.</body>
    <category>bug</category>
  </comment>
  <file path="src/utils.ts" change-type="modified" viewed="true">
    <comment new-line-start="42" new-line-end="42" author="Claude Sonnet 4.6" severity="major" confidence="high">
      <body>Division by zero when input is empty.</body>
      <category>bug</category>
      <suggestion>
        <original-code>  const avg = sum / input.length;</original-code>
        <proposed-code>  if (input.length === 0) return 0;
  const avg = sum / input.length;</proposed-code>
      </suggestion>
    </comment>
  </file>
  <file path="src/other.ts" change-type="added" viewed="true" />
</review>
```

Here is an example of appending replies to an existing thread instead of raising a duplicate
finding. Both replies are shown so the shape of a concession is visible: the unauthored reply is
the human's, the authored one is the model conceding.

```xml
<review xmlns="urn:self-review:v3" timestamp="2026-02-28T14:30:00.000Z" git-diff-args="--staged" repository="/absolute/path/to/repo">
  <file path="src/parse.ts" change-type="modified" viewed="true">
    <comment new-line-start="42" new-line-end="44" author="Claude Opus 5" severity="major" confidence="medium">
      <body>`parseId` can return undefined here.</body>
      <category>bug</category>
      <reply>
        <body>The caller at line 40 guarantees non-null.</body>
      </reply>
      <reply author="Claude Opus 5">
        <body>Confirmed — withdrawing.</body>
      </reply>
    </comment>
  </file>
</review>
```

**Additional notes not in the schema:**
- `timestamp`: Get current time with `node -e "console.log(new Date().toISOString())"`
- `repository`: Get absolute path with `git rev-parse --show-toplevel`
- `git-diff-args`: The diff arguments only; `--review-output` and `--content-ref` are never
  written into it
- `viewed`: Always `"true"` for all files (the assistant "viewed" them all)
- `author`: Set to your model name on every comment you generate (e.g., "Claude Sonnet 4.6")
- `severity` and `confidence`: Set both on every comment you generate. They are what lets an
  unattended consumer decide whether to act on a finding, so a comment without them is treated
  as below every threshold and is never applied automatically.
- Calibrating `confidence` honestly is the point of the attribute. Reviewers of this kind
  systematically overstate certainty, wrapping false findings in confident rationales that
  introduce constraints nobody stated. Before writing `high`, check that the failure follows
  from code you actually read. If the argument needs a caller you did not open, a requirement
  you inferred, or a scenario you imagined, it is `medium` or `low`. Lowering confidence is not
  a weaker comment, it is the signal working.
- XML-escape all text content: `&` → `&amp;`, `<` → `&lt;`, `>` → `&gt;`, `"` → `&quot;`,
  `'` → `&apos;`

## 8. Validate the XML

Use the Bash tool to run:
```bash
xmllint --schema .agents/skills/self-review-apply/assets/self-review-v3.xsd REVIEW_XML_PATH --noout
```

Where `REVIEW_XML_PATH` is the output path from step 3.

- If validation **passes**: proceed to step 9.
- If validation **fails**: read the xmllint errors, fix the XML, and re-validate.
- If `xmllint` is **not installed**: warn the user and continue without validation.

## 9. Output Summary

After writing the file, print a summary:
- Number of files reviewed
- Number of comments generated (by category, and by severity)
- Output file path

Then remind the user how to load the review:
```
To review in self-review:
  self-review GUIDE_XML_PATH --resume-from REVIEW_XML_PATH
```

Add `-o REVIEW_XML_PATH` when `--review-output` was given. Without a guide, pass the same diff
arguments instead of the guide path.
