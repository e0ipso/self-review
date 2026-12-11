import { describe, expect, it } from 'vitest';
import { createPathFilter } from './path-filter';

describe('createPathFilter', () => {
  it('matches every path for an empty or blank filter', () => {
    expect(createPathFilter('')('src/a.ts')).toBe(true);
    expect(createPathFilter('   ')('src/a.ts')).toBe(true);
  });

  it('finds a case-insensitive substring', () => {
    const matches = createPathFilter('READ');
    expect(matches('docs/ReadMe.md')).toBe(true);
    expect(matches('src/write.ts')).toBe(false);
  });

  it('ignores accents and case outside ASCII', () => {
    expect(createPathFilter('resume')('docs/Résumé.md')).toBe(true);
    expect(createPathFilter('RÉSUMÉ')('docs/resume.md')).toBe(true);
    expect(createPathFilter('über')('src/Uber/index.ts')).toBe(true);
  });

  it('compares composed and decomposed forms as equal', () => {
    expect(createPathFilter('café')('menu/café.txt')).toBe(true);
  });

  it('keeps punctuation significant', () => {
    expect(createPathFilter('a-b')('src/a_b.ts')).toBe(false);
  });
});
