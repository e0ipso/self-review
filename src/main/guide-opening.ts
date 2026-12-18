// Opens a walkthrough guide by path and loads exactly the diff it pins. Startup and the Welcome
// guide card share this; each caller commits the result and owns any PR/MR session.
import { parseForgeUrl } from '../../packages/core/src/forge-provider';
import { loadGuidedLocalReview } from '../../packages/core/src/guide-local';
import {
  classifyGuideSource,
  GuideModeError,
  loadGuideDocument,
} from '../../packages/core/src/guide-mode';
import { guidePayloadForFiles } from '../../packages/core/src/guide-parser';
import { bootstrapRemoteDiff } from '../../packages/core/src/remote-mode';
import type { RemoteBootstrapResult } from '../../packages/core/src/remote-mode';
import type { LoadedLocalReview } from '../../packages/core/src/startup';
import type { AppConfig, GuideLoadPayload } from '../shared/types';

export interface GuideReview extends LoadedLocalReview {
  guide: GuideLoadPayload;
  /** The configuration the diff was loaded with (staged-mode untracked default applied). */
  config: AppConfig;
  /** A PR/MR guide's session; the `openRemote` owner releases it if the review is not adopted. */
  remote: RemoteBootstrapResult | null;
}

export interface GuideOpeningOptions {
  cwd: string;
  config: AppConfig;
  /** The output and resume paths stay out of an uncommitted guide's fingerprint. */
  outputPath: string;
  resumePath: string | null;
  signal: AbortSignal;
  /** Runs a PR/MR bootstrap under the caller's remote lifetime (`RemoteLifetime.open`). */
  openRemote: (
    bootstrap: (controller: AbortController) => Promise<RemoteBootstrapResult>
  ) => Promise<RemoteBootstrapResult>;
}

/** Commits nothing. Refusals are `GuideModeError`s. */
export async function openGuideReview(
  guidePath: string,
  options: GuideOpeningOptions
): Promise<GuideReview> {
  const { cwd, config, signal } = options;
  const guide = await loadGuideDocument(guidePath, { signal, outputPath: options.outputPath });
  const source = classifyGuideSource(guide, guidePath);

  if (source.kind === 'remote') {
    // The URL decides which forge CLI fetches threads, so it must agree with `remote-forge`.
    const forge = parseForgeUrl(source.url)?.forge;
    if (forge !== source.forge) {
      const problem = forge
        ? `remote-forge ${source.forge} does not match remote-url ${source.url}, a ${forge} URL`
        : `remote-url ${source.url} is not a GitHub pull request or GitLab merge request URL`;
      throw new GuideModeError(
        'invalid-provenance',
        guidePath,
        `Guide ${guidePath} has unusable provenance (${problem}); regenerate the guide with the ` +
          'self-review-guide skill.'
      );
    }
    const pinned = { baseSha: source.baseSha, headSha: source.headSha };
    const remote = await options.openRemote(controller =>
      bootstrapRemoteDiff(
        source.url,
        cwd,
        config.ignore,
        {},
        { signal: AbortSignal.any([signal, controller.signal]), pinned }
      )
    );
    signal.throwIfAborted();
    const { payload, identity } = remote;
    return { payload, identity, guide: guidePayloadForFiles(guide, payload.files), config, remote };
  }

  const loaded = await loadGuidedLocalReview(
    { guide, guidePath, source },
    config,
    cwd,
    message => console.error(`[main] ${message}`),
    {
      signal,
      timeoutMs: 30_000,
      fingerprintExclusions: [guidePath, options.outputPath].concat(options.resumePath ?? []),
    }
  );
  const { payload, identity, loadedReview } = loaded;
  return {
    payload,
    identity,
    loadedReview,
    guide: loaded.guide,
    config: loaded.config,
    remote: null,
  };
}
