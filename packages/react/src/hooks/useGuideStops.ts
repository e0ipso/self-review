import { useMemo } from 'react';
import { useDiffReview } from '../context/ReviewContext';
import { useGuide } from '../context/GuideContext';
import { buildGuideStops, type GuideStop } from '../utils/guide-stops';

const NO_STOPS: GuideStop[] = [];

/** Visible walkthrough stops in Guided mode; empty in Flat mode or without a guide. */
export function useGuideStops(): GuideStop[] {
  const { diffFiles } = useDiffReview();
  const { guide, mode } = useGuide();
  return useMemo(
    () =>
      mode === 'guided' && guide && guide.groups.length > 0
        ? buildGuideStops(diffFiles, guide.groups)
        : NO_STOPS,
    [diffFiles, guide, mode]
  );
}
