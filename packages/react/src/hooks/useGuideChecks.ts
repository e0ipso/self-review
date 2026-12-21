import { useMemo } from 'react';
import { useGuide } from '../context/GuideContext';
import {
  collectGuideChecks,
  countCheckedGuideChecks,
  type GuideCheck,
} from '../utils/guide-checks';
import type { GuideChapter } from '../../../core/src/guide-chapters';
import { useGuideChapters } from './useGuideChapters';

export interface GuideChecks {
  /** Every check of the guide, in reading order. */
  checks: GuideCheck[];
  /** How many of them the reviewer ticked in this session. */
  checked: number;
}

/** The checks of `chapters` and how many are ticked. */
export function useChapterChecks(chapters: GuideChapter[]): GuideChecks {
  const { checkedCheckIds } = useGuide();
  const checks = useMemo(() => collectGuideChecks(chapters), [chapters]);
  return { checks, checked: countCheckedGuideChecks(checks, checkedCheckIds) };
}

/** The loaded guide's checks and how many are ticked; none without a guide. */
export function useGuideChecks(): GuideChecks {
  return useChapterChecks(useGuideChapters());
}
