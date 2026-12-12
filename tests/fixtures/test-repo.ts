import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'fs';
import { execFileSync } from 'child_process';
import { dirname, join } from 'path';
import { tmpdir } from 'os';
import type { DiffFile } from '../../packages/types/src';
import { codeReviewFiles } from './code-review';

/**
 * Creates a temporary git repository with deterministic unstaged changes
 * matching the Background sections in the Gherkin feature files.
 *
 * The repo has one commit with baseline files, then unstaged working tree
 * changes that produce a known diff visible via bare `git diff`.
 *
 * Returns the path to the repo. Caller is responsible for cleanup.
 */
// Unchanged lines below the edit in src/auth/login.ts, so the reviewed hunk
// leaves context hidden for the expand-context scenarios to reveal.
const LOGIN_UNCHANGED_TAIL = [
  '',
  'export function logout(sessionToken: string): void {',
  ...Array.from({ length: 12 }, (_, i) => `  // session teardown step ${i + 1}`),
  '}',
];

export function createTestRepo(): string {
  const repoDir = mkdtempSync(join(tmpdir(), 'self-review-test-'));

  const git = (...args: string[]) => execFileSync('git', args, { cwd: repoDir, stdio: 'pipe' });
  git('init');
  git('config', 'user.email', 'test@test.com');
  git('config', 'user.name', 'Test');

  function writeVersion(file: DiffFile, side: 'old' | 'new') {
    const path = side === 'old' ? file.oldPath : file.newPath;
    const lineNumber = side === 'old' ? 'oldLineNumber' : 'newLineNumber';
    const lines = file.hunks[0].lines
      .filter(line => line[lineNumber] !== null)
      .map(line => line.content);
    if (path === 'src/auth/login.ts') {
      // The web fixture treats the moved lines as context so it can test both gutters.
      if (side === 'new') {
        const start = lines.indexOf('  try {') + 1;
        const end = lines.indexOf('  } catch (err) {');
        for (let i = start; i < end; i++) lines[i] = `  ${lines[i]}`;
      }
      lines.push(...LOGIN_UNCHANGED_TAIL);
    }
    const target = join(repoDir, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, lines.join('\n'));
  }

  for (const file of codeReviewFiles) {
    if (file.changeType !== 'added') writeVersion(file, 'old');
  }
  git('add', '-A');
  git('commit', '-m', 'Initial commit');

  for (const file of codeReviewFiles) {
    if (file.changeType === 'deleted') rmSync(join(repoDir, file.oldPath));
    else writeVersion(file, 'new');
  }

  return repoDir;
}

/**
 * Creates a minimal prior review XML file for --resume-from testing.
 */
export function createPriorReviewXml(
  repoDir: string,
  comments: Array<{
    filePath: string;
    newLineStart?: number;
    newLineEnd?: number;
    oldLineStart?: number;
    oldLineEnd?: number;
    body: string;
    category?: string;
    author?: string;
    severity?: string;
    confidence?: string;
    /**
     * Ordered conversation turns under this comment. Document order is
     * conversation order — there are no timestamps and no ids — so the
     * generator emits these exactly as given.
     */
    replies?: Array<{ body: string; author?: string }>;
  }>,
  /** Viewed state per file. Files carrying comments default to not viewed. */
  fileStates: Array<{ path: string; viewed: boolean }> = []
): string {
  const commentXml = (c: (typeof comments)[0]) => {
    const lineAttrs = [
      c.oldLineStart != null ? `old-line-start="${c.oldLineStart}"` : '',
      c.oldLineEnd != null ? `old-line-end="${c.oldLineEnd}"` : '',
      c.newLineStart != null ? `new-line-start="${c.newLineStart}"` : '',
      c.newLineEnd != null ? `new-line-end="${c.newLineEnd}"` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const signalAttrs = [
      c.author ? `author="${escapeXml(c.author)}"` : '',
      c.severity ? `severity="${c.severity}"` : '',
      c.confidence ? `confidence="${c.confidence}"` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const allAttrs = [lineAttrs, signalAttrs].filter(Boolean).join(' ');
    const attrs = allAttrs ? ` ${allAttrs}` : '';
    const categoryEl = c.category ? `\n      <category>${c.category}</category>` : '';

    // `<reply>` follows `<category>` because CommentType is an xs:sequence of
    // body, category, suggestion, attachment, reply.
    const replyEls = (c.replies ?? []).map(replyXml).join('');

    return `    <comment${attrs}>\n      <body>${escapeXml(c.body)}</body>${categoryEl}${replyEls}\n    </comment>`;
  };

  // Group comments by file
  const byFile = new Map<string, typeof comments>();
  for (const c of comments) {
    const arr = byFile.get(c.filePath) ?? [];
    arr.push(c);
    byFile.set(c.filePath, arr);
  }
  // A file can be marked done without carrying any comment.
  for (const { path } of fileStates) {
    if (!byFile.has(path)) byFile.set(path, []);
  }
  const viewedByPath = new Map(fileStates.map(f => [f.path, f.viewed]));

  const fileElements = Array.from(byFile.entries())
    .map(([path, fileComments]) => {
      const viewed = viewedByPath.get(path) ?? false;
      const openTag = `  <file path="${path}" change-type="modified" viewed="${viewed}"`;
      if (fileComments.length === 0) return `${openTag} />`;
      return `${openTag}>\n${fileComments.map(commentXml).join('\n')}\n  </file>`;
    })
    .join('\n');

  // The root element stays on `urn:self-review:v2` on purpose. These fixtures
  // exist to prove the app still reads documents written before v3, and the
  // resume scenarios assert that such a document is re-saved as v3. Do not
  // bump this namespace.
  //
  // Note a fixture carrying <reply> children declares v2 while <reply> was
  // only added in v3, so it does not validate against the frozen v2 schema.
  // That is deliberate and harmless: nothing validates the fixture, and the
  // parser matches elements by local name regardless of namespace.
  return `<?xml version="1.0" encoding="UTF-8"?>
<review
  xmlns="urn:self-review:v2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="urn:self-review:v2 self-review-v2.xsd"
  timestamp="2026-02-10T12:00:00Z"
  git-diff-args=""
  repository="${repoDir}"
>
${fileElements}
</review>`;
}

/**
 * One `<reply>` child of a prior-review `<comment>`. An absent author means the
 * turn is the human reviewer's, which the UI renders as "You".
 */
function replyXml(reply: { body: string; author?: string }): string {
  const authorAttr = reply.author ? ` author="${escapeXml(reply.author)}"` : '';
  return `\n      <reply${authorAttr}>\n        <body>${escapeXml(reply.body)}</body>\n      </reply>`;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
