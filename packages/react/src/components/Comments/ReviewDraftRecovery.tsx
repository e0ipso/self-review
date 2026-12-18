import React, { useState } from 'react';
import type { DraftLocation, ReviewDraft } from '../../context/review-drafts';
import { useReviewDrafts } from '../../context/useReviewDrafts';
import { ReviewStatusItem } from '../../context/ReviewNoticeContext';
import { useLocalization, type MessageKey } from '../../localization/LocalizationContext';
import { FilePen } from 'lucide-react';
import { Button } from '../ui/button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '../ui/popover';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import CommentInput from './CommentInput';
import ReplyInput from './ReplyInput';

/**
 * Status bar item for drafts that the reviewer cannot reach in the diff: their composer is
 * unmounted (a collapsed or filtered file) or hidden (a collapsed thread). It reads "N drafts"
 * and opens a popover that lists them. A draft whose composer is on the page is left to that
 * composer, so the list never duplicates it. Continue opens the draft's composer in a sheet.
 * Without a status bar the item renders in place.
 */
export function ReviewDraftRecovery() {
  const drafts = useReviewDrafts();
  const [listOpen, setListOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const { t } = useLocalization();
  // The sheet keeps its draft while the sheet's own composer makes the draft reachable again.
  const editing = editingKey === null ? undefined : drafts.get(editingKey);
  const count = drafts.unreachable.length;
  return (
    <>
      {count > 0 && (
        <ReviewStatusItem>
          <Popover open={listOpen} onOpenChange={setListOpen}>
            <PopoverTrigger>
              <Button
                variant='ghost'
                size='mini'
                className='shrink-0 rounded-full text-glass-label-secondary hover:bg-glass-control-hover hover:text-glass-label active:bg-glass-control-pressed'
                data-testid='draft-recovery-btn'
              >
                <FilePen aria-hidden='true' className='text-warning' />
                <span className='tabular-nums'>{t('drafts', { count })}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent side='top' align='start' className='w-80 p-1'>
              <PopoverTitle className='px-2 pt-1 pb-1.5 text-caption font-semibold text-glass-label-secondary'>
                {t('Unfinished drafts')}
              </PopoverTitle>
              <ul className='max-h-64 overflow-auto'>
                {drafts.unreachable.map(draft => (
                  <li key={draft.key} className='flex items-center gap-2 rounded-md px-2 py-1'>
                    <span
                      className='min-w-0 flex-1 truncate text-callout'
                      title={draft.location.filePath || undefined}
                    >
                      {draft.location.filePath || t(pathlessDraftLabel(draft.location))}
                    </span>
                    {!drafts.isMounted(draft.key) && (
                      <Button
                        variant='glass'
                        size='mini'
                        className='text-glass-label'
                        onClick={() => {
                          setListOpen(false);
                          setEditingKey(draft.key);
                        }}
                      >
                        {t('Continue draft')}
                      </Button>
                    )}
                    <Button
                      variant='glass'
                      size='mini'
                      className='text-glass-label'
                      onClick={() => drafts.cancel(draft)}
                    >
                      {t('Discard draft')}
                    </Button>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        </ReviewStatusItem>
      )}
      {editing && <DraftSheet draft={editing} onClose={() => setEditingKey(null)} />}
    </>
  );
}

/** Replies and review-level comments have no file path to name the draft by. */
function pathlessDraftLabel(location: DraftLocation): MessageKey {
  return location.commentId ? 'Reply' : 'Review comment';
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
            {t('Unfinished draft: {path}', {
              path: location.filePath || t(pathlessDraftLabel(location)),
            })}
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
