import React, { useMemo, type ReactNode } from 'react';
import { CircleHelp } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { useDiffReview } from '../context/ReviewContext';
import { modKeyLabel, usePlatform } from '../context/PlatformContext';
import { diffTotals } from '../utils/diff-totals';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from './ui/popover';
import ReviewProgress from './ReviewProgress';
import GuideRouteHud from './GuideRouteHud';
import OutputPathControl from './OutputPathControl';
import { useStatusAreaRef } from '../context/ReviewNoticeContext';
import { DeletionUndoNotice } from './DeletionUndoNotice';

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
          className='text-label-secondary hover:text-label'
        >
          <CircleHelp aria-hidden='true' />
        </Button>
      </PopoverTrigger>
      <PopoverContent side='top' align='end' className='w-64'>
        <PopoverTitle className='mb-2 text-headline'>{t('Keyboard Shortcuts')}</PopoverTitle>
        <dl className='grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-callout'>
          {shortcuts.map(([label, keys]) => (
            <React.Fragment key={label}>
              <dt className='text-label-secondary'>{t(label)}</dt>
              <dd>
                <kbd className='rounded-sm border border-control-border bg-control px-1.5 font-mono text-caption'>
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

export interface StatusBarProps {
  /** The host's save state, shown before the output path. */
  saveStatus?: ReactNode;
}

/** Passive review status along the bottom of the content pane. */
export default function StatusBar({ saveStatus }: StatusBarProps) {
  const statusAreaRef = useStatusAreaRef();
  return (
    <div
      className='flex h-7 shrink-0 items-center gap-4 overflow-hidden border-t border-separator bg-window ps-3 pe-1 text-caption text-label-secondary'
      data-testid='status-bar'
    >
      <DeletionUndoNotice inStatusBar />
      <DiffStats />
      <ReviewProgress />
      <GuideRouteHud />
      {/* Session-level items, such as unfinished drafts, render here. */}
      <div ref={statusAreaRef} className='contents' />
      <div className='ms-auto flex min-w-0 items-center gap-3'>
        {saveStatus}
        <OutputPathControl />
        <KeyboardShortcutsHelp />
      </div>
    </div>
  );
}
