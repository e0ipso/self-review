import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { Button } from './ui/button';
import { EmptyState } from './EmptyState';

export interface ReviewShellErrorBoundaryProps {
  /** The host's save action. The fallback offers it, so a display failure never strands feedback. */
  onSave?: () => void;
  children: React.ReactNode;
}

interface ReviewShellErrorBoundaryState {
  error: Error | null;
}

/**
 * Contains a render failure in the review shell (toolbar, file tree, banners, dialogs).
 * Place it inside the review providers: the session, and so every comment, survives the failure.
 */
export class ReviewShellErrorBoundary extends React.Component<
  ReviewShellErrorBoundaryProps,
  ReviewShellErrorBoundaryState
> {
  state: ReviewShellErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): ReviewShellErrorBoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('[self-review] The review shell failed to render:', error, info.componentStack);
  }

  private retry = () => this.setState({ error: null });

  render(): React.ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return <ReviewShellFailure error={error} onSave={this.props.onSave} retry={this.retry} />;
  }
}

function ReviewShellFailure({
  error,
  onSave,
  retry,
}: {
  error: Error;
  onSave?: () => void;
  retry: () => void;
}) {
  const { t } = useLocalization();
  return (
    <EmptyState
      role='alert'
      data-testid='review-shell-error'
      icon={AlertTriangle}
      title={t('The review could not be displayed.')}
      className='min-h-screen bg-window'
      actions={
        <>
          <Button size='sm' variant='secondary' onClick={retry}>
            {t('Try again')}
          </Button>
          {onSave && (
            <Button size='sm' onClick={onSave} data-testid='review-shell-save'>
              {t('Save review')}
            </Button>
          )}
        </>
      }
    >
      <p>{t('Your comments are kept. Save the review now, or try to display it again.')}</p>
      <p className='mt-2 max-w-full break-words font-mono text-caption'>{error.message}</p>
    </EmptyState>
  );
}
