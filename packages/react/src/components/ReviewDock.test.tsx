import React from 'react';
import axe from 'axe-core';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';
import { ReviewPanel } from '../ReviewPanel';
import Toolbar from './Toolbar';
import { useReviewCommands } from '../context/ReviewContext';
import type { ReviewCommands } from '../context/review-commands';
import { testDiffFile, testHunkRows } from '../test-helpers';

const retry = testDiffFile('src/retry.ts', {
  hunks: [testHunkRows('@@ -5,4 +5,5 @@', [' a', ' b', '+c', ' d', ' e'])],
});
const client = testDiffFile('src/client.ts', {
  hunks: [testHunkRows('@@ -1,1 +1,2 @@', [' client', '+call'])],
});
const files: DiffFile[] = [retry, client];

const guide: GuideLoadPayload = {
  overview: 'Start with the retry policy.',
  groups: [
    {
      name: 'Retry policy',
      implicit: false,
      slices: [
        {
          path: 'src/retry.ts',
          notes: [{ line: 7, side: 'new', text: 'Adds c.', check: 'Check c' }],
        },
      ],
    },
    { name: 'Client', implicit: false, slices: [{ path: 'src/client.ts', notes: [] }] },
  ],
};

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
});

async function renderReview(guided = false) {
  let commands!: ReviewCommands;
  function Probe() {
    commands = useReviewCommands();
    return null;
  }
  render(
    <ReviewPanel
      adapter={{
        loadDiff: async () => ({
          files,
          source: { type: 'git', gitDiffArgs: '', repository: '/repo' },
        }),
        ...(guided && {
          onGuideLoad: (receive: (payload: GuideLoadPayload) => void) => {
            receive(guide);
            return () => {};
          },
        }),
      }}
    >
      <Toolbar />
      <Probe />
    </ReviewPanel>
  );
  await screen.findByTestId(guided ? 'guide-chapter-stage' : 'file-section-src/retry.ts');
  return () => commands;
}

const commentsButton = () => screen.getByRole('button', { name: /^Review comments/ });
const commentsSheet = () => screen.queryByRole('region', { name: 'Review comments' });
const journeySheet = (name = 'Review journey') => screen.queryByRole('region', { name });
const fileSection = () => screen.getByTestId('file-section-src/retry.ts');
const press = (key: string, target: Element = document.activeElement ?? document.body) =>
  fireEvent.keyDown(target, { key });

it('shows the comment total on the dock pill in Flat mode', async () => {
  const commands = await renderReview();
  expect(screen.getByTestId('review-dock-layer')).toBeTruthy();
  expect(screen.queryByRole('navigation', { name: 'Chapter navigation' })).toBeNull();
  expect(commentsButton().getAttribute('aria-label')).toBe('Review comments: 0 comments');

  act(() => commands().addComment('', null, 'Overall', 'note', null));
  act(() =>
    commands().addComment('src/retry.ts', { side: 'new', start: 7, end: 7 }, 'Line', 'note', null)
  );
  expect(commentsButton().getAttribute('aria-label')).toBe('Review comments: 2 comments');
  expect(commentsButton().textContent).toContain('2');
  // The status bar counts the same comments.
  expect(screen.getByTestId('review-stats').textContent).toBe('2');
});

it('puts a separate Review comments button next to Journey in Guided mode', async () => {
  const commands = await renderReview(true);
  expect(screen.queryByTestId('review-dock-layer')).toBeNull();
  const dock = screen.getByRole('navigation', { name: 'Chapter navigation' });
  const [journey, comments] = within(dock).getAllByRole('button');
  expect(journey.textContent).toContain('Journey');
  expect(comments).toBe(commentsButton());

  act(() => commands().addComment('', null, 'Overall', 'note', null));
  expect(comments.getAttribute('aria-label')).toBe('Review comments: 1 comment');
  expect(screen.getByTestId('review-stats').textContent).toBe('1');
});

it('opens the comments sheet from the pill and closes it with Escape or Close', async () => {
  await renderReview();
  const opener = commentsButton();
  const sheetId = opener.getAttribute('aria-controls');
  expect(opener.getAttribute('aria-expanded')).toBe('false');
  expect(commentsSheet()).toBeNull();
  const surface = document.getElementById(sheetId!)!;
  expect(surface.hasAttribute('inert')).toBe(true);
  expect(surface.dataset.active).toBe('false');

  act(() => opener.focus());
  fireEvent.click(opener);
  const sheet = commentsSheet()!;
  expect(sheet.id).toBe(sheetId);
  expect(sheet.dataset.active).toBe('true');
  expect(opener.getAttribute('aria-expanded')).toBe('true');
  expect(sheet.contains(document.activeElement)).toBe(true);
  expect(within(sheet).getByRole('heading', { level: 3, name: 'Review' })).toBeTruthy();
  expect(within(sheet).getByRole('heading', { level: 3, name: 'Inline' })).toBeTruthy();
  // The diff behind the sheet takes no focus or input.
  expect(fileSection().closest('[inert]')).not.toBeNull();

  press('Escape');
  expect(commentsSheet()).toBeNull();
  expect(opener.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(opener);
  expect(fileSection().closest('[inert]')).toBeNull();

  fireEvent.click(opener);
  fireEvent.click(within(commentsSheet()!).getByRole('button', { name: 'Close' }));
  expect(commentsSheet()).toBeNull();
  expect(document.activeElement).toBe(opener);
});

it('keeps one dock sheet open at a time in Guided mode', async () => {
  await renderReview(true);
  const stage = screen.getByTestId('guide-chapter-stage');
  const journey = within(screen.getByRole('navigation', { name: 'Chapter navigation' })).getByRole(
    'button',
    { name: 'Journey' }
  );

  fireEvent.click(journey);
  expect(journeySheet()).not.toBeNull();

  const opener = commentsButton();
  act(() => opener.focus());
  fireEvent.click(opener);
  const sheet = commentsSheet()!;
  expect(sheet).not.toBeNull();
  expect(journeySheet()).toBeNull();
  expect(journey.getAttribute('aria-expanded')).toBe('false');
  expect(sheet.contains(document.activeElement)).toBe(true);
  expect(stage.closest('[inert]')).not.toBeNull();

  // The toolbar's checks counter opens the Journey sheet on its checks.
  const checks = screen.getByTestId('guide-checks-button');
  act(() => checks.focus());
  fireEvent.click(checks);
  expect(journeySheet('Review checks')).not.toBeNull();
  expect(commentsSheet()).toBeNull();
  expect(opener.getAttribute('aria-expanded')).toBe('false');

  press('Escape');
  expect(journeySheet('Review checks')).toBeNull();
  expect(document.activeElement).toBe(checks);
  expect(stage.closest('[inert]')).toBeNull();
});

it('leaves review shortcuts and Escape to a text field in the sheet', async () => {
  await renderReview();
  const scroller = document.querySelector<HTMLElement>('[data-scroll-container="diff"]')!;
  scroller.scrollBy = vi.fn();
  press('j', document.body);
  expect(scroller.scrollBy).toHaveBeenCalledOnce();

  fireEvent.click(commentsButton());
  const sheet = commentsSheet()!;
  // Stands in for a composer: it handles Escape itself.
  const field = document.createElement('textarea');
  field.addEventListener('keydown', event => {
    if (event.key === 'Escape') event.preventDefault();
  });
  within(sheet).getByTestId('review-comments-sheet-review').append(field);
  act(() => field.focus());

  press('j', field);
  expect(scroller.scrollBy).toHaveBeenCalledOnce();
  press('Escape', field);
  expect(commentsSheet()).toBe(sheet);

  const close = within(sheet).getByRole('button', { name: 'Close' });
  act(() => close.focus());
  press('Escape', close);
  expect(commentsSheet()).toBeNull();
});

it('has no accessibility violations with the comments sheet open', async () => {
  const commands = await renderReview(true);
  act(() =>
    commands().addComment('src/retry.ts', { side: 'new', start: 7, end: 7 }, 'Check', 'note', null)
  );
  fireEvent.click(commentsButton());
  expect(
    within(commentsSheet()!).getByRole('button', { name: 'Go to line 7 in src/retry.ts' })
  ).toBeTruthy();
  const { violations } = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  expect(violations.map(violation => violation.id)).toEqual([]);
});
