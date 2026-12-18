import type { BrowserWindow, IpcMainInvokeEvent } from 'electron';
import { IPC } from '../shared/ipc-channels';
import type { RemoteOpenUrlResult } from '../shared/types';
import { parseForgeUrl, isCommandCancelled } from '../../packages/core/src/forge-provider';
import type { DesktopSession } from './desktop-session';
import { createIpcBoundary, noArgument, stringArgument } from './ipc-boundary';
import type { ReviewPresentation } from './presentation';
import { bindGuideOpening, bindRemoteOpening } from './remote-opening-binding';
import {
  REMOTE_OPEN_TIMEOUT_MS,
  type OpeningOwner,
  type ReviewOpeningOperation,
} from './remote-opening';

type Boundary = ReturnType<typeof createIpcBoundary>;
type Presentation = Pick<ReviewPresentation, 'confirmPayload'>;

/**
 * An opening command: authenticate the peer, cancel when its window closes, and map the result.
 * `start` resolves null when the reviewer dismissed a dialog.
 */
function openingCommand<Argument>(
  desktop: DesktopSession,
  boundary: Boundary,
  presentation: Presentation,
  start: (window: BrowserWindow, argument: Argument, owner: OpeningOwner) => Promise<boolean | null>
) {
  return (event: IpcMainInvokeEvent, argument: Argument): Promise<RemoteOpenUrlResult> =>
    desktop.operations.read(async signal => {
      const current = boundary.capture(event);
      const window = boundary.assertPeer(event);
      const abort = new AbortController();
      const cancel = () => abort.abort(new Error('the review window closed'));
      window.once('closed', cancel);
      try {
        const accepted = await start(window, argument, {
          signal: AbortSignal.any([signal, abort.signal]),
          cancellation: abort,
          assertCurrent: current,
          confirm: async payload => {
            const config = desktop.review.config;
            return (
              !config || presentation.confirmPayload(payload, config, boundary.assertPeer(event))
            );
          },
          send: (channel, payload) => boundary.assertPeer(event).webContents.send(channel, payload),
        });
        // An empty error is a dismissed dialog: nothing to report.
        if (accepted === null) return { ok: false, error: '' };
        return accepted ? { ok: true } : { ok: false, error: 'Review cancelled.' };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        // External command diagnostics may contain credentials; only the bounded plain-text
        // presentation displays them. Main logs the event without echoing command arguments.
        console.error('[main] Failed to open the review');
        return {
          ok: false,
          error: isCommandCancelled(error)
            ? `Opening the PR/MR was cancelled: ${abort.signal.reason instanceof Error ? abort.signal.reason.message : message}`
            : message,
        };
      } finally {
        window.removeListener('closed', cancel);
      }
    }, REMOTE_OPEN_TIMEOUT_MS);
}

/** The Welcome PR/MR URL field. Application policy is injected. */
export function registerRemoteOpenHandler(
  desktop: DesktopSession,
  boundary: Boundary,
  presentation: Presentation,
  open: ReviewOpeningOperation = bindRemoteOpening(desktop)
): void {
  boundary.handleCommand(
    IPC.REMOTE_OPEN_URL,
    stringArgument,
    openingCommand(desktop, boundary, presentation, (_window, url: string, owner) => {
      if (!parseForgeUrl(url)) throw new Error('Enter a GitHub PR or GitLab MR URL.');
      return open(url, owner);
    })
  );
}

/** The Welcome guide card: main shows the dialog and opens its result, so no path crosses IPC. */
export function registerGuideOpenHandler(
  desktop: DesktopSession,
  boundary: Boundary,
  presentation: Presentation,
  pickGuide: (window: BrowserWindow) => Promise<string | null>,
  open: ReviewOpeningOperation = bindGuideOpening(desktop)
): void {
  boundary.handleCommand(
    IPC.REVIEW_START_GUIDE,
    noArgument,
    openingCommand(desktop, boundary, presentation, async (window, _none: void, owner) => {
      const guidePath = await pickGuide(window);
      return guidePath === null ? null : open(guidePath, owner);
    })
  );
}
