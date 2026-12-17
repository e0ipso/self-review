// packages/core/src/guide-local.ts
// Guide mode for local guides: find the repository that holds the pinned commits, load exactly
// the pinned diff through the ordinary local loader, and check an uncommitted guide's fingerprint.
// Shared by desktop and serve; failures are typed GuideModeErrors and nothing here exits.

import { createHash } from 'node:crypto';
import { realpath, stat } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { isolatedReporter } from './effect-diagnostics';
import { executeGit, GitCommandError, stripTrailingNewline } from './git';
import type { GitExecutionOptions } from './git';
import { GuideModeError, requireCommitSha } from './guide-mode';
import type { GuideSource } from './guide-mode';
import { reconcileGuide } from './guide-parser';
import { checkLoadingCancelled } from './local-loading-lifetime';
import { applyStagedUntrackedDefault } from './staged-untracked';
import { loadLocalReview } from './startup';
import type { LoadedLocalReview, LocalReviewDependencies, LocalReviewLoadOptions } from './startup';
import type { AppConfig, DiffFile, GuideLoadPayload, ReviewGuide } from './types';

export type LocalGuideSource = Extract<
  GuideSource,
  { kind: 'local-committed' | 'local-uncommitted' }
>;

/** The diagnostic an uncommitted guide gets when its fingerprint no longer matches. */
export const GUIDE_WORKING_TREE_CHANGED = 'Working tree changed since the guide was written.';

export interface ResolveGuideRepositoryOptions extends GitExecutionOptions {
  /** Named in errors. */
  guidePath: string;
}

/**
 * The root of the repository that holds every commit the guide pins: the one at `cwd` first, then
 * the guide's `repository` hint (resolved against `cwd`). Throws `commits-not-found` otherwise.
 */
export async function resolveGuideRepository(
  source: LocalGuideSource,
  cwd: string,
  options: ResolveGuideRepositoryOptions
): Promise<string> {
  const { guidePath } = options;
  const required: [name: string, sha: string][] =
    source.kind === 'local-committed'
      ? [
          ['base-sha', source.baseSha],
          ['head-sha', source.headSha],
        ]
      : [['base-sha', source.baseSha]];
  // Sources are plain data; never hand git an option-shaped revision.
  for (const [name, sha] of required) requireCommitSha(guidePath, name, sha);

  const candidates = [cwd];
  if (source.repository !== undefined) candidates.push(resolve(cwd, source.repository));
  const searched: string[] = [];
  for (const candidate of candidates) {
    checkLoadingCancelled(options.signal);
    const root = await repositoryRoot(candidate, options);
    if (root === null || searched.includes(root)) continue;
    searched.push(root);
    if (await holdsCommits(root, required, options)) return root;
  }

  const needs = required.map(([name, sha]) => `${name} ${sha}`).join(', ');
  const where = searched.length > 0 ? `searched ${searched.join(', ')}` : 'no git repository found';
  throw new GuideModeError(
    'commits-not-found',
    guidePath,
    `Cannot load guide ${guidePath}: guide commits not found in this repository; wrong ` +
      `repository, or fetch them first (needs ${needs}; ${where}).`
  );
}

async function repositoryRoot(dir: string, options: GitExecutionOptions): Promise<string | null> {
  // A missing cwd fails the spawn exactly like a missing git binary, so rule it out first.
  try {
    if (!(await stat(dir)).isDirectory()) return null;
  } catch {
    checkLoadingCancelled(options.signal);
    return null;
  }
  try {
    return stripTrailingNewline(await executeGit(['rev-parse', '--show-toplevel'], dir, options));
  } catch (error) {
    if (error instanceof GitCommandError) return null;
    throw error;
  }
}

async function holdsCommits(
  root: string,
  required: readonly [name: string, sha: string][],
  options: GitExecutionOptions
): Promise<boolean> {
  for (const [, sha] of required) {
    try {
      await executeGit(['cat-file', '-e', `${sha}^{commit}`], root, options);
    } catch (error) {
      if (error instanceof GitCommandError) return false;
      throw error;
    }
  }
  return true;
}

/** sha256 hex over the UTF-8 encoding of `diffText`. */
export function computeDiffFingerprint(diffText: string): string {
  return createHash('sha256').update(diffText, 'utf8').digest('hex');
}

export interface FingerprintedLocalReview extends LoadedLocalReview {
  /** The input configuration with the staged-mode untracked default applied. */
  config: AppConfig;
  /** Null when the loader read no diff text, for example output over the byte budget. */
  fingerprint: string | null;
}

export interface GuidedLoadOptions extends LocalReviewLoadOptions {
  /**
   * Absolute paths of self-review's own files: the guide, the output and the resume document. An
   * untracked file at one of them is left out of the fingerprint; the review still shows it.
   */
  fingerprintExclusions?: readonly string[];
}

/**
 * Loads a local git review and fingerprints what the loader read. Startup and the guide skill both
 * call this, so they hash the same bytes. The fingerprint is sha256 hex over the UTF-8 encoding of:
 *
 * 1. the `git diff` text the loader parsed (parser-compatible flags, run in the repository), then
 * 2. if the effective `showUntracked` is on, the synthetic patch of each untracked file the loader
 *    loaded, in load order and joined with `\n`, without the files in `fingerprintExclusions`.
 *
 * The skill excludes the guide and output paths it will write. Hosts exclude the guide, output and
 * resume paths.
 */
export async function loadFingerprintedLocalReview(
  gitDiffArgs: readonly string[],
  config: AppConfig,
  repository: string,
  log: (message: string) => void,
  options: GuidedLoadOptions = {},
  dependencies: LocalReviewDependencies = {}
): Promise<FingerprintedLocalReview> {
  const { fingerprintExclusions = [], ...loadOptions } = options;
  const effective = applyStagedUntrackedDefault(config, [...gitDiffArgs]);
  const excluded = new Set(await Promise.all(fingerprintExclusions.map(physicalPath)));
  const text: { tracked?: string; untracked: string[] } = { untracked: [] };
  const loaded = await loadLocalReview(
    { mode: 'git' },
    gitDiffArgs,
    effective,
    repository,
    log,
    {
      ...loadOptions,
      // The definition includes untracked additions, so the loader must always read them.
      includeUntracked: true,
      onDiffText: part => {
        if (part.kind === 'tracked') text.tracked = part.text;
        else if (!excluded.has(part.path)) text.untracked.push(part.text);
      },
    },
    dependencies
  );
  const untracked = effective.showUntracked ? text.untracked.join('\n') : '';
  const fingerprint =
    text.tracked === undefined ? null : computeDiffFingerprint(text.tracked + untracked);
  return { ...loaded, config: effective, fingerprint };
}

/** Git reports untracked files under the physical repository root, so match them there. */
async function physicalPath(path: string): Promise<string> {
  const absolute = resolve(path);
  try {
    return join(await realpath(dirname(absolute)), basename(absolute));
  } catch {
    return absolute;
  }
}

export interface GuidedLocalReviewRequest {
  /** Already validated by `loadGuideDocument`; it is reconciled, never read again. */
  guide: ReviewGuide;
  guidePath: string;
  source: LocalGuideSource;
}

export interface LoadedGuidedLocalReview extends LoadedLocalReview {
  guide: GuideLoadPayload;
  /** Root of the repository that held the pinned commits; the diff ran there. */
  repository: string;
  /** The argv that was loaded. */
  gitDiffArgs: string[];
  /** The input configuration with the staged-mode untracked default applied. */
  config: AppConfig;
}

/**
 * Loads exactly the diff a local guide pins. A committed guide loads `<base-sha> <head-sha>`, so
 * content comes from the head commit. An uncommitted guide loads its pinned args and, when the
 * fingerprint no longer matches, still loads with {@link GUIDE_WORKING_TREE_CHANGED}.
 */
export async function loadGuidedLocalReview(
  request: GuidedLocalReviewRequest,
  config: AppConfig,
  cwd: string,
  log: (message: string) => void,
  options: GuidedLoadOptions = {},
  dependencies: LocalReviewDependencies = {}
): Promise<LoadedGuidedLocalReview> {
  const { guide, guidePath, source } = request;
  log = isolatedReporter(log);
  checkLoadingCancelled(options.signal);
  const repository = await resolveGuideRepository(source, cwd, {
    guidePath,
    signal: options.signal,
    timeoutMs: options.timeoutMs,
    runner: options.runner,
  });

  let review: LoadedLocalReview;
  let gitDiffArgs: string[];
  let effective: AppConfig;
  if (source.kind === 'local-committed') {
    gitDiffArgs = [source.baseSha, source.headSha];
    effective = applyStagedUntrackedDefault(config, gitDiffArgs);
    const { fingerprintExclusions: _unused, ...loadOptions } = options;
    // Untracked working-tree files are not part of a commit pair.
    review = await loadLocalReview(
      { mode: 'git' },
      gitDiffArgs,
      effective,
      repository,
      log,
      { ...loadOptions, includeUntracked: false },
      dependencies
    );
  } else {
    gitDiffArgs = [...source.diffArgs];
    const {
      fingerprint,
      config: loadedConfig,
      ...loaded
    } = await loadFingerprintedLocalReview(
      gitDiffArgs,
      config,
      repository,
      log,
      options,
      dependencies
    );
    review = loaded;
    effective = loadedConfig;
    if (fingerprint !== null && fingerprint !== source.fingerprint) {
      review.payload.diagnostics = [
        ...(review.payload.diagnostics ?? []),
        GUIDE_WORKING_TREE_CHANGED,
      ];
      log(`Diff diagnostic: ${GUIDE_WORKING_TREE_CHANGED}`);
    }
  }
  checkLoadingCancelled(options.signal);

  return {
    ...review,
    guide: reconciledGuide(guide, review.payload.files),
    repository,
    gitDiffArgs,
    config: effective,
  };
}

function reconciledGuide(guide: ReviewGuide, files: readonly DiffFile[]): GuideLoadPayload {
  const payload: GuideLoadPayload = {
    groups: reconcileGuide(
      guide,
      files.map(file => file.newPath || file.oldPath)
    ),
  };
  if (guide.overview !== undefined) payload.overview = guide.overview;
  return payload;
}
