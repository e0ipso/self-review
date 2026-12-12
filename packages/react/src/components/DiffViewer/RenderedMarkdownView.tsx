import { useLocalization } from '../../localization/LocalizationContext';
import React, { useMemo } from 'react';
import type { DiffFile, ReviewComment } from '@self-review/types';
import { createCommentAnchorMatcher } from '../../utils/comment-anchors';
import { useFileReview } from '../../context/ReviewContext';
import CommentInput from '../Comments/CommentInput';
import { CommentThreads } from '../Comments/CommentThreads';
import { extractOriginalCode } from './diff-utils';
import { parseFrontMatter } from '../../utils/front-matter';
import { ReviewedMedia } from '../ReviewedMedia/ReviewedImage';
import FrontMatterTable from './FrontMatterTable';
import type { RenderedTextMode } from '../../utils/file-type-utils';
import { extractAddedFileLines, extractFileContent, getAddedLineNumber } from './rendered-source';
import { PositionedTextContent, type RenderedBlockContextValue } from './PositionedTextContent';
import { diffFilePath } from '../../utils/diff-path';

const NO_COMMENTS: ReviewComment[] = [];

export interface RenderedMarkdownViewProps {
  file: DiffFile;
  contentMode: RenderedTextMode;
  commentRange: { start: number; end: number; side: 'old' | 'new' } | null;
  onCancelComment: () => void;
  onCommentSaved: () => void;
  onGutterMouseDown: (startLine: number, endLine: number) => void;
}

export default function RenderedMarkdownView({
  file,
  contentMode,
  commentRange,
  onCancelComment,
  onCommentSaved,
  onGutterMouseDown,
}: RenderedMarkdownViewProps) {
  const { t } = useLocalization();
  const addedLines = useMemo(() => extractAddedFileLines(file), [file]);
  const content = useMemo(() => extractFileContent(addedLines), [addedLines]);
  const frontMatter = useMemo(
    () => (contentMode === 'markdown' ? parseFrontMatter(content) : null),
    [content, contentMode]
  );
  const markdownBody = frontMatter ? frontMatter.body : content;
  const lineOffset = frontMatter ? frontMatter.lineOffset : 0;
  const filePath = diffFilePath(file);
  const fileComments = useFileReview(filePath)?.comments ?? NO_COMMENTS;
  const hasAnchor = useMemo(() => createCommentAnchorMatcher(file), [file]);
  const comments = useMemo(
    () => fileComments.filter(comment => comment.lineRange !== null && hasAnchor(comment)),
    [fileComments, hasAnchor]
  );

  const resolveLine = useMemo(
    () => (sourceLine: number) => getAddedLineNumber(sourceLine + lineOffset, addedLines),
    [addedLines, lineOffset]
  );

  const blockContext = useMemo<RenderedBlockContextValue>(
    () => ({ commentRange, resolveLine, onGutterMouseDown }),
    [commentRange, resolveLine, onGutterMouseDown]
  );

  return (
    <>
      <div
        className='prose dark:prose-invert max-w-none p-4 rendered-markdown-view'
        data-rendered-text-mode={contentMode}
      >
        {frontMatter && <FrontMatterTable metadata={frontMatter.metadata} />}
        <ReviewedMedia documentPath={filePath}>
          <PositionedTextContent
            content={markdownBody}
            contentMode={contentMode}
            context={blockContext}
          />
        </ReviewedMedia>
      </div>
      {(comments.length > 0 || commentRange) && (
        <section
          aria-label={t('Comments on source lines')}
          className='border-t border-separator bg-window/60'
        >
          {/* Each thread header names its line range. */}
          <CommentThreads
            comments={comments}
            getOriginalCode={comment =>
              comment.lineRange ? extractOriginalCode(file, comment.lineRange) : undefined
            }
          />
          {commentRange && (
            <div className={`px-3 py-2${comments.length ? ' border-t border-separator' : ''}`}>
              <CommentInput
                filePath={filePath}
                lineRange={commentRange}
                onCancel={onCancelComment}
                onSubmit={onCommentSaved}
                originalCode={extractOriginalCode(file, commentRange)}
              />
            </div>
          )}
        </section>
      )}
    </>
  );
}
