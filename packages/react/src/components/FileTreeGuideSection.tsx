import React, { useId, type ReactNode } from 'react';
import { useLocalization } from '../localization/LocalizationContext';
import type { GuideDisplayHeader } from '../utils/guide-display';
import { getGuideAccent } from '../utils/guide-accents';
import { cn } from '../lib/utils';
import { GuideStation } from './GuideStation';
import { CountCapsule } from './CountCapsule';

export interface FileTreeGuideSectionProps {
  header: GuideDisplayHeader;
  /** Group position in the guide payload; numbering and accent key off it. */
  stationIndex: number;
  viewedCount: number;
  totalCount: number;
  isFirst: boolean;
  isLast: boolean;
  children: ReactNode;
}

/** One guide group as a source-list section: header, rationale, then its rows. */
export function FileTreeGuideSection({
  header,
  stationIndex,
  viewedCount,
  totalCount,
  isFirst,
  isLast,
  children,
}: FileTreeGuideSectionProps) {
  const { t, number } = useLocalization();
  const headingId = useId();
  return (
    <div role='group' aria-labelledby={headingId} className='relative'>
      {/* Route line: one segment per section; adjacent sections butt together
          so the line reads as one route. The implicit group joins dashed. */}
      <div
        className={cn(
          'pointer-events-none absolute start-5.5 w-0.5 opacity-60',
          isFirst ? 'top-5.75' : 'top-0',
          isLast ? 'bottom-2' : 'bottom-0',
          header.implicit ? 'guide-route-dashed-v' : getGuideAccent(stationIndex).segment
        )}
        aria-hidden='true'
      />
      <div className='ps-3 pe-4 pt-3 pb-1' data-testid={`guide-group-${header.name}`}>
        <div className='flex items-center gap-2'>
          <GuideStation
            index={stationIndex}
            implicit={header.implicit}
            complete={totalCount > 0 && viewedCount === totalCount}
            surfaceClassName='bg-sidebar'
            className='relative z-10'
          />
          <span
            id={headingId}
            className='min-w-0 flex-1 truncate text-caption font-semibold text-label-secondary'
          >
            {header.implicit ? t('Everything else') : header.name}
          </span>
          <CountCapsule>
            {number(viewedCount)}/{number(totalCount)}
          </CountCapsule>
        </div>
        {header.rationale && (
          <div className='mt-1 ps-7.5 text-caption text-label-secondary'>{header.rationale}</div>
        )}
      </div>
      <div className='ps-6'>{children}</div>
    </div>
  );
}
