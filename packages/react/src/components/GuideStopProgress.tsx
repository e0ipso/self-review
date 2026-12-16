import React from 'react';
import { Check } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { cn } from '../lib/utils';

/** "1 of 3 viewed", with a check once every file in the stop is viewed. */
export function GuideStopProgress({
  viewed,
  total,
  id,
  className,
}: {
  viewed: number;
  total: number;
  id?: string;
  className?: string;
}) {
  const { t } = useLocalization();
  const complete = total > 0 && viewed === total;
  return (
    <span id={id} className={cn('inline-flex items-center gap-1 tabular-nums', className)}>
      {complete && <Check className='size-3 shrink-0 text-success' aria-hidden='true' />}
      {t('{viewed} of {total} viewed', { viewed, total })}
    </span>
  );
}
