import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { containPathAsync } from './contained-path';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  containPath,
  parseExpandContextBody,
  parseReviewStateBody,
  MAX_CONTEXT_LINES,
} from './validate';

// A real directory layout so containment is checked against real paths, not
// string arithmetic:
//
//   <tmp>/
//     outside/secret.txt
//     repo-evil/            <- shares a prefix with the root
//     repo/
//       src/index.ts
//       link-out  -> ../outside      (symlink escaping the root)
//       link-in   -> src             (symlink staying inside the root)
//     repo-alias  -> repo            (symlink TO the root)
let tmp: string;
let root: string;

beforeAll(() => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'serve-validate-')));
  root = path.join(tmp, 'repo');
  fs.mkdirSync(path.join(root, 'src'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'index.ts'), 'export {};\n');
  fs.mkdirSync(path.join(tmp, 'outside'));
  fs.writeFileSync(path.join(tmp, 'outside', 'secret.txt'), 'secret\n');
  fs.mkdirSync(path.join(tmp, 'repo-evil'));
  fs.symlinkSync(path.join(tmp, 'outside'), path.join(root, 'link-out'));
  fs.symlinkSync(path.join(root, 'src'), path.join(root, 'link-in'));
  fs.symlinkSync(root, path.join(tmp, 'repo-alias'));
});

afterAll(() => {
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe('containPath', () => {
  it('accepts the root itself', () => {
    expect(containPath(root, '.')).toBe(root);
    expect(containPath(root, root)).toBe(root);
  });

  it('accepts a path strictly beneath the root', () => {
    expect(containPath(root, 'src/index.ts')).toBe(path.join(root, 'src', 'index.ts'));
  });

  it('rejects ../ traversal out of the root', () => {
    expect(containPath(root, '../outside/secret.txt')).toBeNull();
    expect(containPath(root, 'src/../../outside/secret.txt')).toBeNull();
  });

  it('treats a whole-path-encoded %2E%2E%2F as a literal filename, never decoding it', () => {
    // searchParams.get() already decoded once. If this string reaches us, it
    // is the filename `%2E%2E%2F`, not a traversal: a second decode would turn
    // an encoded sequence inside a legitimate filename into a real escape.
    expect(containPath(root, '%2E%2E%2F')).toBe(path.join(root, '%2E%2E%2F'));
    expect(containPath(root, '%2E%2E%2Foutside%2Fsecret.txt')).toBe(
      path.join(root, '%2E%2E%2Foutside%2Fsecret.txt')
    );
  });

  it('treats a double-encoded %252E%252E%252F as a literal filename', () => {
    expect(containPath(root, '%252E%252E%252F')).toBe(path.join(root, '%252E%252E%252F'));
  });

  it('rejects an absolute path outside the root', () => {
    expect(containPath(root, path.join(tmp, 'outside', 'secret.txt'))).toBeNull();
    expect(containPath(root, '/etc/passwd')).toBeNull();
  });

  it('rejects a symlink inside the root that points outside it', () => {
    expect(containPath(root, 'link-out')).toBeNull();
    expect(containPath(root, 'link-out/secret.txt')).toBeNull();
  });

  it('accepts a symlink inside the root that stays inside it, returning the real path', () => {
    expect(containPath(root, 'link-in/index.ts')).toBe(path.join(root, 'src', 'index.ts'));
  });

  it('accepts a path beneath the root that does not exist yet (deleted or renamed file)', () => {
    expect(containPath(root, 'src/gone.ts')).toBe(path.join(root, 'src', 'gone.ts'));
    expect(containPath(root, 'link-in/gone.ts')).toBe(path.join(root, 'src', 'gone.ts'));
  });

  it('rejects a missing path whose existing ancestor is a symlink out of the root', () => {
    expect(containPath(root, 'link-out/missing.txt')).toBeNull();
  });

  it('does not fall into the prefix trap: /repo-evil is not under /repo', () => {
    expect(containPath(root, '../repo-evil')).toBeNull();
    expect(containPath(root, path.join(tmp, 'repo-evil', 'x.txt'))).toBeNull();
  });

  it('resolves a root that is itself a symlink and returns real paths', () => {
    const alias = path.join(tmp, 'repo-alias');
    expect(containPath(alias, '.')).toBe(root);
    expect(containPath(alias, 'src/index.ts')).toBe(path.join(root, 'src', 'index.ts'));
  });

  it('returns null when the root does not exist', () => {
    expect(containPath(path.join(tmp, 'no-such-root'), 'x')).toBeNull();
  });
});

it('keeps async physical containment aligned with the original sync API', async () => {
  for (const [base, candidate] of [
    [root, '.'],
    [root, root],
    [root, 'src/index.ts'],
    [root, '../outside/secret.txt'],
    [root, 'src/../../outside/secret.txt'],
    [root, '%2E%2E%2F'],
    [root, '%252E%252E%252F'],
    [root, 'link-out'],
    [root, 'link-out/secret.txt'],
    [root, 'link-in/index.ts'],
    [root, 'src/gone.ts'],
    [root, 'link-in/gone.ts'],
    [root, 'link-out/missing.txt'],
    [root, '../repo-evil'],
    [root, path.join(tmp, 'repo-evil', 'x.txt')],
    [path.join(tmp, 'repo-alias'), 'src/index.ts'],
    [path.join(tmp, 'no-such-root'), 'x'],
  ]) {
    expect(await containPathAsync(base, candidate)).toBe(containPath(base, candidate));
  }
});

describe('parseExpandContextBody', () => {
  it('accepts a well-formed body and returns a typed request', () => {
    expect(parseExpandContextBody({ filePath: 'src/index.ts', contextLines: 20 })).toEqual({
      ok: true,
      value: { filePath: 'src/index.ts', contextLines: 20 },
    });
  });

  it('accepts the bounds themselves: 0 and MAX_CONTEXT_LINES', () => {
    expect(parseExpandContextBody({ filePath: 'a', contextLines: 0 }).ok).toBe(true);
    expect(parseExpandContextBody({ filePath: 'a', contextLines: MAX_CONTEXT_LINES }).ok).toBe(
      true
    );
  });

  it('admits the value the shipped React client sends for "expand whole file"', () => {
    // useExpandContext.ts sends MAX_CONTEXT = 99999 to expand an entire file.
    expect(MAX_CONTEXT_LINES).toBeGreaterThanOrEqual(99999);
  });

  it('rejects contextLines one past the upper bound', () => {
    const result = parseExpandContextBody({ filePath: 'a', contextLines: MAX_CONTEXT_LINES + 1 });
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty('error', expect.stringContaining('contextLines'));
  });

  it('rejects a negative contextLines', () => {
    expect(parseExpandContextBody({ filePath: 'a', contextLines: -1 }).ok).toBe(false);
  });

  it('rejects a non-integer contextLines', () => {
    expect(parseExpandContextBody({ filePath: 'a', contextLines: 1.5 }).ok).toBe(false);
    expect(parseExpandContextBody({ filePath: 'a', contextLines: '20' }).ok).toBe(false);
    expect(parseExpandContextBody({ filePath: 'a', contextLines: NaN }).ok).toBe(false);
    expect(parseExpandContextBody({ filePath: 'a', contextLines: Infinity }).ok).toBe(false);
  });

  it('rejects a non-string filePath', () => {
    expect(parseExpandContextBody({ filePath: 42, contextLines: 3 }).ok).toBe(false);
    expect(parseExpandContextBody({ filePath: ['a'], contextLines: 3 }).ok).toBe(false);
    expect(parseExpandContextBody({ filePath: null, contextLines: 3 }).ok).toBe(false);
  });

  it('rejects a missing field', () => {
    const noFile = parseExpandContextBody({ contextLines: 3 });
    expect(noFile.ok).toBe(false);
    expect(noFile).toHaveProperty('error', expect.stringContaining('filePath'));
    const noLines = parseExpandContextBody({ filePath: 'a' });
    expect(noLines.ok).toBe(false);
    expect(noLines).toHaveProperty('error', expect.stringContaining('contextLines'));
  });

  it('rejects an unknown extra field rather than ignoring it', () => {
    const result = parseExpandContextBody({ filePath: 'a', contextLines: 3, cwd: '/' });
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty('error', expect.stringContaining('cwd'));
  });

  it('rejects bodies that are not plain objects', () => {
    expect(parseExpandContextBody(null).ok).toBe(false);
    expect(parseExpandContextBody(undefined).ok).toBe(false);
    expect(parseExpandContextBody('{}').ok).toBe(false);
    expect(parseExpandContextBody(['a', 3]).ok).toBe(false);
  });
});

describe('parseReviewStateBody', () => {
  const valid = {
    timestamp: '2026-09-09T00:00:00.000Z',
    source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
    files: [],
  };

  it('accepts exactly what the review panel submits: timestamp, source and files', () => {
    const result = parseReviewStateBody(valid);
    expect(result).toEqual({ ok: true, value: valid });
  });

  it('rejects a body whose files is not an array', () => {
    const result = parseReviewStateBody({ ...valid, files: {} });
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty('error', expect.stringContaining('files'));
  });

  it('rejects a body whose timestamp is not a string', () => {
    expect(parseReviewStateBody({ ...valid, timestamp: 1 }).ok).toBe(false);
  });

  it('rejects a body whose source is not an object', () => {
    expect(parseReviewStateBody({ ...valid, source: 'git' }).ok).toBe(false);
    expect(parseReviewStateBody({ ...valid, source: null }).ok).toBe(false);
  });

  it('rejects a missing field', () => {
    const { files: _files, ...noFiles } = valid;
    expect(parseReviewStateBody(noFiles).ok).toBe(false);
  });

  it('rejects an unknown extra field rather than forwarding it', () => {
    // Remote provenance is injected server-side, never accepted from the
    // client — the same split the desktop keeps between renderer and main.
    const result = parseReviewStateBody({ ...valid, remoteUrl: 'https://x/pull/1' });
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty('error', expect.stringContaining('remoteUrl'));
  });

  it('rejects bodies that are not plain objects', () => {
    expect(parseReviewStateBody(null).ok).toBe(false);
    expect(parseReviewStateBody('{}').ok).toBe(false);
    expect(parseReviewStateBody([valid]).ok).toBe(false);
  });
});

describe('nested review validation', () => {
  const comment = {
    id: 'c1',
    filePath: 'a.ts',
    body: 'body',
    category: 'task',
    lineRange: { side: 'new', start: 1, end: 2 },
    suggestion: null,
    author: 'reviewer',
    severity: 'major',
    confidence: 'high',
    remoteId: 'thread',
    replies: [{ id: 'r1', body: 'reply', author: 'author', remoteId: 'note' }],
    extension: { retained: true },
  };
  function body(changes: Record<string, unknown> = {}) {
    return {
      timestamp: '2026-01-01T00:00:00.000Z',
      source: { type: 'git', gitDiffArgs: '', repository: '/repo' },
      files: [
        {
          path: 'a.ts',
          changeType: 'added',
          viewed: false,
          comments: [{ ...comment, ...changes }],
        },
      ],
    };
  }

  it.each([
    { lineRange: { side: 'sideways', start: 1, end: 2 } },
    { lineRange: { side: 'new', start: 2, end: 1 } },
    { lineRange: { side: 'new', start: 0, end: 1 } },
    { lineRange: { side: 'new', start: 1.5, end: 2 } },
    { body: null },
    { author: 123 },
    { severity: 'urgent' },
    { confidence: false },
    { replies: [null] },
    { replies: [{ id: 'r1', body: 123 }] },
    { attachments: [null] },
    { suggestion: { originalCode: 'a', proposedCode: null } },
  ])('rejects malformed comment data without throwing: %j', changes => {
    expect(parseReviewStateBody(body(changes))).toMatchObject({
      ok: false,
      error: expect.stringContaining('Invalid review state:'),
    });
  });

  it('preserves optional metadata, replies, and nested extension fields', () => {
    expect(parseReviewStateBody(body())).toEqual({ ok: true, value: body() });
  });

  it('accepts historical omitted nullable fields and normalizes them', () => {
    const result = parseReviewStateBody(body({ lineRange: undefined, suggestion: undefined }));
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(result.value.files[0].comments[0]).toMatchObject({
        lineRange: null,
        suggestion: null,
      });
  });
});

describe('parseReviewStateBody review-level comments', () => {
  const BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const BASE64 = Buffer.from(BYTES).toString('base64');
  const overall = {
    id: 'c1',
    filePath: '',
    lineRange: null,
    body: 'Retry logic in utils/retry.ts:40 needs a cap',
    category: 'design',
    suggestion: null,
    severity: 'major',
    attachments: [{ id: 'a1', fileName: 'shot.png', mediaType: 'image/png', dataBase64: BASE64 }],
    replies: [
      {
        id: 'r1',
        body: 'and this',
        attachments: [
          { id: 'a2', fileName: 'reply.png', mediaType: 'image/png', dataBase64: BASE64 },
        ],
      },
    ],
  };

  function body(reviewLevelComments: unknown) {
    return {
      timestamp: '2026-09-09T00:00:00.000Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [],
      reviewLevelComments,
    };
  }

  it('accepts the list and decodes comment and reply attachments like file comments', () => {
    const result = parseReviewStateBody(body([overall]));
    if (!result.ok) throw new Error(`expected ok, got: ${result.error}`);

    const [comment] = result.value.reviewLevelComments!;
    expect(comment).toMatchObject({ id: 'c1', filePath: '', severity: 'major' });
    expect(new Uint8Array(comment.attachments![0].data!)).toEqual(BYTES);
    expect(new Uint8Array(comment.replies![0].attachments![0].data!)).toEqual(BYTES);
    expect(comment.attachments![0]).not.toHaveProperty('dataBase64');
  });

  it.each([
    ['a line range', { lineRange: { side: 'new', start: 1, end: 1 } }, 'lineRange'],
    ['a suggestion', { suggestion: { originalCode: 'a', proposedCode: 'b' } }, 'suggestion'],
    ['a file path', { filePath: 'src/index.ts' }, 'filePath'],
  ])('rejects a review-level comment with %s', (_name, changes, key) => {
    expect(parseReviewStateBody(body([{ ...overall, ...changes }]))).toEqual({
      ok: false,
      error: expect.stringContaining(`review.reviewLevelComments[0].${key}`),
    });
  });

  it.each([
    ['a list that is not an array', {}, 'reviewLevelComments must be an array'],
    ['a null list', null, 'reviewLevelComments must be an array'],
    [
      'a serialized ArrayBuffer',
      [
        {
          ...overall,
          attachments: [{ id: 'a1', fileName: 'x.png', mediaType: 'image/png', data: {} }],
        },
      ],
      'dataBase64',
    ],
    ['an id that would name a path', [{ ...overall, id: '../x' }], 'comment id'],
  ])('rejects %s at the transport boundary', (_name, list, message) => {
    expect(parseReviewStateBody(body(list))).toEqual({
      ok: false,
      error: expect.stringContaining(message),
    });
  });
});

describe('parseReviewStateBody attachment blobs', () => {
  // A PNG signature: eight bytes that are unmistakably not zeros.
  const BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const BASE64 = Buffer.from(BYTES).toString('base64');

  function bodyWith(attachment: unknown, replyAttachment?: unknown) {
    return {
      timestamp: '2026-09-09T00:00:00.000Z',
      source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
      files: [
        {
          path: 'src/index.ts',
          changeType: 'modified',
          viewed: false,
          comments: [
            {
              id: 'c1',
              filePath: 'src/index.ts',
              lineRange: null,
              body: 'see this',
              category: 'bug',
              suggestion: null,
              attachments: [attachment],
              ...(replyAttachment
                ? { replies: [{ id: 'r1', body: 'and this', attachments: [replyAttachment] }] }
                : {}),
            },
          ],
        },
      ],
    };
  }

  function attachmentsOf(result: ReturnType<typeof parseReviewStateBody>) {
    if (!result.ok) throw new Error(`expected ok, got: ${result.error}`);
    return result.value.files[0].comments[0];
  }

  it('decodes dataBase64 into the ArrayBuffer the serializer writes to disk', () => {
    const comment = attachmentsOf(
      parseReviewStateBody(
        bodyWith({ id: 'a1', fileName: 'shot.png', mediaType: 'image/png', dataBase64: BASE64 })
      )
    );
    const attachment = comment.attachments![0];
    expect(attachment.data).toBeInstanceOf(ArrayBuffer);
    expect(new Uint8Array(attachment.data!)).toEqual(BYTES);
    // The wire field never survives into the state core is handed.
    expect(attachment).not.toHaveProperty('dataBase64');
    expect(attachment.fileName).toBe('shot.png');
  });

  it('decodes a reply attachment as well as a comment attachment', () => {
    const comment = attachmentsOf(
      parseReviewStateBody(
        bodyWith(
          { id: 'a1', fileName: 'shot.png', mediaType: 'image/png', dataBase64: BASE64 },
          { id: 'a2', fileName: 'reply.png', mediaType: 'image/png', dataBase64: BASE64 }
        )
      )
    );
    expect(new Uint8Array(comment.replies![0].attachments![0].data!)).toEqual(BYTES);
  });

  it('hands over only the attachment bytes, not the Buffer pool behind them', () => {
    // `Buffer.from(x, 'base64')` for a small payload is a view into a shared
    // 8 KB pool. Passing `.buffer` straight through would write the pool —
    // the file on disk would be kilobytes of unrelated memory.
    const comment = attachmentsOf(
      parseReviewStateBody(
        bodyWith({ id: 'a1', fileName: 'shot.png', mediaType: 'image/png', dataBase64: BASE64 })
      )
    );
    expect(comment.attachments![0].data!.byteLength).toBe(BYTES.length);
  });

  it('rejects an attachment carrying data instead of dataBase64', () => {
    // `JSON.stringify(arrayBuffer)` is `{}`. Accepting that would write an
    // empty file with a 200 and no error anywhere, so it must be loud.
    const result = parseReviewStateBody(
      bodyWith({ id: 'a1', fileName: 'shot.png', mediaType: 'image/png', data: {} })
    );
    expect(result.ok).toBe(false);
    expect(result).toHaveProperty('error', expect.stringContaining('dataBase64'));
  });

  it('rejects a dataBase64 that is not base64', () => {
    const result = parseReviewStateBody(
      bodyWith({
        id: 'a1',
        fileName: 'shot.png',
        mediaType: 'image/png',
        dataBase64: 'not base64!',
      })
    );
    expect(result.ok).toBe(false);
  });

  it('rejects an empty dataBase64 rather than writing a zero-byte file', () => {
    const result = parseReviewStateBody(
      bodyWith({ id: 'a1', fileName: 'shot.png', mediaType: 'image/png', dataBase64: '' })
    );
    expect(result.ok).toBe(false);
  });

  it('rejects a dataBase64 that is not a string', () => {
    const result = parseReviewStateBody(
      bodyWith({ id: 'a1', fileName: 'shot.png', mediaType: 'image/png', dataBase64: 42 })
    );
    expect(result.ok).toBe(false);
  });

  it('leaves a resumed attachment — one with no blob — untouched', () => {
    // Resumed attachments carry only a path; their bytes are read back
    // through GET /api/attachment, never resubmitted.
    const attachment = {
      id: 'a1',
      fileName: '.self-review-assets/c1-0.png',
      mediaType: 'image/png',
    };
    const comment = attachmentsOf(parseReviewStateBody(bodyWith(attachment)));
    expect(comment.attachments![0]).toEqual(attachment);
  });
});
