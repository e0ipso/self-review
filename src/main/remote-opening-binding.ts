import { bootstrapRemoteDiff } from '../../packages/core/src/remote-mode';
import { commitDiffData } from '../../packages/core/src/review-handlers';
import type { DesktopSession } from './desktop-session';
import { createRemoteOpeningOperation } from './remote-opening';

/** Concrete engine policy is wired here; the opening operation owns its lifetime and handoff. */
export function bindRemoteOpening(desktop: DesktopSession) {
  return createRemoteOpeningOperation({
    remote: desktop.remote,
    transition: desktop.transition,
    acquire: (url, signal) =>
      bootstrapRemoteDiff(url, desktop.cwd, desktop.review.config?.ignore ?? [], {}, { signal }),
    adopt: ({ session, payload, identity }, resume) => {
      commitDiffData(desktop.review, payload, identity);
      desktop.remoteInfo = session.remote;
      desktop.review.guideData = null;
      desktop.review.resumeComments = resume.comments;
      desktop.review.resumeViewedFiles = resume.viewedFiles ?? [];
      desktop.review.resumeRemoteDrift = null;
      desktop.review.resumeImportDiagnostics = [];
      desktop.review.reviewState = null;
    },
  });
}
