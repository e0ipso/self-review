import { useCallback } from 'react';
import { useGuide } from '../context/GuideContext';
import type { GuideChapter } from '../../../core/src/guide-chapters';
import { guideChapterKey, guideChapterPosition } from '../utils/guide-chapter-key';

export interface ActiveChapter {
  /** Position in the chapter list of the chapter on stage; 0 without chapters. */
  active: number;
  /** Bring the chapter at a position on stage. Positions past either end clamp. */
  goTo: (position: number) => void;
}

/**
 * The chapter on stage as a position in `chapters` (`useGuideChapters()`).
 * The guide context keeps the chapter's identity, so the stage keeps its
 * chapter when chapters before it appear or disappear.
 */
export function useActiveChapter(chapters: readonly GuideChapter[]): ActiveChapter {
  const { activeChapterKey, setActiveChapterKey } = useGuide();
  const goTo = useCallback(
    (position: number) => {
      const chapter = chapters[Math.min(Math.max(position, 0), chapters.length - 1)];
      if (chapter) setActiveChapterKey(guideChapterKey(chapter));
    },
    [chapters, setActiveChapterKey]
  );
  return { active: guideChapterPosition(chapters, activeChapterKey), goTo };
}
