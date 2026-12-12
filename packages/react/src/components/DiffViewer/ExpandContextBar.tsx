import React from 'react';
import { Button } from '../ui/button';
import { useLocalization } from '../../localization/LocalizationContext';
import { ChevronUp, ChevronDown, Loader2, UnfoldVertical } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/tooltip';

export type ExpandDirection = 'up' | 'down' | 'all';

export interface ExpandContextBarProps {
  position: 'top' | 'between' | 'bottom';
  hunkIndex: number;
  gapSize?: number;
  onExpand: (
    direction: ExpandDirection,
    hunkIndex: number,
    position: 'top' | 'between' | 'bottom'
  ) => void;
  loading?: boolean;
}

export default function ExpandContextBar({
  position,
  hunkIndex,
  gapSize,
  onExpand,
  loading,
}: ExpandContextBarProps) {
  const { t } = useLocalization();
  if (gapSize !== undefined && gapSize <= 0) return null;

  const showSingleButton = gapSize !== undefined && gapSize <= 20;

  const iconButton = (direction: ExpandDirection, Icon: typeof ChevronUp, title: string) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant='ghost'
          size={null}
          type='button'
          className='size-5 rounded-sm text-label-secondary hover:text-label'
          onClick={e => {
            e.stopPropagation();
            onExpand(direction, hunkIndex, position);
          }}
          disabled={loading}
          aria-label={title}
        >
          <Icon className='size-3.5' />
        </Button>
      </TooltipTrigger>
      <TooltipContent side='right'>{title}</TooltipContent>
    </Tooltip>
  );

  return (
    <div className='expand-context-bar flex h-row select-none items-center border-y border-separator bg-diff-hunk text-label-secondary'>
      {/* Gutter area — matches line number column width */}
      <div className='flex w-10 shrink-0 items-center justify-center gap-0.5'>
        {loading ? (
          <span role='status' aria-label={t('Loading hidden lines')}>
            <Loader2 className='size-3 animate-spin' aria-hidden='true' />
          </span>
        ) : showSingleButton ? (
          iconButton('all', UnfoldVertical, t('Show hidden lines', { count: gapSize }))
        ) : (
          <>
            {(position === 'top' || position === 'between') &&
              iconButton('up', ChevronUp, t('Expand up'))}
            {(position === 'bottom' || position === 'between') &&
              iconButton('down', ChevronDown, t('Expand down'))}
          </>
        )}
      </div>
      {/* Label area */}
      <div className='flex-1 px-2'>
        <Button
          variant='ghost'
          size={null}
          type='button'
          className='h-5 rounded-sm px-1.5 text-caption text-label-secondary hover:text-label'
          onClick={() => onExpand('all', hunkIndex, position)}
          disabled={loading}
        >
          {showSingleButton
            ? t('Show hidden lines', { count: gapSize })
            : t('Show all hidden lines')}
        </Button>
      </div>
    </div>
  );
}
