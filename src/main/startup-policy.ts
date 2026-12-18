// Load the desktop session before exposing any renderer or IPC handlers.
import { resolve } from 'path';
import { commitDiffData, commitLoadedReview } from '../../packages/core/src/review-session';
import { computeRemoteDrift, mergeRemoteThreads } from '../../packages/core/src/remote-feedback';
import { resumedComments } from '../../packages/core/src/resume-comments';
import { type DesktopSession } from './desktop-session';
import type { GuideLoadPayload, ReviewComment } from '../shared/types';
import type { StartupOperations } from './startup-operations';
import type { ReviewPresentation } from './presentation';

/** False means the reviewer declined a large payload. Errors are handled by main's shutdown. */
export async function initializeSuppliedSession(
  desktop: DesktopSession,
  signal: AbortSignal,
  confirm: ReviewPresentation['confirmPayload'],
  operations: StartupOperations
): Promise<boolean> {
  signal.throwIfAborted();
  const { review, cwd, remote } = desktop;
  const plan = await operations.prepare(cwd, signal);
  signal.throwIfAborted();
  if (remote.closed) return false;
  const { source } = plan;
  let { config } = plan;
  desktop.output = plan.output;
  const problem = await operations.inspectOutput?.(plan.output, review.attachmentOrigins);
  signal.throwIfAborted();
  if (remote.closed) return false;
  review.outputPathInfo = {
    resolvedOutputPath: plan.output.path,
    outputPathWritable: !problem,
  };
  if (problem) {
    try {
      void Promise.resolve(
        operations.reportDiagnostic(
          `[main] Output path check (${problem.code}): ${problem.message}`
        )
      ).catch(() => {});
    } catch {
      // An advisory diagnostic cannot change the inspected state.
    }
  }
  review.config = config;
  let fetchedComments: ReviewComment[] = [];
  // Only guide mode has a guide; nothing is discovered next to the output.
  let guide: GuideLoadPayload | null = null;
  let loaded: Awaited<ReturnType<StartupOperations['loadLocal']>>;
  if (source.mode === 'guide') {
    const opened = await operations.openGuide(source.path, {
      cwd,
      config,
      outputPath: plan.output.path,
      resumePath: plan.resumeFrom ? resolve(cwd, plan.resumeFrom) : null,
      signal,
      openRemote: bootstrap => remote.open(bootstrap),
    });
    ({ config, guide } = opened);
    review.config = config;
    if (opened.remote) {
      desktop.remoteInfo = opened.remote.session.remote;
      fetchedComments = opened.remote.session.fetchedComments;
    }
    loaded = opened;
  } else if (source.mode === 'remote') {
    const result = await remote.open(controller =>
      operations.loadRemote(
        plan.remoteUrl!,
        cwd,
        config.ignore,
        AbortSignal.any([signal, controller.signal])
      )
    );
    desktop.remoteInfo = result.session.remote;
    fetchedComments = result.session.fetchedComments;
    loaded = result;
  } else {
    loaded = await operations.loadLocal(plan, cwd, signal);
  }
  signal.throwIfAborted();
  if (remote.closed) return false;
  const { payload, identity } = loaded;
  if (payload.source.type !== 'welcome' && !(await confirm(payload, config))) return false;
  signal.throwIfAborted();
  if (remote.closed) return false;
  if ('loadedReview' in loaded && loaded.loadedReview)
    commitLoadedReview(review, payload, loaded.loadedReview);
  else commitDiffData(review, payload, identity);
  review.guideData = guide;
  let recordedHead: string | undefined;
  if (plan.resumeFrom) {
    const parsed = await operations.resume(review, resolve(cwd, plan.resumeFrom), signal);
    signal.throwIfAborted();
    if (remote.closed) return false;
    review.resumeComments = resumedComments(parsed);
    review.resumeViewedFiles = parsed.viewedFiles;
    recordedHead = parsed.remoteHeadSha;
    for (const diagnostic of review.resumeImportDiagnostics)
      operations.reportDiagnostic(`[main] Resume import: ${diagnostic}`);
  }
  if (desktop.remoteInfo) {
    review.resumeComments = mergeRemoteThreads(review.resumeComments, fetchedComments);
    review.resumeRemoteDrift = computeRemoteDrift(recordedHead, desktop.remoteInfo.remoteHeadSha);
  }
  signal.throwIfAborted();
  return !remote.closed;
}
