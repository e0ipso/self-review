import { useLocalization } from '../../localization/LocalizationContext';
import React from 'react';
import type { DiffFile, LineRange, ReviewComment } from '@self-review/types';
import type { FilePreviewDescriptor } from '../../services/content-preview';
import { CommentThreads } from '../Comments/CommentThreads';
import CommentInput from '../Comments/CommentInput';
import { ContentStatusBoundary } from './ContentStatusBoundary';
import { FilePreview } from './FilePreview';
import PreviewErrorBoundary from './PreviewErrorBoundary';
import { RawDiffContent } from './RawDiffContent';
import type { ExpansionDirection, ExpansionPosition } from './expansion-plan';
import type { LazyLoadState } from './useLazyFileContent';
import type { GuideHunkPart } from '../../utils/guide-chapters';

export interface FileSectionBodyProps {
  file: DiffFile;
  filePath: string;
  /** The lines of a guide chapter's slice. Unset shows every hunk. */
  hunkParts?: GuideHunkPart[];
  /** Content above the part at an index of `hunkParts`. */
  renderPartLead?: (partIndex: number) => React.ReactNode;
  /** Shown instead of the file's lines or preview, such as a pointer to the entry that shows them. */
  contentNotice?: React.ReactNode;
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
  hunkParts,
  renderPartLead,
  contentNotice,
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
    <div className='file-diff-content overflow-hidden bg-content has-data-[raw-scrollbar]:overflow-clip'>
      {orphanedComments.length > 0 && (
        <section
          aria-label={t('Comments outside the current diff')}
          className='border-b border-separator bg-window/60'
        >
          <div className='space-y-0.5 border-b border-separator bg-status-modified/12 px-3 py-2'>
            <h3 className='text-headline text-label'>{t('Comments outside the current diff')}</h3>
            <p className='text-callout text-label-secondary'>
              {t(
                'These recorded line ranges are not in the loaded diff. Their original locations are preserved when you save.'
              )}
            </p>
          </div>
          <CommentThreads comments={orphanedComments} />
        </section>
      )}

      {fileComments.length > 0 && (
        <div className='border-b border-separator bg-window/60'>
          <CommentThreads comments={fileComments} />
        </div>
      )}

      {showingFileComment && (
        <div className='border-b border-separator bg-window/60 px-3 py-2'>
          <CommentInput
            filePath={filePath}
            lineRange={null}
            onCancel={onCloseFileComment}
            onSubmit={onCloseFileComment}
          />
        </div>
      )}

      {contentNotice ?? (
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
                hunkParts={hunkParts}
                renderPartLead={renderPartLead}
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
      )}
    </div>
  );
}
