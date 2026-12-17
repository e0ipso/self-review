import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  expandContext,
  getDiffLoad,
  getResumeLoad,
  GUIDE_WORKING_TREE_CHANGED,
  loadConfigWithProvenance,
  loadFingerprintedLocalReview,
  readReviewedContent,
  serializeReview,
  tokenizeGitDiffArgs,
} from '@self-review/core';
import type { ReviewState } from '@self-review/core';
import { parseServeArgs } from './args';
import { RemoteGuideRefusedError } from './startup-resolver';
import { resolveSession } from './startup';
import { createStartupHost } from './startup-composition';
import { Worker } from 'node:worker_threads';
import { buildResumeTestWorker } from './test-support/resume-worker';
import { gitSync } from '../../core/src/test-support/git-env';

vi.mock('./resume-document-loader', async importOriginal => {
  const original = await importOriginal<typeof import('./resume-document-loader')>();
  return {
    ...original,
    loadResumeDocumentAsync: original.createResumeLoader(
      undefined,
      () => new Worker(path.join(tmp, 'resume-parser-worker.mjs'))
    ),
  };
});

// A real repository on disk, because every meaningful thing this module does
// — mode detection, the diff, the repository root the server contains paths
// against — is decided by the working directory it runs in.
let tmp: string;
let repo: string;
/** Pinned guide fixture: a later commit and a dirty working tree after the pinned head. */
let pinned: string;
let baseSha: string;
let headSha: string;
let plain: string;
let home: string;
const originalCwd = process.cwd();
const originalHome = process.env.HOME;

/** A guide with the given root attributes and one group on src/retry.ts. */
function guideXml(attributes: string): string {
  return GUIDE_XML.replace(
    '<guide xmlns="urn:self-review-guide:v2">',
    `<guide xmlns="urn:self-review-guide:v2" ${attributes}>`
  );
}

function writeGuide(dir: string, name: string, attributes: string): string {
  const guidePath = path.join(dir, name);
  fs.writeFileSync(guidePath, guideXml(attributes));
  return guidePath;
}

const GUIDE_XML = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<guide xmlns="urn:self-review-guide:v2">',
  '  <overview>Adds retry logic; start with the wrapper.</overview>',
  '  <group name="Core change">',
  '    <rationale>The retry wrapper everything else calls.</rationale>',
  '    <slice path="src/retry.ts"><description>Adds the retry wrapper.</description></slice>',
  '  </group>',
  '</guide>',
].join('\n');

function git(...args: string[]): void {
  gitSync(args, { cwd: repo });
}

beforeAll(async () => {
  tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'serve-startup-')));

  repo = path.join(tmp, 'repo');
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  git('init', '-q');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  fs.writeFileSync(path.join(repo, 'src', 'retry.ts'), 'export const retries = 1;\n');
  git('add', '-A');
  git('commit', '-qm', 'initial');
  // An unstaged change, so a bare `git diff` has something to show.
  fs.writeFileSync(path.join(repo, 'src', 'retry.ts'), 'export const retries = 3;\n');
  fs.writeFileSync(path.join(repo, 'review.guide.xml'), GUIDE_XML);

  pinned = path.join(tmp, 'pinned');
  fs.mkdirSync(path.join(pinned, 'src'), { recursive: true });
  const pin = (...args: string[]) => gitSync(args, { cwd: pinned }).toString().trim();
  pin('init', '-q');
  pin('config', 'user.email', 'test@example.com');
  pin('config', 'user.name', 'Test');
  fs.writeFileSync(path.join(pinned, 'src', 'retry.ts'), 'export const retries = 1;\n');
  fs.writeFileSync(path.join(pinned, 'src', 'other.ts'), 'export const other = 1;\n');
  pin('add', '-A');
  pin('commit', '-qm', 'base');
  baseSha = pin('rev-parse', 'HEAD');
  fs.writeFileSync(path.join(pinned, 'src', 'retry.ts'), 'export const retries = 2;\n');
  fs.writeFileSync(path.join(pinned, 'src', 'added.ts'), 'export const added = true;\n');
  pin('add', '-A');
  pin('commit', '-qm', 'pinned head');
  headSha = pin('rev-parse', 'HEAD');
  // After the guide: a later commit and a dirty working tree, neither of which may leak in.
  fs.writeFileSync(path.join(pinned, 'src', 'other.ts'), 'export const other = 2;\n');
  pin('commit', '-qam', 'later');
  fs.writeFileSync(path.join(pinned, 'src', 'retry.ts'), 'export const retries = 99;\n');
  fs.writeFileSync(path.join(pinned, 'src', 'stray.ts'), 'export const stray = true;\n');

  // A directory that is not a repository, for the non-git modes.
  plain = path.join(tmp, 'plain');
  fs.mkdirSync(path.join(plain, 'sub'), { recursive: true });
  fs.writeFileSync(path.join(plain, 'sub', 'note.txt'), 'hello\n');

  // A home of its own, so the reviewer's real user-level config never
  // reaches these sessions and the user-config cases can write one.
  home = path.join(tmp, 'home');
  fs.mkdirSync(home);
  process.env.HOME = home;
  await buildResumeTestWorker(path.join(tmp, 'resume-parser-worker.mjs'));
});

afterEach(() => {
  process.chdir(originalCwd);
  fs.rmSync(path.join(home, '.config'), { recursive: true, force: true });
  fs.rmSync(path.join(repo, '.self-review.yaml'), { force: true });
});

afterAll(() => {
  process.chdir(originalCwd);
  process.env.HOME = originalHome;
  fs.rmSync(tmp, { recursive: true, force: true });
});

function writeUserConfig(yaml: string): void {
  const dir = path.join(home, '.config', 'self-review');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'config.yaml'), yaml);
}

describe('resolveSession', () => {
  it('uses the supplied launch directory for configuration, output and source, and loads no guide in legacy mode', async () => {
    const cwd = process.cwd();
    fs.writeFileSync(path.join(repo, '.self-review.yaml'), 'guide-file: review.guide.xml\n');
    const report = vi.fn();
    const { session, output } = await resolveSession(
      parseServeArgs([]),
      {},
      createStartupHost(repo, report)
    );
    expect(process.cwd()).toBe(cwd);
    expect(session.sourceIdentity?.invocationCwd).toBe(repo);
    expect(session.loadedReview).toBeDefined();
    expect(output).toEqual({
      path: path.join(repo, 'review.xml'),
      origin: 'inherited',
      baseDir: repo,
    });
    // Neither the configured guide-file nor the sidecar next to the output is read.
    expect(session.guideData).toBeNull();
    expect(report).toHaveBeenCalledWith('[serve] Startup mode: git');
    expect(report.mock.calls.some(([message]) => String(message).startsWith('[guide]'))).toBe(
      false
    );
  });

  it('awaits supplied effects and passes launch cwd, resume path and owned signal', async () => {
    const host = createStartupHost(repo, vi.fn());
    const controller = new AbortController();
    const options = { signal: controller.signal, timeoutMs: 1234 };
    let release!: () => void;
    const gate = new Promise<void>(done => {
      release = done;
    });
    const load = vi.fn(host.operations.loadLocalReview);
    const resume = vi.fn<typeof host.operations.loadResumeDocument>(() => gate as never);
    const asyncResume = vi.fn<NonNullable<typeof host.operations.loadResumeDocumentAsync>>(
      () => gate as never
    );
    host.operations = {
      ...host.operations,
      loadLocalReview: load,
      loadResumeDocument: resume,
      loadResumeDocumentAsync: asyncResume,
    };
    let settled = false;
    const pending = resolveSession(parseServeArgs(['--resume-from', 'prior.xml']), options, host);
    void pending.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      }
    );
    try {
      await vi.waitFor(() => expect(asyncResume).toHaveBeenCalledOnce());
      expect(settled).toBe(false);
      expect(load.mock.calls[0][3]).toBe(repo);
      expect(load.mock.calls[0][5]).toBe(options);
      expect(asyncResume.mock.calls[0][1]).toBe(path.join(repo, 'prior.xml'));
      expect(asyncResume.mock.calls[0][2]).toBe(options);
    } finally {
      release();
      await pending;
    }
  });

  it('resolves a git session and records the identity the routes authorize against', async () => {
    process.chdir(repo);

    const { session, output } = await resolveSession(parseServeArgs([]));

    expect(session.diffData?.source).toMatchObject({ type: 'git', repository: repo });
    expect(session.diffData?.files.map(f => f.newPath)).toContain('src/retry.ts');
    // There is no separate containment root: the routes ask core, and core
    // authorizes against the identity it reads from — here, an unstaged
    // review compares the index with the working tree at the repository.
    expect(session.sourceIdentity).toEqual({
      mode: 'git',
      sourceRoot: repo,
      invocationCwd: repo,
      gitDiffArgv: [],
      pathPrefix: '',
      oldSide: { kind: 'index' },
      newSide: { kind: 'working-tree' },
    });
    // Nothing named the path, so it is inherited: the publisher keeps it
    // inside the launch directory, which a committed config cannot escape.
    expect(output).toEqual({
      path: path.join(repo, 'review.xml'),
      origin: 'inherited',
      baseDir: repo,
    });
    expect(session.config).not.toBeNull();
    expect(session.outputPathInfo?.resolvedOutputPath).toBe(output.path);
  });

  it('populates the guide before returning, so the first diff response carries it', async () => {
    const guidePath = writeGuide(
      tmp,
      'populate.guide.xml',
      `base-sha="${baseSha}" head-sha="${headSha}"`
    );

    const { session } = await resolveSession(
      parseServeArgs([guidePath]),
      {},
      createStartupHost(pinned, vi.fn())
    );

    // Asserted through the route's own accessor: this is what GET /api/diff
    // answers with, and it is null unless startup populated the session
    // before the listener opened.
    const load = getDiffLoad(session);
    expect(load?.guide?.overview).toBe('Adds retry logic; start with the wrapper.');
    expect(load?.guide?.groups[0].name).toBe('Core change');
  });

  it('ignores a guide sidecar next to the output path', async () => {
    process.chdir(repo);
    fs.mkdirSync(path.join(repo, 'out'), { recursive: true });
    fs.writeFileSync(path.join(repo, 'out', 'custom.guide.xml'), GUIDE_XML);

    const { session, output } = await resolveSession(
      parseServeArgs(['--output', 'out/custom.xml'])
    );

    // The reviewer named it, so it is explicit: it may point anywhere.
    expect(output).toEqual({ path: path.join(repo, 'out', 'custom.xml'), origin: 'explicit' });
    expect(session.guideData).toBeNull();
  });

  // The desktop reaches the same disabled Finish button but offers a native
  // save dialog as the way out. `changeOutputPath` is deliberately absent from
  // the serve adapter, so the browser has no such control: a reviewer who
  // started here would have no exit, having already done the work.
  it('refuses to serve a review it could never save', async () => {
    process.chdir(repo);
    const readOnly = path.join(repo, 'readonly');
    fs.mkdirSync(readOnly, { recursive: true });
    fs.chmodSync(readOnly, 0o500);

    try {
      await expect(
        resolveSession(parseServeArgs(['--output', path.join(readOnly, 'review.xml')]))
      ).rejects.toThrow(/not writable/i);
    } finally {
      fs.chmodSync(readOnly, 0o700);
    }
  });

  it('loads a prior review when --resume-from is given', async () => {
    process.chdir(repo);
    const priorPath = path.join(repo, 'prior.xml');
    const prior: ReviewState = {
      timestamp: '2026-01-01T00:00:00.000Z',
      source: { type: 'git', gitDiffArgs: '', repository: repo },
      files: [
        {
          path: 'src/retry.ts',
          changeType: 'modified',
          viewed: true,
          comments: [
            {
              id: 'c1',
              filePath: 'src/retry.ts',
              lineRange: null,
              body: 'Left over from the last pass.',
              category: 'question',
              suggestion: null,
            },
          ],
        },
      ],
    };
    fs.writeFileSync(priorPath, (await serializeReview(prior, priorPath)).xml + '\n');

    const { session } = await resolveSession(parseServeArgs(['--resume-from', 'prior.xml']));

    expect(getResumeLoad(session)?.comments.map(c => c.body)).toEqual([
      'Left over from the last pass.',
    ]);
    expect(getResumeLoad(session)?.viewedFiles).toEqual(['src/retry.ts']);
  });

  it('roots a directory review at the reviewed directory, not the launch directory', async () => {
    process.chdir(plain);

    const { session } = await resolveSession(parseServeArgs(['sub']));

    expect(session.diffData?.source).toMatchObject({
      type: 'directory',
      sourcePath: path.join(plain, 'sub'),
    });
    // Audit A6: the launch directory used to be the containment root while
    // core read under the reviewed one. The identity names the reviewed one.
    expect(session.sourceIdentity).toMatchObject({
      mode: 'directory',
      sourceRoot: path.join(plain, 'sub'),
      invocationCwd: plain,
      oldSide: { kind: 'none' },
      newSide: { kind: 'directory' },
    });
  });

  // Configuration provenance (audit A5). The three sources of an output path
  // and of default diff arguments are trusted differently, and this is the
  // same core decision the desktop makes.
  describe('configuration provenance', () => {
    it("treats the reviewer's user-level output-file as explicit, so it may point outside the launch directory", async () => {
      const elsewhere = path.join(tmp, 'my-reviews');
      fs.mkdirSync(elsewhere, { recursive: true });
      writeUserConfig(`output-file: ${path.join(elsewhere, 'out.xml')}\n`);
      process.chdir(repo);

      const { output, session } = await resolveSession(parseServeArgs([]));

      // Used to be inherited and refused by the publisher's containment at
      // save time; a reviewer's own configuration is their explicit choice.
      expect(output).toEqual({ path: path.join(elsewhere, 'out.xml'), origin: 'explicit' });
      expect(session.outputPathInfo?.resolvedOutputPath).toBe(path.join(elsewhere, 'out.xml'));
    });

    it('contains a project output-file under the launch directory and refuses one that escapes it', async () => {
      fs.writeFileSync(path.join(repo, '.self-review.yaml'), 'output-file: ../escaped.xml\n');
      process.chdir(repo);

      // Inherited and outside the launch directory: the publisher's check
      // refuses it at startup, before a review is served that could never save.
      await expect(resolveSession(parseServeArgs([]))).rejects.toThrow(/not writable.*outside/s);
    });

    it('refuses project default-diff-args that would make git write a file, before any git runs (audit A5 probe)', async () => {
      const sentinel = path.join(tmp, 'sentinel.txt');
      fs.writeFileSync(sentinel, 'untouched\n');
      fs.writeFileSync(
        path.join(repo, '.self-review.yaml'),
        'default-diff-args: "--output=../sentinel.txt"\n'
      );
      process.chdir(repo);

      await expect(resolveSession(parseServeArgs([]))).rejects.toThrow(
        /Refusing default-diff-args from .*\.self-review\.yaml: --output=\.\.\/sentinel\.txt/
      );
      expect(fs.readFileSync(sentinel, 'utf-8')).toBe('untouched\n');
    });

    it('runs configured default-diff-args with shell quoting, through startup, expansion and the recorded argv', async () => {
      fs.writeFileSync(
        path.join(repo, '.self-review.yaml'),
        `default-diff-args: '-S "retries = 3"'\n`
      );
      process.chdir(repo);

      const { session } = await resolveSession(parseServeArgs([]));

      // One argument, and the diff it selects.
      expect(session.sourceIdentity?.gitDiffArgv).toEqual(['-S', 'retries = 3']);
      expect(session.diffData?.files.filter(f => !f.isUntracked).map(f => f.newPath)).toEqual([
        'src/retry.ts',
      ]);
      // The recorded argv (what the document's git-diff-args carries) round-trips.
      const recorded = (session.diffData?.source as { gitDiffArgs: string }).gitDiffArgs;
      expect(recorded).toBe("-S 'retries = 3'");
      expect(tokenizeGitDiffArgs(recorded)).toEqual(['-S', 'retries = 3']);
      // Expansion re-runs the same comparison with the boundary intact.
      const expanded = await expandContext(session, { filePath: 'src/retry.ts', contextLines: 3 });
      expect(expanded?.hunks.length).toBeGreaterThan(0);
    });

    it("does not treat a command-line option's value as the path to review", async () => {
      process.chdir(plain);

      // `-S sub` searches for text; outside a repository with no positional
      // there is nothing to review, rather than a directory review of sub/.
      await expect(resolveSession(parseServeArgs(['-S', 'sub']))).rejects.toThrow(/git repository/);
    });
  });

  it('refuses to serve when there is no repository and no path to review', async () => {
    process.chdir(plain);

    await expect(resolveSession(parseServeArgs([]))).rejects.toThrow(/git repository/);
  });
});

it('awaits the optional async resume capability with the startup signal', async () => {
  const host = createStartupHost(repo, vi.fn());
  const controller = new AbortController();
  const options = { signal: controller.signal, timeoutMs: 1234 };
  const synchronous = vi.fn<typeof host.operations.loadResumeDocument>(() => {
    throw new Error('synchronous parsing must not run');
  });
  host.operations.loadResumeDocument = synchronous;
  host.operations.loadResumeDocumentAsync = vi.fn<
    NonNullable<typeof host.operations.loadResumeDocumentAsync>
  >((_session, _path, passed) => {
    expect(passed).toBe(options);
    return new Promise((_resolve, reject) =>
      passed!.signal!.addEventListener('abort', () => reject(passed!.signal!.reason), {
        once: true,
      })
    );
  });
  const pending = resolveSession(parseServeArgs(['--resume-from', 'prior.xml']), options, host);
  const failure = pending.catch((error: unknown) => error);
  try {
    await vi.waitFor(() => expect(host.operations.loadResumeDocumentAsync).toHaveBeenCalledOnce());
    controller.abort(new Error('startup cancelled'));
    expect(await failure).toHaveProperty('message', expect.stringContaining('startup cancelled'));
    expect(synchronous).not.toHaveBeenCalled();
  } finally {
    controller.abort();
    await failure;
  }
});

it.each(['capture', 'throw', 'reject'] as const)(
  'forwards configuration diagnostics to the startup %s reporter',
  async mode => {
    fs.writeFileSync(path.join(repo, '.self-review.yaml'), 'font-size: .inf\n');
    const report = vi.fn(() => {
      if (mode === 'throw') throw new Error('report failed');
      if (mode === 'reject') return Promise.reject(new Error('report failed'));
    });
    const host = createStartupHost(repo, report);
    const result = await resolveSession(parseServeArgs([]), {}, host);
    expect(Number.isFinite(result.session.config?.fontSize)).toBe(true);
    expect(report).toHaveBeenCalledWith(expect.stringContaining('font-size'));
  }
);

describe('guide mode', () => {
  const pinnedAttributes = () => `base-sha="${baseSha}" head-sha="${headSha}"`;

  it('loads exactly the pinned diff, ignoring later commits and the dirty working tree', async () => {
    const guidePath = writeGuide(tmp, 'pinned.guide.xml', pinnedAttributes());
    const report = vi.fn();

    const { session, output } = await resolveSession(
      parseServeArgs([guidePath]),
      {},
      createStartupHost(pinned, report)
    );

    const expected = gitSync(['diff', '--name-only', baseSha, headSha], { cwd: pinned })
      .toString()
      .trim()
      .split('\n')
      .sort();
    expect(session.diffData?.files.map(f => f.newPath).sort()).toEqual(expected);
    expect(expected).toEqual(['src/added.ts', 'src/retry.ts']);
    expect(session.sourceIdentity).toMatchObject({
      sourceRoot: pinned,
      oldSide: { kind: 'commit', sha: baseSha },
      newSide: { kind: 'commit', sha: headSha },
    });
    // Content comes from the pinned head, not the working tree.
    const content = await readReviewedContent(session, 'src/retry.ts', 'new');
    expect(content).toMatchObject({ ok: true });
    expect(String((content as { content: unknown }).content)).toContain('retries = 2');
    expect(session.guideData?.groups[0].name).toBe('Core change');
    expect(session.diffData?.diagnostics ?? []).not.toContain(GUIDE_WORKING_TREE_CHANGED);
    // The output path still resolves against the launch directory.
    expect(output.path).toBe(path.join(pinned, 'review.xml'));
    expect(report).toHaveBeenCalledWith('[serve] Startup mode: guide');
    expect(report).toHaveBeenCalledWith(
      expect.stringMatching(/^\[serve\] Walkthrough guide loaded: \d+ groups$/)
    );
  });

  it('keeps `-- <guide>` in legacy mode', async () => {
    const guidePath = writeGuide(pinned, 'legacy.guide.xml', pinnedAttributes());
    try {
      const { session } = await resolveSession(
        parseServeArgs(['--', 'legacy.guide.xml']),
        {},
        createStartupHost(pinned, vi.fn())
      );
      expect(session.guideData).toBeNull();
      // Legacy classification is unchanged: the file itself is the review.
      expect(session.sourceIdentity).toMatchObject({
        mode: 'file',
        newSide: { kind: 'file', path: guidePath },
      });
    } finally {
      fs.rmSync(guidePath);
    }
  });

  it('passes the guide, output and resume paths as fingerprint exclusions with the startup signal', async () => {
    const guidePath = writeGuide(tmp, 'spy.guide.xml', pinnedAttributes());
    const host = createStartupHost(pinned, vi.fn());
    const guided = vi.fn(host.operations.loadGuidedLocalReview);
    host.operations.loadGuidedLocalReview = guided;
    const controller = new AbortController();
    const options = { signal: controller.signal, timeoutMs: 1234 };
    const resumePath = path.join(tmp, 'missing-prior.xml');

    await expect(
      resolveSession(
        parseServeArgs([guidePath, '--output', 'out.xml', '--resume-from', resumePath]),
        options,
        host
      )
    ).rejects.toThrow(/Could not read the resume file/);

    expect(guided).toHaveBeenCalledOnce();
    const [request, , cwd, , passed] = guided.mock.calls[0];
    expect(request.guidePath).toBe(guidePath);
    expect(request.source).toEqual({ kind: 'local-committed', baseSha, headSha });
    expect(cwd).toBe(pinned);
    expect(passed).toMatchObject({ signal: controller.signal, timeoutMs: 1234 });
    expect(passed?.fingerprintExclusions).toEqual([
      guidePath,
      path.join(pinned, 'out.xml'),
      resumePath,
    ]);
  });

  it('loads an uncommitted guide and warns in the diff diagnostics when the fingerprint changed', async () => {
    const guidePath = writeGuide(
      tmp,
      'uncommitted.guide.xml',
      `base-sha="${headSha}" diff-fingerprint="${'0'.repeat(64)}"`
    );

    const { session } = await resolveSession(
      parseServeArgs([guidePath]),
      {},
      createStartupHost(pinned, vi.fn())
    );

    expect(getDiffLoad(session)?.diff.diagnostics).toContain(GUIDE_WORKING_TREE_CHANGED);
    expect(session.guideData?.groups[0].name).toBe('Core change');
  });

  it('loads an uncommitted guide without a warning when the fingerprint matches', async () => {
    const outputPath = path.join(pinned, 'review.xml');
    const guidePath = path.join(pinned, 'matching.guide.xml');
    const { config } = loadConfigWithProvenance({ cwd: pinned });
    const { fingerprint } = await loadFingerprintedLocalReview(
      [headSha],
      config,
      pinned,
      () => {},
      {
        fingerprintExclusions: [guidePath, outputPath],
      }
    );
    // The guide sits untracked inside the repository; the exclusion keeps it out of the hash.
    writeGuide(
      pinned,
      'matching.guide.xml',
      `base-sha="${headSha}" diff-fingerprint="${fingerprint}"`
    );
    try {
      const { session } = await resolveSession(
        parseServeArgs([guidePath]),
        {},
        createStartupHost(pinned, vi.fn())
      );
      expect(session.diffData?.diagnostics ?? []).not.toContain(GUIDE_WORKING_TREE_CHANGED);
      expect(session.diffData?.files.map(f => f.newPath)).toContain('src/stray.ts');
    } finally {
      fs.rmSync(guidePath);
    }
  });

  it('refuses a PR/MR guide before loading anything', async () => {
    const guidePath = writeGuide(
      tmp,
      'remote.guide.xml',
      `remote-url="https://github.com/acme/widgets/pull/7" remote-forge="github" ` +
        `remote-base-sha="${baseSha}" remote-head-sha="${headSha}"`
    );
    const host = createStartupHost(pinned, vi.fn());
    const guided = vi.fn(host.operations.loadGuidedLocalReview);
    const legacy = vi.fn(host.operations.loadLocalReview);
    host.operations = {
      ...host.operations,
      loadGuidedLocalReview: guided,
      loadLocalReview: legacy,
    };

    const failure = await resolveSession(parseServeArgs([guidePath]), {}, host).catch(
      (error: unknown) => error
    );

    expect(failure).toBeInstanceOf(RemoteGuideRefusedError);
    expect(failure).toMatchObject({ code: 'remote-guide-unsupported', guidePath });
    expect((failure as Error).message).toContain(
      'PR/MR guides are supported only in the desktop app'
    );
    expect(guided).not.toHaveBeenCalled();
    expect(legacy).not.toHaveBeenCalled();
    expect(fs.existsSync(path.join(pinned, 'review.xml'))).toBe(false);
  });

  it.each([
    [
      'an invalid guide-namespaced file',
      '<guide xmlns="urn:self-review-guide:v2"><bogus/></guide>',
      'invalid-guide',
    ],
    ['a guide without provenance', GUIDE_XML, 'missing-provenance'],
    [
      'a guide whose commits are missing',
      guideXml(`base-sha="${'a'.repeat(40)}" head-sha="${'b'.repeat(40)}"`),
      'commits-not-found',
    ],
  ])('fails startup on %s', async (_name, xml, code) => {
    const guidePath = path.join(tmp, `${code}.guide.xml`);
    fs.writeFileSync(guidePath, xml);

    await expect(
      resolveSession(parseServeArgs([guidePath]), {}, createStartupHost(pinned, vi.fn()))
    ).rejects.toMatchObject({ name: 'GuideModeError', code, guidePath });
  });

  it('refuses diff arguments next to a guide path', async () => {
    const guidePath = writeGuide(tmp, 'extra.guide.xml', pinnedAttributes());

    await expect(
      resolveSession(
        parseServeArgs([guidePath, '--staged']),
        {},
        createStartupHost(pinned, vi.fn())
      )
    ).rejects.toMatchObject({ name: 'GuideModeError', code: 'extra-arguments' });
  });
});
