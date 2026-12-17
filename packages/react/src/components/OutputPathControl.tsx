import React, { useEffect, useRef, useState } from 'react';
import { useLocalization } from '../localization/LocalizationContext';
import { useOutputPath } from '../context/ConfigContext';
import { useAdapter } from '../context/ReviewAdapterContext';
import { useReviewSessionId } from '../context/ReviewContext';
import { Button } from './ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import TruncatedPath from './TruncatedPath';

/** Status bar item: where the review is written, whether it can be, and Change… when the host allows it. */
export default function OutputPathControl() {
  const { t } = useLocalization();
  const { outputPathInfo, setOutputPathInfo } = useOutputPath();
  const adapter = useAdapter();
  const sessionId = useReviewSessionId();
  const currentSession = useRef(sessionId);
  const [changeFailed, setChangeFailed] = useState(false);
  useEffect(() => {
    currentSession.current = sessionId;
    setChangeFailed(false);
  }, [sessionId]);
  const handleChangeOutputPath = async () => {
    if (!adapter?.changeOutputPath) return;
    const requestedIn = currentSession.current;
    setChangeFailed(false);
    try {
      const result = await adapter.changeOutputPath();
      // A replaced review owns its own output path; drop the stale choice.
      if (result && currentSession.current === requestedIn) setOutputPathInfo(result);
    } catch {
      if (currentSession.current === requestedIn) setChangeFailed(true);
    }
  };
  if (!outputPathInfo.resolvedOutputPath) return null;
  const writable = outputPathInfo.outputPathWritable;
  return (
    <div
      className='flex min-w-0 items-center gap-1.5 text-caption text-glass-label-secondary'
      data-testid='output-path'
    >
      {writable ? (
        <CheckCircle2 aria-hidden='true' className='size-3 shrink-0 text-success' />
      ) : (
        <AlertCircle aria-hidden='true' className='size-3 shrink-0 text-danger' />
      )}
      <span className='shrink-0'>{t('Output:')}</span>
      <Tooltip>
        <TooltipTrigger asChild>
          <TruncatedPath
            path={outputPathInfo.resolvedOutputPath}
            tabIndex={0}
            className='focus-ring min-w-14 max-w-72 cursor-default rounded-sm text-caption'
          />
        </TooltipTrigger>
        <TooltipContent side='top' className='max-w-sm'>
          <p className='break-all font-mono'>{outputPathInfo.resolvedOutputPath}</p>
        </TooltipContent>
      </Tooltip>
      {!writable && <span className='shrink-0 text-danger'>{t('Path not writable')}</span>}
      {changeFailed && (
        <span role='alert' className='shrink-0 text-danger'>
          {t('The output path could not be changed.')}
        </span>
      )}
      {/* Only offered when the host can actually change the path. */}
      {adapter?.changeOutputPath && (
        <Button
          variant='glass'
          size='sm'
          className='shrink-0 text-glass-label'
          onClick={handleChangeOutputPath}
        >
          {t('Change...')}
        </Button>
      )}
    </div>
  );
}
