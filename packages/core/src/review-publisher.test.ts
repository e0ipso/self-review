import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { inspectOutputPath, publishReview, ReviewPublishError } from './review-publisher';
import type { PublishReviewOptions } from './review-publisher';
import { nodeFsLayer } from './safe-fs';
import { nodePublicationFileSystem } from './publication-fs';
import type { FsLayer } from './safe-fs';
import { createReviewSession } from './review-session';
import { loadResumeDocument } from './startup';
import type { ReviewComment, ReviewState } from './types';

// The real validator runs; the module is wrapped only so a test can make it fail to load.
vi.mock('xmllint-wasm', async importOriginal => {
  const actual = await importOriginal<typeof import('xmllint-wasm')>();
  return { ...actual, validateXML: vi.fn(actual.validateXML) };
});

const ASSETS = '.self-review-assets';
const IS_ROOT = typeof process.getuid === 'function' && process.getuid() === 0;

let tmp: string;
let outputPath: string;

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-publish-'));
  outputPath = path.join(tmp, 'review.xml');
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  // A read-only directory test leaves the tree unwritable; restore first.
  fs.chmodSync(tmp, 0o755);
  fs.rmSync(tmp, { recursive: true, force: true });
});

function comment(overrides: Partial<ReviewComment> = {}): ReviewComment {
  return {
    id: 'c1',
    filePath: 'src/main.ts',
    lineRange: { side: 'new', start: 1, end: 1 },
    body: 'Looks wrong',
    category: 'bug',
    suggestion: null,
    ...overrides,
  };
}

function review(comments: ReviewComment[] = [comment()], timestamp = '2026-01-01T00:00:00Z') {
  const state: ReviewState = {
    timestamp,
    source: { type: 'git', gitDiffArgs: '--staged', repository: '/repo' },
    files: [{ path: 'src/main.ts', changeType: 'modified', viewed: true, comments }],
  };
  return state;
}

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

function withAttachment(bytes: Uint8Array = PNG): ReviewState {
  return review([
    comment({
      attachments: [
        { id: 'a1', fileName: 'shot.png', mediaType: 'image/png', data: bytes.slice().buffer },
      ],
    }),
  ]);
}

const explicit: PublishReviewOptions = { outputOrigin: 'explicit' };

it.each(['native', 'legacy'] as const)(
  'allows an inherited dot-prefixed child directory with %s publication',
  async mode => {
    const directory = path.join(tmp, '..reviews');
    fs.mkdirSync(directory);
    const target = path.join(directory, 'review.xml');
    const options: PublishReviewOptions = {
      outputOrigin: 'inherited',
      baseDir: tmp,
      fs: mode === 'native' ? nodeFsLayer : { ...nodeFsLayer },
    };
    expect(inspectOutputPath(target, options)).toBeNull();
    await publishReview(review(), target, options);
    expect(fs.readFileSync(target, 'utf8')).toContain('Looks wrong');
  }
);

it('preserves asynchronous publication for the explicitly supplied native filesystem', async () => {
  const syncWrite = vi.spyOn(nodeFsLayer, 'writeSync');
  const syncRename = vi.spyOn(nodeFsLayer, 'renameSync');
  await publishReview(review(), outputPath, { ...explicit, fs: nodeFsLayer });
  expect(fs.readFileSync(outputPath, 'utf8')).toContain('Looks wrong');
  expect(syncWrite).not.toHaveBeenCalled();
  expect(syncRename).not.toHaveBeenCalled();
});

async function publishError(
  state: ReviewState,
  target: string,
  options: PublishReviewOptions
): Promise<ReviewPublishError> {
  try {
    await publishReview(state, target, options);
  } catch (error) {
    expect(error).toBeInstanceOf(ReviewPublishError);
    return error as ReviewPublishError;
  }
  throw new Error('publishReview resolved; expected it to throw');
}

function listDir(dir: string): string[] {
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}

function assetPathsIn(xml: string): string[] {
  return [...xml.matchAll(/<attachment path="([^"]+)"/g)].map(m => m[1]);
}

/** ENOSPC after `budget` bytes, the way a full disk fails: some bytes land first. */
function enospcAfter(budget: number): FsLayer {
  let remaining = budget;
  return {
    ...nodeFsLayer,
    writeSync(fd, buffer) {
      if (remaining <= 0) throw errno('ENOSPC');
      const slice = buffer.subarray(0, Math.min(buffer.length, remaining));
      const written = nodeFsLayer.writeSync(fd, slice);
      remaining -= written;
      if (written < buffer.length) throw errno('ENOSPC');
      return written;
    },
  };
}

function errno(code: string): NodeJS.ErrnoException {
  const error: NodeJS.ErrnoException = new Error(`${code}: injected`);
  error.code = code;
  return error;
}

/** Publish once so a later attempt has a previous document and asset to protect. */
async function publishPrevious(): Promise<{ xml: string; assetName: string; assetBytes: Buffer }> {
  await publishReview(withAttachment(new Uint8Array([1, 2, 3])), outputPath, explicit);
  const xml = fs.readFileSync(outputPath, 'utf-8');
  const [relative] = assetPathsIn(xml);
  const assetName = path.basename(relative);
  const assetBytes = fs.readFileSync(path.join(tmp, ASSETS, assetName));
  return { xml, assetName, assetBytes };
}

describe('publishReview', () => {
  it('writes the validated document, then its attachments, and reports both paths', async () => {
    const result = await publishReview(withAttachment(), outputPath, explicit);

    const xml = fs.readFileSync(outputPath, 'utf-8');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml.endsWith('</review>\n')).toBe(true);

    const [relative] = assetPathsIn(xml);
    expect(relative).toMatch(/^\.self-review-assets\/c1-[0-9a-f]+\.png$/);
    const absolute = path.join(tmp, relative);
    expect(fs.readFileSync(absolute)).toEqual(Buffer.from(PNG));

    expect(result).toEqual({ outputPath, assetPaths: [absolute] });
    expect(listDir(tmp)).toEqual([ASSETS, 'review.xml']);
  });

  it('keeps the committed XML and assets when inspection fails after rename', async () => {
    let committed = false;
    const layer: FsLayer = {
      ...nodeFsLayer,
      renameSync(from, to) {
        nodeFsLayer.renameSync(from, to);
        committed = true;
      },
      lstatSync(target) {
        if (committed) throw errno('EIO');
        return nodeFsLayer.lstatSync(target);
      },
    };
    const result = await publishReview(withAttachment(), outputPath, { ...explicit, fs: layer });
    expect(committed).toBe(true);
    const xml = fs.readFileSync(outputPath, 'utf-8');
    expect(result.assetPaths).toHaveLength(1);
    for (const relative of assetPathsIn(xml)) {
      expect(fs.readFileSync(path.join(tmp, relative))).toEqual(Buffer.from(PNG));
    }
  });

  it.each([
    ['reversed', { side: 'new', start: 9, end: 4 }],
    ['unsafe', { side: 'new', start: 1, end: Number.MAX_SAFE_INTEGER + 1 }],
    ['unanchored suggestion', null],
  ] as const)('rejects %s anchors before staging assets', async (_name, lineRange) => {
    const state = withAttachment();
    state.files[0].comments[0].lineRange = lineRange;
    state.files[0].comments[0].suggestion = { originalCode: 'a', proposedCode: 'b' };
    const error = await publishError(state, outputPath, explicit);
    expect(error.code).toBe('validation-failed');
    expect(error.cause).toMatchObject({ name: 'ReviewXmlError', code: 'invalid-state' });
    expect(listDir(tmp)).toEqual([]);
  });

  it('reports malformed nested state as validation failure before reading attachments', async () => {
    const state = withAttachment();
    const invalid: unknown = { ...state, files: [{ ...state.files[0], comments: null }] };
    const error = await publishError(invalid as ReviewState, outputPath, {
      ...explicit,
      attachmentOrigins: new Map([['.self-review-assets/a.png', '/missing/a.png']]),
    });
    expect(error.code).toBe('validation-failed');
    expect(listDir(tmp)).toEqual([]);
  });

  it('never overwrites an asset the previous document references', async () => {
    const previous = await publishPrevious();

    await publishReview(withAttachment(new Uint8Array([9, 9, 9])), outputPath, explicit);

    const assets = listDir(path.join(tmp, ASSETS));
    expect(assets).toHaveLength(2);
    expect(assets).toContain(previous.assetName);
    expect(fs.readFileSync(path.join(tmp, ASSETS, previous.assetName))).toEqual(
      previous.assetBytes
    );
    const [newRelative] = assetPathsIn(fs.readFileSync(outputPath, 'utf-8'));
    expect(path.basename(newRelative)).not.toBe(previous.assetName);
  });

  it('keeps an attachment that already lives on disk as a path reference', async () => {
    const state = review([
      comment({
        attachments: [{ id: 'a1', fileName: `${ASSETS}/old.png`, mediaType: 'image/png' }],
      }),
    ]);

    const result = await publishReview(state, outputPath, explicit);

    expect(result.assetPaths).toEqual([]);
    expect(fs.readFileSync(outputPath, 'utf-8')).toContain(
      `<attachment path="${ASSETS}/old.png" media-type="image/png" />`
    );
    expect(fs.existsSync(path.join(tmp, ASSETS))).toBe(false);
  });

  it('round-trips review-level comments through publication and resume', async () => {
    const overview = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 7]);
    const reply = { id: 'r1-1', body: 'Agreed', author: 'me', remoteId: 'n-2' };
    const reviewLevel: ReviewComment = {
      id: 'r1',
      filePath: '',
      lineRange: null,
      body: 'Overall: see utils/retry.ts:40',
      category: 'design',
      suggestion: null,
      author: 'bot',
      severity: 'major',
      confidence: 'low',
      remoteId: 't-1',
      attachments: [
        { id: 'a2', fileName: 'overview.png', mediaType: 'image/png', data: overview.buffer },
      ],
      replies: [reply],
    };

    await publishReview(
      { ...withAttachment(), reviewLevelComments: [reviewLevel] },
      outputPath,
      explicit
    );

    const [asset] = assetPathsIn(fs.readFileSync(outputPath, 'utf-8'));
    expect(fs.readFileSync(path.join(tmp, asset))).toEqual(Buffer.from(overview));
    const session = createReviewSession();
    loadResumeDocument(session, outputPath);
    expect(session.resumeComments.map(comment => comment.filePath)).toEqual(['', 'src/main.ts']);
    expect(session.resumeComments[0]).toEqual({
      ...reviewLevel,
      id: expect.any(String),
      attachments: [{ id: expect.any(String), fileName: asset, mediaType: 'image/png' }],
      replies: [{ ...reply, id: expect.any(String) }],
    });
    expect(session.attachmentOrigins.get(asset)).toBe(path.join(fs.realpathSync(tmp), asset));
  });

  it('does not create the asset directory when nothing needs staging', async () => {
    await publishReview(review(), outputPath, explicit);
    expect(listDir(tmp)).toEqual(['review.xml']);
  });

  describe('document refusals write nothing', () => {
    it('names the field holding an XML-illegal character', async () => {
      const state = withAttachment();
      state.files[0].comments[0].body = 'bad \u0001 byte';

      const error = await publishError(state, outputPath, explicit);

      expect(error.code).toBe('xml-illegal-character');
      expect(error.message).toContain('U+0001');
      expect(error.message).toContain('body');
      expect(listDir(tmp)).toEqual([]);
    });

    it('reports schema violations as strings, never as [object Object]', async () => {
      const state = withAttachment();
      state.timestamp = 'yesterday';

      const error = await publishError(state, outputPath, explicit);

      expect(error.code).toBe('validation-failed');
      expect(error.details.length).toBeGreaterThan(0);
      for (const detail of error.details) {
        expect(typeof detail).toBe('string');
        expect(detail).not.toContain('[object Object]');
      }
      expect(error.message).not.toContain('[object Object]');
      expect(error.message).toContain(error.details[0]);
      expect(listDir(tmp)).toEqual([]);
    });

    it('leaves the previous document and assets untouched', async () => {
      const previous = await publishPrevious();
      const state = withAttachment();
      state.timestamp = 'yesterday';

      await publishError(state, outputPath, explicit);

      expect(fs.readFileSync(outputPath, 'utf-8')).toBe(previous.xml);
      expect(listDir(path.join(tmp, ASSETS))).toEqual([previous.assetName]);
    });

    it('still publishes when the validator itself fails to load', async () => {
      const { validateXML } = await import('xmllint-wasm');
      vi.mocked(validateXML).mockRejectedValueOnce(new Error('WASM load failed'));

      await publishReview(review(), outputPath, explicit);

      expect(fs.readFileSync(outputPath, 'utf-8')).toContain('</review>');
      expect(console.error).toHaveBeenCalledWith(
        '[main] XML validation infrastructure failed: WASM load failed - emitting XML without validation'
      );
    });
  });

  describe('filesystem failures', () => {
    it('reports a directory at the output path', async () => {
      fs.mkdirSync(outputPath);

      const error = await publishError(withAttachment(), outputPath, explicit);

      expect(error.code).toBe('output-is-directory');
      expect(error.message).toContain(outputPath);
      expect(listDir(outputPath)).toEqual([]);
      expect(listDir(tmp)).toEqual(['review.xml']);
    });

    it.skipIf(IS_ROOT)('reports a read-only output directory', async () => {
      fs.chmodSync(tmp, 0o555);

      const error = await publishError(review(), outputPath, explicit);

      expect(error.code).toBe('permission-denied');
      expect(error.message).toContain(outputPath);
    });

    it('leaves the previous document byte-identical when the disk fills mid-write', async () => {
      const previous = await publishPrevious();
      const beforeAssets = listDir(path.join(tmp, ASSETS));
      // Enough for the attachment, not for the document.
      const options: PublishReviewOptions = { outputOrigin: 'explicit', fs: enospcAfter(40) };

      const error = await publishError(withAttachment(), outputPath, options);

      expect(error.code).toBe('no-space');
      expect(fs.readFileSync(outputPath, 'utf-8')).toBe(previous.xml);
      expect(fs.readFileSync(path.join(tmp, ASSETS, previous.assetName))).toEqual(
        previous.assetBytes
      );
      // Only this attempt's files are removed: the staged asset and the temp.
      expect(listDir(path.join(tmp, ASSETS))).toEqual(beforeAssets);
      expect(listDir(tmp)).toEqual([ASSETS, 'review.xml']);
    });

    it('removes a partially staged asset when the disk fills during staging', async () => {
      const previous = await publishPrevious();
      const options: PublishReviewOptions = { outputOrigin: 'explicit', fs: enospcAfter(2) };

      const error = await publishError(withAttachment(), outputPath, options);

      expect(error.code).toBe('no-space');
      expect(listDir(path.join(tmp, ASSETS))).toEqual([previous.assetName]);
      expect(fs.readFileSync(outputPath, 'utf-8')).toBe(previous.xml);
    });

    it('refuses an existing output with more than one hard link', async () => {
      const previous = await publishPrevious();
      fs.linkSync(outputPath, path.join(tmp, 'alias.xml'));

      const error = await publishError(review(), outputPath, explicit);

      expect(error.code).toBe('unsupported-target');
      expect(fs.readFileSync(path.join(tmp, 'alias.xml'), 'utf-8')).toBe(previous.xml);
    });
  });

  describe('link policy', () => {
    let outside: string;

    beforeEach(() => {
      outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-outside-'));
    });

    afterEach(() => {
      fs.rmSync(outside, { recursive: true, force: true });
    });

    it('refuses a symlinked asset directory and writes nothing through it', async () => {
      const previous = await publishPrevious();
      fs.rmSync(path.join(tmp, ASSETS), { recursive: true });
      fs.symlinkSync(outside, path.join(tmp, ASSETS));

      const error = await publishError(withAttachment(), outputPath, explicit);

      expect(error.code).toBe('unsafe-link');
      expect(listDir(outside)).toEqual([]);
      expect(fs.readFileSync(outputPath, 'utf-8')).toBe(previous.xml);
    });

    it('refuses a pre-existing link at the staged asset name', async () => {
      const victim = path.join(outside, 'victim.png');
      fs.writeFileSync(victim, 'sentinel');
      fs.mkdirSync(path.join(tmp, ASSETS));
      fs.symlinkSync(victim, path.join(tmp, ASSETS, 'c1-feedface.png'));
      const options: PublishReviewOptions = {
        outputOrigin: 'explicit',
        randomName: () => 'feedface',
      };

      const error = await publishError(withAttachment(), outputPath, options);

      expect(error.code).toBe('unsafe-link');
      expect(fs.readFileSync(victim, 'utf-8')).toBe('sentinel');
      expect(fs.existsSync(outputPath)).toBe(false);
    });

    it('refuses a symlinked output leaf for an inherited path', async () => {
      const victim = path.join(outside, 'victim.xml');
      fs.writeFileSync(victim, 'sentinel');
      fs.symlinkSync(victim, outputPath);

      const error = await publishError(review(), outputPath, {
        outputOrigin: 'inherited',
        baseDir: tmp,
      });

      expect(error.code).toBe('unsafe-link');
      expect(fs.readFileSync(victim, 'utf-8')).toBe('sentinel');
      expect(fs.readlinkSync(outputPath)).toBe(victim);
    });

    it('refuses a symlinked output leaf for an explicit path too', async () => {
      const victim = path.join(outside, 'victim.xml');
      fs.writeFileSync(victim, 'sentinel');
      fs.symlinkSync(victim, outputPath);

      const error = await publishError(review(), outputPath, explicit);

      expect(error.code).toBe('unsafe-link');
      expect(fs.readFileSync(victim, 'utf-8')).toBe('sentinel');
    });

    it('refuses an inherited path that physically resolves outside the base directory', async () => {
      fs.symlinkSync(outside, path.join(tmp, 'linked'));

      const error = await publishError(review(), path.join(tmp, 'linked', 'review.xml'), {
        outputOrigin: 'inherited',
        baseDir: tmp,
      });

      expect(error.code).toBe('unsafe-link');
      expect(listDir(outside)).toEqual([]);
    });

    it('refuses an inherited path lexically outside the base directory', async () => {
      const error = await publishError(review(), path.join(outside, 'review.xml'), {
        outputOrigin: 'inherited',
        baseDir: tmp,
      });

      expect(error.code).toBe('unsafe-link');
      expect(listDir(outside)).toEqual([]);
    });

    it('allows an explicit path outside the project', async () => {
      const target = path.join(outside, 'review.xml');

      await publishReview(review(), target, explicit);

      expect(fs.readFileSync(target, 'utf-8')).toContain('</review>');
    });
  });

  describe('permissions', () => {
    it('preserves the mode of an existing output file', async () => {
      await publishPrevious();
      fs.chmodSync(outputPath, 0o600);

      await publishReview(review(), outputPath, explicit);

      expect(fs.statSync(outputPath).mode & 0o777).toBe(0o600);
      expect(fs.readFileSync(outputPath, 'utf-8')).not.toContain('<attachment');
    });

    it('gives a new output file the umask default rather than the temp file mode', async () => {
      const previousUmask = process.umask(0o022);
      try {
        await publishReview(review(), outputPath, explicit);
      } finally {
        process.umask(previousUmask);
      }

      expect(fs.statSync(outputPath).mode & 0o777).toBe(0o644);
    });
  });
});

describe('inspectOutputPath', () => {
  it('returns null for a writable path with nothing in the way', () => {
    expect(inspectOutputPath(outputPath, explicit)).toBeNull();
  });

  it('reports a directory at the output path with the publisher code', () => {
    fs.mkdirSync(outputPath);
    const problem = inspectOutputPath(outputPath, explicit);
    expect(problem?.code).toBe('output-is-directory');
    expect(problem?.path).toBe(outputPath);
  });

  it('reports a symlinked leaf', () => {
    fs.symlinkSync(path.join(tmp, 'elsewhere.xml'), outputPath);
    expect(inspectOutputPath(outputPath, explicit)?.code).toBe('unsafe-link');
  });

  it('reports an inherited path outside its base directory', () => {
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'sr-probe-outside-'));
    try {
      const problem = inspectOutputPath(path.join(outside, 'review.xml'), {
        outputOrigin: 'inherited',
        baseDir: tmp,
      });
      expect(problem?.code).toBe('unsafe-link');
    } finally {
      fs.rmSync(outside, { recursive: true, force: true });
    }
  });

  it('reports a missing output directory', () => {
    const problem = inspectOutputPath(path.join(tmp, 'missing', 'review.xml'), explicit);
    expect(problem).not.toBeNull();
    expect(problem?.message).toContain(path.join(tmp, 'missing'));
  });

  it.skipIf(IS_ROOT)('reports a read-only output directory', () => {
    fs.chmodSync(tmp, 0o555);
    expect(inspectOutputPath(outputPath, explicit)?.code).toBe('permission-denied');
  });
});

describe('publication cancellation', () => {
  it('supports filesystem adapters with inherited methods', async () => {
    const layer: FsLayer = Object.create(nodeFsLayer);
    await expect(
      publishReview(review(), outputPath, {
        ...explicit,
        fs: layer,
        signal: new AbortController().signal,
      })
    ).resolves.toMatchObject({ outputPath });
    expect(fs.readFileSync(outputPath, 'utf8')).toContain('<review');
  });
  it('preserves the previous XML and assets when aborted during serialization', async () => {
    const previous = await publishReview(withAttachment(), outputPath, explicit);
    const oldXml = fs.readFileSync(outputPath, 'utf8');
    const oldAssets = previous.assetPaths.map(file => fs.readFileSync(file));
    const controller = new AbortController();
    const { validateXML } = await import('xmllint-wasm');
    vi.mocked(validateXML).mockImplementationOnce(async () => {
      controller.abort();
      return { valid: true, errors: [], rawOutput: '', normalized: '' };
    });
    await expect(
      publishReview(withAttachment(), outputPath, { ...explicit, signal: controller.signal })
    ).rejects.toMatchObject({
      name: 'ReviewPublishError',
      code: 'io-error',
      message: expect.stringContaining('was cancelled before saving'),
    });
    expect(fs.readFileSync(outputPath, 'utf8')).toBe(oldXml);
    expect(previous.assetPaths.map(file => fs.readFileSync(file))).toEqual(oldAssets);
    expect(listDir(path.join(tmp, ASSETS))).toHaveLength(previous.assetPaths.length);
  });

  it('checks cancellation at rename and removes staged assets and temporary XML', async () => {
    const previous = await publishReview(withAttachment(), outputPath, explicit);
    const oldXml = fs.readFileSync(outputPath, 'utf8');
    const controller = new AbortController();
    let syncs = 0;
    const fsLayer: FsLayer = {
      ...nodeFsLayer,
      fsyncSync(fd) {
        nodeFsLayer.fsyncSync(fd);
        // The attachment sync is first, the XML temp-file sync is second.
        if (++syncs === 2) controller.abort();
      },
    };
    await expect(
      publishReview(withAttachment(), outputPath, {
        ...explicit,
        fs: fsLayer,
        signal: controller.signal,
      })
    ).rejects.toMatchObject({
      name: 'ReviewPublishError',
      code: 'io-error',
      message: expect.stringContaining('was cancelled before saving'),
    });
    expect(fs.readFileSync(outputPath, 'utf8')).toBe(oldXml);
    expect(listDir(path.join(tmp, ASSETS))).toEqual(
      previous.assetPaths.map(file => path.basename(file)).sort()
    );
    expect(listDir(tmp)).toEqual([ASSETS, 'review.xml']);
  });

  it('keeps a committed publication if interruption arrives immediately after rename', async () => {
    const controller = new AbortController();
    const fsLayer: FsLayer = {
      ...nodeFsLayer,
      renameSync(from, to) {
        nodeFsLayer.renameSync(from, to);
        controller.abort();
      },
    };
    const saved = await publishReview(withAttachment(), outputPath, {
      ...explicit,
      fs: fsLayer,
      signal: controller.signal,
    });
    expect(fs.readFileSync(outputPath, 'utf8')).toContain('<review');
    expect(saved.assetPaths).toHaveLength(1);
    expect(fs.existsSync(saved.assetPaths[0])).toBe(true);
  });

  it('refuses an already aborted publication before validation or writes', async () => {
    fs.writeFileSync(outputPath, 'old document');
    await expect(
      publishReview(withAttachment(), outputPath, { ...explicit, signal: AbortSignal.abort() })
    ).rejects.toMatchObject({
      name: 'ReviewPublishError',
      code: 'io-error',
      message: expect.stringContaining('was cancelled before saving'),
    });
    expect(fs.readFileSync(outputPath, 'utf8')).toBe('old document');
    expect(listDir(tmp)).toEqual(['review.xml']);
  });
});

it('uses asynchronous native handles through wrapped explicit publication roles', async () => {
  const syncWrite = vi.spyOn(nodeFsLayer, 'writeSync').mockImplementation(() => {
    throw new Error('blocking write');
  });
  const open = vi.fn(nodePublicationFileSystem.files.open);
  await publishReview(withAttachment(new Uint8Array(200_000)), outputPath, {
    outputOrigin: 'explicit',
    publicationFs: {
      ...nodePublicationFileSystem,
      files: { ...nodePublicationFileSystem.files, open },
    },
    reportDiagnostic() {
      throw new Error('presentation failed');
    },
  });
  expect(syncWrite).not.toHaveBeenCalled();
  expect(open).toHaveBeenCalled();
  expect(fs.readFileSync(outputPath, 'utf8')).toContain('</review>');
});

it('isolates validation diagnostics without changing the default message or success', async () => {
  const { validateXML } = await import('xmllint-wasm');
  vi.mocked(validateXML).mockRejectedValueOnce(new Error('WASM load failed'));
  const reportDiagnostic = vi.fn((_message: string) => {
    throw new Error('reporter failed');
  });
  await publishReview(review(), outputPath, { ...explicit, reportDiagnostic });
  expect(reportDiagnostic.mock.calls).toEqual([
    [
      '[main] XML validation infrastructure failed: WASM load failed - emitting XML without validation',
    ],
  ]);
  expect(fs.readFileSync(outputPath, 'utf8')).toContain('</review>');
});

it.each(['native', 'legacy'] as const)(
  'rejects inconsistent comment ownership before %s staging and preserves the prior document',
  async mode => {
    const previous = await publishPrevious();
    const state = withAttachment();
    state.files[0].comments[0].filePath = 'another.ts';
    const write = vi.fn(nodeFsLayer.writeSync);
    const open = vi.fn(nodeFsLayer.openSync);
    const asyncOpen = vi.fn(nodePublicationFileSystem.files.open);
    const mkdir = vi.fn(nodeFsLayer.mkdirSync);
    const asyncMkdir = vi.fn(nodePublicationFileSystem.mkdir);
    const error = await publishError(state, outputPath, {
      ...explicit,
      ...(mode === 'legacy'
        ? { fs: { ...nodeFsLayer, writeSync: write, openSync: open, mkdirSync: mkdir } }
        : {
            publicationFs: {
              ...nodePublicationFileSystem,
              files: { ...nodePublicationFileSystem.files, open: asyncOpen },
              mkdir: asyncMkdir,
            },
          }),
    });
    expect(error.code).toBe('validation-failed');
    expect(error.cause).toMatchObject({ name: 'ReviewXmlError', code: 'invalid-state' });
    expect(write).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
    expect(asyncOpen).not.toHaveBeenCalled();
    expect(mkdir).not.toHaveBeenCalled();
    expect(asyncMkdir).not.toHaveBeenCalled();
    expect(fs.readFileSync(outputPath, 'utf8')).toBe(previous.xml);
    expect(listDir(tmp)).toEqual([ASSETS, 'review.xml']);
    expect(listDir(path.join(tmp, ASSETS))).toEqual([previous.assetName]);
    expect(fs.readFileSync(path.join(tmp, ASSETS, previous.assetName))).toEqual(
      previous.assetBytes
    );
  }
);

it('uses injected schema refusal before touching the last publication or its assets', async () => {
  await publishReview(withAttachment(), outputPath, explicit);
  const beforeXml = fs.readFileSync(outputPath);
  const beforeAssets = listDir(path.join(tmp, ASSETS));
  const bytes = beforeAssets.map(name => fs.readFileSync(path.join(tmp, ASSETS, name)));
  const validateSchema = vi.fn(async () => ({ valid: false, errors: ['supplied refusal'] }));
  await expect(
    publishReview(withAttachment(), outputPath, { ...explicit, validateSchema })
  ).rejects.toMatchObject({ code: 'validation-failed', details: ['supplied refusal'] });
  expect(validateSchema).toHaveBeenCalledOnce();
  expect(fs.readFileSync(outputPath)).toEqual(beforeXml);
  expect(listDir(path.join(tmp, ASSETS))).toEqual(beforeAssets);
  expect(beforeAssets.map(name => fs.readFileSync(path.join(tmp, ASSETS, name)))).toEqual(bytes);
  expect(listDir(tmp)).toEqual([ASSETS, 'review.xml']);
});

it.each(['valid', 'infrastructure'] as const)(
  'uses the supplied %s validator through publication without a default validator retry',
  async mode => {
    const { validateXML } = await import('xmllint-wasm');
    const before = vi.mocked(validateXML).mock.calls.length;
    const reportDiagnostic = vi.fn();
    const validateSchema = vi.fn(() => {
      if (mode === 'infrastructure') throw new Error('supplied infrastructure unavailable');
      return { valid: true };
    });
    const result = await publishReview(withAttachment(), outputPath, {
      ...explicit,
      validateSchema,
      reportDiagnostic,
    });
    expect(result.assetPaths).toHaveLength(1);
    expect(fs.readFileSync(outputPath, 'utf8')).toContain('<attachment path=');
    expect(validateSchema).toHaveBeenCalledOnce();
    expect(vi.mocked(validateXML).mock.calls).toHaveLength(before);
    if (mode === 'infrastructure')
      expect(reportDiagnostic).toHaveBeenCalledWith(
        '[main] XML validation infrastructure failed: supplied infrastructure unavailable - emitting XML without validation'
      );
    else
      expect(reportDiagnostic.mock.calls.some(([message]) => message.includes('validation'))).toBe(
        false
      );
  }
);
