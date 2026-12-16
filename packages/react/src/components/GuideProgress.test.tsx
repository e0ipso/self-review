import React, { Profiler, useContext } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';
import GuideChapterDivider from './DiffViewer/GuideChapterDivider';
import GuideRouteHud from './GuideRouteHud';
import GuideOverviewContent from './DiffViewer/GuideOverviewContent';
import { ReviewProvider, useReview, type ReviewContextValue } from '../context/ReviewContext';
import { ReviewContext, SessionStoreContext } from '../context/review-context';
import type { ReviewSessionStore } from '../context/review-session';
import { ConfigProvider } from '../context/ConfigContext';
import { DiffNavigationProvider, useDiffNavigationContext } from '../context/DiffNavigationContext';
import { GuideProvider, useGuide } from '../context/GuideContext';
import { buildGuideStops } from '../utils/guide-stops';
import { partitionGuideChapters } from '../utils/guide-chapters';
afterEach(cleanup);

const diff: DiffFile[] = [
  { oldPath: 'old', newPath: 'shared', changeType: 'renamed', hunks: [], isBinary: false },
  { oldPath: 'shared', newPath: '', changeType: 'deleted', hunks: [], isBinary: false },
];
const guide: GuideLoadPayload = {
  overview: 'Review orientation',
  groups: [
    { name: 'Chapter', implicit: false, slices: [{ path: 'shared', notes: [] }] },
    { name: 'Empty', implicit: false, slices: [] },
  ],
};
// The empty group has no visible file, so it is not a stop.
const chapterProps = {
  stop: buildGuideStops(diff, partitionGuideChapters(diff, guide.groups))[0],
  totalStops: 1,
};

function fixture() {
  let review!: ReviewContextValue;
  let store!: ReviewSessionStore;
  let navigation!: ReturnType<typeof useDiffNavigationContext>;
  let guideState!: ReturnType<typeof useGuide>;
  function Capture() {
    review = useReview();
    store = useContext(SessionStoreContext)!;
    navigation = useDiffNavigationContext();
    guideState = useGuide();
    return null;
  }
  const chapterRenders = vi.fn();
  const hudRenders = vi.fn();
  const overviewRenders = vi.fn();
  const view = render(
    <ConfigProvider>
      <GuideProvider initialGuide={guide}>
        <DiffNavigationProvider>
          <ReviewProvider
            initialFiles={diff}
            initialSource={{ type: 'directory', sourcePath: '/a' }}
          >
            <Capture />
            <Profiler id='chapter' onRender={chapterRenders}>
              <GuideChapterDivider {...chapterProps} />
            </Profiler>
            <Profiler id='overview' onRender={overviewRenders}>
              <GuideOverviewContent variant='panel' />
            </Profiler>
            <Profiler id='hud' onRender={hudRenders}>
              <GuideRouteHud />
            </Profiler>
          </ReviewProvider>
        </DiffNavigationProvider>
      </GuideProvider>
    </ConfigProvider>
  );
  return {
    ...view,
    review: () => review,
    store: () => store,
    navigation: () => navigation,
    guide: () => guideState,
    chapterRenders,
    hudRenders,
    overviewRenders,
  };
}

it('does not render guide progress on comment or reply changes and updates on viewed changes', () => {
  const f = fixture();
  const before = [
    f.chapterRenders.mock.calls.length,
    f.hudRenders.mock.calls.length,
    f.overviewRenders.mock.calls.length,
  ];
  act(() => f.review().addComment('shared', null, 'original', 'note', null));
  const id = f.review().files[0].comments[0].id;
  act(() => f.review().editComment(id, { body: 'edited' }));
  act(() => f.review().addReply(id, 'reply'));
  act(() => f.review().deleteComment(id));
  expect([
    f.chapterRenders.mock.calls.length,
    f.hudRenders.mock.calls.length,
    f.overviewRenders.mock.calls.length,
  ]).toEqual(before);
  act(() => f.review().toggleViewed('shared'));
  expect(screen.getAllByText('2 of 2 viewed')).toHaveLength(2);
  expect(f.chapterRenders.mock.calls.length).toBeGreaterThan(before[0]);
  expect(f.overviewRenders.mock.calls.length).toBeGreaterThan(before[2]);
});

it('counts duplicate paths by their first entry on every guide surface', () => {
  const f = fixture();
  act(() =>
    f.store().dispatch({
      type: 'files',
      update: files => [files[0], { ...files[1], viewed: true }],
    })
  );
  // The chapter opener and the overview stop agree.
  expect(screen.getAllByText('0 of 2 viewed')).toHaveLength(2);
  const hudCount = f.hudRenders.mock.calls.length;
  act(() => f.store().dispatch({ type: 'files', update: files => [...files].reverse() }));
  expect(screen.getAllByText('2 of 2 viewed')).toHaveLength(2);
  // The status bar control shows no progress, so viewed changes do not render it.
  expect(f.hudRenders).toHaveBeenCalledTimes(hudCount);
  act(() =>
    f.store().dispatch({
      type: 'payload',
      payload: { files: [], source: { type: 'directory', sourcePath: '/b' } },
    })
  );
  expect(screen.getByText('0 of 2 viewed')).toBeTruthy();
  // A logical source replacement drops the old walkthrough as well as its viewed flags.
  expect(screen.queryByTestId('guide-route-hud')).toBeNull();
});

it('steps between visible stops, lands on the chapter opener and hides in Flat mode', () => {
  const f = fixture();
  const chapter = document.createElement('section');
  chapter.scrollIntoView = vi.fn();
  act(() => f.navigation().registerChapterElement('group-0', chapter));
  const hud = screen.getByTestId('guide-route-hud');
  // Nothing is in view yet: Previous is disabled and Next leads to the first stop.
  expect(hud.querySelector<HTMLButtonElement>('[data-testid="guide-hud-previous"]')!.disabled).toBe(
    true
  );
  const next = hud.querySelector<HTMLButtonElement>('[data-testid="guide-hud-next"]')!;
  expect(next.getAttribute('aria-label')).toBe('Next stop: Chapter');
  fireEvent.click(next);
  expect(chapter.scrollIntoView).toHaveBeenCalledOnce();
  act(() => f.guide().setMode('flat'));
  expect(screen.queryByTestId('guide-route-hud')).toBeNull();
  act(() => f.guide().setMode('guided'));
  expect(screen.getByTestId('guide-route-hud')).toBeTruthy();
});

it('supports context-only legacy guide compositions with the same duplicate rules', () => {
  const f = fixture();
  const review = f.review();
  f.unmount();
  const files = [review.files[0], { ...review.files[1], viewed: true }];
  const tree = (value: ReviewContextValue) => (
    <ConfigProvider>
      <GuideProvider initialGuide={guide}>
        <DiffNavigationProvider>
          <ReviewContext.Provider value={value}>
            <GuideChapterDivider {...chapterProps} />
          </ReviewContext.Provider>
        </DiffNavigationProvider>
      </GuideProvider>
    </ConfigProvider>
  );
  const view = render(tree({ ...review, files }));
  expect(screen.getByText('0 of 2 viewed')).toBeTruthy();
  view.rerender(tree({ ...review, files: [...files].reverse() }));
  expect(screen.getByText('2 of 2 viewed')).toBeTruthy();
});

it('recomputes overview totals for a new diff but keeps them on comment and viewed changes', () => {
  const f = fixture();
  const lines = vi.fn(() => [
    { type: 'addition' as const, content: 'one', oldLineNumber: null, newLineNumber: 1 },
    { type: 'addition' as const, content: 'two', oldLineNumber: null, newLineNumber: 2 },
    { type: 'deletion' as const, content: 'old', oldLineNumber: 1, newLineNumber: null },
  ]);
  act(() =>
    f.review().setDiffFiles([
      {
        ...diff[0],
        hunks: [
          {
            oldStart: 1,
            oldLines: 1,
            newStart: 1,
            newLines: 2,
            header: '@@ -1 +1,2 @@',
            get lines() {
              return lines();
            },
          },
        ],
      },
    ])
  );
  expect(screen.getByText('+2', { exact: false })).toBeTruthy();
  expect(screen.getByText('−1', { exact: false })).toBeTruthy();
  const before = lines.mock.calls.length;
  act(() => f.review().addComment('shared', null, 'another comment', 'note', null));
  act(() => f.review().toggleViewed('shared'));
  expect(lines).toHaveBeenCalledTimes(before);
  act(() => f.review().setDiffFiles(diff));
  expect(screen.queryByText('+2', { exact: false })).toBeNull();
});
