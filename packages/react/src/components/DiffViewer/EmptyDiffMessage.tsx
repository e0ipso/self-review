import { useLocalization, type MessageKey } from '../../localization/LocalizationContext';
import React, { useId } from 'react';
import { AlertTriangle, FileX, FolderOpen, GitCompare } from 'lucide-react';
import type { DiffSource } from '@self-review/types';
import { DiffDiagnostics } from './DiffDiagnostics';

export interface EmptyDiffMessageProps {
  diffSource: DiffSource;
  /** Why nothing loaded; a non-empty list is a failed load, never "no changes". */
  diagnostics?: string[];
}

export function EmptyDiffMessage({ diffSource, diagnostics = [] }: EmptyDiffMessageProps) {
  const { t } = useLocalization();
  const examplesId = useId();
  // Loading/welcome mode: don't render empty state (App.tsx handles these)
  if (diffSource.type === 'welcome' || diffSource.type === 'loading') {
    return null;
  }

  if (diagnostics.length > 0) {
    return (
      <EmptyState icon={AlertTriangle} title={t('The review could not be loaded')}>
        <DiffDiagnostics
          diagnostics={diagnostics}
          title={t('The diff could not be read in a form self-review can review')}
        />
      </EmptyState>
    );
  }

  // File mode: error message (shouldn't normally happen)
  if (diffSource.type === 'file') {
    return (
      <EmptyState icon={FileX} title={t('Could not read file')}>
        <p className='text-center'>
          {t('The file {path} could not be read or is empty.', { path: diffSource.sourcePath })}
        </p>
      </EmptyState>
    );
  }

  // Directory mode: simple message
  if (diffSource.type === 'directory') {
    return (
      <EmptyState icon={FolderOpen} title={t('No files found')}>
        <p className='text-center'>
          {t(
            'No files found in the selected directory {path}. The directory may be empty or all files may be excluded by ignore rules.',
            { path: diffSource.sourcePath }
          )}
        </p>
      </EmptyState>
    );
  }

  const examples: Array<[string, MessageKey]> = [
    ['self-review', 'Unstaged working tree changes (default)'],
    ['self-review --staged', 'Changes staged for commit'],
    ['self-review HEAD~1', 'Changes in the last commit'],
    ['self-review main..HEAD', 'All changes since branching from main'],
    ['self-review -- src/', 'Limit diff to a specific directory'],
  ];

  // Git mode: detailed help with examples
  return (
    <EmptyState icon={GitCompare} title={t('No changes found')}>
      <p className='text-center'>
        {t('All arguments are passed directly to git diff.')}
        {diffSource.gitDiffArgs && (
          <span>
            {' '}
            {t(
              'The arguments {args} were passed to git diff. Try different arguments to see your changes.',
              { args: diffSource.gitDiffArgs }
            )}
          </span>
        )}
      </p>
      <section aria-labelledby={examplesId} className='w-full'>
        <h3 id={examplesId} className='mb-1.5 px-1 text-caption font-semibold text-label-secondary'>
          {t('Common usage examples:')}
        </h3>
        <dl className='divide-y divide-separator overflow-hidden rounded-lg border border-separator bg-content'>
          {examples.map(([command, description]) => (
            <div
              key={command}
              className='flex flex-wrap items-baseline gap-x-4 gap-y-0.5 px-3 py-1.5'
            >
              <dt className='min-w-44 font-mono text-callout text-label'>{command}</dt>
              <dd className='text-callout text-label-secondary'>{t(description)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </EmptyState>
  );
}

/** A centered, quiet empty view: a secondary glyph, a short title and supporting text. */
function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className='flex min-h-full flex-1 items-center justify-center p-8'
      data-testid='empty-diff-help'
    >
      <div className='flex w-full max-w-lg flex-col items-center gap-3 text-body text-label-secondary'>
        <Icon className='size-8 text-label-tertiary' aria-hidden='true' />
        <h2 className='text-headline text-label'>{title}</h2>
        {children}
      </div>
    </div>
  );
}
