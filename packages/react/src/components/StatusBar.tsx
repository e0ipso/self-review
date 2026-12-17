import React, { useMemo, type ReactNode } from 'react';
import { CircleHelp, ListChecks } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { useDiffReview } from '../context/ReviewContext';
import { modKeyLabel, usePlatform } from '../context/PlatformContext';
import { diffTotals } from '../utils/diff-totals';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from './ui/popover';
import ReviewProgress from './ReviewProgress';
import OutputPathControl from './OutputPathControl';
import { useStatusAreaRef } from '../context/ReviewNoticeContext';
import { DeletionUndoNotice } from './DeletionUndoNotice';

/** A borderless capsule button on the glass strip, for the strip's popover triggers. */
const STRIP_BUTTON =
  'rounded-full text-glass-label-secondary hover:bg-glass-control-hover hover:text-glass-label active:bg-glass-control-pressed';

function DiffStats() {
  const { t, number } = useLocalization();
  const { diffFiles, diffSource } = useDiffReview();
  const stats = useMemo(() => diffTotals(diffFiles), [diffFiles]);
  if (diffSource.type === 'loading' || diffSource.type === 'welcome') return null;
  return (
    <div className='flex shrink-0 items-center gap-1.5 tabular-nums' data-testid='diff-stats'>
      <span>{t('files changed', { count: stats.files })}</span>
      {!stats.complete && <span>{t('Line totals unavailable')}</span>}
      {stats.additions > 0 && <span className='text-success'>+{number(stats.additions)}</span>}
      {stats.deletions > 0 && <span className='text-danger'>−{number(stats.deletions)}</span>}
    </div>
  );
}

function KeyboardShortcutsHelp() {
  const { t } = useLocalization();
  const mod = modKeyLabel(usePlatform());
  const shortcuts = [
    ['Find in page', mod === '⌘' ? '⌘F' : `${mod}+F`],
    ['Undo', mod === '⌘' ? '⌘Z' : `${mod}+Z`],
    ['Comment on line', 'f'],
    ['Jump to file', 'g'],
    ['Scroll diffs', 'j/k'],
    ['Cancel', 'Esc'],
  ] as const;
  return (
    <Popover>
      <PopoverTrigger>
        <Button
          variant='ghost'
          size='icon-sm'
          aria-label={t('Show keyboard shortcuts')}
          data-testid='keyboard-shortcuts-btn'
          className={STRIP_BUTTON}
        >
          <CircleHelp aria-hidden='true' />
        </Button>
      </PopoverTrigger>
      <PopoverContent side='top' align='end' className='w-64'>
        <PopoverTitle className='mb-2 text-headline'>{t('Keyboard Shortcuts')}</PopoverTitle>
        <dl className='grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-callout'>
          {shortcuts.map(([label, keys]) => (
            <React.Fragment key={label}>
              <dt className='text-glass-label-secondary'>{t(label)}</dt>
              <dd>
                <kbd className='rounded-full bg-glass-control px-1.5 font-mono text-caption'>
                  {keys}
                </kbd>
              </dd>
            </React.Fragment>
          ))}
        </dl>
      </PopoverContent>
    </Popover>
  );
}

function ReviewSummary() {
  const { t } = useLocalization();
  const details = (
    <>
      <DiffStats />
      <ReviewProgress />
    </>
  );
  return (
    <>
      <div className='hidden min-w-0 items-center gap-4 @[46rem]/review-status:flex'>{details}</div>
      <div className='shrink-0 @[46rem]/review-status:hidden'>
        <Popover>
          <PopoverTrigger>
            <Button
              variant='ghost'
              size='icon-sm'
              aria-label={t('Review summary')}
              className={STRIP_BUTTON}
            >
              <ListChecks aria-hidden='true' />
            </Button>
          </PopoverTrigger>
          <PopoverContent side='top' align='start' className='w-72'>
            <PopoverTitle className='mb-2 text-headline'>{t('Review summary')}</PopoverTitle>
            <div className='space-y-2 overflow-x-auto'>{details}</div>
          </PopoverContent>
        </Popover>
      </div>
    </>
  );
}

export interface StatusBarProps {
  /** The host's save state, shown before the output path. */
  saveStatus?: ReactNode;
}

/**
 * Passive review status along the bottom of the content pane: a glass strip that the diff
 * scrolls under, so its text takes the glass colors.
 */
export default function StatusBar({ saveStatus }: StatusBarProps) {
  const statusAreaRef = useStatusAreaRef();
  return (
    <div
      className='@container/review-status glass-strip h-7 shrink-0 text-caption text-glass-label-secondary'
      data-testid='status-bar'
    >
      <div className='flex h-full items-center gap-2 overflow-hidden ps-3 pe-1 @[46rem]/review-status:gap-4'>
        <DeletionUndoNotice inStatusBar />
        <ReviewSummary />
        {/* Session-level items, such as unfinished drafts, render here. */}
        <div ref={statusAreaRef} className='contents' />
        <div className='ms-auto flex min-w-0 items-center gap-2 @[46rem]/review-status:gap-3'>
          {saveStatus}
          <OutputPathControl />
          <KeyboardShortcutsHelp />
        </div>
      </div>
    </div>
  );
}
