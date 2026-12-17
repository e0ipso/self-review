import React from 'react';
import { ArrowUpRight, FoldVertical, UnfoldVertical } from 'lucide-react';
import { useLocalization } from '../../localization/LocalizationContext';
import type { GuideSplitEntry } from '../../utils/guide-split-file';
import { Button } from '../ui/button';

const stop = (event: React.MouseEvent) => event.stopPropagation();

/** `Partial file` `Also in <Chapter> ↗`: the scope of a file split across chapters, as capsules. */
export function SplitFileScope({ split }: { split: GuideSplitEntry }) {
  const { t } = useLocalization();
  return (
    <span
      className='flex min-w-0 shrink items-center gap-1.5 overflow-hidden text-callout text-label-secondary'
      data-testid='split-file-scope'
    >
      <span className='inline-flex h-5 shrink-0 items-center rounded-full bg-glass-control px-2 text-label'>
        {t(split.peeked ? 'Full file' : 'Partial file')}
      </span>
      {split.links.map(link => (
        <React.Fragment key={link.chapterIndex}>
          <Button
            type='button'
            variant='glass'
            size='sm'
            className='min-w-0 gap-0.5'
            onClick={event => {
              stop(event);
              split.onJump(link);
            }}
          >
            <span className='truncate'>{t('Also in {name}', { name: link.name })}</span>
            <ArrowUpRight aria-hidden='true' className='rtl:-scale-x-100' />
          </Button>
        </React.Fragment>
      ))}
    </span>
  );
}

/** `Show full file` / `Chapter excerpt`: shows the file's other chapters' lines in place. */
export function SplitFilePeekToggle({ split }: { split: GuideSplitEntry }) {
  const { t } = useLocalization();
  return (
    <Button
      type='button'
      variant='glass'
      size='sm'
      aria-pressed={split.peeked}
      className={
        split.peeked ? 'bg-glass-control-pressed hover:bg-glass-control-pressed' : undefined
      }
      onClick={event => {
        stop(event);
        split.onTogglePeek();
      }}
    >
      {split.peeked ? <FoldVertical aria-hidden='true' /> : <UnfoldVertical aria-hidden='true' />}
      {t(split.peeked ? 'Chapter excerpt' : 'Show full file')}
    </Button>
  );
}

/** In place of a split file's lines while an earlier entry of the chapter shows the full file. */
export function SplitFileShownAbove() {
  const { t } = useLocalization();
  return (
    <p className='px-3 py-2 text-callout text-label-secondary' data-testid='split-file-shown-above'>
      {t('The full file above includes these lines.')}
    </p>
  );
}
