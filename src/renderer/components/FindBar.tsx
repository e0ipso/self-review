import { MAX_FIND_QUERY_LENGTH } from '../../shared/find-limits';
import type { DesktopFindAPI } from '../../shared/types';
import React, { useId } from 'react';
import { createPortal } from 'react-dom';
import { Input } from '../../../packages/react/src/components/ui/input';
import { Button } from '../../../packages/react/src/components/ui/button';
import { ChevronUp, ChevronDown, X } from 'lucide-react';
import { useDesktopLocalization } from '../useDesktopLocalization';
import { useNativeFindSession } from '../useNativeFindSession';
import { usePortalContainer } from '../../../packages/react/src/context/ConfigContext';

interface FindBarProps {
  isOpen: boolean;
  onClose: () => void;
  api?: DesktopFindAPI;
}

export function FindBar({ isOpen, onClose, api = window.electronAPI }: FindBarProps) {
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
  } = useNativeFindSession(isOpen, onClose, api);
  const statusId = useId();
  // Inside the review root it inherits the theme tokens and the toolbar height.
  const portalContainer = usePortalContainer();

  if (!isOpen) return null;

  const matchDisplay = queryRefused
    ? t('Search is too long. Use at most {limit} characters.', { limit: MAX_FIND_QUERY_LENGTH })
    : searched
      ? adjustedTotal > 0
        ? t('{active} of {total}', { active: adjustedActive, total: adjustedTotal })
        : t('No results')
      : '';

  return createPortal(
    <div
      ref={barRef}
      className='fixed end-4 top-[calc(var(--sr-toolbar-height,52px)+8px)] z-50 flex items-center gap-1 rounded-lg border border-separator bg-popover p-1.5 text-label shadow-popover'
    >
      <Input
        ref={inputRef}
        value={query}
        onChange={e => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-label={t('Find in page')}
        aria-invalid={queryRefused || undefined}
        aria-describedby={statusId}
        placeholder={t('Find...')}
        className='h-7 w-52'
      />
      <span
        id={statusId}
        role='status'
        aria-live='polite'
        aria-atomic='true'
        className='min-w-20 px-1.5 text-center text-caption text-label-secondary'
      >
        {matchDisplay}
      </span>
      <Button
        variant='ghost'
        size='icon'
        onClick={findPrevious}
        disabled={!query || queryRefused || adjustedTotal === 0}
        aria-label={t('Previous match')}
        title={t('Previous match (Shift+Enter)')}
      >
        <ChevronUp aria-hidden='true' />
      </Button>
      <Button
        variant='ghost'
        size='icon'
        onClick={findNext}
        disabled={!query || queryRefused || adjustedTotal === 0}
        aria-label={t('Next match')}
        title={t('Next match (Enter)')}
      >
        <ChevronDown aria-hidden='true' />
      </Button>
      <Button
        variant='ghost'
        size='icon'
        onClick={handleClose}
        aria-label={t('Close find bar')}
        title={t('Close (Escape)')}
      >
        <X aria-hidden='true' />
      </Button>
    </div>,
    portalContainer ?? document.body
  );
}
