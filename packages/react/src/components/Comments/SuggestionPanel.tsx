import React, { useId } from 'react';
import { useLocalization } from '../../localization/LocalizationContext';
import { useSurfaceTestId } from '../../context/CommentSurfaceContext';
import { Textarea } from '../ui/textarea';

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
  const testId = useSurfaceTestId();
  return (
    <div className='space-y-2 px-2 py-1.5'>
      <div data-testid={testId('suggestion-original')}>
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
          variant='glass'
          className='resize-none rounded-xl font-mono text-callout'
          rows={3}
        />
      </div>
      <div data-testid={testId('suggestion-proposed')}>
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
          variant='glass'
          className='resize-y rounded-xl font-mono text-callout'
          rows={3}
        />
      </div>
    </div>
  );
}
