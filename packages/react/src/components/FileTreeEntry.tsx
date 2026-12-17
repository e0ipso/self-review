import { useLocalization } from '../localization/LocalizationContext';
import React, { useId, useRef, useState } from 'react';
import { Button } from './ui/button';
import type { DiffFile } from '@self-review/types';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { CircleDashed, CircleCheck, MessageSquare } from 'lucide-react';
import { getFileStats, getChangeTypeInfo } from '../utils/diff-styles';
import { cn } from '../lib/utils';
import TruncatedPath, { isPathTruncated } from './TruncatedPath';
import { CountCapsule } from './CountCapsule';

export interface FileTreeEntryProps {
  file: DiffFile;
  /** Unique row identity for roving focus; a diff may list a path twice. */
  rowKey: string;
  /** The file shown in the diff pane. */
  isActive: boolean;
  /** The row that takes focus when the list is entered with Tab. */
  isTabStop: boolean;
  /** The row whose context menu is open. */
  isMenuTarget?: boolean;
  commentCount: number;
  viewed: boolean;
  /** Guide-authored one-liner shown as a secondary line (Guided mode only). */
  guideDescription?: string;
  onScrollToFile: (filePath: string, entryKey?: string) => void;
  onToggleViewed: (filePath: string) => void;
}

// Selected rows take the row's color for every part, so all text keeps AA on
// the glass lens that marks the selection.
const ON_SELECTION = 'group-aria-selected/row:text-inherit';

/** Full path on hover, only when the sidebar cuts it off. */
function RowPath({ path }: { path: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open} onOpenChange={next => setOpen(next && isPathTruncated(ref.current))}>
      <TooltipTrigger asChild>
        <TruncatedPath
          ref={ref}
          path={path}
          className='font-sans text-body'
          directoryClassName={ON_SELECTION}
        />
      </TooltipTrigger>
      <TooltipContent side='right' className='max-w-sm'>
        <p className='break-all font-mono'>{path}</p>
      </TooltipContent>
    </Tooltip>
  );
}

export const FileTreeEntry = React.memo(function FileTreeEntry({
  file,
  rowKey,
  isActive,
  isTabStop,
  isMenuTarget = false,
  commentCount,
  viewed,
  guideDescription,
  onScrollToFile,
  onToggleViewed,
}: FileTreeEntryProps) {
  const { t, number } = useLocalization();
  const detailsId = useId();
  const filePath = file.newPath || file.oldPath;
  const displayPath = filePath || t('Review-level comments');
  const stats = getFileStats(file);
  const changeType = getChangeTypeInfo(file.changeType);
  const changeLabel = changeType.label === '?' ? t('unknown') : t(file.changeType);

  return (
    <div
      role='treeitem'
      aria-selected={isActive}
      aria-label={displayPath}
      aria-describedby={[
        `${detailsId}-type`,
        commentCount > 0 && `${detailsId}-comments`,
        guideDescription && `${detailsId}-guide`,
      ]
        .filter(Boolean)
        .join(' ')}
      tabIndex={isTabStop ? 0 : -1}
      data-testid={`file-entry-${filePath}`}
      data-file-path={filePath}
      data-row-key={rowKey}
      data-menu-target={isMenuTarget || undefined}
      onClick={() => onScrollToFile(filePath, rowKey)}
      className={cn(
        // Inset 6 px in the 16 px pane, so the 10 px radius is concentric with it.
        'group/row focus-ring mx-1.5 flex min-h-7 cursor-default select-none flex-col justify-center rounded-xl px-1.5 py-1 text-label',
        // A translucent hover over the glass; the selection is the dock's lens, the one
        // "you are here" mark of the list, focused or not.
        'hover:not-aria-selected:bg-current/6',
        isActive && 'glass-lens',
        'data-[menu-target]:outline-2 data-[menu-target]:-outline-offset-2 data-[menu-target]:outline-tint'
      )}
    >
      <div className='flex min-w-0 items-center gap-1.5'>
        <span
          aria-hidden='true'
          className={cn(
            // A tinted fill, like the status capsules of the diff headers, at 10 % so the
            // letter keeps AA over every ambient light of the pane.
            'change-type-badge inline-flex size-4 shrink-0 items-center justify-center rounded-sm text-caption font-semibold leading-none',
            changeType.className,
            'bg-current/10',
            ON_SELECTION
          )}
        >
          {changeType.label}
        </span>

        <RowPath path={displayPath} />

        <span className='flex shrink-0 items-center gap-1.5 text-caption tabular-nums'>
          {stats.additions > 0 && (
            <span className={cn('text-success', ON_SELECTION)}>+{number(stats.additions)}</span>
          )}
          {stats.deletions > 0 && (
            <span className={cn('text-danger', ON_SELECTION)}>−{number(stats.deletions)}</span>
          )}
          {commentCount > 0 && (
            <CountCapsule>
              <MessageSquare className='size-3' aria-hidden='true' />
              <span>{number(commentCount)}</span>
            </CountCapsule>
          )}
        </span>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant='ghost'
              size='icon-sm'
              data-testid={`viewed-toggle-${filePath}`}
              type='button'
              // Space on the row toggles it; one tab stop per list.
              tabIndex={-1}
              // A fixed name; aria-pressed carries the state.
              aria-label={t('Done reviewing: {path}', { path: filePath })}
              aria-pressed={viewed}
              onClick={event => {
                event.stopPropagation();
                onToggleViewed(filePath);
              }}
              className={cn(
                'shrink-0 rounded-sm hover:bg-current/15 active:bg-current/25',
                viewed ? 'text-success' : 'text-label-tertiary',
                ON_SELECTION
              )}
            >
              {viewed ? <CircleCheck /> : <CircleDashed />}
            </Button>
          </TooltipTrigger>
          <TooltipContent side='right'>
            {t(viewed ? 'Mark as needs review' : 'Mark as done reviewing')}
          </TooltipContent>
        </Tooltip>
      </div>
      {guideDescription && (
        <div
          id={`${detailsId}-guide`}
          className={cn(
            // The selected row shows the whole description; the others clamp to two lines.
            'mt-0.5 line-clamp-2 ps-5.5 text-caption text-label-secondary group-aria-selected/row:line-clamp-none',
            ON_SELECTION
          )}
          data-testid={`guide-file-description-${filePath}`}
        >
          {guideDescription}
        </div>
      )}
      <span id={`${detailsId}-type`} hidden>
        {changeLabel}
      </span>
      {commentCount > 0 && (
        <span id={`${detailsId}-comments`} hidden>
          {t('file comments', { count: commentCount })}
        </span>
      )}
    </div>
  );
});
