import { useLocalization } from '../../localization/LocalizationContext';
import { ReviewMarkdown } from '../ReviewMarkdown';
import React, { useCallback, useId, useMemo, useState } from 'react';
import { ReviewedMedia } from '../ReviewedMedia/ReviewedImage';
import { Check, Map as MapIcon } from 'lucide-react';
import { ViewedReview } from '../../context/ViewedReview';
import { useGuide } from '../../context/GuideContext';
import { useDiffReview } from '../../context/ReviewContext';
import {
  useActiveFilePath,
  useOptionalDiffNavigation,
  type DiffNavigationCommands,
} from '../../context/DiffNavigationContext';
import { useGuideStops } from '../../hooks/useGuideStops';
import { diffTotals } from '../../utils/diff-totals';
import { diffFilePath } from '../../utils/diff-path';
import {
  findGuideResume,
  findStopForPath,
  type GuideResume,
  type GuideStop,
} from '../../utils/guide-stops';
import { GuideItinerary } from '../GuideItinerary';
import { Button } from '../ui/button';
import { DialogTitle } from '../ui/dialog';
import { DisclosureChevron } from '../ui/disclosure-chevron';
import { GuideFileReferences, type GuideFileReferenceResolver } from './GuideMarkdownParts';

export interface GuideOverviewContentProps {
  /**
   * `panel` opens the review: the author's explanation first, then the stops.
   * `dialog` helps a reviewer resume: the stops first, the explanation on request.
   */
  variant: 'panel' | 'dialog';
  /** Id for the visible heading, so the surrounding landmark can use it as its name. */
  headingId?: string;
  /** Panel only: the body is hidden and only the heading row shows. */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  /**
   * Dialog only: called after a jump with the element that should take focus once the
   * dialog has closed.
   */
  onNavigate?: (focusTarget: HTMLElement | null) => void;
}

/**
 * The walkthrough overview: a heading row with totals and the next action,
 * the guide-authored explanation, and the ordered stops. Shared by the panel
 * at the top of the review and the dialog opened from the status bar.
 */
export default function GuideOverviewContent(props: GuideOverviewContentProps) {
  const stops = useGuideStops();
  return (
    <ViewedReview match='first'>
      {viewed => <OverviewContent {...props} stops={stops} viewed={viewed} />}
    </ViewedReview>
  );
}

type Land = (scroll: (focus: boolean) => HTMLElement | null) => void;

/** The header toggle of a file section: the first control after a jump. */
function fileFocusTarget(section: HTMLElement | null): HTMLElement | null {
  return section?.querySelector<HTMLElement>('[aria-controls]') ?? section;
}

function goToStop(navigation: DiffNavigationCommands, land: Land, stop: GuideStop) {
  land(focus => navigation.scrollToChapter(stop.id, { focus }));
}

function goToEntry(navigation: DiffNavigationCommands, land: Land, path: string, key: string) {
  land(focus => {
    navigation.scrollToFile(path, key);
    const target = fileFocusTarget(navigation.getFileElement(path, key));
    if (focus) target?.focus({ preventScroll: true });
    return target;
  });
}

function OverviewContent({
  variant,
  headingId: providedHeadingId,
  collapsed = false,
  onToggleCollapsed,
  onNavigate,
  stops,
  viewed,
}: GuideOverviewContentProps & { stops: GuideStop[]; viewed: ReadonlySet<string> }) {
  const { t, number } = useLocalization();
  const { guide } = useGuide();
  const { diffFiles } = useDiffReview();
  const navigation = useOptionalDiffNavigation();
  const generatedId = useId();
  const headingId = providedHeadingId ?? `${generatedId}-heading`;
  const bodyId = `${generatedId}-body`;
  const [proseOpen, setProseOpen] = useState(false);

  const { additions, deletions, complete } = useMemo(() => diffTotals(diffFiles), [diffFiles]);

  // The dialog closes first and then focuses the target; the panel focuses it at once.
  const land = useCallback<Land>(
    scroll => {
      if (variant === 'dialog') onNavigate?.(scroll(false));
      else scroll(true);
    },
    [variant, onNavigate]
  );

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
      return () => goToEntry(navigation, land, path, matches[0].key);
    };
  }, [navigation, stops, land]);

  if (!guide || (stops.length === 0 && !guide.overview)) return null;

  const totalFiles = stops.reduce((sum, stop) => sum + stop.entries.length, 0);
  const resume = findGuideResume(stops, viewed);
  const onSelectStop = navigation
    ? (stop: GuideStop) => goToStop(navigation, land, stop)
    : undefined;

  const headingContent = (
    <>
      <MapIcon className='size-4 shrink-0 text-label-secondary' aria-hidden='true' />
      {t('Review walkthrough')}
    </>
  );
  const prose = guide.overview ? (
    <div className='guide-overview-prose prose prose-sm dark:prose-invert max-w-none text-body'>
      <GuideFileReferences.Provider value={resolveReference}>
        <ReviewedMedia>
          <ReviewMarkdown guide>{guide.overview}</ReviewMarkdown>
        </ReviewedMedia>
      </GuideFileReferences.Provider>
    </div>
  ) : null;
  const itinerary =
    variant === 'dialog' ? (
      <CurrentStopItinerary stops={stops} viewed={viewed} onSelect={onSelectStop} />
    ) : (
      <GuideItinerary stops={stops} viewed={viewed} onSelect={onSelectStop} />
    );

  return (
    <div>
      {/* The dialog's close button sits in the top corner; keep the row clear of it. */}
      <div
        className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${variant === 'dialog' ? 'pe-8' : ''}`}
      >
        <div className='min-w-0'>
          {variant === 'dialog' ? (
            <DialogTitle id={headingId} className='flex items-center gap-2 text-label'>
              {headingContent}
            </DialogTitle>
          ) : (
            <h2 id={headingId} className='flex items-center gap-2 text-title text-label'>
              {headingContent}
            </h2>
          )}
          {stops.length > 0 && (
            <p className='mt-0.5 text-caption tabular-nums text-label-secondary'>
              {t('walkthrough totals', { stops: stops.length, files: totalFiles })}
              {!complete && <span> · {t('Line totals unavailable')}</span>}
              {additions > 0 && <span className='text-status-added'> +{number(additions)}</span>}
              {deletions > 0 && <span className='text-status-deleted'> −{number(deletions)}</span>}
            </p>
          )}
        </div>
        <div className='ms-auto flex flex-wrap items-center gap-2'>
          {resume && navigation && (
            <ResumeAction
              resume={resume}
              onStart={stop => goToStop(navigation, land, stop)}
              onContinue={(path, key) => goToEntry(navigation, land, path, key)}
            />
          )}
          {variant === 'panel' && onToggleCollapsed && (
            <Button
              type='button'
              variant='ghost'
              size='sm'
              aria-expanded={!collapsed}
              aria-controls={bodyId}
              onClick={onToggleCollapsed}
              data-testid='guide-overview-toggle'
            >
              <DisclosureChevron open={!collapsed} />
              {t('Overview')}
            </Button>
          )}
        </div>
      </div>

      <div id={bodyId} hidden={collapsed}>
        {variant === 'panel' ? (
          <>
            {prose && <div className='mt-4'>{prose}</div>}
            {stops.length > 0 && <StopsHeading>{itinerary}</StopsHeading>}
          </>
        ) : (
          <>
            <div className='mt-3'>{itinerary}</div>
            {prose && (
              <div className='mt-3 border-t border-separator pt-3'>
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  aria-expanded={proseOpen}
                  aria-controls={`${bodyId}-prose`}
                  onClick={() => setProseOpen(open => !open)}
                >
                  <DisclosureChevron open={proseOpen} />
                  {t('About this change')}
                </Button>
                <div id={`${bodyId}-prose`} hidden={!proseOpen} className='mt-2'>
                  {proseOpen && prose}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function StopsHeading({ children }: { children: React.ReactNode }) {
  const { t } = useLocalization();
  return (
    <div className='mt-5'>
      <h3 className='mb-1.5 px-2.5 text-headline text-label'>{t('Reading order')}</h3>
      {children}
    </div>
  );
}

/** Subscribes to scrolling, so only the dialog pays for the current-stop marker. */
function CurrentStopItinerary(props: {
  stops: GuideStop[];
  viewed: ReadonlySet<string>;
  onSelect?: (stop: GuideStop) => void;
}) {
  const activePath = useActiveFilePath();
  const current = findStopForPath(props.stops, activePath);
  return <GuideItinerary {...props} currentStopId={current?.id ?? null} />;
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
        className='inline-flex items-center gap-1 text-callout text-label-secondary'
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
      <span className='min-w-0 truncate font-normal text-label-secondary'>{path}</span>
    </Button>
  );
}
