// The browser mount point for serve mode.
//
// The compiled stylesheet is imported explicitly because the package lists it
// under `sideEffects`; without this import the UI renders unstyled.
// The capability is taken from the launch URL once, before React mounts, then erased from the address bar.

import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AlertSheet,
  AlertSheetAction,
  Button,
  EmptyState,
  InfoBar,
  LoadingState,
  ReviewNotice,
  ReviewProviders,
  ReviewShell,
  ReviewSurface,
  SaveStatusIndicator,
  Toolbar,
  documentTitle,
  useConfig,
  useLocalization,
  useReviewDraftGuard,
  useReviewSaveTransaction,
  useReviewTitle,
  useUnsavedReviewWork,
} from '@self-review/react';
import type { SaveIndicatorState } from '@self-review/react';
import type { ReviewPanelHandle } from '@self-review/react';
import type { OutputPathInfo } from '@self-review/core';
import '@self-review/react/styles.css';
import { useServeConnection } from './useServeConnection';
import { SubmissionSession, useReviewSubmission, type SubmitFailure } from './useReviewSubmission';
import { REVIEW_TOO_LARGE_CODE, parseCapabilityFragment } from '../protocol';

// Removed with `history.replaceState`, so it leaves the history entry too. Null after a reload or a retyped address.
export function takeCapabilityFromLocation(): string | null {
  const capability = parseCapabilityFragment(window.location.hash);
  if (window.location.hash !== '') {
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname + window.location.search
    );
  }
  return capability;
}

// Unrecoverable from the page: the only copy of the key was in the URL the server printed.
function CapabilityNotice() {
  return (
    <Notice title='Open the URL printed in the terminal'>
      <p data-testid='capability-notice'>
        This page needs the exact URL <code>self-review-serve</code> printed when it started. The
        part after <code>#</code> is this session&apos;s key, and a reloaded or retyped address does
        not have it.
      </p>
      <p>
        Copy the URL from the terminal again and open it in this tab. If the terminal is gone, or
        the server has been restarted since, stop it and start it again: a fresh URL is printed
        every time.
      </p>
    </Notice>
  );
}

/**
 * Push the server's output path into the config context.
 *
 * `ReviewProviders` owns its `ConfigProvider`, so the path arrives through the
 * context setter from inside the tree rather than as a prop. It makes the
 * file tree footer show where the review will be written — without a
 * "Change..." button, because the adapter has no `changeOutputPath`.
 */
function OutputPath({ info }: { info: OutputPathInfo | null }) {
  const { setOutputPathInfo } = useConfig();
  useEffect(() => {
    if (info) setOutputPathInfo(info);
  }, [info, setOutputPathInfo]);
  return null;
}

/** Reports unsaved review work and warns before a tab close would drop an unfinished draft. */
function UnsavedWork({ onChange }: { onChange: () => void }) {
  const unsaved = useUnsavedReviewWork();
  const hasDraftWork = useReviewDraftGuard();
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (hasDraftWork()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasDraftWork]);
  useEffect(() => {
    if (unsaved) onChange();
  }, [unsaved, onChange]);
  return null;
}

// The 200 follows the rename, so claiming a saved file is safe. The server stops after flushing it.
function Saved({ outputPath }: { outputPath: string | null }) {
  return (
    <Notice title='Review saved'>
      <p>
        The review was written to {outputPath ? <code>{outputPath}</code> : 'the output file'} and
        the server has stopped.
      </p>
      <p>
        You can close this tab. To keep reviewing, start the server again with{' '}
        <code>--resume-from</code>.
      </p>
    </Notice>
  );
}

type SaveHandle = Pick<ReviewPanelHandle, 'beginSave'>;

/** Exposes the session's save transaction to the submission owner outside the providers. */
const SaveTransactionHandle = forwardRef<SaveHandle>(function SaveTransactionHandle(_, ref) {
  const transaction = useReviewSaveTransaction();
  useImperativeHandle(ref, () => ({ beginSave: transaction.begin }), [transaction]);
  return null;
});

// The size message already says what to do, so only filesystem refusals get the generic advice.
function SubmitFailureMessage({ failure }: { failure: SubmitFailure }) {
  const fixable = !failure.uncertain && failure.code !== REVIEW_TOO_LARGE_CODE;
  return (
    <>
      <div>
        <strong className='font-semibold'>
          {failure.uncertain ? 'The save outcome is unknown' : 'The review was not saved'}
          {failure.code ? ` (${failure.code})` : ''}:
        </strong>{' '}
        {failure.message}
      </div>
      {failure.details.length > 0 && (
        <ul className='mt-1 list-disc ps-5'>
          {failure.details.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ul>
      )}
      {failure.uncertain && (
        <p className='mt-1'>
          Your comments are still here. Check the terminal and the output file on the server. Stop
          the original process before restarting with --resume-from if the file was saved. If it was
          not saved and the original server is still running, you can allow a retry below. Keep this
          page open to preserve unsaved comments. No submission is retried automatically.
        </p>
      )}
      {fixable && (
        <p className='mt-1'>
          Your comments are still here. Fix the problem on the machine running the server, then
          press Finish Review again.
        </p>
      )}
    </>
  );
}

/** A refused save is an info bar under the toolbar; the review stays editable. */
function SubmitFailureNotice({ failure }: { failure: SubmitFailure }) {
  return (
    <ReviewNotice>
      <InfoBar tone='danger' role='alert' data-testid='submit-error'>
        <SubmitFailureMessage failure={failure} />
      </InfoBar>
    </ReviewNotice>
  );
}

/**
 * An unknown outcome blocks the review until the reviewer has checked the output. Allowing a
 * retry asks once more in the same sheet, since a second save could duplicate the first.
 */
function UncertainSubmissionSheet({
  failure,
  onAllowRetry,
}: {
  failure: SubmitFailure | null;
  onAllowRetry: () => void;
}) {
  const { t } = useLocalization();
  const [confirming, setConfirming] = useState(false);
  if (confirming)
    return (
      <AlertSheet
        open
        saveRecovery
        title={t('Allow a retry?')}
        description={t(
          'Have you checked the terminal and output file and confirmed that this review was not saved? Only allow a retry if the original server is still running.'
        )}
        data-testid='allow-retry-confirm'
        onCancel={() => setConfirming(false)}
        actions={
          <>
            <AlertSheetAction variant='glass' onClick={() => setConfirming(false)}>
              {t('Cancel')}
            </AlertSheetAction>
            <AlertSheetAction onClick={onAllowRetry}>{t('Allow Retry')}</AlertSheetAction>
          </>
        }
      />
    );
  return (
    <AlertSheet
      open
      saveRecovery
      title={t('The save outcome is unknown')}
      actions={
        <AlertSheetAction onClick={() => setConfirming(true)}>
          {t('Allow retry after checking output')}
        </AlertSheetAction>
      }
    >
      {failure && (
        <div role='alert' data-testid='submit-error' className='text-callout text-label'>
          <SubmitFailureMessage failure={failure} />
        </div>
      )}
    </AlertSheet>
  );
}

/** The tab title names the review, like a desktop window title. */
function DocumentTitle() {
  const title = documentTitle(useReviewTitle());
  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}

const SAVE_INDICATOR: Record<string, SaveIndicatorState> = {
  submitting: 'saving',
  failed: 'failed',
  uncertain: 'unknown',
};

/** Host screens outside a review: themed, centered, readable. */
function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <ReviewSurface>
      <div className='flex h-full items-center justify-center overflow-y-auto bg-window p-8 text-label'>
        <div className='max-w-lg space-y-3 text-body text-label-secondary [&_code]:font-mono [&_code]:text-label'>
          <h1 className='text-title text-label'>{title}</h1>
          {children}
        </div>
      </div>
    </ReviewSurface>
  );
}

export interface AppProps {
  capability: string | null;
}

export function App(props: AppProps) {
  return <ReviewApp key={props.capability} {...props} />;
}

function ReviewApp({ capability }: AppProps) {
  const { connection, error: configError, retry } = useServeConnection(capability);
  const adapter = connection?.adapter ?? null;
  const config = connection?.config ?? null;
  const outputPathInfo = connection?.outputPathInfo ?? null;
  const reviewRef = useRef<SaveHandle>(null);
  const { status, failure, finish, allowRetry, markUnsaved, sessionChanged } = useReviewSubmission(
    reviewRef,
    adapter
  );

  // All hooks stay above this line: an early return ahead of an effect made React throw on the shorter hook list.

  // No key and a refused key get the same page: the fix is the printed URL either way.
  if (capability === null || configError?.unauthorized) {
    return <CapabilityNotice />;
  }

  if (configError) {
    return (
      <ReviewSurface>
        <div className='h-full bg-window'>
          <EmptyState
            title='Could not reach the review server'
            actions={
              <Button size='sm' onClick={retry}>
                Retry connection
              </Button>
            }
          >
            <div role='alert'>
              <p>{configError.message}</p>
              <p>The process that served this page may have exited.</p>
            </div>
          </EmptyState>
        </div>
      </ReviewSurface>
    );
  }

  if (status === 'submitted') {
    return <Saved outputPath={outputPathInfo?.resolvedOutputPath ?? null} />;
  }

  const finishReview = status === 'uncertain' ? undefined : () => void finish();

  if (!config || !adapter)
    return (
      <ReviewSurface>
        <div className='flex h-full flex-col bg-window'>
          <LoadingState label='Waiting for the review server.' showLabel />
        </div>
      </ReviewSurface>
    );

  return (
    <ReviewProviders adapter={adapter} initialConfig={config} platform='web'>
      <SaveTransactionHandle ref={reviewRef} />
      <SubmissionSession onChange={sessionChanged} />
      <UnsavedWork onChange={markUnsaved} />
      <OutputPath info={outputPathInfo} />
      <DocumentTitle />
      {/* Outside the inert review, so a screen reader hears the save start. */}
      <div role='status' className='sr-only'>
        {status === 'submitting' ? 'Saving review…' : ''}
      </div>
      {status === 'failed' && failure && <SubmitFailureNotice failure={failure} />}
      {status === 'uncertain' && (
        <UncertainSubmissionSheet failure={failure} onAllowRetry={allowRetry} />
      )}
      <div
        inert={status === 'submitting' || status === 'uncertain'}
        aria-busy={status === 'submitting'}
        data-testid='review-interaction'
        className='flex h-full min-h-0 flex-col bg-window text-label'
      >
        {/* The shell's boundary sits inside the providers, so a display failure keeps every
            comment and the fallback can still finish the review. */}
        <ReviewShell
          onSave={finishReview}
          toolbar={<Toolbar onFinishReview={finishReview} />}
          saveStatus={<SaveStatusIndicator state={SAVE_INDICATOR[status] ?? 'idle'} />}
        />
      </div>
    </ReviewProviders>
  );
}

const container = document.getElementById('root');
if (container) {
  // Taken before the first render; removing the key from the URL is this module's one side effect.
  createRoot(container).render(<App capability={takeCapabilityFromLocation()} />);
}
