// The diff identity of an uncommitted guide: the base commit and the fingerprint self-review
// computes when it opens the guide. Core does the loading and hashing, so the skill and the
// hosts hash the same bytes. Core is imported by relative source path, never through the
// @self-review/core barrel, so the bundle carries only the modules the helper reaches.

import { resolve } from 'path';
import { loadConfigWithProvenance } from '../../../core/src/config';
import { executeGit, GitCommandError, stripTrailingNewline } from '../../../core/src/git';
import { loadFingerprintedLocalReview } from '../../../core/src/guide-local';
import { resolveOutputTarget } from '../../../core/src/startup';

/** A refusal or failure the CLI reports on stderr with exit status 1. */
export class FingerprintError extends Error {}

/** The flags guide mode accepts next to the base of an uncommitted guide. */
export type UncommittedFlag = '--staged' | '--cached';

export interface FingerprintRequest {
  /** Where the reviewer launches `self-review <guide>`; config and output resolve here. */
  cwd: string;
  flags: readonly UncommittedFlag[];
  /** The commit the diff starts from. Defaults to HEAD. */
  revision?: string;
  /** The guide the skill writes; resolved against `cwd`. */
  guidePath: string;
  /** The review output the reviewer will save; defaults to the configured `output-file`. */
  outputPath?: string;
  /** Overrides the home directory that holds the user configuration. */
  homeDir?: string;
  log: (message: string) => void;
}

export interface FingerprintResult {
  /** Full object name of the base commit; the guide's `base-sha`. */
  baseSha: string;
  /** The guide's `diff-fingerprint`. */
  fingerprint: string;
  /** The arguments guide mode loads: the flags, then the base. */
  diffArgs: string[];
  /** Absolute review output path that was left out of the fingerprint. */
  outputPath: string;
}

/**
 * Loads the uncommitted diff with its base pinned, as guide mode does, and returns the
 * provenance an uncommitted guide records.
 */
export async function fingerprintUncommittedDiff(
  request: FingerprintRequest
): Promise<FingerprintResult> {
  const { cwd, flags, revision = 'HEAD', log } = request;
  if (revision.startsWith('-')) {
    throw new FingerprintError(`'${revision}' is not a revision`);
  }
  const repository = await gitValue(
    ['rev-parse', '--show-toplevel'],
    cwd,
    'not inside a git repository'
  );
  const baseSha = await gitValue(
    ['rev-parse', '--verify', '--quiet', `${revision}^{commit}`],
    repository,
    `'${revision}' does not name a commit`
  );

  const loaded = loadConfigWithProvenance({
    cwd,
    homeDir: request.homeDir,
    reportDiagnostic: log,
  });
  const outputPath = resolveOutputTarget(request.outputPath ?? null, loaded, cwd).path;
  const diffArgs = [...flags, baseSha];
  const { fingerprint } = await loadFingerprintedLocalReview(
    diffArgs,
    loaded.config,
    repository,
    log,
    { fingerprintExclusions: [resolve(cwd, request.guidePath), outputPath] }
  );
  if (fingerprint === null) {
    throw new FingerprintError(
      'self-review read no diff text (the diff may be over its size budget); cannot fingerprint it'
    );
  }
  return { baseSha, fingerprint, diffArgs, outputPath };
}

async function gitValue(args: string[], cwd: string, refusal: string): Promise<string> {
  try {
    return stripTrailingNewline(await executeGit(args, cwd));
  } catch (error) {
    if (error instanceof GitCommandError) throw new FingerprintError(refusal);
    throw error;
  }
}
