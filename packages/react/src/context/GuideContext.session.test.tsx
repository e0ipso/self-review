import React from 'react';
import { describe, it, expect } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import type { DiffLoadPayload, GuideLoadPayload } from '@self-review/types';
import type { ReviewAdapter } from '../adapter';
import { ReviewAdapterProvider } from './ReviewAdapterContext';
import { ConfigProvider } from './ConfigContext';
import { ReviewProvider, useReview, type ReviewContextValue } from './ReviewContext';
import { GuideProvider, useGuide, type GuideContextValue } from './GuideContext';
const guide: GuideLoadPayload = { overview: 'A only', groups: [] };
function source(path: string): DiffLoadPayload {
  return { source: { type: 'directory', sourcePath: path }, files: [] };
}
function Probe() {
  const { guide, mode, setMode } = useGuide();
  return (
    <button onClick={() => setMode('flat')}>
      {guide?.overview ?? 'no guide'}:{mode}
    </button>
  );
}
let guideState!: GuideContextValue;
let review!: ReviewContextValue;
function Capture() {
  guideState = useGuide();
  review = useReview();
  return null;
}
function Tree({ adapter }: { adapter: ReviewAdapter }) {
  return (
    <ReviewAdapterProvider adapter={adapter}>
      <ConfigProvider>
        <GuideProvider>
          <ReviewProvider>
            <Probe />
            <Capture />
          </ReviewProvider>
        </GuideProvider>
      </ConfigProvider>
    </ReviewAdapterProvider>
  );
}

describe('guide session ownership', () => {
  it('clears an initial-response guide on replacement and resets presentation mode', async () => {
    let push!: (p: DiffLoadPayload) => void;
    let pushGuide!: (p: GuideLoadPayload) => void;
    const adapter: ReviewAdapter = {
      loadDiff: async () => source('/a'),
      onDiffLoad: cb => {
        push = cb;
        return () => {};
      },
      onGuideLoad: cb => {
        pushGuide = cb;
        return () => {};
      },
    };
    render(<Tree adapter={adapter} />);
    await act(async () => {});
    act(() => pushGuide(guide));
    act(() => screen.getByRole('button').click());
    expect(screen.getByRole('button').textContent).toBe('A only:flat');
    act(() => push(source('/b')));
    expect(screen.getByRole('button').textContent).toBe('no guide:guided');
    act(() => {
      push(source('/c'));
      pushGuide({ overview: 'C guide', groups: [] });
    });
    expect(screen.getByRole('button').textContent).toBe('C guide:guided');
  });
  it('retains a guide delivered before the first diff, but clears it for a new adapter', async () => {
    let resolve!: (p: DiffLoadPayload) => void;
    const first: ReviewAdapter = {
      loadDiff: () =>
        new Promise(r => {
          resolve = r;
        }),
      onGuideLoad: cb => {
        cb(guide);
        return () => {};
      },
    };
    const second: ReviewAdapter = { loadDiff: async () => source('/b') };
    const view = render(<Tree adapter={first} />);
    await act(async () => resolve(source('/a')));
    expect(screen.getByRole('button').textContent).toBe('A only:guided');
    view.rerender(<Tree adapter={second} />);
    await waitFor(() => expect(screen.getByRole('button').textContent).toBe('no guide:guided'));
  });
});

describe('guide walkthrough state', () => {
  const checkId = '0:src/retry.ts:new:3';

  function walk() {
    act(() => {
      guideState.setActiveChapterIndex(2);
      guideState.togglePeek(1, 'src/retry.ts');
      guideState.toggleCheck(checkId);
      guideState.setJourneyTab('journey');
    });
  }

  function expectWalked() {
    expect(guideState.activeChapterIndex).toBe(2);
    expect(guideState.isPeekExpanded(1, 'src/retry.ts')).toBe(true);
    expect(guideState.isPeekExpanded(0, 'src/retry.ts')).toBe(false);
    expect([...guideState.checkedCheckIds]).toEqual([checkId]);
    expect(guideState.journeyTab).toBe('journey');
  }

  function expectReset() {
    expect(guideState.activeChapterIndex).toBe(0);
    expect(guideState.isPeekExpanded(1, 'src/retry.ts')).toBe(false);
    expect(guideState.checkedCheckIds.size).toBe(0);
    expect(guideState.journeyTab).toBeNull();
  }

  it('keeps chapter, peek, check and Journey sheet state through a refresh and resets it on replacement', async () => {
    let push!: (p: DiffLoadPayload) => void;
    const adapter: ReviewAdapter = {
      loadDiff: async () => source('/a'),
      onDiffLoad: cb => {
        push = cb;
        return () => {};
      },
    };
    render(<Tree adapter={adapter} />);
    await act(async () => {});
    const reviewFiles = review.files;
    walk();
    expectWalked();
    // Session-local: the review state that review.xml is written from is untouched.
    expect(review.files).toBe(reviewFiles);
    act(() => push(source('/a')));
    expectWalked();
    act(() => push(source('/b')));
    expectReset();
  });

  it('resets the state for a new adapter', async () => {
    const first: ReviewAdapter = { loadDiff: async () => source('/a') };
    const view = render(<Tree adapter={first} />);
    await act(async () => {});
    walk();
    expectWalked();
    view.rerender(<Tree adapter={{ loadDiff: async () => source('/a') }} />);
    await act(async () => {});
    expectReset();
  });

  it('toggles peek and check state off again', async () => {
    render(<Tree adapter={{ loadDiff: async () => source('/a') }} />);
    await act(async () => {});
    walk();
    act(() => {
      guideState.togglePeek(1, 'src/retry.ts');
      guideState.toggleCheck(checkId);
    });
    expect(guideState.isPeekExpanded(1, 'src/retry.ts')).toBe(false);
    expect(guideState.checkedCheckIds.size).toBe(0);
  });

  it('steps between chapters within the chapter count', async () => {
    render(<Tree adapter={{ loadDiff: async () => source('/a') }} />);
    await act(async () => {});
    act(() => {
      guideState.nextChapter(3);
      guideState.nextChapter(3);
      guideState.nextChapter(3);
    });
    expect(guideState.activeChapterIndex).toBe(2);
    act(() => guideState.previousChapter(3));
    expect(guideState.activeChapterIndex).toBe(1);
    // An index left past the end by a shorter chapter list steps from the last chapter.
    act(() => guideState.setActiveChapterIndex(7));
    act(() => guideState.previousChapter(3));
    expect(guideState.activeChapterIndex).toBe(1);
    act(() => {
      guideState.previousChapter(3);
      guideState.previousChapter(3);
    });
    expect(guideState.activeChapterIndex).toBe(0);
  });
});
