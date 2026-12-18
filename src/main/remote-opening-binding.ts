import type { LoadedReview } from '../../packages/core/src/operations';
import { bootstrapRemoteDiff } from '../../packages/core/src/remote-mode';
import { commitReviewStart } from '../../packages/core/src/review-handlers';
import type { ResumeLoadPayload, ReviewSourceIdentity } from '../shared/types';
import type { DesktopSession } from './desktop-session';
import { openGuideReview } from './guide-opening';
import { createReviewOpeningOperation, type OpenedReview } from './remote-opening';

type Opened = OpenedReview & {
  identity: ReviewSourceIdentity | null;
  loadedReview?: LoadedReview | null;
  config?: DesktopSession['review']['config'];
};

/** Replaces the Welcome review with the opened one; nothing of the previous review survives. */
function adopt(desktop: DesktopSession, opened: Opened, resume: ResumeLoadPayload): void {
  const { review } = desktop;
  commitReviewStart(review, opened.payload, opened.identity, opened.loadedReview ?? undefined);
  if (opened.config) review.config = opened.config;
  review.guideData = opened.guide;
  review.resumeComments = resume.comments;
  review.resumeViewedFiles = resume.viewedFiles ?? [];
  review.resumeRemoteDrift = null;
  review.resumeImportDiagnostics = [];
  review.reviewState = null;
  desktop.remoteInfo = opened.remote?.session.remote ?? null;
}

/** Concrete engine policy is wired here; the opening operation owns its lifetime and handoff. */
export function bindRemoteOpening(desktop: DesktopSession) {
  return createReviewOpeningOperation({
    remote: desktop.remote,
    transition: desktop.transition,
    acquire: async (url: string, signal, openRemote): Promise<Opened> => {
      const remote = await openRemote(controller =>
        bootstrapRemoteDiff(
          url,
          desktop.cwd,
          desktop.review.config?.ignore ?? [],
          {},
          {
            signal: AbortSignal.any([signal, controller.signal]),
          }
        )
      );
      return { payload: remote.payload, identity: remote.identity, guide: null, remote };
    },
    adopt: (opened, resume) => adopt(desktop, opened, resume),
  });
}

/** The Welcome guide card: the same handoff, loading the diff a guide pins. */
export function bindGuideOpening(desktop: DesktopSession) {
  return createReviewOpeningOperation({
    remote: desktop.remote,
    transition: desktop.transition,
    acquire: async (guidePath: string, signal, openRemote): Promise<Opened> => {
      const config = desktop.review.config;
      if (!config) throw new Error('The review configuration is not loaded.');
      return openGuideReview(guidePath, {
        cwd: desktop.cwd,
        config,
        outputPath: desktop.output.path,
        resumePath: null,
        signal,
        openRemote,
      });
    },
    adopt: (opened, resume) => adopt(desktop, opened, resume),
  });
}
