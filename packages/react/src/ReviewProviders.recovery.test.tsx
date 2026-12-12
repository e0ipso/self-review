import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ReviewProviders } from './ReviewProviders';
import { ReviewDraftRecovery } from './components/Comments/ReviewDraftRecovery';
import { useReviewLoadState } from './context/ReviewLoadContext';
import { useReviewSaveTransaction } from './context/ReviewContext';
import { emptyDraftContent } from './context/review-drafts';
import { ComposerConcealedContext } from './context/useReviewDrafts';
import { useReviewDraft, useReviewDraftWork } from './hooks/useReviewDraft';
import { installBrowserApiStubs } from './test-helpers';
installBrowserApiStubs();
afterEach(cleanup);
const files = [
  { oldPath: 'a.ts', newPath: 'a.ts', changeType: 'added' as const, isBinary: false, hunks: [] },
];
const source = { type: 'directory' as const, sourcePath: '/review' };
const draftList = { name: 'Unfinished drafts' };

/** Opens the drafts popover from its status item. */
async function openDraftList() {
  fireEvent.click(screen.getByRole('button', { name: /^\d+ drafts?$/ }));
  return screen.findByRole('dialog', draftList);
}

it('lets custom recovery access load state and retry while preserving save readiness', async () => {
  const loadDiff = vi
    .fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ files, source });
  let capture!: ReturnType<typeof useReviewSaveTransaction>['begin'];
  function Status() {
    capture = useReviewSaveTransaction().begin;
    return null;
  }
  function CustomRecovery() {
    const { loadError, retryLoad } = useReviewLoadState();
    return loadError ? (
      <aside role='alert'>
        <p>Custom: {loadError}</p>
        <button onClick={() => void retryLoad()}>Try again</button>
      </aside>
    ) : null;
  }
  render(
    <ReviewProviders adapter={{ loadDiff }} recovery={<CustomRecovery />}>
      <Status />
    </ReviewProviders>
  );
  expect((await screen.findByRole('alert')).textContent).toContain('Custom: offline');
  expect(screen.queryByRole('button', { name: 'Retry loading review' })).toBeNull();
  expect(() => capture()).toThrow('not finished loading');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await act(async () => {});
  expect(screen.queryByRole('alert')).toBeNull();
  expect(loadDiff).toHaveBeenCalledTimes(2);
  const saved = capture();
  expect(saved.state.source).toEqual(source);
  saved.unlock();
});

it('keeps drafts and save guards when recovery is relocated by a custom composition', async () => {
  let capture!: ReturnType<typeof useReviewSaveTransaction>['begin'];
  let edit!: ReturnType<typeof useReviewDraft>;
  function Composer() {
    edit = useReviewDraft({ filePath: 'a.ts', lineRange: null }, emptyDraftContent());
    return null;
  }
  function Status() {
    capture = useReviewSaveTransaction().begin;
    return <output>{String(useReviewDraftWork())}</output>;
  }
  const adapter = { loadDiff: vi.fn() };
  const tree = (open: boolean) => (
    <ReviewProviders adapter={adapter} initialFiles={files} initialSource={source} recovery={null}>
      <section aria-label='Host recovery'>
        <ReviewDraftRecovery />
      </section>
      <Status />
      {/* A composer kept mounted under a collapsed disclosure, such as a collapsed thread. */}
      <ComposerConcealedContext.Provider value={true}>
        {open && <Composer />}
      </ComposerConcealedContext.Provider>
    </ReviewProviders>
  );
  const view = render(tree(true));
  act(() => edit.setBody('keep this draft'));
  view.rerender(tree(false));
  expect(screen.getAllByRole('button', { name: '1 draft' })).toHaveLength(1);
  const list = await openDraftList();
  expect(within(list).getByRole('button', { name: 'Continue draft' })).toBeTruthy();
  expect(() => capture()).toThrow('Finish or cancel');
  view.rerender(tree(true));
  expect(edit.content.body).toBe('keep this draft');
  fireEvent.click(within(list).getByRole('button', { name: 'Discard draft' }));
  expect(screen.queryByRole('button', { name: '1 draft' })).toBeNull();
  expect(screen.getByRole('status').textContent).toBe('false');
  capture().unlock();
});

it('leaves a draft to its composer while the composer is shown', async () => {
  let edit!: ReturnType<typeof useReviewDraft>;
  function Composer() {
    edit = useReviewDraft({ filePath: 'a.ts', lineRange: null }, emptyDraftContent());
    return null;
  }
  const adapter = { loadDiff: vi.fn() };
  const tree = (open: boolean, concealed: boolean) => (
    <ReviewProviders adapter={adapter} initialFiles={files} initialSource={source} recovery={null}>
      <ReviewDraftRecovery />
      <ComposerConcealedContext.Provider value={concealed}>
        {open && <Composer />}
      </ComposerConcealedContext.Provider>
    </ReviewProviders>
  );
  const view = render(tree(true, false));
  act(() => edit.setBody('on screen'));
  expect(screen.queryByRole('button', { name: '1 draft' })).toBeNull();
  view.rerender(tree(true, true));
  const list = await openDraftList();
  expect(within(list).queryByRole('button', { name: 'Continue draft' })).toBeNull();
  expect(within(list).getByRole('button', { name: 'Discard draft' })).toBeTruthy();
  view.rerender(tree(false, false));
  expect(within(list).getByRole('button', { name: 'Continue draft' })).toBeTruthy();
});

it('continues an unmounted draft in a sheet that stays open while its composer is shown', async () => {
  let edit!: ReturnType<typeof useReviewDraft>;
  function Composer() {
    edit = useReviewDraft({ filePath: 'a.ts', lineRange: null }, emptyDraftContent());
    return null;
  }
  const adapter = { loadDiff: vi.fn() };
  const tree = (open: boolean) => (
    <ReviewProviders adapter={adapter} initialFiles={files} initialSource={source} recovery={null}>
      <ReviewDraftRecovery />
      {open && <Composer />}
    </ReviewProviders>
  );
  const view = render(tree(true));
  act(() => edit.setBody('resume me'));
  view.rerender(tree(false));
  fireEvent.click(within(await openDraftList()).getByRole('button', { name: 'Continue draft' }));
  const sheet = await screen.findByRole('dialog', { name: 'Continue draft' });
  expect(screen.queryByRole('alertdialog')).toBeNull();
  // The sheet's composer shows the draft, so the status item goes away and the sheet stays.
  expect(screen.queryByRole('button', { name: '1 draft' })).toBeNull();
  expect((sheet.querySelector('textarea') as HTMLTextAreaElement).value).toBe('resume me');
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog', { name: 'Continue draft' })).toBeNull();
  expect(screen.getByRole('button', { name: '1 draft' })).toBeTruthy();
});
