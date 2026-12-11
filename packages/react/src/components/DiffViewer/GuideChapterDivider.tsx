import { useLocalization } from '../../localization/LocalizationContext';
import React from 'react';
import { ViewedReview } from '../../context/ViewedReview';
import { getGuideAccent } from '../../utils/guide-accents';
import type { GuideDisplayEntry, GuideDisplayHeader } from '../../utils/guide-display';
import { diffFilePath } from '../../utils/diff-path';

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
 * sections when the walkthrough is active. A full-bleed band — deliberately
 * not a card, so chapters read as structure and files read as content —
 * with a large outlined stop numeral, the group's rationale, and a dot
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
  const { t, locale } = useLocalization();

  const viewedCount = entries.filter(({ file }) => {
    const path = diffFilePath(file);
    return viewedPaths.has(path);
  }).length;

  return (
    <section
      className='relative mt-5 overflow-hidden border-y border-border/60 bg-muted/20 px-6 py-5'
      data-testid={`guide-chapter-${header.name}`}
    >
      {!header.implicit && (
        <span
          className='pointer-events-none absolute -top-4 end-2 select-none font-mono text-[104px] font-bold leading-none'
          style={{
            WebkitTextStroke: `1.5px ${getGuideAccent(index).numeralStroke}`,
            color: 'transparent',
          }}
          aria-hidden='true'
        >
          {new Intl.NumberFormat(locale, { minimumIntegerDigits: 2, useGrouping: false }).format(
            index + 1
          )}
        </span>
      )}

      <div className='relative'>
        <div className='font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-foreground'>
          {header.implicit
            ? t('Appendix')
            : t('Stop {index} of {total}', { index: index + 1, total: totalStops })}{' '}
          · {t('files', { count: entries.length })} ·{' '}
          {t('{viewed}/{total} reviewed', { viewed: viewedCount, total: entries.length })}
        </div>
        <h3 className='mt-1.5 text-xl font-bold tracking-tight text-foreground'>
          {header.implicit ? t('Everything else') : header.name}
        </h3>
        {header.rationale && (
          <p className='mt-1 max-w-2xl text-[13px] leading-relaxed text-muted-foreground'>
            {header.rationale}
          </p>
        )}

        {/* Route strip: every stop in its own line color; this stop at
            full size and strength, the rest faded. */}
        <div className='mt-3 flex items-center gap-1.5' aria-hidden='true'>
          {Array.from({ length: totalStops }, (_, stop) => {
            const stopAccent = getGuideAccent(stop, implicitLast && stop === totalStops - 1);
            return (
              <span
                key={stop}
                className={
                  stop === index
                    ? `h-2 w-2 rounded-full ${stopAccent.dot}`
                    : `h-1.5 w-1.5 rounded-full ${stop < index ? stopAccent.dotSoft : stopAccent.dotFaint}`
                }
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
