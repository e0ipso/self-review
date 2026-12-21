import React, { useId, useState } from 'react';
import { ArrowUpRight, ListChecks, X } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { useGuide, type JourneyTab } from '../context/GuideContext';
import { useChapterText } from '../hooks/useChapterText';
import type { GuideChapter } from '../../../core/src/guide-chapters';
import type { GuideCheck } from '../utils/guide-checks';
import { cn } from '../lib/utils';
import { LiquidGlass } from './ui/liquid-glass';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { ToggleGroup, ToggleGroupItem } from './ui/toggle-group';
import GuideOverviewContent, {
  type GuideEntryDestination,
} from './DiffViewer/GuideOverviewContent';

export interface GuideJourneySheetProps {
  chapters: GuideChapter[];
  /** Every check of the guide, in reading order. */
  checks: GuideCheck[];
  /** How many of `checks` are ticked. */
  checked: number;
  /** Close and leave focus to the opener. */
  onClose: () => void;
  /**
   * The reader chose a chapter or file in the journey; it is on its way to the
   * stage. A file comes with its entry, to focus once the sheet has closed.
   */
  onNavigate: (destination?: GuideEntryDestination) => void;
  /** Bring a check's note on stage. */
  onJumpToCheck: (check: GuideCheck) => void;
  className?: string;
}

/**
 * The Journey sheet over the guide dock: the review journey (overview prose,
 * diagrams and the chapters in reading order) or the review checks. It is
 * always mounted, so it can morph in and out of the dock; while closed it is
 * hidden, inert and its glass filters nothing. Its content mounts on first
 * open and keeps the last tab while it closes.
 */
export const GuideJourneySheet = React.forwardRef<HTMLElement, GuideJourneySheetProps>(
  function GuideJourneySheet(
    { chapters, checks, checked, onClose, onNavigate, onJumpToCheck, className },
    ref
  ) {
    const { t } = useLocalization();
    const { journeyTab, setJourneyTab, journeySheetId } = useGuide();
    const headingId = useId();
    const open = journeyTab !== null;
    const [shownTab, setShownTab] = useState<JourneyTab | null>(journeyTab);
    if (journeyTab !== null && journeyTab !== shownTab) setShownTab(journeyTab);
    // A guide without checks has only the journey.
    const tab = shownTab && checks.length === 0 ? 'journey' : shownTab;

    return (
      <LiquidGlass
        as='section'
        ref={ref}
        id={journeySheetId}
        variant='sheet'
        active={open}
        aria-labelledby={headingId}
        aria-hidden={open ? undefined : true}
        // `|| undefined`: React 18 renders `inert={false}` as an inert attribute.
        inert={!open || undefined}
        data-open={open}
        data-dock-sheet=''
        data-testid='guide-journey-sheet'
        className={cn('dock-sheet rounded-[1.75rem]', className)}
      >
        {tab && (
          <div className='dock-sheet-body overflow-y-auto overscroll-contain rounded-[inherit] px-6 pt-5 pb-6'>
            <div className='mb-3 flex items-center gap-3'>
              {checks.length > 0 && (
                <ToggleGroup
                  size='sm'
                  aria-label={t('Sheet section')}
                  value={tab}
                  onValueChange={value => {
                    if (value === 'journey' || value === 'checks') setJourneyTab(value);
                  }}
                >
                  <ToggleGroupItem value='journey'>{t('Journey')}</ToggleGroupItem>
                  <ToggleGroupItem value='checks'>
                    {t('Checks')}
                    <span className='tabular-nums'>
                      {checked}/{checks.length}
                    </span>
                  </ToggleGroupItem>
                </ToggleGroup>
              )}
              <Button
                type='button'
                variant='ghost'
                size='icon-sm'
                className='ms-auto rounded-full text-glass-label-secondary hover:bg-glass-label/7 hover:text-glass-label'
                aria-label={t('Close')}
                title={t('Close')}
                aria-keyshortcuts='Escape'
                data-sheet-close=''
                onClick={onClose}
              >
                <X aria-hidden='true' />
              </Button>
            </div>
            {tab === 'journey' ? (
              <GuideOverviewContent
                headingId={headingId}
                title={t('Review journey')}
                onNavigate={onNavigate}
              />
            ) : (
              <ChecksPanel
                headingId={headingId}
                chapters={chapters}
                checks={checks}
                checked={checked}
                onJump={onJumpToCheck}
              />
            )}
          </div>
        )}
      </LiquidGlass>
    );
  }
);

function ChecksPanel({
  headingId,
  chapters,
  checks,
  checked,
  onJump,
}: {
  headingId: string;
  chapters: GuideChapter[];
  checks: GuideCheck[];
  checked: number;
  onJump: (check: GuideCheck) => void;
}) {
  const { t } = useLocalization();
  const { checkedCheckIds, toggleCheck } = useGuide();
  return (
    <div>
      <div className='flex flex-wrap items-baseline justify-between gap-x-3'>
        <h2 id={headingId} className='flex items-center gap-2 text-title text-glass-label'>
          <ListChecks className='size-4 shrink-0 text-glass-label-secondary' aria-hidden='true' />
          {t('Review checks')}
        </h2>
        <span className='text-caption tabular-nums text-glass-label-secondary'>
          {t('{count} of {total} complete', { count: checked, total: checks.length })}
        </span>
      </div>
      <p className='mt-1 text-callout text-glass-label-secondary'>
        {t(
          'Use these prompts as you read. Checks stay in this session and are not saved to the review.'
        )}
      </p>
      <ul className='mt-3'>
        {checks.map(check => (
          <CheckItem
            key={check.note.id}
            check={check}
            chapter={chapters[check.chapterIndex]}
            checked={checkedCheckIds.has(check.note.id)}
            onToggle={() => toggleCheck(check.note.id)}
            onJump={() => onJump(check)}
          />
        ))}
      </ul>
    </div>
  );
}

function CheckItem({
  check,
  chapter,
  checked,
  onToggle,
  onJump,
}: {
  check: GuideCheck;
  chapter: GuideChapter;
  checked: boolean;
  onToggle: () => void;
  onJump: () => void;
}) {
  const { t } = useLocalization();
  const { name } = useChapterText(chapter);
  const labelId = useId();
  const jumpLabel = t('Go to the note in {name}', { name });
  return (
    <li className='flex items-start justify-between gap-3 border-t border-separator py-2'>
      <label className='flex min-w-0 items-start gap-2 text-body'>
        <Checkbox
          className='mt-0.5'
          checked={checked}
          onCheckedChange={onToggle}
          aria-labelledby={labelId}
        />
        <span
          id={labelId}
          className={cn('break-words', checked ? 'text-glass-label-secondary' : 'text-glass-label')}
        >
          {check.note.check}
        </span>
      </label>
      <Button
        type='button'
        variant='link'
        size='mini'
        className='max-w-[45%] shrink-0 px-1 text-glass-link'
        aria-label={jumpLabel}
        title={jumpLabel}
        onClick={onJump}
      >
        <span className='truncate'>{name}</span>
        <ArrowUpRight aria-hidden='true' className='rtl:-scale-x-100' />
      </Button>
    </li>
  );
}
