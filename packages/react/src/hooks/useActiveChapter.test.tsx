import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { GuideProvider, useGuide } from '../context/GuideContext';
import type { GuideChapter } from '../../../core/src/guide-chapters';
import { useActiveChapter } from './useActiveChapter';

const chapter = (name: string, groupIndex?: number): GuideChapter => ({
  name,
  implicit: groupIndex === undefined,
  groupIndex,
  slices: [],
});
const chapters = [chapter('Core', 0), chapter('Tests', 2), chapter('Everything else')];

function renderActive() {
  return renderHook(() => ({ ...useActiveChapter(chapters), guide: useGuide() }), {
    wrapper: ({ children }) => <GuideProvider>{children}</GuideProvider>,
  });
}

it('starts on the first chapter and goes to chapters by position, clamped', () => {
  const { result } = renderActive();
  expect(result.current.active).toBe(0);

  act(() => result.current.goTo(1));
  expect(result.current.active).toBe(1);
  expect(result.current.guide.activeChapterKey).toBe(2);

  act(() => result.current.goTo(9));
  expect(result.current.active).toBe(2);
  expect(result.current.guide.activeChapterKey).toBe('implicit');

  act(() => result.current.goTo(-1));
  expect(result.current.active).toBe(0);
  expect(result.current.guide.activeChapterKey).toBe(0);
});

it('resolves a chapter that is gone to the next one', () => {
  const { result } = renderActive();
  act(() => result.current.guide.setActiveChapterKey(1));
  expect(result.current.active).toBe(1);
});
