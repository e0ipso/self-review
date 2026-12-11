import { describe, it, expect } from 'vitest';
import { parseServeArgs } from './args';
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
