import React from 'react';
import { ArrowUpRight, Bookmark } from 'lucide-react';
import { useLocalization } from '../../localization/LocalizationContext';
import { Button } from '../ui/button';

export interface GuideChapterMarkerProps {
  name: string;
  /** True for the chapter on stage, which needs no link. */
  current: boolean;
  onJump: () => void;
}

/** Heads the lines one chapter shows when a split file is shown in full. */
export function GuideChapterMarker({ name, current, onJump }: GuideChapterMarkerProps) {
  const { t } = useLocalization();
  return (
    <div
      className='flex min-h-6 items-center gap-1.5 border-t border-separator bg-window/60 px-3 py-0.5 text-caption text-label-secondary'
      data-testid='guide-chapter-marker'
    >
      <Bookmark aria-hidden='true' className='size-3 shrink-0' />
      {current ? (
        <span className='min-w-0 truncate'>{t('{name} (this chapter)', { name })}</span>
      ) : (
        <Button
          type='button'
          variant='link'
          size='mini'
          className='h-auto min-w-0 gap-0.5 px-0 text-caption'
          aria-label={t('Go to chapter {name}', { name })}
          onClick={onJump}
        >
          <span className='truncate'>{name}</span>
          <ArrowUpRight aria-hidden='true' className='rtl:-scale-x-100' />
        </Button>
      )}
    </div>
  );
}
