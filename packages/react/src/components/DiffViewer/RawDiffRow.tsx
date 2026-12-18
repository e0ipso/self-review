import type { DragStartHandler } from './useDragSelection';
import React, { useCallback, useLayoutEffect, useRef } from 'react';
import type { DiffLineType } from '@self-review/types';
import { useLocalization } from '../../localization/LocalizationContext';
import { useAdapter } from '../../context/ReviewAdapterContext';
import { getLineBg, getGutterBg } from '../../utils/diff-styles';
import { writeClipboard } from '../../utils/clipboard';
import { ContextMenuArea, ContextMenuItem } from '../ui/context-menu';
import { CommentGutterButton } from './CommentGutterButton';
import { rawScrollWidthProperty } from './useRawHorizontalScroll';
import SyntaxLine from './SyntaxLine';

interface RawDiffRowProps {
  layout: 'unified' | 'old' | 'new';
  filePath: string;
  oldLineNumber: number | null;
  newLineNumber: number | null;
  lineType: DiffLineType;
  content: string;
  language: string;
  wordWrap: boolean;
  isSelected: boolean;
  hasComment: boolean;
  rowIndex?: number;
  onDragStart: DragStartHandler;
}

/** Row events use the last committed view callback, including after an interrupted render. */
export function useRawDragStart(onDragStart: RawDiffRowProps['onDragStart']) {
  const committed = useRef(onDragStart);
  useLayoutEffect(() => {
    committed.current = onDragStart;
  }, [onDragStart]);
  return useCallback<RawDiffRowProps['onDragStart']>((...args) => committed.current(...args), []);
}

/** With text selected, a secondary click keeps the browser's menu, so Copy stays available. */
function keepTextMenuForSelection(event: React.MouseEvent<HTMLElement>) {
  const selection = event.currentTarget.ownerDocument.defaultView?.getSelection();
  if (selection && !selection.isCollapsed && selection.toString().trim()) event.stopPropagation();
}

/** Primitive props keep mutable source observable; feedback stays in the owning view. */
export const RawDiffRow = React.memo(function RawDiffRow({
  layout,
  filePath,
  oldLineNumber,
  newLineNumber,
  lineType,
  content,
  language,
  wordWrap,
  isSelected,
  hasComment,
  rowIndex,
  onDragStart,
}: RawDiffRowProps) {
  const { t } = useLocalization();
  const adapter = useAdapter();
  const unified = layout === 'unified';
  const side = unified ? (lineType === 'deletion' ? 'old' : 'new') : layout;
  const lineNumber = side === 'old' ? oldLineNumber : newLineNumber;
  const line = { type: lineType, content, oldLineNumber, newLineNumber };

  const commentLabel = (gutterSide: 'old' | 'new', number: number) =>
    t(gutterSide === 'old' ? 'Comment on old line {line}' : 'Comment on new line {line}', {
      line: number,
    });

  const gutter = (gutterSide: 'old' | 'new', number: number | null) => {
    const group = unified ? `gutter-${gutterSide}` : 'gutter';
    // Unified drag coordinates are row indices, including zero; split uses source lines.
    const coordinate = unified ? rowIndex! : number!;
    return (
      <div
        className={`relative w-10 shrink-0 select-none pe-2 text-end font-mono text-caption leading-row tabular-nums text-label-secondary ${getGutterBg(line)} ${group === 'gutter-old' ? 'group/gutter-old' : group === 'gutter-new' ? 'group/gutter-new' : 'group/gutter'}`}
        data-testid={number ? `${gutterSide}-line-${filePath}-${number}` : undefined}
      >
        {number && (
          <CommentGutterButton
            className={`absolute start-0 top-1/2 h-row -translate-y-1/2 opacity-0 ${group === 'gutter-old' ? 'group-hover/gutter-old:opacity-100' : group === 'gutter-new' ? 'group-hover/gutter-new:opacity-100' : 'group-hover/gutter:opacity-100'}`}
            label={commentLabel(gutterSide, number)}
            tabIndex={-1}
            data-comment-side={gutterSide}
            data-comment-line={number}
            data-review-navigation=''
            aria-keyshortcuts='ArrowUp ArrowDown ArrowLeft ArrowRight Home End'
            onStartDrag={() => onDragStart(coordinate, gutterSide)}
            onActivate={({ extend }) =>
              extend
                ? onDragStart(coordinate, gutterSide, true, true)
                : onDragStart(coordinate, gutterSide, true)
            }
            data-testid={`comment-icon-${gutterSide}-${number}`}
          />
        )}
        <span className='pointer-events-none'>{number || ''}</span>
      </div>
    );
  };

  return (
    <ContextMenuArea
      menu={
        <>
          {lineNumber !== null && (
            <ContextMenuItem
              onClick={() => onDragStart(unified ? rowIndex! : lineNumber, side, true)}
            >
              {commentLabel(side, lineNumber)}
            </ContextMenuItem>
          )}
          {/* A refused clipboard leaves nothing to recover; the text can still be selected. */}
          <ContextMenuItem onClick={() => void writeClipboard(content, adapter).catch(() => {})}>
            {t('Copy line')}
          </ContextMenuItem>
        </>
      }
      render={
        <div
          className={`${unified ? 'flex' : 'split-half w-1/2 flex'} ${isSelected ? 'bg-selection/15' : getLineBg(line)} ${lineType === 'addition' ? 'diff-line-addition' : ''} ${lineType === 'deletion' ? 'diff-line-deletion' : ''}`}
          style={
            unified
              ? { contentVisibility: 'auto', containIntrinsicSize: 'auto var(--sr-row-height)' }
              : undefined
          }
          data-selected={isSelected || undefined}
          data-commented={hasComment || undefined}
          data-line-number={lineNumber || undefined}
          data-line-side={side}
          data-line-type={lineType}
          data-row-index={unified ? rowIndex : undefined}
          data-raw-row={unified ? 'unified' : undefined}
        />
      }
    >
      {(unified || side === 'old') && gutter('old', oldLineNumber)}
      {(unified || side === 'new') && gutter('new', newLineNumber)}
      <span
        role='img'
        aria-label={t(
          lineType === 'addition'
            ? 'Added line'
            : lineType === 'deletion'
              ? 'Removed line'
              : 'Unchanged line'
        )}
        className='w-4 shrink-0 select-none text-center leading-row text-label-secondary'
        style={{ userSelect: 'none' }}
      >
        <svg
          aria-hidden='true'
          viewBox='0 0 16 16'
          className='inline-block size-3'
          fill='none'
          stroke='currentColor'
        >
          {lineType === 'addition' ? (
            <path d='M8 3v10M3 8h10' />
          ) : lineType === 'deletion' ? (
            <path d='M3 8h10' />
          ) : null}
        </svg>
      </span>
      {/* Native Find needs scrollable cells. The shared scrollbar owns keyboard access. */}
      <div
        className={`min-w-0 flex-1 ${wordWrap ? 'px-3' : 'relative overflow-x-auto [scrollbar-width:none]! after:pointer-events-none after:absolute after:top-0 after:left-0 after:h-px after:w-(--sr-raw-cell-width)'}`}
        style={
          wordWrap
            ? undefined
            : ({
                '--sr-raw-cell-width': `var(${rawScrollWidthProperty(layout)})`,
              } as React.CSSProperties)
        }
        data-raw-scroll-cell={wordWrap ? undefined : layout}
        dir={wordWrap ? undefined : 'ltr'}
        tabIndex={wordWrap ? undefined : -1}
        onContextMenu={keepTextMenuForSelection}
      >
        <SyntaxLine content={content} language={language} wordWrap={wordWrap} />
      </div>
    </ContextMenuArea>
  );
});
