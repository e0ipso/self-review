import React from 'react';
import { useLocalization, type MessageKey } from '../localization/LocalizationContext';
import { cn } from '../lib/utils';

/** Where the host's save stands. `idle` shows nothing. */
export type SaveIndicatorState = 'idle' | 'saving' | 'saved' | 'failed' | 'unknown';

const LABELS: Record<Exclude<SaveIndicatorState, 'idle'>, { key: MessageKey; tone: string }> = {
  saving: { key: 'Saving review…', tone: 'text-label-secondary' },
  saved: { key: 'Review saved', tone: 'text-success' },
  failed: { key: 'Review not saved', tone: 'text-danger' },
  unknown: { key: 'Save outcome unknown', tone: 'text-warning' },
};

/**
 * Save state for the status bar. Visual only: hosts announce save progress through their
 * own live region, which stays outside any region they make inert while saving.
 */
export function SaveStatusIndicator({ state }: { state: SaveIndicatorState }) {
  const { t } = useLocalization();
  if (state === 'idle') return null;
  const label = LABELS[state];
  return (
    <span className={cn('shrink-0 truncate', label.tone)} data-testid='save-status'>
      {t(label.key)}
    </span>
  );
}
