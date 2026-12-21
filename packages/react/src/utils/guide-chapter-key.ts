import type { GuideChapter } from '../../../core/src/guide-chapters';

/**
 * A chapter's identity across repartitions: the payload index of its group,
 * or `'implicit'` for the trailing chapter of the hunks no slice claimed.
 * A chapter's position shifts when an earlier chapter appears or disappears
 * (Show New Files can empty one); its key does not.
 */
export type GuideChapterKey = number | 'implicit';

/** The part of a chapter, or of its display header, that identifies it. */
export type GuideChapterIdentity = Pick<GuideChapter, 'implicit' | 'groupIndex'>;

export function guideChapterKey(chapter: GuideChapterIdentity): GuideChapterKey {
  return chapter.implicit || chapter.groupIndex === undefined ? 'implicit' : chapter.groupIndex;
}

/** Reading order of a key: the payload's group order, with the implicit chapter last. */
function readingOrder(key: GuideChapterKey): number {
  return key === 'implicit' ? Number.POSITIVE_INFINITY : key;
}

/**
 * Position of the chapter with `key` in `chapters`, which are in reading
 * order. A chapter that is gone resolves to the next chapter that is still
 * there, else to the last one. No key resolves to the first chapter.
 */
export function guideChapterPosition(
  chapters: readonly GuideChapterIdentity[],
  key: GuideChapterKey | null
): number {
  if (key === null) return 0;
  const order = readingOrder(key);
  const position = chapters.findIndex(chapter => readingOrder(guideChapterKey(chapter)) >= order);
  return position >= 0 ? position : Math.max(chapters.length - 1, 0);
}
