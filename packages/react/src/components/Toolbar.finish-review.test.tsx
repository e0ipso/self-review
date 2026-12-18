import React, { useState } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { DiffSource } from '@self-review/types';
import { testDiffFile } from '../test-helpers';
import { ReviewProviders } from '../ReviewProviders';
import { ComposerConcealedContext } from '../context/useReviewDrafts';
import { useReviewDraft } from '../hooks/useReviewDraft';
import { emptyDraftContent } from '../context/review-drafts';
import { cn } from '../lib/utils';
import Toolbar from './Toolbar';
import { AlertSheet, AlertSheetAction } from './AlertSheet';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogTitle,
} from './ui/alert-dialog';
import { buttonVariants } from './ui/button';

afterEach(cleanup);

const file = testDiffFile('src/foo.ts');
const source: DiffSource = { type: 'git', gitDiffArgs: 'main..HEAD', repository: '/work/app' };
const adapter = { loadDiff: async () => ({ files: [file], source }) };

function Composer({ line }: { line: number }) {
  useReviewDraft(
    { filePath: 'src/foo.ts', lineRange: { side: 'new', start: line, end: line } },
    emptyDraftContent()
  );
  return null;
}

function renderReview(children: React.ReactNode) {
  return render(
    <ReviewProviders adapter={adapter} initialFiles={[file]} initialSource={source}>
      <Toolbar onFinishReview={() => {}} />
      {children}
    </ReviewProviders>
  );
}

// A modal hides the others from the accessibility tree, so count them in the DOM.
const openDialogs = () => document.querySelectorAll('[role="alertdialog"]').length;

function expectFinishReview(variant: 'glass' | 'prominent') {
  expect(screen.getByTestId('finish-review-btn').className).toBe(cn(buttonVariants({ variant })));
}

it('keeps Finish Review prominent with no composer or dialog open', () => {
  renderReview(null);
  expectFinishReview('prominent');
});

it('demotes Finish Review while a composer is shown, and restores it when the last one closes', () => {
  function Host() {
    const [open, setOpen] = useState([true, true]);
    return (
      <>
        {open[0] && <Composer line={1} />}
        {open[1] && <Composer line={2} />}
        <button onClick={() => setOpen(([, second]) => [false, second])}>Close first</button>
        <button onClick={() => setOpen(([first]) => [first, false])}>Close second</button>
      </>
    );
  }
  renderReview(<Host />);
  expectFinishReview('glass');
  fireEvent.click(screen.getByText('Close first'));
  expectFinishReview('glass');
  fireEvent.click(screen.getByText('Close second'));
  expectFinishReview('prominent');
});

it('keeps Finish Review prominent while a mounted composer is hidden', () => {
  function Host() {
    const [shown, setShown] = useState(false);
    return (
      <>
        <ComposerConcealedContext.Provider value={!shown}>
          <Composer line={3} />
        </ComposerConcealedContext.Provider>
        <button onClick={() => setShown(true)}>Expand</button>
      </>
    );
  }
  renderReview(<Host />);
  expectFinishReview('prominent');
  fireEvent.click(screen.getByText('Expand'));
  expectFinishReview('glass');
});

it('demotes Finish Review while any alert dialog or sheet is open', async () => {
  function Host() {
    const [dialog, setDialog] = useState(false);
    const [sheet, setSheet] = useState(false);
    return (
      <>
        <button onClick={() => setDialog(true)}>Open dialog</button>
        <button onClick={() => setSheet(true)}>Open sheet</button>
        <AlertDialog open={dialog} onOpenChange={setDialog}>
          <AlertDialogContent>
            <AlertDialogTitle>About</AlertDialogTitle>
            <AlertDialogCancel>Close dialog</AlertDialogCancel>
          </AlertDialogContent>
        </AlertDialog>
        <AlertSheet
          open={sheet}
          title='Discard changes?'
          actions={<AlertSheetAction onClick={() => setSheet(false)}>Close sheet</AlertSheetAction>}
        />
      </>
    );
  }
  renderReview(<Host />);
  expectFinishReview('prominent');

  fireEvent.click(screen.getByText('Open dialog'));
  fireEvent.click(screen.getByText('Open sheet'));
  await waitFor(() => expect(openDialogs()).toBe(2));
  expectFinishReview('glass');

  // One of two overlapping dialogs closing keeps the demotion.
  await act(async () => fireEvent.click(screen.getByText('Close sheet')));
  await waitFor(() => expect(openDialogs()).toBe(1));
  expectFinishReview('glass');

  await act(async () => fireEvent.click(screen.getByText('Close dialog')));
  await waitFor(() => expect(openDialogs()).toBe(0));
  expectFinishReview('prominent');
});

it('treats a dialog outside the review providers as no signal', () => {
  render(
    <AlertDialog open>
      <AlertDialogContent>
        <AlertDialogTitle>Standalone</AlertDialogTitle>
      </AlertDialogContent>
    </AlertDialog>
  );
  expect(screen.getByRole('alertdialog', { name: 'Standalone' })).toBeTruthy();
});
