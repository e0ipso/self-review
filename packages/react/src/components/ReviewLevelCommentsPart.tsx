import React, { useLayoutEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { useReviewLevelComments } from '../context/ReviewContext';
import { REVIEW_LEVEL_FILE_PATH } from '../utils/review-level-comments';
import { CommentThreads } from './Comments/CommentThreads';
import CommentInput from './Comments/CommentInput';
import { Button } from './ui/button';

/**
 * The Review part of the comments sheet: the review-level threads, then a composer for a new
 * one or the action that opens it. These threads show nowhere else, so their test ids are unique.
 */
export function ReviewLevelCommentsPart() {
  const { t } = useLocalization();
  const comments = useReviewLevelComments();
  const [composing, setComposing] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  const refocusAdd = useRef(false);

  const closeComposer = () => {
    refocusAdd.current = true;
    setComposing(false);
  };
  // The composer held focus; give it back to the action that opened it, not the page.
  useLayoutEffect(() => {
    if (composing || !refocusAdd.current) return;
    refocusAdd.current = false;
    addRef.current?.focus();
  }, [composing]);

  return (
    <div className='mt-2 flex flex-col gap-2'>
      {comments.length > 0 && <CommentThreads comments={comments} />}
      {comments.length === 0 && !composing && (
        <p
          className='text-callout text-glass-label-secondary'
          data-testid='review-comments-sheet-empty'
        >
          {t('No review comments yet.')}
        </p>
      )}
      {composing ? (
        <div data-testid='review-comments-sheet-composer'>
          <CommentInput
            filePath={REVIEW_LEVEL_FILE_PATH}
            lineRange={null}
            onCancel={closeComposer}
            onSubmit={closeComposer}
          />
        </div>
      ) : (
        <Button
          ref={addRef}
          type='button'
          variant='glass'
          size='sm'
          className='self-start text-glass-label'
          data-testid='review-comments-sheet-add-btn'
          onClick={() => setComposing(true)}
        >
          <Plus aria-hidden='true' />
          {t('Add review comment')}
        </Button>
      )}
    </div>
  );
}
