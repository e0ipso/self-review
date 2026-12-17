import React, {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  UnfinishedReviewDraftError,
  useReviewSaveTransaction,
  useReviewSessionId,
  useReviewSnapshotId,
} from '../../packages/react/src';
import type { DesktopBridge } from '../shared/types';
import { AlertSheet, AlertSheetAction } from '../../packages/react/src/components/AlertSheet';
import { InfoBar } from '../../packages/react/src/components/InfoBar';
import {
  SaveStatusIndicator,
  type SaveIndicatorState,
} from '../../packages/react/src/components/SaveStatusIndicator';
import { ReviewNotice } from '../../packages/react/src/context/ReviewNoticeContext';
import { useDesktopLocalization } from './useDesktopLocalization';
import {
  createDesktopPublicationClient,
  DesktopPublicationError,
} from './desktop-publication-client';
import { useInteractionLock } from '../../packages/react/src/hooks/useInteractionLock';

type SaveAPI = Pick<
  DesktopBridge,
  'saveReview' | 'acknowledgeReviewSave' | 'onSaveFailed' | 'getSaveResult'
> &
  Partial<Pick<DesktopBridge, 'discardAndQuit'>>;
type SaveState = 'reviewing' | 'saving' | 'unknown' | 'closing' | 'published';
interface SaveControl {
  save: () => void;
  status: SaveState;
  detail: string | null;
  check: () => void;
  requestClose: (() => void) | undefined;
}
const SaveContext = createContext<SaveControl | null>(null);

function useOwnedSave(api: SaveAPI, enabled = true): SaveControl {
  const { t } = useDesktopLocalization();
  const transaction = useReviewSaveTransaction();
  const [status, setStatus] = useState<SaveState>('reviewing');
  const [detail, setDetail] = useState<string | null>(null);
  const pending = useRef(false);
  const closeRequested = useRef(false);
  const active = useRef<ReturnType<typeof transaction.begin> | null>(null);
  const session = useReviewSessionId();
  const snapshot = useReviewSnapshotId();
  const protocol = useRef<{
    api: SaveAPI;
    client: ReturnType<typeof createDesktopPublicationClient>;
  } | null>(null);
  useInteractionLock(pending, enabled);

  useLayoutEffect(() => {
    if (!enabled) return;
    const client = createDesktopPublicationClient(api);
    protocol.current = { api, client };
    // An API replacement cannot release a snapshot whose write may already have committed.
    if (pending.current) setStatus(closeRequested.current ? 'closing' : 'unknown');
    return () => {
      client.dispose();
      if (protocol.current?.client === client) protocol.current = null;
    };
  }, [api, enabled]);
  useLayoutEffect(() => {
    if (!enabled) return;
    protocol.current?.client.stopWaiting();
    pending.current = false;
    closeRequested.current = false;
    active.current = null;
    setStatus('reviewing');
    setDetail(null);
  }, [enabled, session, snapshot]);
  useLayoutEffect(() => {
    if (!enabled) return;
    const client = protocol.current?.client;
    return api.onSaveFailed(() => {
      const owner = active.current;
      if (protocol.current?.client !== client || !owner?.current() || closeRequested.current)
        return;
      active.current = null;
      client?.stopWaiting();
      owner.unlock();
      pending.current = false;
      setStatus('reviewing');
      setDetail(null);
    });
  }, [api, enabled]);

  const settleFailure = useCallback(
    (
      error: unknown,
      owner: ReturnType<typeof transaction.begin>,
      client: ReturnType<typeof createDesktopPublicationClient>
    ) => {
      if (protocol.current?.client !== client || active.current !== owner || !owner.current())
        return;
      if (error instanceof DesktopPublicationError && !error.uncertain && !closeRequested.current) {
        active.current = null;
        client.stopWaiting();
        owner.unlock();
        pending.current = false;
        setStatus('reviewing');
      } else {
        setStatus(closeRequested.current ? 'closing' : 'unknown');
      }
      if (error instanceof DesktopPublicationError && !error.uncertain)
        setDetail([error.message, ...error.details].join('\n\n'));
    },
    []
  );

  const save = useCallback(() => {
    const client = protocol.current?.client;
    if (!enabled || pending.current || !client || protocol.current?.api !== api) return;
    pending.current = true;
    let owner: ReturnType<typeof transaction.begin>;
    try {
      owner = transaction.begin();
    } catch (error) {
      pending.current = false;
      setDetail(
        error instanceof UnfinishedReviewDraftError
          ? error.message
          : t(
              'The review is still loading or could not be restored. Resolve the loading error before saving.'
            )
      );
      return;
    }
    active.current = owner;
    setStatus('saving');
    setDetail(null);
    const current = () =>
      protocol.current?.client === client && active.current === owner && owner.current();
    void client
      .publish(owner.state, current)
      .then(() => {
        // A receipt proves publication; sending the void acknowledgement cannot
        // prove that main accepted it or that the native window will close.
        if (current()) setStatus(closeRequested.current ? 'closing' : 'published');
      })
      .catch(error => settleFailure(error, owner, client));
  }, [api, transaction, enabled, t, settleFailure]);
  const check = () => {
    const owner = active.current;
    const client = protocol.current?.client;
    if (!owner?.current() || !client || protocol.current?.api !== api) return;
    const current = () =>
      protocol.current?.client === client && active.current === owner && owner.current();
    void client
      .inspect(current)
      .then(() => {
        if (current()) setStatus(closeRequested.current ? 'closing' : 'published');
      })
      .catch(error => settleFailure(error, owner, client));
  };
  const requestClose = api.discardAndQuit
    ? () => {
        if (!active.current?.current() || protocol.current?.api !== api) return;
        closeRequested.current = true;
        setStatus('closing');
        // A void bridge event cannot acknowledge acceptance or native shutdown.
        try {
          api.discardAndQuit?.();
        } catch {
          /* Outcome remains unknown. */
        }
      }
    : undefined;
  return { save, status, detail, check, requestClose };
}

const RECOVERY_TITLE = {
  unknown: 'Save outcome unknown',
  closing: 'Close requested',
  published: 'Review saved',
} as const;

/** A save whose outcome must be checked is a sheet: the review stays inert under it. */
function SaveRecoverySheet({ control }: { control: SaveControl }) {
  const { t } = useDesktopLocalization();
  const status = control.status;
  const open = status === 'unknown' || status === 'closing' || status === 'published';
  if (!open) return null;
  return (
    <AlertSheet
      open
      saveRecovery
      data-testid='save-recovery-sheet'
      title={t(RECOVERY_TITLE[status])}
      description={t(
        status === 'closing'
          ? 'Close requested. Waiting for the host to finish pending work. The window has not closed yet.'
          : status === 'published'
            ? 'The review was saved. Waiting for the window to close. You can check publication status or request close.'
            : 'The save outcome is unknown. Check the output file before closing. The review has not been resent.'
      )}
      actions={
        <>
          {control.requestClose && (
            <AlertSheetAction
              variant='destructive'
              className='me-auto'
              onClick={control.requestClose}
            >
              {t(status === 'closing' ? 'Request close again' : 'Discard & Quit')}
            </AlertSheetAction>
          )}
          <AlertSheetAction onClick={control.check}>
            {t('Check publication status')}
          </AlertSheetAction>
        </>
      }
    >
      {control.detail && (
        <div role='alert' className='whitespace-pre-wrap text-callout text-danger'>
          {control.detail}
        </div>
      )}
      {control.requestClose && (
        <p className='text-callout text-label-secondary'>
          {t('Discarding closes unsaved work. Anything already written stays on disk.')}
        </p>
      )}
    </AlertSheet>
  );
}

/** One owner for Finish and Save & Quit, across dialogs and toolbar. */
export function SaveReviewBoundary({
  children,
  api = window.electronAPI,
}: {
  children: React.ReactNode;
  api?: SaveAPI;
}) {
  const control = useOwnedSave(api);
  const { t } = useDesktopLocalization();
  const recovery =
    control.status === 'unknown' || control.status === 'closing' || control.status === 'published';
  return (
    <SaveContext.Provider value={control}>
      {/* Always mounted, so screen readers announce the change; outside the inert review. */}
      <div role='status' className='sr-only'>
        {control.status === 'saving' ? t('Saving review…') : ''}
      </div>
      <SaveRecoverySheet control={control} />
      {control.detail && !recovery && (
        <ReviewNotice>
          <InfoBar tone='danger' role='alert' className='whitespace-pre-wrap'>
            {control.detail}
          </InfoBar>
        </ReviewNotice>
      )}
      <div
        inert={control.status !== 'reviewing'}
        aria-busy={control.status === 'saving'}
        style={{ display: 'contents' }}
        data-testid='desktop-review-interaction'
      >
        {children}
      </div>
    </SaveContext.Provider>
  );
}

const INDICATOR: Record<SaveState, SaveIndicatorState> = {
  reviewing: 'idle',
  saving: 'saving',
  unknown: 'unknown',
  closing: 'unknown',
  published: 'saved',
};

/** The boundary's save state for the status bar. */
export function DesktopSaveStatus() {
  const control = useContext(SaveContext);
  return <SaveStatusIndicator state={control ? INDICATOR[control.status] : 'idle'} />;
}

export function useSaveReview(api: SaveAPI) {
  const inherited = useContext(SaveContext);
  const own = useOwnedSave(api, inherited === null);
  return inherited?.save ?? own.save;
}
