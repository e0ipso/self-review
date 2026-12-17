// The Welcome guide card: a native dialog authorizes one guide file, and opening it loads the diff
// the guide pins through the same replacement handoff as a directory or PR/MR start.
import { realpath, stat } from 'fs/promises';
import type { BrowserWindow, IpcMainInvokeEvent } from 'electron';
import type { RemoteBootstrapResult } from '../../packages/core/src/remote-mode';
import { IPC } from '../shared/ipc-channels';
import type { RemoteOpenUrlResult, ResumeLoadPayload } from '../shared/types';
import type { DesktopSession } from './desktop-session';
import { openGuideReview } from './guide-opening';
import { PickedPathSelection, type PickedPathInfo } from './directory-selection';
import type { ReviewTransition } from './review-transition';
import { type createIpcBoundary, noArgument, stringArgument } from './ipc-boundary';
import type { ReviewPresentation } from './presentation';
import { REMOTE_OPEN_TIMEOUT_MS } from './remote-opening';
import { replaceReviewAsync } from './replacement-delivery';
import type { DesktopReviewOperations } from './review-operations';

type Boundary = ReturnType<typeof createIpcBoundary>;
type GuideInfo = PickedPathInfo & { isFile(): boolean };

/** The guide card may open only a regular file its own native dialog returned. */
class GuideSelection extends PickedPathSelection<GuideInfo> {
  constructor(
    transition: ReviewTransition,
    capturePeer: (event: IpcMainInvokeEvent) => () => void,
    pick: (event: IpcMainInvokeEvent) => Promise<string | null>
  ) {
    super(
      transition,
      capturePeer,
      pick,
      { realpath, stat },
      {
        busy: 'A guide picker is already open.',
        wrongKind: 'Choose a guide XML file.',
        notChosen: 'Choose the guide using Browse first.',
        changed: 'The selected guide has changed. Choose it again.',
      }
    );
  }

  protected accepts(info: GuideInfo): boolean {
    return info.isFile();
  }
}

export interface GuideReviewDependencies {
  desktop: Pick<
    DesktopSession,
    'cwd' | 'output' | 'review' | 'remote' | 'transition' | 'operations' | 'remoteInfo'
  >;
  boundary: Boundary;
  review: Pick<DesktopReviewOperations, 'commitReviewStart'>;
  presentation: Pick<ReviewPresentation, 'confirmPayload'>;
  pickGuide: (window: BrowserWindow) => Promise<string | null>;
  /** Defaults to the shared guide-open function; tests replace the loaders behind it. */
  open?: typeof openGuideReview;
}

/** Registers the guide card's dialog and start commands. */
export function registerGuideReviewHandlers(deps: GuideReviewDependencies): void {
  const { desktop, boundary } = deps;
  const selection = new GuideSelection(desktop.transition, boundary.capture, event =>
    deps.pickGuide(boundary.assertPeer(event))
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
          const started = await startGuideReview(
            event,
            guidePath,
            AbortSignal.any([signal, abort.signal]),
            abort,
            selection,
            deps
          );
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

/**
 * Opens an authorized guide and replaces the Welcome review with the diff it pins. False means
 * the reviewer declined a large payload. A PR/MR session that is not adopted is released.
 */
async function startGuideReview(
  event: IpcMainInvokeEvent,
  guidePath: string,
  signal: AbortSignal,
  abort: AbortController,
  selection: GuideSelection,
  deps: GuideReviewDependencies
): Promise<boolean> {
  const { desktop, boundary } = deps;
  const open = deps.open ?? openGuideReview;
  const peer = boundary.capture(event);
  const opening = desktop.transition.begin();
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
    opening.assertCurrent();
  };
  try {
    const config = desktop.review.config;
    if (!config) throw new Error('The review configuration is not loaded.');
    const authorizedPath = await selection.authorize(event, guidePath);
    const review = await open(authorizedPath, {
      cwd: desktop.cwd,
      config,
      outputPath: desktop.output.path,
      resumePath: null,
      signal,
      openRemote: bootstrap => desktop.remote.open(bootstrap, abort),
    });
    remote = review.remote;
    current();
    const { identity } = review;
    // Only a Welcome load lacks an identity; a guide always pins a source.
    if (!identity) throw new Error('The guide did not load a reviewable diff.');
    if (
      !(await deps.presentation.confirmPayload(
        review.payload,
        review.config,
        boundary.assertPeer(event)
      ))
    )
      return false;

    await selection.authorize(event, guidePath);
    current();
    const resume: ResumeLoadPayload = {
      comments: remote?.session.fetchedComments ?? [],
      viewedFiles: [],
    };
    await replaceReviewAsync(
      { payload: review.payload, guide: review.guide, resume },
      {
        signal,
        assertCurrent: owner,
        send: (channel, value) => boundary.assertPeer(event).webContents.send(channel, value),
      },
      () => {
        current();
        deps.review.commitReviewStart(review.payload, identity, review.loadedReview ?? undefined);
        desktop.review.config = review.config;
        desktop.review.guideData = review.guide;
        desktop.review.resumeComments = resume.comments;
        desktop.remoteInfo = remote?.session.remote ?? null;
        adopted = true;
      },
      opening.assertCurrent
    );
    console.error('[ipc] Guide review started:', review.payload.files.length, 'files');
    return true;
  } finally {
    try {
      if (remote && !adopted) await desktop.remote.cancelOwnedOpen(remote);
    } finally {
      opening.finish();
    }
  }
}
