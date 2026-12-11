import { useLocalization } from '../../localization/LocalizationContext';
import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '../ui/button';

export interface PreviewErrorBoundaryProps {
  filePath: string;
  /** When any of these changes, a caught error is cleared and the children render again. */
  resetKeys: ReadonlyArray<unknown>;
  children: React.ReactNode;
}

interface PreviewErrorBoundaryState {
  error: Error | null;
}

function resetKeysChanged(previous: ReadonlyArray<unknown>, next: ReadonlyArray<unknown>) {
  return previous.length !== next.length || previous.some((key, i) => !Object.is(key, next[i]));
}

/** Contains a preview's render failure to one file; otherwise it would unmount the whole review. */
export default class PreviewErrorBoundary extends React.Component<
  PreviewErrorBoundaryProps,
  PreviewErrorBoundaryState
> {
  state: PreviewErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: unknown): PreviewErrorBoundaryState {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error(
      `[self-review] Preview for ${JSON.stringify(this.props.filePath)} failed to render:`,
      error,
      info.componentStack ?? ''
    );
  }

  componentDidUpdate(previousProps: PreviewErrorBoundaryProps): void {
    if (this.state.error && resetKeysChanged(previousProps.resetKeys, this.props.resetKeys)) {
      this.setState({ error: null });
    }
  }

  private retry = () => {
    this.setState({ error: null });
  };

  render(): React.ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return <PreviewFailure filePath={this.props.filePath} error={error} retry={this.retry} />;
  }
}

function PreviewFailure({
  filePath,
  error,
  retry,
}: {
  filePath: string;
  error: Error;
  retry: () => void;
}) {
  const { t } = useLocalization();
  return (
    <div
      role='alert'
      data-testid='preview-error'
      className='m-3 flex items-start gap-2 text-danger text-body p-3 border border-danger/30 rounded-md'
    >
      <AlertTriangle className='size-4 mt-0.5 shrink-0' aria-hidden='true' />
      <div className='min-w-0 flex-1 space-y-1'>
        <p>{t('This file could not be displayed: {path}', { path: filePath })}</p>
        <p className='text-callout text-label-secondary break-words'>{error.message}</p>
        <p className='text-callout text-label-secondary'>
          {t('The rest of the review is unaffected.')}
        </p>
      </div>
      <Button variant='secondary' size='sm' onClick={retry}>
        {t('Try again')}
      </Button>
    </div>
  );
}
