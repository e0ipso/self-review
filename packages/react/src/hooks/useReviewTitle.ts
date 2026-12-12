import { useMemo } from 'react';
import { useReviewRemote, useReviewSource } from '../context/ReviewContext';
import { useLocalization } from '../localization/LocalizationContext';
import { reviewTitle, type ReviewTitle } from '../utils/review-title';

/** Title, subtitle and represented path of the review on screen. */
export function useReviewTitle(): ReviewTitle {
  const source = useReviewSource();
  const remote = useReviewRemote();
  const { t } = useLocalization();
  return useMemo(() => reviewTitle(source, remote, t), [source, remote, t]);
}
