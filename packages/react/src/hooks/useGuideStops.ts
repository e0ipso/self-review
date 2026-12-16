import { useMemo } from 'react';
import { useDiffReview } from '../context/ReviewContext';
import { useGuide } from '../context/GuideContext';
import { buildGuideStops, type GuideStop } from '../utils/guide-stops';
import { useGuideChapters } from './useGuideChapters';

const NO_STOPS: GuideStop[] = [];

/** Visible walkthrough stops in Guided mode; empty in Flat mode or without a guide. */
export function useGuideStops(): GuideStop[] {
  const { diffFiles } = useDiffReview();
  const { mode } = useGuide();
  const chapters = useGuideChapters();
  return useMemo(
    () =>
      mode === 'guided' && chapters.length > 0 ? buildGuideStops(diffFiles, chapters) : NO_STOPS,
    [diffFiles, chapters, mode]
  );
}
