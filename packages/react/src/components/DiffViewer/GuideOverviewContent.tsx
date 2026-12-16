import { useLocalization } from '../../localization/LocalizationContext';
import { ReviewMarkdown } from '../ReviewMarkdown';
import React, { useId, useMemo } from 'react';
import { ReviewedMedia } from '../ReviewedMedia/ReviewedImage';
import { Check, Map as MapIcon } from 'lucide-react';
import { ViewedReview } from '../../context/ViewedReview';
import { useGuide } from '../../context/GuideContext';
import { useDiffReview } from '../../context/ReviewContext';
import { useOptionalDiffNavigation } from '../../context/DiffNavigationContext';
import { useGuideStops } from '../../hooks/useGuideStops';
import { guideChapterKey, guideChapterPosition } from '../../utils/guide-chapter-key';
import { diffTotals } from '../../utils/diff-totals';
import { diffFilePath } from '../../utils/diff-path';
import {
  countGuideFiles,
  findGuideResume,
  type GuideResume,
  type GuideStop,
} from '../../utils/guide-stops';
import { GuideItinerary } from '../GuideItinerary';
import { Button } from '../ui/button';
import { GuideFileReferences, type GuideFileReferenceResolver } from './GuideMarkdownParts';

/** A file entry the reader chose in the overview. */
export interface GuideEntryDestination {
  path: string;
  entryKey: string;
}

export interface GuideOverviewContentProps {
  /** Id for the visible heading, so the surrounding landmark can use it as its name. */
  headingId?: string;
  /** Heading text; "Review walkthrough" by default. */
  title?: string;
  /**
   * Called after the reader picks a chapter or a file here, once it is on its
   * way to the stage. A file comes with its entry: the host focuses it once
   * the entry is on screen and nothing covers it.
   */
  onNavigate?: (destination?: GuideEntryDestination) => void;
}

/**
 * The walkthrough overview: a heading row with totals and the next action,
 * the guide-authored explanation, and the chapters in reading order. Choosing
 * a chapter brings it on stage.
 */
export default function GuideOverviewContent(props: GuideOverviewContentProps) {
  const stops = useGuideStops();
  return (
    <ViewedReview match='first'>
      {viewed => <OverviewContent {...props} stops={stops} viewed={viewed} />}
    </ViewedReview>
  );
}

function OverviewContent({
  headingId: providedHeadingId,
  title,
  onNavigate,
  stops,
  viewed,
}: GuideOverviewContentProps & { stops: GuideStop[]; viewed: ReadonlySet<string> }) {
  const { t, number } = useLocalization();
  const { guide, activeChapterKey, setActiveChapterKey } = useGuide();
  const { diffFiles } = useDiffReview();
  const navigation = useOptionalDiffNavigation();
  const generatedId = useId();
  const headingId = providedHeadingId ?? `${generatedId}-heading`;

  const { additions, deletions, complete } = useMemo(() => diffTotals(diffFiles), [diffFiles]);

  const resolveReference = useMemo<GuideFileReferenceResolver | null>(() => {
    if (!navigation) return null;
    const byPath = new Map<string, { key: string }[]>();
    for (const stop of stops) {
      for (const entry of stop.entries) {
        const path = diffFilePath(entry.file);
        byPath.set(path, [...(byPath.get(path) ?? []), entry]);
      }
    }
    return path => {
      const matches = byPath.get(path);
      if (matches?.length !== 1) return null;
      const entryKey = matches[0].key;
      return () => {
        navigation.scrollToFile(path, entryKey);
        onNavigate?.({ path, entryKey });
      };
    };
  }, [navigation, stops, onNavigate]);

  if (!guide || (stops.length === 0 && !guide.overview)) return null;

  const totalFiles = countGuideFiles(stops);
  const resume = findGuideResume(stops, viewed);
  const openStop = (stop: GuideStop) => {
    setActiveChapterKey(guideChapterKey(stop.header));
    onNavigate?.();
  };
  const current =
    stops[
      guideChapterPosition(
        stops.map(stop => stop.header),
        activeChapterKey
      )
    ];

  return (
    <div>
      <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
        <div className='min-w-0'>
          <h2 id={headingId} className='flex items-center gap-2 text-title text-glass-label'>
            <MapIcon className='size-4 shrink-0 text-glass-label-secondary' aria-hidden='true' />
            {title ?? t('Review walkthrough')}
          </h2>
          {stops.length > 0 && (
            <p className='mt-0.5 text-caption tabular-nums text-glass-label-secondary'>
              {t('walkthrough totals', { stops: stops.length, files: totalFiles })}
              {!complete && <span> · {t('Line totals unavailable')}</span>}
              {additions > 0 && <span className='text-status-added'> +{number(additions)}</span>}
              {deletions > 0 && <span className='text-status-deleted'> −{number(deletions)}</span>}
            </p>
          )}
        </div>
        {resume && navigation && (
          <div className='ms-auto flex flex-wrap items-center gap-2'>
            <ResumeAction
              resume={resume}
              onStart={openStop}
              onContinue={(path, entryKey) => {
                navigation.scrollToFile(path, entryKey);
                onNavigate?.({ path, entryKey });
              }}
            />
          </div>
        )}
      </div>

      {guide.overview && (
        <div className='guide-overview-prose prose prose-sm dark:prose-invert mt-4 max-w-none text-body'>
          <GuideFileReferences.Provider value={resolveReference}>
            <ReviewedMedia>
              <ReviewMarkdown guide>{guide.overview}</ReviewMarkdown>
            </ReviewedMedia>
          </GuideFileReferences.Provider>
        </div>
      )}
      {stops.length > 0 && (
        <div className='mt-5'>
          <h3 className='mb-1.5 px-2.5 text-headline text-glass-label'>{t('Reading order')}</h3>
          <GuideItinerary
            stops={stops}
            viewed={viewed}
            currentStopId={current?.id}
            onSelect={openStop}
          />
        </div>
      )}
    </div>
  );
}

function ResumeAction({
  resume,
  onStart,
  onContinue,
}: {
  resume: GuideResume;
  onStart: (stop: GuideStop) => void;
  onContinue: (path: string, key: string) => void;
}) {
  const { t } = useLocalization();
  if (resume.kind === 'done') {
    return (
      <span
        className='inline-flex items-center gap-1 text-callout text-glass-label-secondary'
        data-testid='guide-resume'
      >
        <Check className='size-3.5 text-success' aria-hidden='true' />
        {t('All visible files viewed')}
      </span>
    );
  }
  if (resume.kind === 'start') {
    return (
      <Button
        type='button'
        variant='secondary'
        size='sm'
        onClick={() => onStart(resume.stop)}
        data-testid='guide-resume'
      >
        {t('Start review')}
      </Button>
    );
  }
  const path = diffFilePath(resume.entry.file);
  return (
    <Button
      type='button'
      variant='secondary'
      size='sm'
      className='max-w-full'
      onClick={() => (resume.opensStop ? onStart(resume.stop) : onContinue(path, resume.entry.key))}
      data-testid='guide-resume'
    >
      {t('Continue')}
      <span className='min-w-0 truncate font-normal text-glass-label-secondary'>{path}</span>
    </Button>
  );
}
