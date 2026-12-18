import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { adoptResumeDocument, loadResumeDocument } from './startup';
import { createReviewSession, getResumeLoad } from './review-session';
import { readResumeReply } from './resume-worker';

let directory: string | undefined;
afterEach(() => {
  if (directory) rmSync(directory, { recursive: true, force: true });
});

it('adopts parsed feedback with the same provenance and diagnostics as the synchronous API', () => {
  directory = mkdtempSync(join(tmpdir(), 'resume-adoption-'));
  const path = join(directory, 'prior.xml');
  writeFileSync(
    path,
    `<review><file path="x.ts" viewed="true">
    <comment new-line-start="0"><body>keep &amp;lt; text</body>
      <attachment path=".self-review-assets/root.png" media-type="image/png"/>
      <reply><body>reply</body><attachment path=".self-review-assets/reply.png" media-type="image/png"/></reply>
    </comment>
    <comment><body>unsafe attachment</body><attachment path="../unsafe.png" media-type="image/png"/></comment>
  </file></review>`
  );
  const sync = createReviewSession();
  const parsed = loadResumeDocument(sync, path);
  const adopted = createReviewSession();
  expect(adoptResumeDocument(adopted, parsed, path)).toBe(parsed);
  expect(adopted.resumeComments).toBe(parsed.comments);
  expect(adopted.resumeViewedFiles).toEqual(['x.ts']);
  expect(adopted.resumeImportDiagnostics).toEqual(sync.resumeImportDiagnostics);
  expect(adopted.resumeImportDiagnostics.length).toBeGreaterThan(1);
  expect(adopted.attachmentOrigins).toEqual(sync.attachmentOrigins);
  expect([...adopted.attachmentOrigins.keys()]).toEqual([
    '.self-review-assets/root.png',
    '.self-review-assets/reply.png',
  ]);
});

it('resumes review-level comments, replies and attachments into the flat payload', () => {
  directory = mkdtempSync(join(tmpdir(), 'resume-adoption-'));
  const path = join(directory, 'prior.xml');
  writeFileSync(
    path,
    `<review xmlns="urn:self-review:v3" timestamp="t" source-path="/src">
  <comment severity="major"><body>Overall</body><category>note</category>
    <attachment path=".self-review-assets/overall.png" media-type="image/png"/>
    <reply><body>Agreed</body><attachment path=".self-review-assets/reply.png" media-type="image/png"/></reply>
  </comment>
  <file path="x.ts" change-type="modified" viewed="false">
    <comment><body>Inline</body><category>note</category></comment>
  </file>
</review>`
  );
  const session = createReviewSession();
  const parsed = loadResumeDocument(session, path);

  const payload = getResumeLoad(session);
  expect(payload?.comments.map(comment => [comment.filePath, comment.body])).toEqual([
    ['', 'Overall'],
    ['x.ts', 'Inline'],
  ]);
  expect(payload?.comments[0]).toMatchObject({
    lineRange: null,
    suggestion: null,
    severity: 'major',
    attachments: [{ fileName: '.self-review-assets/overall.png' }],
    replies: [{ body: 'Agreed', attachments: [{ fileName: '.self-review-assets/reply.png' }] }],
  });
  expect(session.resumeImportDiagnostics).toEqual([]);
  expect([...session.attachmentOrigins.keys()]).toEqual([
    '.self-review-assets/overall.png',
    '.self-review-assets/reply.png',
  ]);

  // A worker reply arrives structured-cloned; adoption must give the same result.
  const reply = structuredClone({ id: 'r', kind: 'parsed', parsed });
  const adopted = createReviewSession();
  adoptResumeDocument(
    adopted,
    readResumeReply(reply, 'r', () => new Error()),
    path
  );
  expect(adopted.resumeComments).toEqual(session.resumeComments);
  expect(adopted.attachmentOrigins).toEqual(session.attachmentOrigins);
});
