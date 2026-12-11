import { describe, it, expect } from 'vitest';
import type { DiffLine } from '@self-review/types';
import { getChangeTypeInfo, getGutterBg, getLineBg } from './diff-styles';

describe('getChangeTypeInfo', () => {
  it('gives every change type its own badge label', () => {
    const labels = (['added', 'modified', 'deleted', 'renamed', 'copied'] as const).map(
      type => getChangeTypeInfo(type).label
    );

    expect(labels).toEqual(['A', 'M', 'D', 'R', 'C']);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('styles a copied file rather than falling back to the unknown badge', () => {
    expect(getChangeTypeInfo('copied').className).not.toBe('');
  });
});

describe('diff colors', () => {
  const line = (type: DiffLine['type']) => ({ type }) as DiffLine;

  it('paints added and deleted rows and gutters from the diff tokens', () => {
    expect(getLineBg(line('addition'))).toBe('bg-diff-add');
    expect(getLineBg(line('deletion'))).toBe('bg-diff-del');
    expect(getGutterBg(line('addition'))).toBe('bg-diff-add-gutter');
    expect(getGutterBg(line('deletion'))).toBe('bg-diff-del-gutter');
    expect(getLineBg(line('context'))).toBe('');
  });

  it('colors every change-type badge from its status token, in both themes at once', () => {
    for (const type of ['added', 'modified', 'deleted', 'renamed', 'copied'] as const) {
      expect(getChangeTypeInfo(type).className).toMatch(
        /^bg-status-[a-z]+\/12 text-status-[a-z]+$/
      );
      expect(getChangeTypeInfo(type).className).not.toContain('dark:');
    }
  });
});
