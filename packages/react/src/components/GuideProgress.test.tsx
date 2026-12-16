import React, { Profiler, useContext } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';
import GuideOverviewContent from './DiffViewer/GuideOverviewContent';
import { ReviewProvider, useReview, type ReviewContextValue } from '../context/ReviewContext';
import { SessionStoreContext } from '../context/review-context';
import type { ReviewSessionStore } from '../context/review-session';
import { ConfigProvider } from '../context/ConfigContext';
import { DiffNavigationProvider } from '../context/DiffNavigationContext';
import { GuideProvider } from '../context/GuideContext';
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

function fixture() {
  let review!: ReviewContextValue;
  let store!: ReviewSessionStore;
  function Capture() {
    review = useReview();
    store = useContext(SessionStoreContext)!;
    return null;
  }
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
            <Profiler id='overview' onRender={overviewRenders}>
              <GuideOverviewContent />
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
    overviewRenders,
  };
}

it('does not render guide progress on comment or reply changes and updates on viewed changes', () => {
  const f = fixture();
  const before = f.overviewRenders.mock.calls.length;
  act(() => f.review().addComment('shared', null, 'original', 'note', null));
  const id = f.review().files[0].comments[0].id;
  act(() => f.review().editComment(id, { body: 'edited' }));
  act(() => f.review().addReply(id, 'reply'));
  act(() => f.review().deleteComment(id));
  expect(f.overviewRenders).toHaveBeenCalledTimes(before);
  act(() => f.review().toggleViewed('shared'));
  expect(screen.getByText('2 of 2 viewed')).toBeTruthy();
  expect(f.overviewRenders.mock.calls.length).toBeGreaterThan(before);
});

it('counts duplicate paths by their first entry', () => {
  const f = fixture();
  act(() =>
    f.store().dispatch({
      type: 'files',
      update: files => [files[0], { ...files[1], viewed: true }],
    })
  );
  expect(screen.getByText('0 of 2 viewed')).toBeTruthy();
  act(() => f.store().dispatch({ type: 'files', update: files => [...files].reverse() }));
  expect(screen.getByText('2 of 2 viewed')).toBeTruthy();
  act(() =>
    f.store().dispatch({
      type: 'payload',
      payload: { files: [], source: { type: 'directory', sourcePath: '/b' } },
    })
  );
  // A logical source replacement drops the old walkthrough as well as its viewed flags.
  expect(screen.queryByTestId('guide-itinerary')).toBeNull();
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
