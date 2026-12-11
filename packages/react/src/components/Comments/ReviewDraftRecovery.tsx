import React, { useState } from 'react';
import type { ReviewDraft } from '../../context/review-drafts';
import { useReviewDrafts } from '../../context/useReviewDrafts';
import { useLocalization } from '../../localization/LocalizationContext';
import { Button } from '../ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import CommentInput from './CommentInput';
import ReplyInput from './ReplyInput';

/**
 * Lists drafts that the reviewer cannot reach in the diff: their composer is unmounted (a
 * collapsed or filtered file) or hidden (a collapsed thread). A draft whose composer is on the
 * page is left to that composer, so the list never covers it.
 */
export function ReviewDraftRecovery() {
  const drafts = useReviewDrafts();
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const { t } = useLocalization();
  // The sheet keeps its draft while the sheet's own composer makes the draft reachable again.
  const editing = editingKey === null ? undefined : drafts.get(editingKey);
  return (
    <>
      {drafts.unreachable.length > 0 && (
        <section
          aria-label={t('Unfinished drafts')}
          className='fixed bottom-2 end-2 z-40 max-h-64 w-80 max-w-full overflow-auto rounded-lg border border-separator bg-popover p-1 text-body text-label shadow-popover'
        >
          {drafts.unreachable.map(draft => (
            <div
              key={draft.key}
              className='flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md px-2 py-1.5'
            >
              <span
                className='min-w-0 flex-1 truncate'
                title={draft.location.filePath || undefined}
              >
                {t('Unfinished draft: {path}', { path: draft.location.filePath || t('Reply') })}
              </span>
              {!drafts.isMounted(draft.key) && (
                <Button variant='secondary' size='sm' onClick={() => setEditingKey(draft.key)}>
                  {t('Continue draft')}
                </Button>
              )}
              <Button variant='ghost' size='sm' onClick={() => drafts.cancel(draft)}>
                {t('Cancel draft')}
              </Button>
            </div>
          ))}
        </section>
      )}
      {editing && <DraftSheet draft={editing} onClose={() => setEditingKey(null)} />}
    </>
  );
}

/** A sheet with the draft's own composer. Submitting or cancelling the draft closes it. */
function DraftSheet({ draft, onClose }: { draft: ReviewDraft; onClose: () => void }) {
  const { t } = useLocalization();
  const { location } = draft;
  return (
    <Dialog
      open
      onOpenChange={open => {
        if (!open) onClose();
      }}
    >
      <DialogContent className='max-w-2xl'>
        <div className='grid gap-1 pe-6'>
          <DialogTitle>{t('Continue draft')}</DialogTitle>
          <DialogDescription className='truncate' title={location.filePath || undefined}>
            {t('Unfinished draft: {path}', { path: location.filePath || t('Reply') })}
          </DialogDescription>
        </div>
        {location.commentId ? (
          <ReplyInput
            {...location}
            commentId={location.commentId}
            onCancel={onClose}
            onSubmit={onClose}
          />
        ) : (
          <CommentInput {...location} onCancel={onClose} onSubmit={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}
