import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { detectServeInvocation, parseServeArgs } from './args';
import { INVALID_CLI_VALUE_CASES, SHARED_CLI_CASES } from '../../core/src/test-support/cli-cases';

describe('parseServeArgs', () => {
  // The cases both command lines must read the same way; the desktop runs
  // the same table in src/main/cli.test.ts.
  describe('shared cases', () => {
    for (const shared of SHARED_CLI_CASES) {
      it(shared.name, () => {
        const args = parseServeArgs(shared.argv);

        expect(args.gitDiffArgs).toEqual(shared.gitDiffArgs);
        expect(args.resumeFrom).toBe(shared.resumeFrom);
        expect(args.outputPath).toBe(shared.outputPath ?? null);
      });
    }
  });

  it('passes everything it does not recognize through to git diff', () => {
    expect(parseServeArgs(['--staged', 'main..feature', '--', 'src/a.ts']).gitDiffArgs).toEqual([
      '--staged',
      'main..feature',
      '--',
      'src/a.ts',
    ]);
  });

  it('leaves the output path unset so the configured output-file decides', () => {
    expect(parseServeArgs([]).outputPath).toBeNull();
  });

  it.each(INVALID_CLI_VALUE_CASES)('refuses an invalid value in $argv', ({ argv, flag }) => {
    expect(() => parseServeArgs(argv)).toThrow(`${flag} requires a file path argument`);
  });

  it('recognizes the early-exit flags', () => {
    expect(parseServeArgs(['--help']).help).toBe(true);
    expect(parseServeArgs(['-h']).help).toBe(true);
    expect(parseServeArgs(['--version']).version).toBe(true);
    expect(parseServeArgs(['-v']).version).toBe(true);
    expect(parseServeArgs(['--staged']).help).toBe(false);
  });
});

describe('detectServeInvocation', () => {
  let dir: string;
  beforeAll(() => {
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'serve-args-')));
    fs.writeFileSync(
      path.join(dir, 'review.guide.xml'),
      '<?xml version="1.0"?>\n<guide xmlns="urn:self-review-guide:v2"></guide>\n'
    );
    fs.writeFileSync(path.join(dir, 'other.xml'), '<review xmlns="urn:self-review:v3"/>\n');
  });
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  const detect = (argv: string[]) => detectServeInvocation(parseServeArgs(argv), dir);

  it('selects guide mode for a lone guide path, resolved against the launch directory', async () => {
    await expect(detect(['review.guide.xml', '-o', 'out.xml'])).resolves.toEqual({
      kind: 'guide',
      path: path.join(dir, 'review.guide.xml'),
    });
  });

  it.each([[[]], [['--staged']], [['--', 'review.guide.xml']], [['other.xml']]])(
    'keeps %j in legacy mode',
    async argv => {
      await expect(detect(argv)).resolves.toEqual({ kind: 'legacy' });
    }
  );

  it('refuses diff arguments next to a guide path', async () => {
    await expect(detect(['review.guide.xml', '--', 'src'])).rejects.toMatchObject({
      name: 'GuideModeError',
      code: 'extra-arguments',
    });
  });
});
