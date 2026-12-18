import type { RemoteBootstrapResult } from '../../packages/core/src/remote-mode';
import type { DiffLoadPayload, GuideLoadPayload, ResumeLoadPayload } from '../shared/types';
import type { RemoteLifetime } from './remote-lifetime';
import type { ReviewTransition } from './review-transition';
import { replaceReviewAsync } from './replacement-delivery';

export const REMOTE_OPEN_TIMEOUT_MS = 10 * 60_000;

/** Runs a PR/MR bootstrap under the remote lifetime; the opening releases it unless adopted. */
export type OpenRemote = (
  bootstrap: (controller: AbortController) => Promise<RemoteBootstrapResult>
) => Promise<RemoteBootstrapResult>;

/** What an opening loads: the diff, its guide, and the PR/MR session it opened, if any. */
export interface OpenedReview {
  payload: DiffLoadPayload;
  guide: GuideLoadPayload | null;
  remote: RemoteBootstrapResult | null;
}

export interface OpeningOwner {
  signal: AbortSignal;
  cancellation?: AbortController;
  assertCurrent: () => void;
  confirm: (payload: DiffLoadPayload) => Promise<boolean>;
  send: (channel: string, payload: unknown) => void;
}

interface ReviewOpeningDependencies<Input, Opened extends OpenedReview> {
  remote: Pick<RemoteLifetime, 'open' | 'cancelOwnedOpen' | 'ownsOpen' | 'closed'>;
  transition: Pick<ReviewTransition, 'begin'>;
  acquire: (input: Input, signal: AbortSignal, openRemote: OpenRemote) => Promise<Opened>;
  adopt: (opened: Opened, resume: ResumeLoadPayload) => void;
}

/** Owns a Welcome opening from acquisition through adoption, including confirmation. Pending work
 * must settle before its remote is released; abort never detaches admitted work. */
export function createReviewOpeningOperation<Input, Opened extends OpenedReview>(
  deps: ReviewOpeningDependencies<Input, Opened>
) {
  return async (input: Input, owner: OpeningOwner): Promise<boolean> => {
    const opening = deps.transition.begin();
    const abort = owner.cancellation ?? new AbortController();
    const signal = AbortSignal.any([owner.signal, abort.signal]);
    const deadline = setTimeout(
      () => abort.abort(new Error('opening the review took longer than 10 minutes')),
      REMOTE_OPEN_TIMEOUT_MS
    );
    let acquired: RemoteBootstrapResult | null = null;
    let adopted = false;
    const current = () => {
      owner.assertCurrent();
      opening.assertCurrent();
      signal.throwIfAborted();
      if (deps.remote.closed || (acquired && !deps.remote.ownsOpen(acquired)))
        throw new Error('Opening the PR/MR was cancelled.');
    };
    try {
      current();
      const opened = await deps.acquire(input, signal, async bootstrap => {
        acquired = await deps.remote.open(bootstrap, abort);
        return acquired;
      });
      current();
      if (!(await owner.confirm(opened.payload))) return false;
      current();
      const resume: ResumeLoadPayload = {
        comments: opened.remote?.session.fetchedComments ?? [],
        viewedFiles: [],
      };
      await replaceReviewAsync(
        { payload: opened.payload, guide: opened.guide, resume },
        { ...owner, signal },
        () => {
          current();
          deps.adopt(opened, resume);
          adopted = true;
        },
        current
      );
      return true;
    } finally {
      clearTimeout(deadline);
      try {
        if (acquired && !adopted) await deps.remote.cancelOwnedOpen(acquired);
      } finally {
        opening.finish();
      }
    }
  };
}
export type ReviewOpeningOperation = ReturnType<
  typeof createReviewOpeningOperation<string, OpenedReview>
>;
