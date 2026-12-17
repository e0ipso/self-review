import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { INVALID_CLI_VALUE_CASES } from '../../packages/core/src/test-support/cli-cases';
import { extractDesktopArgs, parseAppArgs, parseAppInvocation, parseEarlyExit } from './cli-parser';
const url = 'https://github.com/o/r/pull/42';
it('parses supplied argv through Finder, Chromium and development launch forms', () => {
  const argv = [
    'electron',
    '--no-sandbox',
    '/app/main.js',
    '-psn_123',
    '--headless',
    '--resume-from=x.xml',
    url,
  ];
  const args = extractDesktopArgs(argv, true);
  expect(args).toEqual(['--resume-from=x.xml', url]);
  expect(parseAppArgs(args)).toEqual({
    args: {
      resumeFrom: 'x.xml',
      outputPath: null,
      gitDiffArgs: [],
      subcommand: null,
      remoteUrl: url,
      allThreads: false,
    },
    diagnostics: [],
    exitCode: null,
  });
  expect(argv).toHaveLength(7);
  expect(extractDesktopArgs(['app', '--no-sandbox', '--', '--headless'], false)).toEqual([
    '--',
    '--headless',
  ]);
});
it('preserves ignored extra fetch operands and unknown flags', () => {
  expect(
    parseAppArgs(['fetch-comments', '--unknown', url, 'ignored', '--all-threads']).args
  ).toEqual({
    resumeFrom: null,
    outputPath: null,
    gitDiffArgs: [],
    subcommand: 'fetch-comments',
    remoteUrl: url,
    allThreads: true,
  });
  expect(parseAppArgs(['fetch-comments', '--unknown']).diagnostics).toEqual([
    'Error: fetch-comments requires a pull/merge request URL argument',
  ]);
});
it('keeps option values and operands after -- out of remote classification', () => {
  for (const args of [
    ['-S', url],
    ['--', url],
    ['HEAD', url],
  ]) {
    expect(parseAppArgs(args).args.gitDiffArgs).toEqual(args);
    expect(parseAppArgs(args).args.remoteUrl).toBeNull();
  }
  expect(parseAppArgs(['--staged', url]).args.remoteUrl).toBe(url);
  expect(parseAppArgs(['--', 'fetch-comments']).diagnostics).toEqual([]);
});
it('returns diagnostics and early-exit intent without process effects', () => {
  expect(parseAppArgs(['--resume-from']).exitCode).toBe(1);
  const result = parseAppArgs(['--staged', 'fetch-comments', url]);
  expect(result.exitCode).toBe(1);
  expect(result.diagnostics).toHaveLength(2);
  expect(result.args.gitDiffArgs).toEqual(['--staged', 'fetch-comments', url]);
  expect(parseEarlyExit(['--resume-from', '--help'])).toBeNull();
  expect(parseEarlyExit(['--version', '--help'])).toBe('help');
  expect(parseEarlyExit(['--', '--help'])).toBeNull();
});
it.each(INVALID_CLI_VALUE_CASES)('refuses an invalid value in $argv', ({ argv, flag }) => {
  const result = parseAppArgs(argv);
  expect(result.exitCode).toBe(1);
  expect(result.diagnostics).toEqual([`Error: ${flag} requires a file path argument`]);
  expect(result.args.outputPath).toBeNull();
});
it('uses the output path in remote review and leaves fetch-comments operands alone', () => {
  expect(parseAppArgs(['-o', 'x.xml', url]).args).toMatchObject({
    outputPath: 'x.xml',
    remoteUrl: url,
    gitDiffArgs: [],
  });
  expect(parseAppArgs(['fetch-comments', url, '-o', 'x.xml']).args.outputPath).toBeNull();
});
it('skips the output flag and its value when looking for early-exit flags', () => {
  expect(parseEarlyExit(['-o', 'x.xml', '--help'])).toBe('help');
  expect(parseEarlyExit(['-o', '--help'])).toBeNull();
});

describe('guide mode detection', () => {
  const GUIDE = `<?xml version="1.0" encoding="UTF-8"?>
<guide xmlns="urn:self-review-guide:v2"><group name="Source"><slice path="a.ts"/></group></guide>`;
  let dir: string;
  beforeEach(async () => {
    dir = await realpath(await mkdtemp(join(tmpdir(), 'desktop-guide-args-')));
    await writeFile(join(dir, 'step.guide.xml'), GUIDE);
    await writeFile(join(dir, 'plain.xml'), '<review xmlns="urn:self-review:v3"/>');
  });
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('carries a lone guide path, resolved against the launch directory, with -o and --resume-from', async () => {
    const result = await parseAppInvocation(
      ['step.guide.xml', '-o', 'out.xml', '--resume-from', 'r.xml'],
      { cwd: dir }
    );
    expect(result).toEqual({
      args: {
        resumeFrom: 'r.xml',
        outputPath: 'out.xml',
        gitDiffArgs: [],
        subcommand: null,
        remoteUrl: null,
        allThreads: false,
        guidePath: join(dir, 'step.guide.xml'),
      },
      diagnostics: [],
      exitCode: null,
    });
  });

  it.each([
    ['a guide after --', ['--', 'step.guide.xml']],
    ['a guide named as a pathspec after a revision', ['HEAD', 'step.guide.xml']],
    ['an XML file outside the guide namespace', ['plain.xml']],
    ['a missing path', ['missing.guide.xml']],
    ['revisions', ['main..feature']],
    ['no arguments', []],
  ])('keeps %s in git-diff mode', async (_name, args) => {
    const result = await parseAppInvocation(args, { cwd: dir });
    expect(result.args.guidePath).toBeNull();
    expect(result.args.gitDiffArgs).toEqual(args);
    expect(result.exitCode).toBeNull();
  });

  it('refuses a guide with other review arguments as a parse failure', async () => {
    const result = await parseAppInvocation(['--staged', 'step.guide.xml'], { cwd: dir });
    expect(result.exitCode).toBe(1);
    expect(result.args.guidePath).toBeNull();
    expect(result.diagnostics).toHaveLength(1);
    expect(result.diagnostics[0]).toMatch(
      /^Error: Refusing guide .*step\.guide\.xml: .*only argument/
    );
  });

  it('never probes for a guide behind a remote URL, a subcommand or an option error', async () => {
    const probe = { readPrefix: vi.fn() };
    for (const args of [[url], ['fetch-comments', url], ['--resume-from']]) {
      const result = await parseAppInvocation(args, { cwd: dir, probe });
      expect(result.args.guidePath).toBeNull();
    }
    expect(probe.readPrefix).not.toHaveBeenCalled();
  });

  it('propagates cancellation instead of falling back to git-diff mode', async () => {
    const abort = new AbortController();
    abort.abort(new Error('startup closed'));
    await expect(
      parseAppInvocation(['step.guide.xml'], { cwd: dir, signal: abort.signal })
    ).rejects.toThrow();
  });
});
