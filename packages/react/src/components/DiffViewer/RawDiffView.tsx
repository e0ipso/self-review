import React, { useMemo } from 'react';
import type { DiffHunk, DiffLine } from '@self-review/types';
import { useAppearance } from '../../context/ConfigContext';
import { useLocalization } from '../../localization/LocalizationContext';
import { diffFilePath } from '../../utils/diff-path';
import { getLanguageFromPath } from '../../utils/file-type-utils';
import type { GuideChapterNote, GuideHunkPart } from '../../../../core/src/guide-chapters';
import EmptyLinePane from './EmptyLinePane';
import { placeGuideNotes, splitRowNotes } from './guide-note-placement';
import { useGuideNotes } from './guide-notes-context';
import { GuideNoteRow } from './GuideNoteRow';
import HunkHeader from './HunkHeader';
import { HunkSeparator } from './HunkSeparator';
import { hunkPartHeader } from './diff-utils';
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

function wholeHunks(hunks: DiffHunk[]): GuideHunkPart[] {
  return hunks.map((hunk, hunkIndex) => ({ hunkIndex, start: 0, end: hunk.lines.length }));
}

/** Whether a part ends where its hunk ends. */
function endsHunk(hunks: DiffHunk[], part: GuideHunkPart | undefined): part is GuideHunkPart {
  return !!part && part.end === hunks[part.hunkIndex].lines.length;
}

/**
 * Whether the gap above a part's hunk lies between shown lines only. Expanding a gap next to
 * a hidden hunk would merge that hunk into the lines on screen.
 */
function ownsGapAbove(hunks: DiffHunk[], part: GuideHunkPart, previous?: GuideHunkPart) {
  if (part.hunkIndex === 0) return true;
  return endsHunk(hunks, previous) && previous.hunkIndex === part.hunkIndex - 1;
}

export function RawDiffView({
  layout,
  file,
  hunkParts,
  renderPartLead,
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
  const guideNotes = useGuideNotes();
  const notePlacement = useMemo(() => placeGuideNotes(file, guideNotes), [file, guideNotes]);
  const parts = useMemo(() => hunkParts ?? wholeHunks(file.hunks), [hunkParts, file.hunks]);
  const splitParts = useMemo(
    () =>
      layout === 'split'
        ? parts.map(({ hunkIndex, start, end }) => {
            const { lines } = file.hunks[hunkIndex];
            return buildSplitRows(
              start === 0 && end === lines.length ? lines : lines.slice(start, end)
            );
          })
        : [],
    [parts, file.hunks, layout]
  );
  const lastPart = parts[parts.length - 1];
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

  function renderNotes(notes: readonly GuideChapterNote[] | undefined) {
    return notes?.map(note => <GuideNoteRow key={note.id} note={note} layout={layout} />);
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
      {renderNotes(notePlacement.top)}
      {parts.map((part, partIndex) => {
        const { hunkIndex, start, end } = part;
        const hunk = file.hunks[hunkIndex];
        return (
          <div key={`${hunkIndex}:${start}`} data-raw-hunk>
            {renderPartLead?.(partIndex)}
            {start === 0 ? (
              <HunkSeparator
                hunks={file.hunks}
                hunkIndex={hunkIndex}
                {...expansion}
                isExpandable={
                  expansion.isExpandable && ownsGapAbove(file.hunks, part, parts[partIndex - 1])
                }
              />
            ) : (
              <HunkHeader header={hunkPartHeader(hunk, start, end)} />
            )}
            {layout === 'unified'
              ? hunk.lines.slice(start, end).map((line, offset) => (
                  <React.Fragment key={start + offset}>
                    {renderUnifiedCell(line, rowOffsets[hunkIndex] + start + offset)}
                    {renderNotes(notePlacement.after.get(line))}
                    {renderFeedback(line.oldLineNumber, line.newLineNumber)}
                  </React.Fragment>
                ))
              : splitParts[partIndex].map(({ oldLine, newLine }, index) => (
                  <React.Fragment key={index}>
                    <div className='flex' data-raw-row='split' style={splitRowStyle}>
                      {renderSplitCell(oldLine, 'old')}
                      {renderSplitCell(newLine, 'new')}
                    </div>
                    {renderNotes(splitRowNotes(notePlacement, oldLine, newLine))}
                    {renderFeedback(oldLine?.oldLineNumber, newLine?.newLineNumber)}
                  </React.Fragment>
                ))}
          </div>
        );
      })}
      {endsHunk(file.hunks, lastPart) && lastPart.hunkIndex === file.hunks.length - 1 && (
        <HunkSeparator hunks={file.hunks} hunkIndex={file.hunks.length} {...expansion} />
      )}
    </RawDiffViewport>
  );
}
