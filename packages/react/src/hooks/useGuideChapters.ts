import { useMemo } from 'react';
import { useDiffReview, useLoadedDiffFiles } from '../context/ReviewContext';
import { useGuide } from '../context/GuideContext';
import {
  partitionGuideChapters,
  projectGuideChapters,
  type GuideChapter,
} from '../../../core/src/guide-chapters';

const NO_CHAPTERS: GuideChapter[] = [];

/**
 * The loaded guide's chapters over the whole diff, in either mode; empty
 * without a guide. Chapter indexes in the guide context refer to this list.
 * The partition uses the hunks as loaded, so expanding context never moves a
 * hunk to another chapter.
 */
export function useGuideChapters(): GuideChapter[] {
  const { diffFiles } = useDiffReview();
  const loaded = useLoadedDiffFiles();
  const { guide } = useGuide();
  const chapters = useMemo(
    () =>
      guide && guide.groups.length > 0 ? partitionGuideChapters(loaded, guide.groups) : NO_CHAPTERS,
    [loaded, guide]
  );
  return useMemo(
    () => projectGuideChapters(chapters, loaded, diffFiles),
    [chapters, loaded, diffFiles]
  );
}
