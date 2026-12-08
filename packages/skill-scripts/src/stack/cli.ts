// Entry point of the self-review-stack helper, bundled into
// .agents/skills/self-review-stack/scripts/stack.cjs. Core is imported by relative source
// path, never through the @self-review/core barrel, so the bundle carries only the modules
// the helper reaches.

import { cmdBuild } from './build';
import { cmdCheckImports, type CheckImportsOptions } from './check-imports';
import { StackError } from './git';
import { cmdResolve } from './resolve';
import { cmdTable } from './table';

const USAGE = `usage: stack.cjs resolve <git-diff-args...>
       stack.cjs build <spec.json>
       stack.cjs check-imports <spec.json> [--alias PREFIX=DIR]... [--ignore REGEX]...
       stack.cjs table <spec.json>

Run inside the repository.
  resolve        Report the base, target, options and changed paths.
  build          Validate the spec and create all step branches together.
  check-imports  Check relative and aliased JS/TS imports in each step.
  table          Print step sizes and review status.

A spec contains "diff_args", "prefix" and "steps". Each step needs "slug",
"subject" and "files" from the repository root. "trailers" and "description"
are optional. See the self-review-stack skill for a complete example.

Exit status:
  0  Success
  1  Error or import check findings
  2  Usage error
  3  No changes to stack (resolve only)`;

/** A command line the CLI cannot run: the reason, printed before the usage. */
class UsageError extends Error {}

/** `<spec.json> [--alias PREFIX=DIR]... [--ignore REGEX]...`, in any order. */
function parseCheckImports(args: readonly string[]): CheckImportsOptions {
  const specs: string[] = [];
  const aliases: CheckImportsOptions['aliases'] = [];
  const ignores: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const option = /^(--alias|--ignore)(?:=(.*))?$/s.exec(args[i]);
    if (!option) {
      if (args[i].startsWith('-')) throw new UsageError(`unknown option ${args[i]}`);
      specs.push(args[i]);
      continue;
    }
    const [, name, inline] = option;
    const value = inline ?? args[(i += 1)];
    if (value === undefined) throw new UsageError(`${name} needs a value`);
    if (name === '--ignore') {
      ignores.push(value);
      continue;
    }
    const separator = value.indexOf('=');
    if (separator < 1) throw new UsageError(`--alias needs PREFIX=DIR, got '${value}'`);
    aliases.push({ prefix: value.slice(0, separator), directory: value.slice(separator + 1) });
  }
  if (specs.length !== 1) throw new UsageError('check-imports takes one spec file');
  return { specFile: specs[0], aliases, ignores };
}

function main(argv: readonly string[]): number {
  const [command, ...args] = argv;
  try {
    if (command === 'resolve') return cmdResolve(args);
    if (command === 'build' && args.length === 1) return cmdBuild(args[0]);
    if (command === 'check-imports') return cmdCheckImports(parseCheckImports(args));
    if (command === 'table' && args.length === 1) return cmdTable(args[0]);
  } catch (error) {
    if (error instanceof UsageError) {
      process.stderr.write(`stack.cjs ${command}: ${error.message}\n\n${USAGE}\n`);
      return 2;
    }
    if (!(error instanceof StackError)) throw error;
    process.stderr.write(`${error.message}\n`);
    return 1;
  }
  const help = command === '-h' || command === '--help';
  (help ? process.stdout : process.stderr).write(`${USAGE}\n`);
  return help ? 0 : 2;
}

process.exitCode = main(process.argv.slice(2));
