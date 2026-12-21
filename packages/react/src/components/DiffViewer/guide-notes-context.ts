import { createContext, useContext } from 'react';
import type { GuideChapterNote } from '../../../../core/src/guide-chapters';

export const NO_GUIDE_NOTES: readonly GuideChapterNote[] = [];

/** The notes of the guide chapter slice a raw diff shows; none outside the Chapter Stage. */
export const GuideNotesContext = createContext<readonly GuideChapterNote[]>(NO_GUIDE_NOTES);

export function useGuideNotes(): readonly GuideChapterNote[] {
  return useContext(GuideNotesContext);
}
