// materializer.ts
// Clone-aware diff materializer: turns a parsed forge URL into a local git
// context. Reuses an existing matching clone (fetch only, no working-tree
// changes) or creates a disposable blobless clone under the OS temp root,
// then reports the resolved base/head SHAs so downstream code can run the
// existing local git-mode pipeline over `baseSha...headSha`. A guide's pinned
// SHAs are fetched by object id instead of reading the live refs.
//
// Every run owns its snapshot: base and head are fetched into
// `refs/self-review/<session>/base|head` and the SHAs read from exactly those refs,
// so concurrent sessions never see each other's SHAs (R16). Every git command runs
// under the session's `AbortSignal` and a per-command timeout.
//
// All git interaction goes through an injectable command runner (the same
// shape providers use) so unit tests never spawn real git. This module never
// talks to a forge API: head refs come from the forges' well-known git refs
// (`refs/pull/N/head`, `refs/merge-requests/N/head`) over plain git.

import type { DiagnosticReporter } from './diagnostics';
import { isolatedReporter } from './effect-diagnostics';
import { randomUUID } from 'crypto';
import { nodeTemporaryCloneStorage } from './remote-temp';
import type { TemporaryCloneStorage } from './remote-temp';
export { nodeTemporaryCloneStorage } from './remote-temp';
export type { TemporaryCloneStorage } from './remote-temp';
import { FULL_COMMIT_SHA } from './commit-sha';
import { stripTrailingNewline } from './git';
import { defaultGitRunner } from './command-runner';
export { defaultGitRunner } from './command-runner';
import { CommandCancelledError } from './forge-provider';
import { FORGE_DEFINITIONS } from './forge-definitions';
import type {
  ForgeCommandOptions,
  ForgeCommandResult,
  ForgeCommandRunner,
  ForgeUrl,
} from './forge-provider';

/** How the local git context was obtained. */
export type MaterializeMode = 'existing-clone' | 'temp-clone';

/** The PR/MR commits a guide recorded as `remote-base-sha` and `remote-head-sha`. */
export interface PinnedRemoteShas {
  readonly baseSha: string;
  readonly headSha: string;
}

/** What to fetch: the live base branch (by name) and PR/MR head ref, or two pinned commits. */
export type MaterializeTarget = string | PinnedRemoteShas;

/** Which side of a pinned snapshot a commit is. */
export type PinnedShaRole = 'base' | 'head';

/**
 * A pinned PR/MR commit could not be fetched by id, or the fetched object is not a commit. The
 * message carries git's own output, since an authentication failure looks the same to git.
 */
export class PinnedCommitUnavailableError extends Error {
  readonly role: PinnedShaRole;
  readonly sha: string;

  constructor(role: PinnedShaRole, sha: string, source: string, detail: string) {
    super(
      `Cannot fetch the pinned ${role} commit ${sha} from ${source}. ` +
        'The commit may be gone after a force-push or garbage collection. ' +
        'Regenerate the guide, or fetch the commit into a local clone of the repository ' +
        `and run self-review from that clone.\n\n${detail}`
    );
    this.name = 'PinnedCommitUnavailableError';
    this.role = role;
    this.sha = sha;
  }
}

/** Result of materializing a forge URL into a local git context. */
export interface MaterializeResult {
  /** Root of the git repository to run the diff pipeline in. */
  repoPath: string;
  /** Resolved SHA of the PR/MR base branch tip, or the pinned base. */
  baseSha: string;
  /** Resolved SHA of the live remote PR/MR head, or the pinned head. */
  headSha: string;
  mode: MaterializeMode;
  /**
   * Refs this session created in a reused clone and deletes on cleanup; empty for a temp clone.
   */
  ownedRefs: readonly string[];
  /**
   * Removes the temp clone (synchronously, before the first await, so an `exit`
   * handler that cannot wait still gets that far) and deletes the session's refs
   * from a reused clone. Idempotent, never rejects; a failed deletion goes to stderr.
   * A caller that opts into cleanupAsync must await that disposal: while it is in flight,
   * cleanup joins the same deletion rather than starting a competing synchronous removal.
   */
  cleanup: () => Promise<void>;
  /** Nonblocking normal disposal; concurrent calls share one attempt and failures can be retried. */
  cleanupAsync?: () => Promise<void>;
}

/** A local clone whose fetch remote matches the requested forge repository. */
export interface ExistingClone {
  repoPath: string;
  remoteName: string;
}

export interface MaterializeOptions {
  /** Authoritative owner of temporary clone creation and both removal modes. */
  temporaryClones?: TemporaryCloneStorage;
  /** Per-call progress and cleanup diagnostics. Defaults to stderr; must not throw. */
  reportDiagnostic?: DiagnosticReporter;
  /**
   * Aborting kills the command in flight and rejects with {@link CommandCancelledError}; the temp
   * clone is removed first.
   */
  signal?: AbortSignal;
  /** Defaults to {@link DEFAULT_GIT_COMMAND_TIMEOUT_MS}. */
  commandTimeoutMs?: number;
}

/**
 * Generous because a blobless clone over a slow link is legitimately slow; tighter hosts abort via
 * the signal.
 */
export const DEFAULT_GIT_COMMAND_TIMEOUT_MS = 10 * 60 * 1000;

const CLEANUP_COMMAND_TIMEOUT_MS = 15_000;

const AUTH_HINT =
  'Hint: if this repository is private or requires authentication, run ' +
  '`gh auth setup-git` (GitHub) or `glab auth git-credential` (GitLab) to ' +
  'wire your CLI credentials into git.';

/** Well-known git ref for the PR/MR head on each forge. */
function headRefFor(url: ForgeUrl): string {
  return FORGE_DEFINITIONS[url.forge].headRef(url.number);
}

/**
 * HTTPS clone URL for the forge repository. Git's credential machinery
 * (helpers, `gh auth setup-git`) handles auth; no transport selection here.
 */
function cloneUrlFor(url: ForgeUrl): string {
  return `https://${url.host}/${url.owner}/${url.repo}.git`;
}

/** The refs one session fetches into. Unique per call. */
function sessionRefs(): { base: string; head: string } {
  const session = randomUUID();
  return {
    base: `refs/self-review/${session}/base`,
    head: `refs/self-review/${session}/head`,
  };
}

/** A git runner bound to one session's bounds: `git <args>` under its signal and timeout. */
type SessionGit = (args: string[]) => Promise<ForgeCommandResult>;

function bindGit(runner: ForgeCommandRunner, options: MaterializeOptions): SessionGit {
  const commandOptions: ForgeCommandOptions = {
    signal: options.signal,
    gitEnvironment: 'isolated',
    timeoutMs: options.commandTimeoutMs ?? DEFAULT_GIT_COMMAND_TIMEOUT_MS,
  };
  return args => {
    // A scripted runner may ignore the signal; the answer must not depend on the runner.
    if (options.signal?.aborted) {
      return Promise.reject(new CommandCancelledError('aborted', 'git', args));
    }
    return runner('git', args, commandOptions);
  };
}

function gitFailureMessage(
  what: string,
  result: ForgeCommandResult,
  withAuthHint: boolean
): string {
  const stderr = result.stderr.trim();
  const lines = [
    `git ${what} failed (exit code ${result.exitCode})${stderr ? `:\n${stderr}` : ''}`,
  ];
  if (withAuthHint) {
    lines.push('', AUTH_HINT);
  }
  return lines.join('\n');
}

function gitFailure(what: string, result: ForgeCommandResult, withAuthHint: boolean): Error {
  return new Error(gitFailureMessage(what, result, withAuthHint));
}

/** Strip a trailing `.git` and trailing slashes from a repo path. */
function stripRepoPath(repoPath: string): string {
  return repoPath.replace(/\/+$/, '').replace(/\.git$/i, '');
}

/**
 * Normalize a git remote URL (SSH scp-style, ssh://, http(s)://) into a
 * comparable `{ host, path }` pair, or `null` when unrecognized.
 */
function normalizeRemoteUrl(raw: string): { host: string; path: string } | null {
  const trimmed = raw.trim();
  if (trimmed.includes('://')) {
    try {
      const parsed = new URL(trimmed);
      return {
        host: parsed.host.toLowerCase(),
        path: stripRepoPath(parsed.pathname.replace(/^\/+/, '')).toLowerCase(),
      };
    } catch {
      return null;
    }
  }
  // scp-style: [user@]host:path
  const scp = /^(?:[^@\s]+@)?([^:/\s]+):(.+)$/.exec(trimmed);
  if (scp) {
    return {
      host: scp[1].toLowerCase(),
      path: stripRepoPath(scp[2].replace(/^\/+/, '')).toLowerCase(),
    };
  }
  return null;
}

/**
 * Parse `git remote -v` output and return the name of the first remote whose
 * fetch URL matches the forge URL's host and owner/repo, or `null`.
 */
function findMatchingRemote(remoteVOutput: string, url: ForgeUrl): string | null {
  const wantedHost = url.host.toLowerCase();
  const wantedPath = `${url.owner}/${url.repo}`.toLowerCase();
  for (const line of remoteVOutput.split('\n')) {
    const match = /^(\S+)\t(.+?)\s+\(fetch\)$/.exec(line.trim());
    if (!match) continue;
    const normalized = normalizeRemoteUrl(match[2]);
    if (normalized && normalized.host === wantedHost && normalized.path === wantedPath) {
      return match[1];
    }
  }
  return null;
}

async function revParse(git: SessionGit, repoPath: string, ref: string): Promise<string> {
  const result = await git(['-C', repoPath, 'rev-parse', ref]);
  if (result.exitCode !== 0) {
    throw gitFailure(`rev-parse ${ref}`, result, false);
  }
  return result.stdout.trim();
}

type SessionRefs = { base: string; head: string };
type SnapshotShas = { baseSha: string; headSha: string };

// A session fetch writes only its own refs: no tags, FETCH_HEAD or submodule fetches.
const SESSION_FETCH_FLAGS = [
  '--refmap=',
  '--no-tags',
  '--no-write-fetch-head',
  '--recurse-submodules=no',
];

/** Labels for one fetch's errors. */
interface FetchLabels {
  /** The live fetch's failure label. */
  live: string;
  /** The repository the fetch reads, named for pinned-commit errors. */
  source: string;
}

/** One fetch into this session's refs, SHAs read back from exactly those refs. */
async function fetchSnapshot(
  git: SessionGit,
  repoPath: string,
  remote: string,
  url: ForgeUrl,
  baseBranch: string,
  refs: SessionRefs,
  failureLabel: string
): Promise<SnapshotShas> {
  // Forced refspecs are fine: these refs are ours alone.
  const fetch = await git([
    '-C',
    repoPath,
    'fetch',
    ...SESSION_FETCH_FLAGS,
    remote,
    `+refs/heads/${baseBranch}:${refs.base}`,
    `+${headRefFor(url)}:${refs.head}`,
  ]);
  if (fetch.exitCode !== 0) {
    throw gitFailure(failureLabel, fetch, true);
  }
  return {
    baseSha: await revParse(git, repoPath, refs.base),
    headSha: await revParse(git, repoPath, refs.head),
  };
}

/**
 * Each pinned commit fetched by object id into this session's refs, then checked to be a commit.
 * One fetch per commit, so the error names the commit that is missing.
 */
async function fetchPinnedSnapshot(
  git: SessionGit,
  repoPath: string,
  remote: string,
  pinned: PinnedRemoteShas,
  refs: SessionRefs,
  source: string
): Promise<SnapshotShas> {
  for (const [role, sha] of pinnedCommits(pinned)) {
    const fetch = await git([
      '-C',
      repoPath,
      'fetch',
      ...SESSION_FETCH_FLAGS,
      remote,
      `+${sha}:${refs[role]}`,
    ]);
    if (fetch.exitCode !== 0) {
      throw new PinnedCommitUnavailableError(
        role,
        sha,
        source,
        gitFailureMessage('fetch', fetch, true)
      );
    }
    const verify = await git(['-C', repoPath, 'cat-file', '-e', `${sha}^{commit}`]);
    if (verify.exitCode !== 0) {
      throw new PinnedCommitUnavailableError(
        role,
        sha,
        source,
        gitFailureMessage(`cat-file -e ${sha}^{commit}`, verify, false)
      );
    }
  }
  return { baseSha: pinned.baseSha, headSha: pinned.headSha };
}

function fetchTarget(
  git: SessionGit,
  repoPath: string,
  remote: string,
  url: ForgeUrl,
  target: MaterializeTarget,
  refs: SessionRefs,
  labels: FetchLabels
): Promise<SnapshotShas> {
  return typeof target === 'string'
    ? fetchSnapshot(git, repoPath, remote, url, target, refs, labels.live)
    : fetchPinnedSnapshot(git, repoPath, remote, target, refs, labels.source);
}

/** Head first: a force-push is what most often drops a pinned commit. */
function pinnedCommits(pinned: PinnedRemoteShas): ReadonlyArray<readonly [PinnedShaRole, string]> {
  return [
    ['head', pinned.headSha],
    ['base', pinned.baseSha],
  ];
}

/** Only a full object id may reach git's argv: anything else names a ref or reads as an option. */
function assertPinnedShas(pinned: PinnedRemoteShas): void {
  for (const [role, sha] of pinnedCommits(pinned)) {
    if (!FULL_COMMIT_SHA.test(sha)) {
      throw new Error(
        `Invalid pinned ${role} SHA ${JSON.stringify(sha)}: expected a full lowercase hex commit id.`
      );
    }
  }
}

/**
 * Detect an existing clone: when `cwd` is inside a git repository with a
 * remote matching the forge URL, return `{ repoPath, remoteName }`.
 */
export async function detectExistingClone(
  url: ForgeUrl,
  cwd: string,
  runner: ForgeCommandRunner = defaultGitRunner,
  options: MaterializeOptions = {}
): Promise<ExistingClone | null> {
  const git = bindGit(runner, options);
  const toplevel = await git(['-C', cwd, 'rev-parse', '--show-toplevel']);
  if (toplevel.exitCode !== 0) {
    return null;
  }
  // A blanket .trim() would eat whitespace that is part of the actual path
  // (SR-0047, same defect class as SR-0036's git.ts fix), reporting a root
  // short of what's on disk and breaking the `remote -v` call right after.
  const repoPath = stripTrailingNewline(toplevel.stdout);
  const remotes = await git(['-C', repoPath, 'remote', '-v']);
  if (remotes.exitCode !== 0) {
    return null;
  }
  const remoteName = findMatchingRemote(remotes.stdout, url);
  return remoteName === null ? null : { repoPath, remoteName };
}

async function materializeIntoExistingClone(
  runner: ForgeCommandRunner,
  options: MaterializeOptions,
  url: ForgeUrl,
  target: MaterializeTarget,
  repoPath: string,
  remoteName: string
): Promise<MaterializeResult> {
  const reportDiagnostic = isolatedReporter(options.reportDiagnostic);
  reportDiagnostic(`self-review: reusing existing clone at ${repoPath} (remote "${remoteName}")`);
  const git = bindGit(runner, options);
  const refs = sessionRefs();
  const ownedRefs = [refs.base, refs.head];

  // Not under the session signal: an aborted session must still release its refs.
  const pendingRefs = new Set(ownedRefs);
  let releasing: Promise<void> | undefined;
  const releaseRefs = async (): Promise<void> => {
    for (const ref of pendingRefs) {
      try {
        const result = await runner('git', ['-C', repoPath, 'update-ref', '-d', ref], {
          timeoutMs: CLEANUP_COMMAND_TIMEOUT_MS,
          gitEnvironment: 'isolated',
        });
        if (result.exitCode !== 0) {
          reportCleanupDiagnostic(
            reportDiagnostic,
            `self-review: could not delete ${ref} in ${repoPath}: ${result.stderr.trim()}`
          );
        } else {
          pendingRefs.delete(ref);
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        reportCleanupDiagnostic(
          reportDiagnostic,
          `self-review: could not delete ${ref} in ${repoPath}: ${message}`
        );
      }
    }
  };

  const cleanup = (): Promise<void> => {
    releasing ??= releaseRefs().finally(() => {
      releasing = undefined;
    });
    return releasing;
  };

  // Namespaced refs only: no checkout, branch or working-tree change. A part-way
  // failure may have created one ref, so release them before rethrowing.
  try {
    const { baseSha, headSha } = await fetchTarget(git, repoPath, remoteName, url, target, refs, {
      live: `fetch from remote "${remoteName}"`,
      source: `remote "${remoteName}" (${cloneUrlFor(url)})`,
    });
    return { repoPath, baseSha, headSha, mode: 'existing-clone', ownedRefs, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

async function materializeIntoTempClone(
  runner: ForgeCommandRunner,
  options: MaterializeOptions,
  url: ForgeUrl,
  target: MaterializeTarget
): Promise<MaterializeResult> {
  const git = bindGit(runner, options);
  const reportDiagnostic = isolatedReporter(options.reportDiagnostic);
  // This run creates the directory, so cleanup may only ever remove it; it is owned
  // from here on, before any git runs.
  const storage = options.temporaryClones ?? nodeTemporaryCloneStorage;
  const tempDir = await storage.create();
  let removed = false;
  let removing: Promise<void> | undefined;
  const failed = (error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    reportDiagnostic(`self-review: could not remove ${tempDir}: ${message}`);
  };
  const cleanupAsync = (): Promise<void> => {
    if (removed) return Promise.resolve();
    removing ??= Promise.resolve().then(async () => {
      try {
        await storage.remove(tempDir);
        removed = true;
      } catch (error) {
        failed(error);
      } finally {
        removing = undefined;
      }
    });
    return removing;
  };
  const cleanup = (): Promise<void> => {
    if (removed) return Promise.resolve();
    // Do not start a competing recursive deletion when normal disposal is already running.
    if (removing) return removing;
    try {
      storage.removeSync(tempDir);
      removed = true;
    } catch (error) {
      failed(error);
    }
    return Promise.resolve();
  };

  try {
    reportDiagnostic(`self-review: created temporary blobless clone at ${tempDir}`);
    const cloneUrl = cloneUrlFor(url);
    // Blobless, never shallow: --depth would break merge-base computation. A pinned session skips
    // the checkout, since nothing reads the default branch's files.
    const checkout = typeof target === 'string' ? [] : ['--no-checkout'];
    const clone = await git(['clone', '--filter=blob:none', ...checkout, cloneUrl, tempDir]);
    if (clone.exitCode !== 0) {
      throw gitFailure(`clone of ${cloneUrl}`, clone, true);
    }
    const { baseSha, headSha } = await fetchTarget(
      git,
      tempDir,
      'origin',
      url,
      target,
      sessionRefs(),
      { live: `fetch of ${headRefFor(url)}`, source: cloneUrl }
    );
    return {
      repoPath: tempDir,
      baseSha,
      headSha,
      mode: 'temp-clone',
      ownedRefs: [],
      cleanup,
      cleanupAsync,
    };
  } catch (error) {
    await cleanupAsync();
    throw error;
  }
}

/**
 * Materialize a forge PR/MR into a local git context.
 *
 * When `cwd` is inside a git repository with a remote matching the forge
 * URL (SSH and HTTPS forms recognized, `.git` suffix tolerated), the base
 * branch and PR/MR head refs are fetched into that clone under
 * `refs/self-review/<session>/` (read-only for the working tree; `cleanup()`
 * deletes exactly those two refs). Otherwise a blobless clone is created in a
 * unique directory under the OS temp root and `cleanup()` removes it. Callers
 * that already detected a clone may pass it to skip the git probes.
 *
 * `target` is the base branch name for the live PR/MR. The returned `headSha`
 * is then the live remote head, so callers can compare it against a recorded
 * `remote-head-sha` for drift detection. With {@link PinnedRemoteShas}, each
 * commit is fetched by object id into the same session refs instead, and the
 * temporary clone is made without a checkout; a commit that cannot be fetched
 * throws {@link PinnedCommitUnavailableError}.
 */
export async function materialize(
  url: ForgeUrl,
  target: MaterializeTarget,
  cwd: string,
  runner: ForgeCommandRunner = defaultGitRunner,
  existingClone?: ExistingClone | null,
  options: MaterializeOptions = {}
): Promise<MaterializeResult> {
  if (options.signal?.aborted) {
    throw new CommandCancelledError('aborted', 'git', ['materialize', cloneUrlFor(url)]);
  }
  if (typeof target !== 'string') assertPinnedShas(target);
  const existing =
    existingClone === undefined
      ? await detectExistingClone(url, cwd, runner, options)
      : existingClone;
  if (existing) {
    return materializeIntoExistingClone(
      runner,
      options,
      url,
      target,
      existing.repoPath,
      existing.remoteName
    );
  }
  return materializeIntoTempClone(runner, options, url, target);
}

/**
 * Git-only fallback for the base branch when no forge CLI is available:
 * resolves the remote's default branch from its HEAD symref via
 * `git ls-remote --symref <remote> HEAD`. When an existing matching clone
 * is supplied, the configured remote is used so its SSH/HTTPS transport
 * and credentials are preserved. Otherwise the forge HTTPS URL is used.
 * No forge API involved.
 */
export async function resolveRemoteDefaultBranch(
  url: ForgeUrl,
  runner: ForgeCommandRunner = defaultGitRunner,
  existing: ExistingClone | null = null,
  options: MaterializeOptions = {}
): Promise<string> {
  const git = bindGit(runner, options);
  const cloneUrl = cloneUrlFor(url);
  const remote = existing?.remoteName ?? cloneUrl;
  // Errors must identify the repository; a bare alias such as "origin"
  // does not say which repository the lookup was made against.
  const label = existing ? `${remote} (${cloneUrl})` : cloneUrl;
  const args = existing
    ? ['-C', existing.repoPath, 'ls-remote', '--symref', remote, 'HEAD']
    : ['ls-remote', '--symref', remote, 'HEAD'];
  const result = await git(args);
  if (result.exitCode !== 0) {
    throw gitFailure(`ls-remote of ${label}`, result, true);
  }
  const match = /^ref:\s+refs\/heads\/(\S+)\s+HEAD$/m.exec(result.stdout);
  if (!match) {
    throw new Error(
      `Failed to resolve the default branch of ${label}: ` +
        'git ls-remote returned no HEAD symref.'
    );
  }
  return match[1];
}

// A presentation failure must never interrupt resource release or replace its primary outcome.
function reportCleanupDiagnostic(report: DiagnosticReporter, message: string): void {
  try {
    report(message);
  } catch {
    /* Cleanup is best effort and never rejects. */
  }
}
