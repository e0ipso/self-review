// The Welcome guide card: only a guide its own native dialog returned may open, through the same
// replacement handoff as a directory or PR/MR start.
import { realpath, stat } from 'fs/promises';
import type { BrowserWindow, IpcMainInvokeEvent } from 'electron';
import type { RemoteBootstrapResult } from '../../packages/core/src/remote-mode';
import { IPC } from '../shared/ipc-channels';
import type { RemoteOpenUrlResult } from '../shared/types';
import type { DesktopSession } from './desktop-session';
import { openGuideReview } from './guide-opening';
import { PickedPathSelection } from './directory-selection';
import { type createIpcBoundary, noArgument, stringArgument } from './ipc-boundary';
import type { ReviewPresentation } from './presentation';
import { REMOTE_OPEN_TIMEOUT_MS } from './remote-opening';
import { replaceReviewAsync } from './replacement-delivery';
import type { DesktopReviewOperations } from './review-operations';

type GuideInfo = { dev: number; ino: number; isFile(): boolean };
type GuideSelection = PickedPathSelection<GuideInfo>;

export interface GuideReviewDependencies {
  desktop: Pick<
    DesktopSession,
    'cwd' | 'output' | 'review' | 'remote' | 'transition' | 'operations' | 'remoteInfo'
  >;
  boundary: ReturnType<typeof createIpcBoundary>;
  review: Pick<DesktopReviewOperations, 'commitReviewStart'>;
  presentation: Pick<ReviewPresentation, 'confirmPayload'>;
  pickGuide: (window: BrowserWindow) => Promise<string | null>;
}

export function registerGuideReviewHandlers(deps: GuideReviewDependencies): void {
  const { desktop, boundary } = deps;
  const selection = new PickedPathSelection<GuideInfo>(
    desktop.transition,
    boundary.capture,
    event => deps.pickGuide(boundary.assertPeer(event)),
    { realpath, stat },
    {
      accepts: info => info.isFile(),
      busy: 'A guide picker is already open.',
      wrongKind: 'Choose a guide XML file.',
      notChosen: 'Choose the guide using Browse first.',
      changed: 'The selected guide has changed. Choose it again.',
    }
  );
  boundary.handleCommand(IPC.DIALOG_PICK_GUIDE, noArgument, event =>
    desktop.operations.read(() => selection.choose(event), 10 * 60_000)
  );
  boundary.handleCommand(
    IPC.REVIEW_START_GUIDE,
    stringArgument,
    (event, guidePath): Promise<RemoteOpenUrlResult> =>
      desktop.operations.read(async signal => {
        const window = boundary.assertPeer(event);
        const abort = new AbortController();
        const cancel = () => abort.abort(new Error('the review window closed'));
        window.once('closed', cancel);
        try {
          const owned = AbortSignal.any([signal, abort.signal]);
          const started = await startGuideReview(event, guidePath, owned, abort, selection, deps);
          return started ? { ok: true } : { ok: false, error: 'Review cancelled.' };
        } catch (error) {
          // Remote diagnostics may contain credentials; the card redacts them before display.
          console.error('[main] Failed to open guide');
          return { ok: false, error: error instanceof Error ? error.message : String(error) };
        } finally {
          window.removeListener('closed', cancel);
        }
      }, REMOTE_OPEN_TIMEOUT_MS)
  );
}

/** False means the reviewer declined a large payload. An unadopted PR/MR session is released. */
async function startGuideReview(
  event: IpcMainInvokeEvent,
  guidePath: string,
  signal: AbortSignal,
  abort: AbortController,
  selection: GuideSelection,
  { desktop, boundary, review: operations, presentation }: GuideReviewDependencies
): Promise<boolean> {
  const peer = boundary.capture(event);
  const transition = desktop.transition.begin();
  let remote: RemoteBootstrapResult | null = null;
  let adopted = false;
  // After adoption the Welcome transition is stale by design; peer and remote checks still apply.
  const owner = () => {
    peer();
    signal.throwIfAborted();
    if (remote && (desktop.remote.closed || !desktop.remote.ownsOpen(remote)))
      throw new Error('Opening the PR/MR was cancelled.');
  };
  const current = () => {
    owner();
    transition.assertCurrent();
  };
  try {
    const config = desktop.review.config;
    if (!config) throw new Error('The review configuration is not loaded.');
    const review = await openGuideReview(await selection.authorize(event, guidePath), {
      cwd: desktop.cwd,
      config,
      outputPath: desktop.output.path,
      resumePath: null,
      signal,
      openRemote: bootstrap => desktop.remote.open(bootstrap, abort),
    });
    remote = review.remote;
    current();
    const { payload, identity } = review;
    if (!identity) throw new Error('The guide did not load a reviewable diff.');
    if (!(await presentation.confirmPayload(payload, review.config, boundary.assertPeer(event))))
      return false;

    await selection.authorize(event, guidePath);
    current();
    const resume = { comments: remote?.session.fetchedComments ?? [], viewedFiles: [] };
    await replaceReviewAsync(
      { payload, guide: review.guide, resume },
      {
        signal,
        assertCurrent: owner,
        send: (channel, value) => boundary.assertPeer(event).webContents.send(channel, value),
      },
      () => {
        current();
        operations.commitReviewStart(payload, identity, review.loadedReview ?? undefined);
        desktop.review.config = review.config;
        desktop.review.guideData = review.guide;
        desktop.review.resumeComments = resume.comments;
        desktop.remoteInfo = remote?.session.remote ?? null;
        adopted = true;
      },
      transition.assertCurrent
    );
    console.error('[ipc] Guide review started:', payload.files.length, 'files');
    return true;
  } finally {
    try {
      if (remote && !adopted) await desktop.remote.cancelOwnedOpen(remote);
    } finally {
      transition.finish();
    }
  }
}
