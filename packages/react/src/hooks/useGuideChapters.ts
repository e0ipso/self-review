import { useMemo } from 'react';
import { useDiffReview } from '../context/ReviewContext';
import { useGuide } from '../context/GuideContext';
import { partitionGuideChapters, type GuideChapter } from '../utils/guide-chapters';

const NO_CHAPTERS: GuideChapter[] = [];

/**
 * The loaded guide's chapters over the whole diff, in either mode; empty
 * without a guide. Chapter indexes in the guide context refer to this list.
 */
export function useGuideChapters(): GuideChapter[] {
  const { diffFiles } = useDiffReview();
  const { guide } = useGuide();
  return useMemo(
    () =>
      guide && guide.groups.length > 0
        ? partitionGuideChapters(diffFiles, guide.groups)
        : NO_CHAPTERS,
    [diffFiles, guide]
  );
}
