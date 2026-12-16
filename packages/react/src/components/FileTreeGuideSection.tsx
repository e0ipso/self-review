import React, { useId, type ReactNode } from 'react';
import { useLocalization } from '../localization/LocalizationContext';
import type { GuideDisplayHeader } from '../utils/guide-display';
import { getGuideAccent } from '../utils/guide-accents';
import { cn } from '../lib/utils';
import { GuideStation } from './GuideStation';
import { GuideStopProgress } from './GuideStopProgress';

export interface FileTreeGuideSectionProps {
  header: GuideDisplayHeader;
  /** Zero-based position among the visible stops. */
  position: number;
  /** Payload index that selects the stop's color. */
  accentIndex: number;
  viewedCount: number;
  totalCount: number;
  isFirst: boolean;
  isLast: boolean;
  children: ReactNode;
}

/** One guide group as a source-list section: name, reason, progress, then its rows. */
export function FileTreeGuideSection({
  header,
  position,
  accentIndex,
  viewedCount,
  totalCount,
  isFirst,
  isLast,
  children,
}: FileTreeGuideSectionProps) {
  const { t } = useLocalization();
  const id = useId();
  const rationale = header.implicit
    ? (header.rationale ?? t('The guide did not group these files.'))
    : header.rationale;
  return (
    <div
      role='group'
      aria-labelledby={`${id}-name`}
      aria-describedby={rationale ? `${id}-rationale ${id}-progress` : `${id}-progress`}
      className='relative'
    >
      {/* Route line: adjacent sections butt together so the line reads as one route.
          It ends at the last stop's marker. The ungrouped files join dashed. */}
      {!(isFirst && isLast) && (
        <div
          className={cn(
            'pointer-events-none absolute start-5.5 w-0.5',
            isFirst ? 'top-5.75' : 'top-0',
            isLast ? 'h-5.75' : 'bottom-0',
            header.implicit ? 'guide-route-dashed-v' : getGuideAccent(accentIndex).segment
          )}
          aria-hidden='true'
        />
      )}
      <div className='ps-3 pe-4 pt-3 pb-1' data-testid={`guide-group-${header.name}`}>
        <div className='flex items-start gap-2'>
          <GuideStation
            position={position}
            accentIndex={accentIndex}
            implicit={header.implicit}
            complete={totalCount > 0 && viewedCount === totalCount}
            surfaceClassName='bg-sidebar'
            className='relative z-10'
          />
          <span
            id={`${id}-name`}
            className='min-w-0 flex-1 break-words pt-0.5 text-headline text-label'
          >
            {header.implicit ? t('Everything else') : header.name}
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
      <div className='ps-4'>{children}</div>
    </div>
  );
}
