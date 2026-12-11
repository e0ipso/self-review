import React from 'react';
import { useReviewLoadState } from '../context/ReviewLoadContext';
import { ReviewNotice } from '../context/ReviewNoticeContext';
import { useLocalization } from '../localization/LocalizationContext';
import { recoveryMessageKey } from '../localization/recovery-message';
import { Button } from './ui/button';
import { InfoBar } from './InfoBar';

/** Recovery presentation stays independent of session reconciliation and host request ordering. */
export function ReviewLoadRecovery() {
  const { loadError, resumeError, retryLoad, retryResume } = useReviewLoadState();
  const { t } = useLocalization();
  if (!loadError && !resumeError) return null;
  const detail = (message: string) => {
    const key = recoveryMessageKey(message);
    return key ? t(key) : message;
  };
  return (
    <ReviewNotice>
      {loadError && (
        <InfoBar
          tone='danger'
          role='alert'
          actions={
            <Button variant='secondary' size='sm' onClick={() => void retryLoad?.()}>
              {t('Retry loading review')}
            </Button>
          }
        >
          {t('The review could not be loaded. {detail}', { detail: detail(loadError) })}
        </InfoBar>
      )}
      {resumeError && (
        <InfoBar
          tone='danger'
          role='alert'
          actions={
            <Button variant='secondary' size='sm' onClick={() => void retryResume?.()}>
              {t('Retry loading saved feedback')}
            </Button>
          }
        >
          {t('Saved feedback could not be loaded. {detail}', { detail: detail(resumeError) })}
        </InfoBar>
      )}
    </ReviewNotice>
  );
}
