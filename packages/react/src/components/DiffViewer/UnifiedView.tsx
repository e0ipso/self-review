import { useLocalization } from '../../localization/LocalizationContext';
import type { RawViewProps } from './raw-view-props';
import React, { useMemo } from 'react';
import { RawDiffRow, useRawDragStart } from './RawDiffRow';
import { useRawDiffAnnotations } from './useRawDiffAnnotations';
import { HunkSeparator } from './HunkSeparator';
import { useAppearance } from '../../context/ConfigContext';
import { planHighlighting } from './highlight-budget';
import { getLanguageFromPath } from '../../utils/file-type-utils';
import { InlineCommentSlot } from './InlineCommentSlot';
import { diffFilePath } from '../../utils/diff-path';
import { RawDiffViewport } from './RawDiffViewport';

export type UnifiedViewProps = RawViewProps;

export default function UnifiedView({
  file,
  commentRange,
  dragState,
  onDragStart,
  onCancelComment,
  onCommentSaved,
  onExpandContext,
  isExpandable,
  expandLoading,
  totalLines,
}: UnifiedViewProps) {
  const { t } = useLocalization();
  const startDrag = useRawDragStart(onDragStart);
  const { commentIndex, originalCode, rowOffsets, feedbackAt, getOriginalCodeForComment } =
    useRawDiffAnnotations(file, commentRange);
  const highlighting = useMemo(() => planHighlighting(file), [file]);
  const config = useAppearance();
  const language = getLanguageFromPath(diffFilePath(file));

  const filePath = diffFilePath(file);

  return (
    <RawDiffViewport layout='unified' hunks={file.hunks} wordWrap={config.wordWrap}>
      {highlighting.limited && (
        <p role='status' className='px-3 py-1 text-caption text-label-secondary'>
          {t('Highlighting is limited for this file. All source lines remain available.')}
        </p>
      )}
      {file.hunks.map((hunk, hunkIndex) => (
        <div key={hunkIndex} data-raw-hunk>
          <HunkSeparator
            hunks={file.hunks}
            hunkIndex={hunkIndex}
            isExpandable={isExpandable}
            onExpandContext={onExpandContext}
            expandLoading={expandLoading}
            totalLines={totalLines}
          />
          {hunk.lines.map((line, lineIndex) => {
            const rowIndex = rowOffsets[hunkIndex] + lineIndex;
            const lineNumber = line.type === 'deletion' ? line.oldLineNumber : line.newLineNumber;
            const side: 'old' | 'new' = line.type === 'deletion' ? 'old' : 'new';
            const { comments: commentsToRender, showInput: showCommentInputHere } = feedbackAt(
              line.oldLineNumber,
              line.newLineNumber,
              'new'
            );
            const hasComment =
              commentIndex.covers(lineNumber, side) ||
              (line.type === 'context' && commentIndex.covers(line.oldLineNumber, 'old'));
            // Comment range highlight: real line numbers + side
            const selectedNumber =
              commentRange?.side === 'old' ? line.oldLineNumber : line.newLineNumber;
            const isInCommentRange =
              commentRange &&
              selectedNumber !== null &&
              selectedNumber >= commentRange.start &&
              selectedNumber <= commentRange.end;
            // Drag highlight: row indices (side-agnostic for cross-type drag)
            const isInDragRange =
              dragState !== null &&
              rowIndex >= Math.min(dragState.startLine, dragState.currentLine) &&
              rowIndex <= Math.max(dragState.startLine, dragState.currentLine);
            const isSelected = !!(isInCommentRange || isInDragRange);

            return (
              <React.Fragment key={`${hunkIndex}-${lineIndex}`}>
                <RawDiffRow
                  layout='unified'
                  filePath={filePath}
                  oldLineNumber={line.oldLineNumber}
                  newLineNumber={line.newLineNumber}
                  lineType={line.type}
                  content={line.content}
                  language={highlighting.lines.has(line) ? language : 'plaintext'}
                  wordWrap={config.wordWrap}
                  isSelected={isSelected}
                  hasComment={hasComment}
                  rowIndex={rowIndex}
                  onDragStart={startDrag}
                />

                {(commentsToRender.length > 0 || showCommentInputHere) && (
                  <InlineCommentSlot
                    commentsToRender={commentsToRender}
                    showCommentInput={!!showCommentInputHere}
                    commentRange={commentRange}
                    filePath={diffFilePath(file)}
                    originalCode={originalCode}
                    onCancel={onCancelComment}
                    onSaved={onCommentSaved}
                    // Two w-10 line-number gutters and the w-4 marker column.
                    indentClass='ms-24'
                    getOriginalCodeForComment={getOriginalCodeForComment}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      ))}
      <HunkSeparator
        hunks={file.hunks}
        hunkIndex={file.hunks.length}
        isExpandable={isExpandable}
        onExpandContext={onExpandContext}
        expandLoading={expandLoading}
        totalLines={totalLines}
      />
    </RawDiffViewport>
  );
}
