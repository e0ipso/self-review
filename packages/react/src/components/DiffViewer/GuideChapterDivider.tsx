import { useLocalization } from '../../localization/LocalizationContext';
import React, { useEffect, useId, useRef } from 'react';
import { ViewedReview } from '../../context/ViewedReview';
import { useOptionalDiffNavigation } from '../../context/DiffNavigationContext';
import { countViewed, type GuideStop } from '../../utils/guide-stops';
import { GuideStation } from '../GuideStation';
import { GuideStopProgress } from '../GuideStopProgress';

export interface GuideChapterDividerProps {
  stop: GuideStop;
  /** Number of visible stops in the walkthrough. */
  totalStops: number;
}

/**
 * Chapter opener before each stop's files in the diff: the stop marker, its
 * name, its position and progress, and the author's reason for the stop. It
 * is the landing point for every jump to the stop, and it takes focus after
 * one so the next Tab reaches the stop's first file.
 */
export default function GuideChapterDivider(props: GuideChapterDividerProps) {
  return (
    <ViewedReview match='first'>
      {viewed => <ChapterDivider {...props} viewed={viewed} />}
    </ViewedReview>
  );
}

function ChapterDivider({
  stop,
  totalStops,
  viewed,
}: GuideChapterDividerProps & { viewed: ReadonlySet<string> }) {
  const { t } = useLocalization();
  const headingId = useId();
  const ref = useRef<HTMLElement>(null);
  const navigation = useOptionalDiffNavigation();
  const { header, entries } = stop;
  const viewedCount = countViewed(stop, viewed);
  const rationale = header.implicit
    ? (header.rationale ?? t('The guide did not group these files.'))
    : header.rationale;

  useEffect(() => {
    const element = ref.current;
    if (!navigation || !element) return;
    navigation.registerChapterElement(stop.id, element);
    return () => navigation.unregisterChapterElement(stop.id, element);
  }, [navigation, stop.id]);

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby={headingId}
      // Inset: an outer ring would sit under the toolbar and the next file header.
      className='focus-ring focus-visible:-outline-offset-2 flex items-start gap-3 border-b border-separator px-4 pb-3 pt-6'
      data-testid={`guide-chapter-${header.name}`}
    >
      <GuideStation
        position={stop.position}
        accentIndex={stop.accentIndex}
        implicit={header.implicit}
        complete={entries.length > 0 && viewedCount === entries.length}
        surfaceClassName='bg-window'
        className='mt-px'
      />
      <div className='min-w-0 flex-1'>
        <h3 id={headingId} className='break-words text-title text-label'>
          {header.implicit ? t('Everything else') : header.name}
        </h3>
        <p className='mt-0.5 flex flex-wrap items-center gap-x-1 text-caption text-label-secondary'>
          <span>
            {header.implicit
              ? t('Not grouped')
              : t('Stop {index} of {total}', { index: stop.position + 1, total: totalStops })}
          </span>
          <span aria-hidden='true'>·</span>
          <span>{t('files', { count: entries.length })}</span>
          <span aria-hidden='true'>·</span>
          <GuideStopProgress viewed={viewedCount} total={entries.length} />
        </p>
        {rationale && (
          <p className='mt-1 max-w-[70ch] text-body text-label-secondary'>{rationale}</p>
        )}
      </div>
    </section>
  );
}
