import React, { useId, type KeyboardEvent, type ReactNode } from 'react';
import type { GuideDisplayHeader } from '../utils/guide-display';
import { getGuideAccent } from '../utils/guide-accents';
import { cn } from '../lib/utils';
import { useChapterText } from '../hooks/useChapterText';
import { GuideStation } from './GuideStation';
import { GuideStopProgress } from './GuideStopProgress';

export interface FileTreeGuideSectionProps {
  header: GuideDisplayHeader;
  /** Position of the chapter in the chapter list. */
  position: number;
  /** Payload index that selects the chapter's color. */
  accentIndex: number;
  viewedCount: number;
  totalCount: number;
  /** The chapter on stage. */
  active: boolean;
  /** Bring the chapter on stage. */
  onActivate: () => void;
  isFirst: boolean;
  isLast: boolean;
  children: ReactNode;
}

/**
 * One guide chapter as a parent row of the source list: its heading opens the
 * chapter, and its file rows follow in a group. The arrow keys reach it like
 * any row; Enter or Space opens it.
 */
export function FileTreeGuideSection({
  header,
  position,
  accentIndex,
  viewedCount,
  totalCount,
  active,
  onActivate,
  isFirst,
  isLast,
  children,
}: FileTreeGuideSectionProps) {
  const id = useId();
  const { name, rationale } = useChapterText(header);
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) {
      return;
    }
    event.preventDefault();
    onActivate();
  };
  return (
    <div
      role='treeitem'
      tabIndex={-1}
      aria-current={active ? 'step' : undefined}
      aria-labelledby={`${id}-name`}
      aria-describedby={rationale ? `${id}-rationale ${id}-progress` : `${id}-progress`}
      onKeyDown={onKeyDown}
      // Inset, so the ring stays inside the sidebar.
      className='focus-ring relative rounded-md focus-visible:-outline-offset-2'
      data-testid={`guide-group-${header.name}`}
    >
      {/* Route line: adjacent sections butt together so the line reads as one route.
          It ends at the last stop's marker. The ungrouped files join dashed. The
          chapter on stage draws its stretch solid. */}
      {!(isFirst && isLast) && (
        <div
          className={cn(
            'pointer-events-none absolute start-5.5 z-1 w-0.5',
            isFirst ? 'top-5.75' : 'top-0',
            isLast ? 'h-5.75' : 'bottom-0',
            header.implicit
              ? 'guide-route-dashed-v'
              : active
                ? getGuideAccent(accentIndex).dot
                : getGuideAccent(accentIndex).segment
          )}
          aria-hidden='true'
        />
      )}
      <div className='px-1.5 pt-2 pb-0.5'>
        <div
          onClick={onActivate}
          className={cn(
            // The 6 px inset plus 6 px keeps the station on the route line.
            'relative cursor-default rounded-xl ps-1.5 pe-2 py-1',
            // The lens marks only the selected file. The chapter on stage shows its color:
            // a halo on its station and a solid stretch of route.
            !active && 'hover:bg-current/6'
          )}
        >
          <div className='flex items-start gap-2'>
            <GuideStation
              position={position}
              accentIndex={accentIndex}
              implicit={header.implicit}
              complete={totalCount > 0 && viewedCount === totalCount}
              surfaceClassName='bg-sidebar'
              className={cn(
                'relative z-10',
                active && getGuideAccent(accentIndex, header.implicit).halo
              )}
            />
            <span
              id={`${id}-name`}
              className='min-w-0 flex-1 break-words pt-0.5 text-headline text-label'
            >
              {name}
            </span>
          </div>
          <div className='ps-7.5 text-caption text-label-secondary'>
            {rationale && (
              <div id={`${id}-rationale`} className='mt-0.5'>
                {rationale}
              </div>
            )}
            <GuideStopProgress
              id={`${id}-progress`}
              viewed={viewedCount}
              total={totalCount}
              className='mt-0.5'
            />
          </div>
        </div>
      </div>
      {/* The rows start clear of the route line, so their rounded corners show. */}
      <div role='group' className='ps-6'>
        {children}
      </div>
    </div>
  );
}
