import { MAX_FIND_QUERY_LENGTH } from '../../shared/find-limits';
import type { DesktopFindAPI } from '../../shared/types';
import React, { useId } from 'react';
import { Input } from '../../../packages/react/src/components/ui/input';
import { Button } from '../../../packages/react/src/components/ui/button';
import { ChevronUp, ChevronDown, Search, X } from 'lucide-react';
import { useDesktopLocalization } from '../useDesktopLocalization';
import { useNativeFindSession } from '../useNativeFindSession';

interface FindBarProps {
  isOpen: boolean;
  /** Changes each time Find is chosen again while open: the field takes focus and selects. */
  focusRequest?: number;
  onClose: () => void;
  api?: DesktopFindAPI;
}

/** The find bar: a strip attached under the toolbar while Find is open, as in macOS apps. */
export function FindBar({ isOpen, focusRequest, onClose, api = window.electronAPI }: FindBarProps) {
  const { t } = useDesktopLocalization();
  const {
    query,
    setQuery,
    queryRefused,
    searched,
    adjustedTotal,
    adjustedActive,
    inputRef,
    barRef,
    handleKeyDown,
    handleClose,
    findNext,
    findPrevious,
  } = useNativeFindSession(isOpen, onClose, api, focusRequest);
  const statusId = useId();

  if (!isOpen) return null;

  const matchDisplay = queryRefused
    ? t('Search is too long. Use at most {limit} characters.', { limit: MAX_FIND_QUERY_LENGTH })
    : searched
      ? adjustedTotal > 0
        ? t('{active} of {total}', { active: adjustedActive, total: adjustedTotal })
        : t('No results')
      : '';

  return (
    <div
      ref={barRef}
      role='search'
      aria-label={t('Find in page')}
      data-testid='find-bar'
      className='flex h-9 shrink-0 items-center gap-1 border-b border-separator bg-window px-3 text-label'
    >
      <div className='relative w-64 min-w-0'>
        <Search
          className='pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-label-secondary'
          aria-hidden='true'
        />
        <Input
          ref={inputRef}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          aria-label={t('Find in page')}
          aria-invalid={queryRefused || undefined}
          aria-describedby={statusId}
          placeholder={t('Find...')}
          className='h-6 ps-7'
        />
      </div>
      <Button
        variant='ghost'
        size='icon-sm'
        onClick={findPrevious}
        disabled={!query || queryRefused || adjustedTotal === 0}
        aria-label={t('Previous match')}
        title={t('Previous match (Shift+Enter)')}
      >
        <ChevronUp aria-hidden='true' />
      </Button>
      <Button
        variant='ghost'
        size='icon-sm'
        onClick={findNext}
        disabled={!query || queryRefused || adjustedTotal === 0}
        aria-label={t('Next match')}
        title={t('Next match (Enter)')}
      >
        <ChevronDown aria-hidden='true' />
      </Button>
      <span
        id={statusId}
        role='status'
        aria-live='polite'
        aria-atomic='true'
        className='min-w-0 truncate px-1.5 text-caption text-label-secondary'
      >
        {matchDisplay}
      </span>
      <Button
        variant='ghost'
        size='icon-sm'
        onClick={handleClose}
        aria-label={t('Close find bar')}
        title={t('Close (Escape)')}
        className='ms-auto text-label-secondary hover:text-label'
      >
        <X aria-hidden='true' />
      </Button>
    </div>
  );
}
