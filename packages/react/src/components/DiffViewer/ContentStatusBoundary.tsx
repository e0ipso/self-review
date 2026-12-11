import React, { type ReactNode } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '../ui/button';
import { useLocalization } from '../../localization/LocalizationContext';
import type { LazyLoadState } from './useLazyFileContent';

interface ContentStatusBoundaryProps {
  omittedReason?: string;
  contentLoaded?: boolean;
  contentLoad: LazyLoadState;
  onRetry: () => void;
  children: ReactNode;
}

/** Status takes precedence over every preview and raw layout, without mounting either. */
export function ContentStatusBoundary({
  omittedReason,
  contentLoaded,
  contentLoad,
  onRetry,
  children,
}: ContentStatusBoundaryProps) {
  const { t } = useLocalization();
  // Listed without content on purpose (a safety budget): "No changes" would misstate why.
  if (omittedReason) {
    return (
      <div
        role='status'
        data-testid='content-omitted'
        className='m-3 flex items-start gap-2 text-body text-label-secondary p-3 border rounded-md'
      >
        <AlertTriangle className='size-4 mt-0.5 shrink-0' aria-hidden='true' />
        <p className='min-w-0 flex-1 break-words'>{omittedReason}</p>
      </div>
    );
  }

  if (contentLoad.kind === 'loading' || (contentLoad.kind === 'idle' && contentLoaded === false)) {
    return (
      <div
        role='status'
        className='flex items-center justify-center py-12 text-body text-label-secondary'
      >
        <Loader2 className='size-4 animate-spin me-2' />
        {t('Loading file content...')}
      </div>
    );
  }

  if (contentLoad.kind === 'error') {
    return (
      <div
        role='alert'
        data-testid='content-load-error'
        className='m-3 flex items-start gap-2 text-danger text-body p-3 border border-danger/30 rounded-md'
      >
        <AlertTriangle className='size-4 mt-0.5 shrink-0' aria-hidden='true' />
        <div className='min-w-0 flex-1 space-y-1'>
          <p>{t('The content of this file could not be loaded.')}</p>
          <p className='text-callout text-label-secondary break-words'>{contentLoad.message}</p>
          <p className='text-callout text-label-secondary'>
            {t(
              'Nothing will be requested again until you retry. If the review host stopped, restart it and then retry.'
            )}
          </p>
        </div>
        <Button variant='secondary' size='sm' onClick={onRetry}>
          {t('Retry')}
        </Button>
      </div>
    );
  }

  return children;
}
