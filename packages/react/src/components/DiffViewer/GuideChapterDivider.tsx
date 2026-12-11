import { useLocalization } from '../../localization/LocalizationContext';
import React from 'react';
import { ViewedReview } from '../../context/ViewedReview';
import { getGuideAccent } from '../../utils/guide-accents';
import type { GuideDisplayEntry, GuideDisplayHeader } from '../../utils/guide-display';
import { diffFilePath } from '../../utils/diff-path';
import { GuideStation } from '../GuideStation';

export interface GuideChapterDividerProps {
  header: GuideDisplayHeader;
  /** Zero-based position of this chapter in display order. */
  index: number;
  /** Number of chapters in the walkthrough (implicit group included). */
  totalStops: number;
  /** True when the walkthrough's final stop is the implicit group. */
  implicitLast: boolean;
  entries: GuideDisplayEntry[];
}

/**
 * Chapter opener rendered in the diff stream before each guide group's file
 * sections when the walkthrough is active. A section header, not a card, so
 * chapters read as structure and files read as content: the group's station,
 * title, a caption with its position and progress, the rationale, and a dot
 * strip locating this stop on the route.
 */
export default function GuideChapterDivider(props: GuideChapterDividerProps) {
  return (
    <ViewedReview match='first'>
      {viewedPaths => <ChapterDivider {...props} viewedPaths={viewedPaths} />}
    </ViewedReview>
  );
}

function ChapterDivider({
  header,
  index,
  totalStops,
  implicitLast,
  entries,
  viewedPaths,
}: GuideChapterDividerProps & { viewedPaths: ReadonlySet<string> }) {
  const { t } = useLocalization();

  const viewedCount = entries.filter(({ file }) => viewedPaths.has(diffFilePath(file))).length;

  return (
    <section
      className='flex items-start gap-3 border-b border-separator px-4 pb-3 pt-6'
      data-testid={`guide-chapter-${header.name}`}
    >
      <GuideStation
        index={index}
        implicit={header.implicit}
        complete={entries.length > 0 && viewedCount === entries.length}
        surfaceClassName='bg-window'
        className='mt-px'
      />
      <div className='min-w-0 flex-1'>
        <h3 className='text-title text-label'>
          {header.implicit ? t('Everything else') : header.name}
        </h3>
        <p className='mt-0.5 text-caption text-label-secondary'>
          {header.implicit
            ? t('Appendix')
            : t('Stop {index} of {total}', { index: index + 1, total: totalStops })}
          {' · '}
          {t('files', { count: entries.length })}
          {' · '}
          {t('{viewed}/{total} reviewed', { viewed: viewedCount, total: entries.length })}
        </p>
        {header.rationale && (
          <p className='mt-1 max-w-2xl text-body text-label-secondary'>{header.rationale}</p>
        )}

        {/* Route strip: every stop in its own line color; this stop at
            full size and strength, the rest faded. */}
        <div className='mt-2 flex items-center gap-1.5' aria-hidden='true'>
          {Array.from({ length: totalStops }, (_, stop) => {
            const stopAccent = getGuideAccent(stop, implicitLast && stop === totalStops - 1);
            return (
              <span
                key={stop}
                className={
                  stop === index
                    ? `size-2 rounded-full ${stopAccent.dot}`
                    : `size-1.5 rounded-full ${stop < index ? stopAccent.dotSoft : stopAccent.dotFaint}`
                }
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
