import React from 'react';
import { useLocalization } from '../../localization/LocalizationContext';
import { createHighlightBudget } from '../DiffViewer/highlight-budget';
import type { LineRange, Suggestion } from '@self-review/types';
import SuggestionApplyControl from './SuggestionApplyControl';
import Prism from '../../utils/prism-languages';
import { getLanguageFromPath } from '../../utils/file-type-utils';
import { useCommentSurface, useSurfaceTestId } from '../../context/CommentSurfaceContext';

export interface SuggestionBlockProps {
  suggestion: Suggestion;
  /** Prism language. Defaults to the language of `filePath`, or plain text without one. */
  language?: string;
  /**
   * Path of the file the owning comment is anchored in, relative to the
   * review root. Omitted where the block has no owning comment (previews in
   * the composer), and the Apply control is then never offered.
   */
  filePath?: string;
  /** The owning comment's anchor. `null` means a file-level comment. */
  lineRange?: LineRange | null;
}

export default function SuggestionBlock({
  suggestion,
  language: languageOverride,
  filePath,
  lineRange = null,
}: SuggestionBlockProps) {
  const language = languageOverride ?? (filePath ? getLanguageFromPath(filePath) : 'plaintext');
  const { t } = useLocalization();
  const testId = useSurfaceTestId();
  // Apply writes reviewed source, so only the diff, next to that source, offers it.
  const canApply = useCommentSurface() === 'diff' && filePath !== undefined;
  const budget = createHighlightBudget();
  const highlightCode = (code: string, lang: string): string | null => {
    if (!budget.admit(code)) return null;
    try {
      const grammar = Prism.languages[lang] || Prism.languages.plaintext;
      return Prism.highlight(code, grammar, lang);
    } catch {
      return null;
    }
  };

  const originalLines = suggestion.originalCode
    .split('\n')
    .map(line => ({ line, html: highlightCode(line, language) }));
  const proposedLines = suggestion.proposedCode
    .split('\n')
    .map(line => ({ line, html: highlightCode(line, language) }));

  const row = (
    kind: 'deletion' | 'addition',
    { line, html }: { line: string; html: string | null },
    idx: number
  ) => (
    <div
      key={`${kind}-${idx}`}
      className={`suggestion-${kind} flex ${kind === 'deletion' ? 'bg-diff-del' : 'bg-diff-add'}`}
    >
      <span
        role='img'
        aria-label={t(kind === 'deletion' ? 'Removed line' : 'Added line')}
        className='w-6 shrink-0 select-none text-center leading-row text-label-secondary'
      >
        <svg
          aria-hidden='true'
          viewBox='0 0 16 16'
          className='inline-block size-3'
          fill='none'
          stroke='currentColor'
        >
          <path d={kind === 'deletion' ? 'M3 8h10' : 'M8 3v10M3 8h10'} />
        </svg>
      </span>
      <code
        className='sr-diff-code flex-1 whitespace-pre pe-3 font-mono'
        dangerouslySetInnerHTML={html === null ? undefined : { __html: html }}
      >
        {html === null ? line : undefined}
      </code>
    </div>
  );

  return (
    <div className='overflow-hidden rounded-xl bg-content' data-testid={testId('suggestion-block')}>
      <div className='flex h-6 items-center px-3 text-caption text-label-secondary'>
        {t('Suggested change')}
      </div>
      {budget.limited && (
        <p role='status' className='px-3 py-1 text-caption text-label-secondary'>
          {t('Highlighting is limited for this suggestion. All code remains available.')}
        </p>
      )}
      <div className='overflow-x-auto'>
        <div className='min-w-max'>
          {originalLines.map((line, idx) => row('deletion', line, idx))}
          {proposedLines.map((line, idx) => row('addition', line, idx))}
        </div>
      </div>
      {canApply && (
        <SuggestionApplyControl filePath={filePath} lineRange={lineRange} suggestion={suggestion} />
      )}
    </div>
  );
}
