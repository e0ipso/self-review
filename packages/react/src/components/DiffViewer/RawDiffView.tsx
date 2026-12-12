import React, { useMemo } from 'react';
import type { DiffLine } from '@self-review/types';
import { useAppearance } from '../../context/ConfigContext';
import { useLocalization } from '../../localization/LocalizationContext';
import { diffFilePath } from '../../utils/diff-path';
import { getLanguageFromPath } from '../../utils/file-type-utils';
import EmptyLinePane from './EmptyLinePane';
import { HunkSeparator } from './HunkSeparator';
import { InlineCommentSlot } from './InlineCommentSlot';
import { RawDiffRow, useRawDragStart } from './RawDiffRow';
import { RawDiffViewport } from './RawDiffViewport';
import { planHighlighting } from './highlight-budget';
import type { RawViewProps } from './raw-view-props';
import { buildSplitRows } from './split-rows';
import { useRawDiffAnnotations } from './useRawDiffAnnotations';

type Side = 'old' | 'new';
const splitRowStyle: React.CSSProperties = {
  contentVisibility: 'auto',
  containIntrinsicSize: 'auto var(--sr-row-height)',
};

export function RawDiffView({
  layout,
  file,
  commentRange,
  dragState,
  onDragStart,
  onCancelComment,
  onCommentSaved,
  ...expansion
}: RawViewProps & { layout: 'unified' | 'split' }) {
  const { t } = useLocalization();
  const startDrag = useRawDragStart(onDragStart);
  const { commentIndex, originalCode, rowOffsets, feedbackAt, getOriginalCodeForComment } =
    useRawDiffAnnotations(file, commentRange);
  const highlighting = useMemo(() => planHighlighting(file), [file]);
  const splitHunks = useMemo(
    () => (layout === 'split' ? file.hunks.map(hunk => buildSplitRows(hunk.lines)) : []),
    [file.hunks, layout]
  );
  const { wordWrap } = useAppearance();
  const filePath = diffFilePath(file);
  const language = getLanguageFromPath(filePath);

  function rangeContains(number: number | null, side?: Side): boolean {
    return (
      number !== null &&
      commentRange !== null &&
      (!side || commentRange.side === side) &&
      number >= commentRange.start &&
      number <= commentRange.end
    );
  }

  function dragContains(number: number | null, side?: Side): boolean {
    return (
      number !== null &&
      dragState !== null &&
      (!side || dragState.side === side) &&
      number >= Math.min(dragState.startLine, dragState.currentLine) &&
      number <= Math.max(dragState.startLine, dragState.currentLine)
    );
  }

  function renderCell(
    line: DiffLine,
    column: Side | 'unified',
    selected: boolean,
    hasComment: boolean,
    rowIndex?: number
  ) {
    return (
      <RawDiffRow
        layout={column}
        filePath={filePath}
        oldLineNumber={line.oldLineNumber}
        newLineNumber={line.newLineNumber}
        lineType={line.type}
        content={line.content}
        language={highlighting.lines.has(line) ? language : 'plaintext'}
        wordWrap={wordWrap}
        isSelected={selected}
        hasComment={hasComment}
        rowIndex={rowIndex}
        onDragStart={startDrag}
      />
    );
  }

  function renderSplitCell(line: DiffLine | null, side: Side) {
    if (!line) return <EmptyLinePane />;
    const number = side === 'old' ? line.oldLineNumber : line.newLineNumber;
    const selected = rangeContains(number, side) || dragContains(number, side);
    return renderCell(line, side, selected, commentIndex.covers(number, side));
  }

  function renderUnifiedCell(line: DiffLine, rowIndex: number) {
    const side = line.type === 'deletion' ? 'old' : 'new';
    const number = side === 'old' ? line.oldLineNumber : line.newLineNumber;
    const anchor = commentRange?.side === 'old' ? line.oldLineNumber : line.newLineNumber;
    const selected = rangeContains(anchor) || dragContains(rowIndex);
    const hasComment =
      commentIndex.covers(number, side) ||
      (line.type === 'context' && commentIndex.covers(line.oldLineNumber, 'old'));
    return renderCell(line, 'unified', selected, hasComment, rowIndex);
  }

  function renderFeedback(oldLine?: number | null, newLine?: number | null) {
    const unified = layout === 'unified';
    const { comments, showInput } = feedbackAt(oldLine, newLine, unified ? 'new' : 'old');
    if (!showInput && comments.length === 0) return null;
    return (
      <InlineCommentSlot
        commentsToRender={comments}
        showCommentInput={!!showInput}
        commentRange={commentRange}
        filePath={filePath}
        originalCode={originalCode}
        onCancel={onCancelComment}
        onSaved={onCommentSaved}
        indentClass={unified ? 'ms-24' : undefined}
        getOriginalCodeForComment={getOriginalCodeForComment}
      />
    );
  }

  return (
    <RawDiffViewport layout={layout} hunks={file.hunks} wordWrap={wordWrap}>
      {highlighting.limited && (
        <p role='status' className='px-3 py-1 text-caption text-label-secondary'>
          {t('Highlighting is limited for this file. All source lines remain available.')}
        </p>
      )}
      {file.hunks.map((hunk, hunkIndex) => (
        <div key={hunkIndex} data-raw-hunk>
          <HunkSeparator hunks={file.hunks} hunkIndex={hunkIndex} {...expansion} />
          {layout === 'unified'
            ? hunk.lines.map((line, index) => (
                <React.Fragment key={index}>
                  {renderUnifiedCell(line, rowOffsets[hunkIndex] + index)}
                  {renderFeedback(line.oldLineNumber, line.newLineNumber)}
                </React.Fragment>
              ))
            : splitHunks[hunkIndex].map(({ oldLine, newLine }, index) => (
                <React.Fragment key={index}>
                  <div className='flex' data-raw-row='split' style={splitRowStyle}>
                    {renderSplitCell(oldLine, 'old')}
                    {renderSplitCell(newLine, 'new')}
                  </div>
                  {renderFeedback(oldLine?.oldLineNumber, newLine?.newLineNumber)}
                </React.Fragment>
              ))}
        </div>
      ))}
      <HunkSeparator hunks={file.hunks} hunkIndex={file.hunks.length} {...expansion} />
    </RawDiffViewport>
  );
}
