// Resolves the two snapshots a `git diff` compares, once at load, so later reads (an image
// preview of a staged review) use those bytes and not the working tree. A shape this
// module cannot vouch for is `unknown`, and a read from it fails visibly.

import { realpathSync } from 'fs';
import * as path from 'path';
import type { ReviewSourceIdentity, ReviewSourceSide } from './types';
import { describeDiffPathRelativity } from './git-argument-policy';
import { describeGitDiffSides, type GitDiffSideSpec } from './git-diff-sides';
import { executeGit, type GitExecutionOptions } from './git';
import { checkLoadingCancelled } from './local-loading-lifetime';
import { isCommandCancelled } from './forge-provider';

export { describeGitDiffSides } from './git-diff-sides';
export type { GitDiffSideSpec, GitDiffSides } from './git-diff-sides';

async function gitOutput(
  repository: string,
  args: string[],
  options: GitExecutionOptions
): Promise<string | null> {
  try {
    return (await executeGit(args, repository, options)).replace(/\r?\n$/, '');
  } catch (error) {
    if (isCommandCancelled(error)) throw error;
    return null;
  }
}

const SHA_PATTERN = /^[0-9a-f]{40,64}$/;

async function resolveCommit(
  repository: string,
  rev: string,
  options: GitExecutionOptions
): Promise<string | null> {
  // `--end-of-options` keeps a leading `-` from being an option; `^{commit}` refuses a blob or
  // tree.
  const sha = await gitOutput(
    repository,
    ['rev-parse', '--verify', '--quiet', '--end-of-options', `${rev}^{commit}`],
    options
  );
  return sha !== null && SHA_PATTERN.test(sha) ? sha : null;
}

async function resolveSide(
  repository: string,
  spec: GitDiffSideSpec,
  options: GitExecutionOptions
): Promise<ReviewSourceSide> {
  switch (spec.kind) {
    case 'working-tree':
    case 'index':
    case 'unknown':
      return spec;
    case 'revision': {
      const sha = await resolveCommit(repository, spec.rev, options);
      if (sha !== null) return { kind: 'commit', sha };
      // An implicit HEAD resolving to nothing is an unborn branch: the empty tree.
      if (spec.implicit) return { kind: 'none' };
      return { kind: 'unknown', reason: `${spec.rev} does not name a commit` };
    }
    case 'merge-base': {
      const sha = await gitOutput(repository, ['merge-base', spec.left, spec.right], options);
      if (sha !== null && SHA_PATTERN.test(sha)) return { kind: 'commit', sha };
      return {
        kind: 'unknown',
        reason: `no merge base between ${spec.left} and ${spec.right}`,
      };
    }
  }
}

export function canonicalSourcePath(target: string): string {
  try {
    return realpathSync(target);
  } catch {
    return path.resolve(target);
  }
}

/**
 * `ReviewSourceIdentity.pathPrefix`: empty for root-relative output, the
 * `--relative=<dir>` directory without trailing slashes, or for bare `--relative`
 * the launch directory under the root (empty when outside the work tree, as in git).
 */
export function resolveReviewedPathPrefix(
  gitDiffArgv: readonly string[],
  sourceRoot: string,
  invocationCwd: string,
  canonical: (target: string) => string = canonicalSourcePath
): string {
  const relative = describeDiffPathRelativity(gitDiffArgv);
  switch (relative.kind) {
    case 'root':
      return '';
    case 'directory':
      return relative.directory.replace(/\/+$/, '');
    case 'cwd': {
      const fromRoot = path.relative(canonical(sourceRoot), canonical(invocationCwd));
      if (fromRoot === '' || fromRoot.startsWith('..') || path.isAbsolute(fromRoot)) return '';
      return fromRoot.split(path.sep).join('/');
    }
  }
}

/** The one mapping every reader, Apply and re-diff uses, so they all name the same file. */
export function rootRelativeReviewedPath(
  identity: Pick<ReviewSourceIdentity, 'pathPrefix'>,
  filePath: string
): string {
  return identity.pathPrefix === '' ? filePath : `${identity.pathPrefix}/${filePath}`;
}

export interface GitSourceIdentityOptions extends GitExecutionOptions {
  /** Supplied source path resolution; never falls back to native realpath. */
  sourcePaths?: LocalSourcePaths;
  repository: string;
  gitDiffArgv: readonly string[];
  /** Defaults to the process's working directory. */
  invocationCwd?: string;
  /** `'remote'` for a materialized PR/MR; the git-mode machinery is the same. */
  mode?: 'git' | 'remote';
}

/** Resolves commits once. Unresolvable revisions become `unknown`; cancellation rejects. */
export async function resolveGitSourceIdentity(
  options: GitSourceIdentityOptions
): Promise<ReviewSourceIdentity> {
  const sides = describeGitDiffSides(options.gitDiffArgv);
  const repository = options.repository;
  const [oldSide, newSide] = await Promise.all([
    resolveSide(repository, sides.oldSide, options),
    resolveSide(repository, sides.newSide, options),
  ]);
  const emptyTreeSha =
    oldSide.kind === 'none' || newSide.kind === 'none'
      ? await gitOutput(repository, ['hash-object', '-t', 'tree', '--stdin'], options)
      : null;
  const invocationCwd = options.invocationCwd ?? process.cwd();
  const sourceRoot = options.sourcePaths
    ? await canonicalLocalPath(repository, options.sourcePaths, options.signal)
    : canonicalSourcePath(repository);
  const physicalCwd =
    options.sourcePaths && describeDiffPathRelativity(options.gitDiffArgv).kind === 'cwd'
      ? await canonicalLocalPath(invocationCwd, options.sourcePaths, options.signal)
      : invocationCwd;
  return {
    mode: options.mode ?? 'git',
    ...(emptyTreeSha !== null && SHA_PATTERN.test(emptyTreeSha) ? { emptyTreeSha } : {}),
    sourceRoot,
    invocationCwd,
    gitDiffArgv: [...options.gitDiffArgv],
    pathPrefix: resolveReviewedPathPrefix(
      options.gitDiffArgv,
      sourceRoot,
      physicalCwd,
      options.sourcePaths ? target => target : canonicalSourcePath
    ),
    oldSide,
    newSide,
  };
}

export interface LocalSourceIdentityOptions {
  type: 'directory' | 'file';
  sourcePath: string;
  /** Defaults to the process's working directory. */
  invocationCwd?: string;
}

/**
 * Everything is an addition, so the old side is `none`. A single-file review follows a
 * symlink the user named, recording its target once; its root is the parent of the path as given.
 */
export function resolveLocalSourceIdentity(
  options: LocalSourceIdentityOptions
): ReviewSourceIdentity {
  return localIdentity(options, canonicalSourcePath);
}

/** The path role a local load needs; a supplied provider owns every canonicalization. */
export interface LocalSourcePaths {
  realpath(target: string): Promise<string>;
}

/** Async identity resolution for supplied sources; the synchronous public form stays native. */
export async function resolveLocalSourceIdentityAsync(
  options: LocalSourceIdentityOptions,
  paths: LocalSourcePaths,
  signal?: AbortSignal
): Promise<ReviewSourceIdentity> {
  const canonical = (target: string) => canonicalLocalPath(target, paths, signal);
  const root = await canonical(
    options.type === 'file' ? path.dirname(options.sourcePath) : options.sourcePath
  );
  const file = options.type === 'file' ? await canonical(options.sourcePath) : undefined;
  return localIdentity(options, target =>
    target === options.sourcePath && file !== undefined ? file : root
  );
}

function localIdentity(
  options: LocalSourceIdentityOptions,
  canonical: (target: string) => string
): ReviewSourceIdentity {
  const invocationCwd = options.invocationCwd ?? process.cwd();
  if (options.type === 'directory') {
    return {
      mode: 'directory',
      sourceRoot: canonical(options.sourcePath),
      invocationCwd,
      gitDiffArgv: [],
      pathPrefix: '',
      oldSide: { kind: 'none' },
      newSide: { kind: 'directory' },
    };
  }
  return {
    mode: 'file',
    sourceRoot: canonical(path.dirname(options.sourcePath)),
    invocationCwd,
    gitDiffArgv: [],
    pathPrefix: '',
    oldSide: { kind: 'none' },
    newSide: { kind: 'file', path: canonical(options.sourcePath) },
  };
}

async function canonicalLocalPath(
  target: string,
  paths: LocalSourcePaths,
  signal?: AbortSignal
): Promise<string> {
  checkLoadingCancelled(signal);
  try {
    const result = await paths.realpath(target);
    checkLoadingCancelled(signal);
    return result;
  } catch {
    checkLoadingCancelled(signal);
    // Keep per-path diagnostics without consulting a different filesystem.
    return path.resolve(target);
  }
}
