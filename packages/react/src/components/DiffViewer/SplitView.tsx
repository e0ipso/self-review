import { useLocalization } from '../../localization/LocalizationContext';
import type { RawViewProps } from './raw-view-props';
import React, { useMemo } from 'react';
import type { DiffLine } from '@self-review/types';
import { RawDiffRow, useRawDragStart } from './RawDiffRow';
import { useRawDiffAnnotations } from './useRawDiffAnnotations';
import { HunkSeparator } from './HunkSeparator';
import { useAppearance } from '../../context/ConfigContext';
import { planHighlighting } from './highlight-budget';
import { getLanguageFromPath } from '../../utils/file-type-utils';
import { InlineCommentSlot } from './InlineCommentSlot';
import { buildSplitRows } from './split-rows';
import EmptyLinePane from './EmptyLinePane';
import { diffFilePath } from '../../utils/diff-path';
import { RawDiffViewport } from './RawDiffViewport';

export type SplitViewProps = RawViewProps;

export default function SplitView({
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
}: SplitViewProps) {
  const { t } = useLocalization();
  const startDrag = useRawDragStart(onDragStart);
  const { commentIndex, originalCode, feedbackAt, getOriginalCodeForComment } =
    useRawDiffAnnotations(file, commentRange);
  const highlighting = useMemo(() => planHighlighting(file), [file]);
  const config = useAppearance();
  const filePath = diffFilePath(file);
  const language = getLanguageFromPath(filePath);

  const isLineSelected = (lineNumber: number, side: 'old' | 'new') => {
    if (commentRange && commentRange.side === side) {
      if (lineNumber >= commentRange.start && lineNumber <= commentRange.end) return true;
    }
    if (dragState && dragState.side === side) {
      const min = Math.min(dragState.startLine, dragState.currentLine);
      const max = Math.max(dragState.startLine, dragState.currentLine);
      if (lineNumber >= min && lineNumber <= max) return true;
    }
    return false;
  };

  const splitHunks = useMemo(
    () => file.hunks.map(hunk => buildSplitRows(hunk.lines)),
    [file.hunks]
  );

  const renderLineCell = (line: DiffLine | null, side: 'old' | 'new', hasComment = false) => {
    if (!line) {
      return <EmptyLinePane />;
    }

    const lineNumber = side === 'old' ? line.oldLineNumber : line.newLineNumber;
    const isSelected = lineNumber ? isLineSelected(lineNumber, side) : false;

    return (
      <RawDiffRow
        layout={side}
        filePath={filePath}
        oldLineNumber={line.oldLineNumber}
        newLineNumber={line.newLineNumber}
        lineType={line.type}
        content={line.content}
        language={highlighting.lines.has(line) ? language : 'plaintext'}
        wordWrap={config.wordWrap}
        isSelected={isSelected}
        hasComment={hasComment}
        onDragStart={startDrag}
      />
    );
  };

  return (
    <RawDiffViewport layout='split' hunks={file.hunks} wordWrap={config.wordWrap}>
      {highlighting.limited && (
        <p role='status' className='px-3 py-1 text-caption text-label-secondary'>
          {t('Highlighting is limited for this file. All source lines remain available.')}
        </p>
      )}
      {file.hunks.map((_, hunkIndex) => (
        <div key={hunkIndex} data-raw-hunk>
          <HunkSeparator
            hunks={file.hunks}
            hunkIndex={hunkIndex}
            isExpandable={isExpandable}
            onExpandContext={onExpandContext}
            expandLoading={expandLoading}
            totalLines={totalLines}
          />
          {splitHunks[hunkIndex].map((row, rowIndex) => {
            const oldLineNumber = row.oldLine?.oldLineNumber;
            const newLineNumber = row.newLine?.newLineNumber;
            const { comments: commentsToRender, showInput: showCommentInputHere } = feedbackAt(
              oldLineNumber,
              newLineNumber,
              'old'
            );

            return (
              <React.Fragment key={`${hunkIndex}-${rowIndex}`}>
                <div
                  className='flex'
                  data-raw-row='split'
                  style={{
                    contentVisibility: 'auto',
                    containIntrinsicSize: 'auto var(--sr-row-height)',
                  }}
                >
                  {/* Old side (left) */}
                  {row.oldLine ? (
                    renderLineCell(row.oldLine, 'old', commentIndex.covers(oldLineNumber, 'old'))
                  ) : (
                    <EmptyLinePane />
                  )}
                  {/* New side (right) */}
                  {row.newLine ? (
                    renderLineCell(row.newLine, 'new', commentIndex.covers(newLineNumber, 'new'))
                  ) : (
                    <EmptyLinePane />
                  )}
                </div>

                {(commentsToRender.length > 0 || showCommentInputHere) && (
                  <InlineCommentSlot
                    commentsToRender={commentsToRender}
                    showCommentInput={!!showCommentInputHere}
                    commentRange={commentRange}
                    filePath={diffFilePath(file)}
                    originalCode={originalCode}
                    onCancel={onCancelComment}
                    onSaved={onCommentSaved}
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
