import { useLocalization } from '../../localization/LocalizationContext';
import React from 'react';
import type { DiffFile, LineRange, ReviewComment } from '@self-review/types';
import type { FilePreviewDescriptor } from '../../services/content-preview';
import CommentDisplay from '../Comments/CommentDisplay';
import CommentInput from '../Comments/CommentInput';
import { ContentStatusBoundary } from './ContentStatusBoundary';
import { FilePreview } from './FilePreview';
import PreviewErrorBoundary from './PreviewErrorBoundary';
import { RawDiffContent } from './RawDiffContent';
import type { ExpansionDirection, ExpansionPosition } from './expansion-plan';
import type { LazyLoadState } from './useLazyFileContent';

export interface FileSectionBodyProps {
  file: DiffFile;
  filePath: string;
  preview: FilePreviewDescriptor;
  renderViewMode: 'raw' | 'rendered';
  /** The layout after the file's change type is applied. */
  viewMode: 'split' | 'unified';
  /** On-demand content state; only meaningful while `file.contentLoaded === false`. */
  contentLoad: LazyLoadState;
  onRetryContent: () => void;
  fileComments: ReviewComment[];
  orphanedComments: ReviewComment[];
  showingFileComment: boolean;
  onCloseFileComment: () => void;
  lineComments: {
    commentRange: LineRange | null;
    onCancelComment: () => void;
    onCommentSaved: () => void;
  };
  rawSelection: Pick<React.ComponentProps<typeof RawDiffContent>, 'dragState' | 'onDragStart'>;
  onCommentRange: (start: number, end: number, side: 'old' | 'new') => void;
  expansion: {
    isExpandable: boolean;
    expandLoading: boolean;
    totalLines: number | null;
    onExpandContext: (
      direction: ExpansionDirection,
      hunkIndex: number,
      position: ExpansionPosition
    ) => void;
  };
}

/** The expanded body of one file: its file-level feedback, then its preview or raw diff. */
export function FileSectionBody({
  file,
  filePath,
  preview,
  renderViewMode,
  viewMode,
  contentLoad,
  onRetryContent,
  fileComments,
  orphanedComments,
  showingFileComment,
  onCloseFileComment,
  lineComments,
  rawSelection,
  onCommentRange,
  expansion,
}: FileSectionBodyProps) {
  const { t } = useLocalization();
  return (
    <div className='file-diff-content overflow-hidden rounded-b-xl bg-content'>
      {orphanedComments.length > 0 && (
        <section
          aria-label={t('Comments outside the current diff')}
          className='space-y-2 border-b border-separator bg-status-modified/12 p-3'
        >
          <h3 className='text-headline text-label'>{t('Comments outside the current diff')}</h3>
          <p className='text-callout text-label-secondary'>
            {t(
              'These recorded line ranges are not in the loaded diff. Their original locations are preserved when you save.'
            )}
          </p>
          {orphanedComments.map(comment => (
            <CommentDisplay key={comment.id} comment={comment} />
          ))}
        </section>
      )}

      {fileComments.length > 0 && (
        <div className='space-y-2 border-b border-separator bg-window/60 p-3'>
          {fileComments.map(comment => (
            <CommentDisplay key={comment.id} comment={comment} />
          ))}
        </div>
      )}

      {showingFileComment && (
        <div className='border-b border-separator bg-window/60 p-3'>
          <CommentInput
            filePath={filePath}
            lineRange={null}
            onCancel={onCloseFileComment}
            onSubmit={onCloseFileComment}
          />
        </div>
      )}

      <PreviewErrorBoundary filePath={filePath} resetKeys={[file, renderViewMode, viewMode]}>
        <ContentStatusBoundary
          omittedReason={file.omittedReason}
          contentLoaded={file.contentLoaded}
          contentLoad={contentLoad}
          onRetry={onRetryContent}
        >
          <FilePreview
            file={file}
            descriptor={preview}
            filePath={filePath}
            mode={renderViewMode}
            {...lineComments}
            onCommentRange={onCommentRange}
          >
            <RawDiffContent
              file={file}
              viewMode={viewMode}
              {...lineComments}
              {...rawSelection}
              isExpandable={expansion.isExpandable}
              expandLoading={expansion.expandLoading}
              totalLines={expansion.totalLines}
              onExpandContext={expansion.isExpandable ? expansion.onExpandContext : undefined}
            />
          </FilePreview>
        </ContentStatusBoundary>
      </PreviewErrorBoundary>
    </div>
  );
}
