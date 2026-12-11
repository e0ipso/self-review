import React, { useId } from 'react';
import { useLocalization } from '../../localization/LocalizationContext';
import { Textarea } from '../ui/textarea';
import { Separator } from '../ui/separator';

export interface SuggestionPanelProps {
  originalCode: string;
  proposedCode: string;
  onProposedChange: (code: string) => void;
  onSubmit: () => void;
}

export function SuggestionPanel({
  originalCode,
  proposedCode,
  onProposedChange,
  onSubmit,
}: SuggestionPanelProps) {
  const { t } = useLocalization();
  const id = useId();
  return (
    <>
      <Separator />
      <div className='space-y-2 bg-window/40 p-3'>
        <div data-testid='suggestion-original'>
          <label
            htmlFor={`${id}-original`}
            className='mb-1 block text-caption font-semibold text-label-secondary'
          >
            {t('Original')}
          </label>
          <Textarea
            id={`${id}-original`}
            value={originalCode}
            disabled
            className='resize-none bg-window/60 font-mono text-callout'
            rows={3}
          />
        </div>
        <div data-testid='suggestion-proposed'>
          <label
            htmlFor={`${id}-proposed`}
            className='mb-1 block text-caption font-semibold text-label-secondary'
          >
            {t('Suggested')}
          </label>
          <Textarea
            id={`${id}-proposed`}
            value={proposedCode}
            onChange={e => onProposedChange(e.target.value)}
            onKeyDown={e => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                onSubmit();
              }
            }}
            placeholder={t('Enter your suggested code...')}
            className='resize-y font-mono text-callout'
            rows={3}
          />
        </div>
      </div>
    </>
  );
}
