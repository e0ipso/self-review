import { describe, expect, it } from 'vitest';
import { guideChapterKey, guideChapterPosition } from './guide-chapter-key';

const group = (groupIndex: number) => ({ implicit: false, groupIndex });
const implicit = { implicit: true };

describe('guideChapterKey', () => {
  it('is the group index, or implicit for the trailing chapter with or without a group', () => {
    expect(guideChapterKey(group(3))).toBe(3);
    expect(guideChapterKey(implicit)).toBe('implicit');
    expect(guideChapterKey({ implicit: true, groupIndex: 4 })).toBe('implicit');
  });
});

describe('guideChapterPosition', () => {
  const chapters = [group(0), group(2), group(5), implicit];

  it('finds the chapter with the key', () => {
    expect(guideChapterPosition(chapters, 2)).toBe(1);
    expect(guideChapterPosition(chapters, 'implicit')).toBe(3);
  });

  it('resolves no key to the first chapter', () => {
    expect(guideChapterPosition(chapters, null)).toBe(0);
    expect(guideChapterPosition([], null)).toBe(0);
  });

  it('resolves a chapter that is gone to the next one, else the last one', () => {
    expect(guideChapterPosition(chapters, 1)).toBe(1);
    expect(guideChapterPosition(chapters, 4)).toBe(2);
    expect(guideChapterPosition(chapters.slice(0, 3), 9)).toBe(2);
    expect(guideChapterPosition(chapters.slice(0, 3), 'implicit')).toBe(2);
    expect(guideChapterPosition([], 1)).toBe(0);
  });
});
