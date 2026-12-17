// Entry point of the self-review-guide fingerprint helper, bundled into
// .agents/skills/self-review-guide/scripts/fingerprint.cjs.

import { FingerprintError, fingerprintUncommittedDiff } from './fingerprint';
import type { FingerprintRequest, UncommittedFlag } from './fingerprint';

const USAGE = `usage: fingerprint.cjs [--staged | --cached] [<revision>] --guide <file> [--output <file>]

Run in the directory you will launch self-review from, normally the repository root.
Prints the base-sha and diff-fingerprint attributes of an uncommitted guide:

  base-sha <full commit SHA>
  diff-fingerprint <sha256 hex>

  --staged, --cached  Fingerprint the staged changes. Without it, the working tree.
  <revision>          The commit the diff starts from. Defaults to HEAD.
  --guide <file>      The guide file you will write. Left out of the fingerprint.
  --output <file>     The review output, when you will pass -o. Defaults to the
                      configured output-file (./review.xml). Left out too.

Exit status:
  0  Success
  1  Error
  2  Usage error`;

/** A command line the CLI cannot run: the reason, printed before the usage. */
class UsageError extends Error {}

type ParsedArgs = Omit<FingerprintRequest, 'cwd' | 'log'>;

function parseArgs(args: readonly string[]): ParsedArgs {
  const flags: UncommittedFlag[] = [];
  const revisions: string[] = [];
  const values: { guide?: string; output?: string } = {};
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--staged' || arg === '--cached') {
      flags.push(arg);
      continue;
    }
    const option = /^--(guide|output)(?:=(.*))?$/s.exec(arg);
    if (option) {
      const name = option[1] === 'guide' ? 'guide' : 'output';
      const inline: string | undefined = option[2];
      const value = inline ?? args[(i += 1)];
      if (value === undefined || value === '') throw new UsageError(`--${name} needs a value`);
      if (values[name] !== undefined) throw new UsageError(`--${name} given twice`);
      values[name] = value;
      continue;
    }
    if (arg.startsWith('-')) throw new UsageError(`unknown option ${arg}`);
    revisions.push(arg);
  }
  if (values.guide === undefined) throw new UsageError('--guide is required');
  if (revisions.length > 1) throw new UsageError('give at most one revision');
  const [revision] = revisions;
  if (revision !== undefined && revision.includes('..')) {
    throw new UsageError(`${revision} is a range; a range guide records head-sha instead`);
  }
  return { flags, revision, guidePath: values.guide, outputPath: values.output };
}

async function main(argv: readonly string[]): Promise<number> {
  if (argv.length === 1 && (argv[0] === '-h' || argv[0] === '--help')) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }
  try {
    const result = await fingerprintUncommittedDiff({
      ...parseArgs(argv),
      cwd: process.cwd(),
      log: message => process.stderr.write(`${message}\n`),
    });
    process.stdout.write(`base-sha ${result.baseSha}\ndiff-fingerprint ${result.fingerprint}\n`);
    return 0;
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`fingerprint.cjs: ${error.message}\n\n${USAGE}\n`);
      return 2;
    }
    if (!(error instanceof FingerprintError)) throw error;
    process.stderr.write(`fingerprint.cjs: ${error.message}\n`);
    return 1;
  }
}

main(process.argv.slice(2)).then(code => {
  process.exitCode = code;
});
