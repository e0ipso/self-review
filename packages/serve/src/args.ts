import {
  detectGuideInvocationInArgs,
  extractApplicationOptions,
  REVIEW_CLI_OPTIONS,
} from '@self-review/core';
import type { GuideInvocation } from '@self-review/core';

export interface ServeArgs {
  /** Arguments passed through to `git diff`, in the order given. */
  gitDiffArgs: string[];
  /**
   * Output path exactly as typed, unresolved. `null` means the caller said
   * nothing and the configured `output-file` decides.
   */
  outputPath: string | null;
  /** Path of a prior review XML to resume from, as typed. `null` when unset. */
  resumeFrom: string | null;
  help: boolean;
  version: boolean;
}

// Throws ApplicationOptionError on a value flag with no or an empty value: `--output=` would otherwise
// resolve to the working directory and fail with EISDIR only at submit.
export function parseServeArgs(argv: string[]): ServeArgs {
  const { values, flags, rest } = extractApplicationOptions(argv, REVIEW_CLI_OPTIONS);
  return {
    gitDiffArgs: rest,
    outputPath: values.outputPath,
    resumeFrom: values.resumeFrom,
    help: flags.help,
    version: flags.version,
  };
}

/**
 * Guide mode when the lone positional before `--` names a guide; `-- <file>` stays legacy. Throws
 * a GuideModeError when a guide comes with other diff arguments.
 */
export function detectServeInvocation(
  args: Pick<ServeArgs, 'gitDiffArgs'>,
  cwd: string,
  options: { signal?: AbortSignal } = {}
): Promise<GuideInvocation> {
  return detectGuideInvocationInArgs(args.gitDiffArgs, { cwd, signal: options.signal });
}
