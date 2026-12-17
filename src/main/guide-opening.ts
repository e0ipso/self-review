// Opens a walkthrough guide by path: validate it, load exactly the diff it pins, and reconcile it
// against that diff. Startup and the Welcome guide card share this; each caller decides when to
// commit the result and who owns a PR/MR session.
import { parseForgeUrl } from '../../packages/core/src/forge-provider';
import { loadGuidedLocalReview } from '../../packages/core/src/guide-local';
import {
  classifyGuideSource,
  GuideModeError,
  loadGuideDocument,
} from '../../packages/core/src/guide-mode';
import type { GuideSource } from '../../packages/core/src/guide-mode';
import { guidePayloadForFiles } from '../../packages/core/src/guide-parser';
import { bootstrapRemoteDiff } from '../../packages/core/src/remote-mode';
import type { RemoteBootstrapResult } from '../../packages/core/src/remote-mode';
import type { LoadedLocalReview } from '../../packages/core/src/startup';
import type { AppConfig, GuideLoadPayload } from '../shared/types';

/** Same per-command bound as a local startup load. */
const GUIDE_GIT_TIMEOUT_MS = 30_000;

/** The pinned diff, its reconciled guide and, for a PR/MR guide, the remote session. */
export interface GuideReview extends LoadedLocalReview {
  /** The validated guide, reconciled against `payload.files`. */
  guide: GuideLoadPayload;
  /** The configuration the diff was loaded with (staged-mode untracked default applied). */
  config: AppConfig;
  /**
   * A PR/MR guide's session; `payload` and `identity` are its own. Its cleanup belongs to the
   * `openRemote` owner, which must release it if the caller does not adopt the review.
   */
  remote: RemoteBootstrapResult | null;
}

export interface GuideOpeningOptions {
  /** Launch directory: the repository search and the PR/MR clone lookup start here. */
  cwd: string;
  config: AppConfig;
  /** Resolved review output; an uncommitted guide's fingerprint leaves it out. */
  outputPath: string;
  /** Resolved `--resume-from` document, also left out of the fingerprint. */
  resumePath: string | null;
  signal: AbortSignal;
  /**
   * Runs a PR/MR bootstrap under the caller's remote lifetime, with the contract of
   * `RemoteLifetime.open`: the owner's controller cancels the bootstrap.
   */
  openRemote: (
    bootstrap: (controller: AbortController) => Promise<RemoteBootstrapResult>
  ) => Promise<RemoteBootstrapResult>;
  /** Loader diagnostics. Defaults to stderr. */
  log?: (message: string) => void;
}

export interface GuideOpeningDependencies {
  loadGuidedLocalReview: typeof loadGuidedLocalReview;
  bootstrapRemoteDiff: typeof bootstrapRemoteDiff;
}

const defaultDependencies: GuideOpeningDependencies = {
  loadGuidedLocalReview,
  bootstrapRemoteDiff,
};

/**
 * Reads and validates the guide once, then loads the diff it pins: a local guide through the
 * shared guided loader, a PR/MR guide by fetching its pinned SHAs. Commits nothing. Every refusal
 * is a `GuideModeError`; an unfetchable PR/MR commit is a `PinnedCommitUnavailableError`.
 */
export async function openGuideReview(
  guidePath: string,
  options: GuideOpeningOptions,
  dependencies: Partial<GuideOpeningDependencies> = {}
): Promise<GuideReview> {
  const deps = { ...defaultDependencies, ...dependencies };
  const { cwd, config, signal } = options;
  const guide = await loadGuideDocument(guidePath, { signal });
  const source = classifyGuideSource(guide, guidePath);

  if (source.kind === 'remote') {
    requireMatchingForge(source, guidePath);
    const pinned = { baseSha: source.baseSha, headSha: source.headSha };
    const remote = await options.openRemote(controller =>
      deps.bootstrapRemoteDiff(
        source.url,
        cwd,
        config.ignore,
        {},
        { signal: AbortSignal.any([signal, controller.signal]), pinned }
      )
    );
    signal.throwIfAborted();
    return {
      payload: remote.payload,
      identity: remote.identity,
      guide: guidePayloadForFiles(guide, remote.payload.files),
      config,
      remote,
    };
  }

  const loaded = await deps.loadGuidedLocalReview(
    { guide, guidePath, source },
    config,
    cwd,
    options.log ?? (message => console.error(`[main] ${message}`)),
    {
      signal,
      timeoutMs: GUIDE_GIT_TIMEOUT_MS,
      fingerprintExclusions: [
        guidePath,
        options.outputPath,
        ...(options.resumePath === null ? [] : [options.resumePath]),
      ],
    }
  );
  return {
    payload: loaded.payload,
    identity: loaded.identity,
    loadedReview: loaded.loadedReview,
    guide: loaded.guide,
    config: loaded.config,
    remote: null,
  };
}

/** The forge decides which CLI fetches threads, so the URL and `remote-forge` must agree. */
function requireMatchingForge(
  source: Extract<GuideSource, { kind: 'remote' }>,
  guidePath: string
): void {
  const parsed = parseForgeUrl(source.url);
  const problem =
    parsed === null
      ? `remote-url ${source.url} is not a GitHub pull request or GitLab merge request URL`
      : parsed.forge !== source.forge
        ? `remote-forge ${source.forge} does not match remote-url ${source.url}, a ${parsed.forge} URL`
        : null;
  if (problem === null) return;
  throw new GuideModeError(
    'invalid-provenance',
    guidePath,
    `Guide ${guidePath} has unusable provenance (${problem}); regenerate the guide with the ` +
      'self-review-guide skill.'
  );
}
