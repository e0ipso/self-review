// Process-facing compatibility facade. Parsing itself has no process or console effects.
import { extractDesktopArgs, parseAppArgs, parseAppInvocation, parseEarlyExit } from './cli-parser';
import type { AppInvocation, CliArgs, CliParseResult } from './cli-parser';
import type { DetectGuideInvocationOptions } from '../../packages/core/src/guide-mode';
export type { AppInvocation, CliArgs } from './cli-parser';

function getAppArgs(): string[] {
  return extractDesktopArgs(
    process.argv,
    Boolean((process as NodeJS.Process & { defaultApp?: boolean }).defaultApp)
  );
}

function reportParse<T extends CliArgs>(result: CliParseResult & { args: T }): T {
  for (const message of result.diagnostics) console.error(message);
  if (result.exitCode !== null) process.exit(result.exitCode);
  return result.args;
}

export function parseCliArgs(): CliArgs {
  return reportParse(parseAppArgs(getAppArgs()));
}

/** {@link parseCliArgs} with guide detection; relative guide paths resolve against `cwd`. */
export async function parseCliInvocation(
  options: DetectGuideInvocationOptions
): Promise<AppInvocation> {
  return reportParse(await parseAppInvocation(getAppArgs(), options));
}

function printHelp(): void {
  const help = `
self-review - Local git diff review UI

Usage: self-review [options] [<git-diff-args>...]
       self-review <guide.xml> [--resume-from <file>] [-o <file>]
       self-review <pr-or-mr-url>
       self-review fetch-comments <pr-or-mr-url> [--all-threads]

Options:
  --output, -o <file>     Initial review output path (the save dialog can
                          still change it)
  --resume-from <file>    Load a previous review XML file
  --help, -h              Show this help message
  --version, -v           Show version number

Subcommands:
  fetch-comments <url>    Headless: fetch PR/MR discussion threads and write
                          them as a review XML file (no window).
    --all-threads         Include threads the forge marks resolved
                          (GitLab; default is unresolved only).

Examples:
  self-review                                   # unstaged changes (git diff default)
  self-review --staged                          # staged changes
  self-review main..feature-branch
  self-review HEAD~3
  self-review -- src/auth.ts
  self-review --resume-from review.xml          # resume a previous review
  self-review -o /tmp/step.review.xml main..feature
  self-review review.guide.xml                  # review the diff a guide pins
  self-review -- review.guide.xml               # git diff of the file itself
  self-review https://github.com/o/r/pull/42    # review a remote PR
  self-review fetch-comments https://github.com/o/r/pull/42

Guide mode: when the only argument is a walkthrough guide (an XML file in
the urn:self-review-guide:v2 namespace), self-review loads exactly the diff
the guide pins: its commits, from the current repository or the guide's
repository, or the pinned PR/MR commits for a remote guide. An invalid
guide, a guide whose commits cannot be found, or a guide next to diff
options is an error. Guides load only from this explicit path. Put the path
after -- to pass it to git diff instead.

All arguments except --output/-o, --resume-from, --help and --version are
passed to git diff; -- ends the app's own options, so everything after it
reaches git as written.
Leading Electron/Chromium switches (--ozone-platform=headless and friends)
are consumed by the app and never reach git diff.
If no arguments are provided, shows unstaged working tree changes, or the
default-diff-args from configuration.

Output is written to the -o/--output path when given, else to output-file
from .self-review.yaml or ~/.config/self-review/config.yaml, else to
./review.xml, in every mode.
`;
  console.error(help.trim());
}

function printVersion(): void {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const packageJson = require('../../package.json');
  console.error(`self-review v${packageJson.version}`);
}

export interface EarlyExitInfo {
  shouldExit: boolean;
  exitCode: number;
}

/**
 * Check if the app should exit early (--help, --version).
 * This is called BEFORE Electron initialization to allow CLI-only operation.
 */
export function checkEarlyExit(): EarlyExitInfo {
  const action = parseEarlyExit(getAppArgs());
  if (action === 'help') printHelp();
  if (action === 'version') printVersion();
  return { shouldExit: action !== null, exitCode: 0 };
}
