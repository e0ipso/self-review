import { useLocalization } from '../../localization/LocalizationContext';
import React, { useRef } from 'react';
import type { Reply } from '@self-review/types';
import { useReviewCommands } from '../../context/review-session-hooks';
import { useReviewDraft } from '../../hooks/useReviewDraft';
import { DraftStatus } from './DraftStatus';
import { Separator } from '../ui/separator';
import { ComposerCore, AttachButton } from './ComposerCore';
import { ComposerActions } from './ComposerActions';

/** Replies are conversational and short, so the editor is shorter too. */
const REPLY_EDITOR_HEIGHT = 160;

export interface ReplyInputProps {
  commentId: string;
  existingReply?: Reply;
  onCancel: () => void;
  onSubmit?: () => void;
}

export default function ReplyInput({
  commentId,
  existingReply,
  onCancel,
  onSubmit,
}: ReplyInputProps) {
  const { t } = useLocalization();
  const { addReply, updateReply } = useReviewCommands();
  const editor = useReviewDraft(
    { filePath: '', lineRange: null, commentId, existingReply },
    {
      body: existingReply?.body ?? '',
      category: '',
      showSuggestion: false,
      proposedCode: '',
      attachments: existingReply?.attachments ?? [],
    }
  );
  const {
    content: { body, attachments },
    setBody,
    setAttachments,
  } = editor;
  const actionsRef = useRef<HTMLDivElement>(null);

  const hasContent = body.trim().length > 0 || attachments.length > 0;

  const handleSubmit = () => {
    if (!hasContent || !editor.current() || editor.draft.pending || editor.draft.interrupted)
      return;

    if (existingReply) {
      updateReply(commentId, existingReply.id, {
        body,
        attachments: attachments.length ? attachments : undefined,
      });
    } else {
      // `author` stays undefined: a reply composed in the UI is the human's.
      addReply(commentId, body, undefined, attachments.length ? attachments : undefined);
    }

    editor.clear();
    onSubmit?.();
  };

  const handleCancel = () => {
    editor.clear();
    onCancel();
  };

  return (
    <ComposerCore
      key={editor.draft.key}
      attachmentOwner={editor.draft.key}
      attachmentSignal={editor.draft.controller.signal}
      onAttachmentsAborted={editor.onAttachmentsAborted}
      onAttachmentWorkChange={editor.onProcessingChange}
      body={body}
      onBodyChange={setBody}
      attachments={attachments}
      setAttachments={setAttachments}
      placeholder={t('Reply to this comment... (paste or drop images here)')}
      onSubmit={handleSubmit}
      testId='reply-input'
      actionsRef={actionsRef}
      height={REPLY_EDITOR_HEIGHT}
    >
      <DraftStatus editor={editor} />
      <Separator />

      <ComposerActions
        testId='reply-actions'
        actionsRef={actionsRef}
        cancel={{ label: t('Cancel'), onClick: handleCancel, testId: 'cancel-reply-btn' }}
        submit={{
          label: t(existingReply ? 'Update' : 'Reply'),
          onClick: handleSubmit,
          testId: 'add-reply-btn',
          disabled:
            !hasContent || editor.draft.pending || editor.draft.stale || editor.draft.interrupted,
        }}
      >
        <AttachButton setAttachments={setAttachments} />
      </ComposerActions>
    </ComposerCore>
  );
}
