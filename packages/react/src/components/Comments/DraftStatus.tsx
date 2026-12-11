import React from 'react';
import { useLocalization } from '../../localization/LocalizationContext';
import type { useReviewDraft } from '../../hooks/useReviewDraft';
import { Button } from '../ui/button';

export function DraftStatus({ editor }: { editor: ReturnType<typeof useReviewDraft> }) {
  const { t } = useLocalization();
  return (
    <>
      {editor.draft.stale && (
        <div
          role='alert'
          className='flex flex-wrap items-center gap-2 border-t border-separator px-3 py-2 text-callout'
        >
          <p className='w-full text-label'>
            {t(
              'The reviewed content changed. Check this draft against the current diff before continuing.'
            )}
          </p>
          {editor.canRebind && (
            <Button variant='secondary' size='sm' onClick={editor.rebind}>
              {t('Use current location')}
            </Button>
          )}
          {editor.canMakeFileComment && (
            <Button variant='secondary' size='sm' onClick={editor.makeFileComment}>
              {t('Keep as file comment')}
            </Button>
          )}
        </div>
      )}
      {editor.draft.interrupted && (
        <div
          role='alert'
          className='flex flex-wrap items-center gap-2 border-t border-separator px-3 py-2 text-callout'
        >
          <p className='flex-1 text-label'>
            {t('Attachment preparation was interrupted. Attach the image again before saving.')}
          </p>
          <Button variant='ghost' size='sm' onClick={editor.dismissInterrupted}>
            {t('Dismiss')}
          </Button>
        </div>
      )}
    </>
  );
}
