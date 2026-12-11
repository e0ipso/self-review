import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { Button } from './ui/button';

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
    <div
      role='alert'
      data-testid='review-shell-error'
      className='flex h-full min-h-screen items-center justify-center bg-background p-8 text-foreground'
    >
      <div className='flex max-w-md flex-col items-center gap-3 text-center'>
        <AlertTriangle className='h-8 w-8 text-muted-foreground' aria-hidden='true' />
        <h1 className='text-base font-semibold'>{t('The review could not be displayed.')}</h1>
        <p className='text-sm text-muted-foreground'>
          {t('Your comments are kept. Save the review now, or try to display it again.')}
        </p>
        <p className='max-w-full break-words font-mono text-xs text-muted-foreground'>
          {error.message}
        </p>
        <div className='flex gap-2'>
          {onSave && (
            <Button size='sm' onClick={onSave} data-testid='review-shell-save'>
              {t('Save review')}
            </Button>
          )}
          <Button size='sm' variant='outline' onClick={retry}>
            {t('Try again')}
          </Button>
        </div>
      </div>
    </div>
  );
}
