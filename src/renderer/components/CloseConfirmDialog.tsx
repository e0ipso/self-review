import type { ElectronAPI } from '../../shared/types';
import React, { useState, useEffect } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../packages/react/src/components/ui/alert-dialog';
import { useReviewDraftGuard } from '../../../packages/react/src/hooks/useReviewDraft';
import { useUnsavedReviewWork } from '../../../packages/react/src/hooks/useUnsavedReviewWork';
import { useDesktopLocalization } from '../useDesktopLocalization';
import { useSaveReview } from '../useSaveReview';

type CloseConfirmDialogAPI = Pick<
  ElectronAPI,
  | 'onCloseRequested'
  | 'discardAndQuit'
  | 'submitReview'
  | 'saveAndQuit'
  | 'saveReview'
  | 'acknowledgeReviewSave'
  | 'onSaveFailed'
>;

export default function CloseConfirmDialog({
  api = window.electronAPI,
}: {
  api?: CloseConfirmDialogAPI;
}) {
  const { t } = useDesktopLocalization();
  const [open, setOpen] = useState(false);
  const handleSaveAndQuit = useSaveReview(api);

  const hasDraftWork = useReviewDraftGuard();
  const hasUnsavedWork = useUnsavedReviewWork();

  useEffect(() => {
    return api.onCloseRequested(() => {
      if (!hasUnsavedWork && !hasDraftWork()) {
        api.discardAndQuit();
        return;
      }
      setOpen(true);
    });
  }, [hasUnsavedWork, hasDraftWork, api]);

  const handleDiscard = () => {
    api.discardAndQuit();
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogContent data-testid='close-confirm-dialog'>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('Save your review?')}</AlertDialogTitle>
          <AlertDialogDescription>
            {t('You have unsaved review work. What would you like to do?')}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel data-testid='close-confirm-cancel'>{t('Cancel')}</AlertDialogCancel>
          <AlertDialogAction
            className='bg-destructive text-destructive-foreground hover:bg-destructive/90'
            data-testid='close-confirm-discard'
            onClick={handleDiscard}
          >
            {t('Discard')}
          </AlertDialogAction>
          <AlertDialogAction data-testid='close-confirm-save' onClick={handleSaveAndQuit}>
            {t('Save & Quit')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
