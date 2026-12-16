import React from 'react';
import axe from 'axe-core';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';
import { ReviewPanel } from '../ReviewPanel';
import Toolbar from './Toolbar';
import { useGuide, type GuideContextValue } from '../context/GuideContext';
import { testDiffFile, testHunkRows } from '../test-helpers';
import { guideNoteDomId } from './DiffViewer/GuideNoteRow';

const retry = testDiffFile('src/retry.ts', {
  hunks: [testHunkRows('@@ -5,4 +5,5 @@', [' a', ' b', '+c', ' d', ' e'])],
});
// An added Markdown file opens as a rendered preview, which shows no note rows.
const docs = testDiffFile('docs/guide.md', {
  changeType: 'added',
  hunks: [testHunkRows('@@ -0,0 +1,2 @@', ['+# Guide', '+Read me'])],
});
const client = testDiffFile('src/client.ts', {
  hunks: [testHunkRows('@@ -1,1 +1,2 @@', [' client', '+call'])],
});
const files: DiffFile[] = [retry, docs, client];
const logo = testDiffFile('assets/logo.png', { isBinary: true });

const callCheckId = '2:src/client.ts:new:2';
const guide: GuideLoadPayload = {
  overview: 'Start with the **retry policy**, then `src/client.ts` and `src/retry.ts`.',
  groups: [
    {
      name: 'Retry policy',
      rationale: 'Read the policy first.',
      implicit: false,
      slices: [
        {
          path: 'src/retry.ts',
          notes: [{ line: 7, side: 'new', text: 'Adds c.', check: 'Check cancellation' }],
        },
      ],
    },
    {
      name: 'Docs',
      implicit: false,
      slices: [
        {
          path: 'docs/guide.md',
          notes: [{ line: 2, side: 'new', text: 'Explains it.', check: 'Read the docs' }],
        },
      ],
    },
    {
      name: 'Client',
      implicit: false,
      slices: [
        {
          path: 'src/client.ts',
          notes: [{ line: 2, side: 'new', text: 'Calls it.', check: 'Check the call' }],
        },
      ],
    },
  ],
};

const scrollIntoView = vi.fn();
beforeEach(() => {
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  cleanup();
  delete (Element.prototype as Partial<Element>).scrollIntoView;
  delete (Element.prototype as Partial<Element>).animate;
});

async function renderGuide(payload: GuideLoadPayload = guide, diff: DiffFile[] = files) {
  let guideState!: GuideContextValue;
  function Probe() {
    guideState = useGuide();
    return null;
  }
  render(
    <ReviewPanel
      adapter={{
        loadDiff: async () => ({
          files: diff,
          source: { type: 'git', gitDiffArgs: '', repository: '/repo' },
        }),
        onGuideLoad: receive => {
          receive(payload);
          return () => {};
        },
      }}
    >
      <Toolbar />
      <Probe />
      <textarea aria-label='Scratch text' />
      <div tabIndex={0} data-testid='key-owner' onKeyDown={event => event.preventDefault()} />
    </ReviewPanel>
  );
  await screen.findByTestId('guide-chapter-stage');
  return () => guideState;
}

const stage = () => screen.getByTestId('guide-chapter-stage');
const heading = () => within(stage()).getByRole('heading', { level: 2 }).textContent;
const dock = () => screen.getByRole('navigation', { name: 'Chapter navigation' });
const dockButton = (name: string | RegExp) => within(dock()).getByRole('button', { name });
const journeyButton = () => dockButton('Journey');
const sheet = (name: string) => screen.queryByRole('region', { name });
const checksButton = () => screen.getByTestId('guide-checks-button');
const press = (key: string, init: KeyboardEventInit = {}, target: Element = document.body) =>
  fireEvent.keyDown(target, { key, ...init });

it('steps through chapters from the dock and keeps focus on the pressed control', async () => {
  await renderGuide();

  expect(heading()).toBe('Retry policy');
  const first = dockButton('Chapter 1: Retry policy');
  expect(first.getAttribute('aria-current')).toBe('step');
  expect(first.textContent).toContain('Retry policy');
  expect(dockButton('Chapter 2: Docs').textContent).toBe('2');
  expect(dockButton('Previous chapter').getAttribute('aria-disabled')).toBe('true');

  const next = dockButton('Next chapter');
  act(() => next.focus());
  fireEvent.click(next);
  expect(heading()).toBe('Docs');
  expect(dockButton('Chapter 2: Docs').getAttribute('aria-current')).toBe('step');
  expect(first.hasAttribute('aria-current')).toBe(false);
  expect(document.activeElement).toBe(next);

  fireEvent.click(dockButton('Chapter 3: Client'));
  expect(heading()).toBe('Client');
  expect(dockButton('Next chapter').getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(dockButton('Next chapter'));
  expect(heading()).toBe('Client');

  fireEvent.click(dockButton('Previous chapter'));
  expect(heading()).toBe('Docs');
});

it('springs the lens to the new step unless the reader prefers reduced motion', async () => {
  const animate = vi.fn(() => ({ cancel: vi.fn() }) as unknown as Animation);
  Element.prototype.animate = animate;
  await renderGuide();
  fireEvent.click(dockButton('Next chapter'));
  expect(animate).toHaveBeenCalledTimes(1);
  expect((animate.mock.contexts[0] as Element).hasAttribute('data-guide-dock-lens')).toBe(true);

  const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation(
    query =>
      ({
        matches: query.includes('reduced-motion'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList
  );
  fireEvent.click(dockButton('Next chapter'));
  expect(heading()).toBe('Client');
  expect(animate).toHaveBeenCalledTimes(1);
  matchMedia.mockRestore();
});

it('moves between chapters with the arrow keys unless a control owns them', async () => {
  await renderGuide();

  press('ArrowRight');
  expect(heading()).toBe('Docs');
  press('ArrowLeft');
  expect(heading()).toBe('Retry policy');

  for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
    press('ArrowRight', { [modifier]: true });
    expect(heading()).toBe('Retry policy');
  }

  const scratch = screen.getByRole('textbox', { name: 'Scratch text' });
  act(() => scratch.focus());
  press('ArrowRight', {}, scratch);
  expect(heading()).toBe('Retry policy');

  const owner = screen.getByTestId('key-owner');
  act(() => owner.focus());
  press('ArrowRight', {}, owner);
  expect(heading()).toBe('Retry policy');

  // Focus on a dock control does not stop the keys.
  const step = dockButton('Chapter 1: Retry policy');
  act(() => step.focus());
  press('ArrowRight', {}, step);
  expect(heading()).toBe('Docs');
});

it('opens the Journey sheet from the dock and closes it with Escape, restoring focus', async () => {
  await renderGuide();
  const opener = journeyButton();
  const sheetId = opener.getAttribute('aria-controls');
  expect(sheetId).toBeTruthy();
  expect(opener.getAttribute('aria-expanded')).toBe('false');
  expect(sheet('Review journey')).toBeNull();
  // The closed sheet is glass that filters nothing.
  const surface = document.getElementById(sheetId!)!;
  expect(surface.dataset.variant).toBe('sheet');
  expect(surface.dataset.active).toBe('false');

  act(() => opener.focus());
  fireEvent.click(opener);
  const region = sheet('Review journey')!;
  expect(region).not.toBeNull();
  expect(region.id).toBe(sheetId);
  expect(region.dataset.active).toBe('true');
  expect(opener.getAttribute('aria-expanded')).toBe('true');
  expect(region.contains(document.activeElement)).toBe(true);
  // The stage behind the sheet takes no focus or input.
  expect(stage().closest('[inert]')).not.toBeNull();
  expect(within(region).getByText('retry policy')).toBeTruthy();

  // The chapter keys wait while the sheet is open.
  press('ArrowRight');
  expect(heading()).toBe('Retry policy');

  press('Escape', {}, document.activeElement!);
  expect(sheet('Review journey')).toBeNull();
  expect(surface.dataset.active).toBe('false');
  expect(opener.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(opener);
  expect(stage().closest('[inert]')).toBeNull();

  fireEvent.click(opener);
  fireEvent.click(within(sheet('Review journey')!).getByRole('button', { name: 'Close' }));
  expect(sheet('Review journey')).toBeNull();
  expect(document.activeElement).toBe(opener);
});

it('switches between the journey and checks tabs', async () => {
  await renderGuide();
  fireEvent.click(journeyButton());
  const journey = sheet('Review journey')!;
  fireEvent.click(within(journey).getByRole('button', { name: /^Checks/ }));

  const checks = sheet('Review checks')!;
  expect(checks).not.toBeNull();
  expect(sheet('Review journey')).toBeNull();
  expect(
    within(checks)
      .getAllByRole('checkbox')
      .map(box => box.getAttribute('aria-checked'))
  ).toEqual(['false', 'false', 'false']);
  expect(journeyButton().getAttribute('aria-expanded')).toBe('false');
  expect(checksButton().getAttribute('aria-expanded')).toBe('true');

  fireEvent.click(within(checks).getByRole('button', { name: 'Journey' }));
  expect(sheet('Review journey')).not.toBeNull();
  expect(within(sheet('Review journey')!).getByTestId('guide-itinerary')).toBeTruthy();
});

it('brings a chapter chosen in the journey on stage and closes the sheet', async () => {
  await renderGuide();
  fireEvent.click(journeyButton());
  const itinerary = within(sheet('Review journey')!).getByTestId('guide-itinerary');
  fireEvent.click(within(itinerary).getByRole('button', { name: 'Client' }));

  expect(heading()).toBe('Client');
  expect(sheet('Review journey')).toBeNull();
  expect(document.activeElement).toBe(within(stage()).getByRole('heading', { level: 2 }));
});

it('counts checks in the toolbar and opens the checks tab from it', async () => {
  const guideState = await renderGuide();
  const counter = checksButton();
  expect(counter.textContent).toContain('0/3');
  expect(counter.getAttribute('aria-label')).toBe('Review checks: 0 of 3 complete');
  expect(counter.getAttribute('aria-controls')).toBe(journeyButton().getAttribute('aria-controls'));

  act(() => counter.focus());
  fireEvent.click(counter);
  const checks = sheet('Review checks')!;
  fireEvent.click(within(checks).getByRole('checkbox', { name: 'Check the call' }));
  expect(checksButton().textContent).toContain('1/3');
  expect(guideState().checkedCheckIds.has(callCheckId)).toBe(true);
  expect(within(checks).getByText('1 of 3 complete')).toBeTruthy();

  press('Escape', {}, document.activeElement!);
  expect(sheet('Review checks')).toBeNull();
  expect(document.activeElement).toBe(counter);

  // The counter toggles the sheet.
  fireEvent.click(counter);
  expect(sheet('Review checks')).not.toBeNull();
  fireEvent.click(counter);
  expect(sheet('Review checks')).toBeNull();
});

it('hides the checks counter and the dock outside Guided mode, and the counter without checks', async () => {
  const guideState = await renderGuide();
  act(() => guideState().setMode('flat'));
  expect(screen.queryByTestId('guide-checks-button')).toBeNull();
  expect(screen.queryByRole('navigation', { name: 'Chapter navigation' })).toBeNull();
  cleanup();

  await renderGuide({
    groups: guide.groups.map(group => ({
      ...group,
      slices: group.slices.map(slice => ({ ...slice, notes: [] })),
    })),
  });
  expect(screen.queryByTestId('guide-checks-button')).toBeNull();
  fireEvent.click(journeyButton());
  expect(within(sheet('Review journey')!).queryByRole('button', { name: /^Checks/ })).toBeNull();
});

it('jumps from a check to its note and focuses the note check', async () => {
  await renderGuide();
  fireEvent.click(checksButton());
  fireEvent.click(
    within(sheet('Review checks')!).getByRole('button', { name: 'Go to the note in Client' })
  );

  expect(heading()).toBe('Client');
  expect(sheet('Review checks')).toBeNull();
  const row = document.getElementById(guideNoteDomId(callCheckId))!;
  expect(row).not.toBeNull();
  expect(scrollIntoView.mock.contexts).toContain(row);
  expect(document.activeElement).toBe(within(row).getByRole('checkbox'));
});

const goToNote = (chapter: string) => {
  fireEvent.click(checksButton());
  fireEvent.click(
    within(sheet('Review checks')!).getByRole('button', { name: `Go to the note in ${chapter}` })
  );
};
const fileToggle = (path: string) =>
  within(screen.getByTestId(`file-header-${path}`)).getByRole('button', {
    name: new RegExp(`^(Expand|Collapse) ${path}$`),
  });
const expectNoteFocused = (noteId: string) => {
  const row = document.getElementById(guideNoteDomId(noteId))!;
  expect(row).not.toBeNull();
  expect(scrollIntoView.mock.contexts).toContain(row);
  expect(document.activeElement).toBe(within(row).getByRole('checkbox'));
};

it('switches a Markdown file shown rendered to its raw lines to show a note', async () => {
  await renderGuide();
  goToNote('Docs');

  expect(heading()).toBe('Docs');
  const header = screen.getByTestId('file-header-docs/guide.md');
  expect(
    within(header).getByRole('button', { name: 'Raw view' }).getAttribute('aria-pressed')
  ).toBe('true');
  expectNoteFocused('1:docs/guide.md:new:2');

  // The reader can go back to the rendered view.
  fireEvent.click(within(header).getByRole('button', { name: 'Rendered view' }));
  expect(
    within(header).getByRole('button', { name: 'Rendered view' }).getAttribute('aria-pressed')
  ).toBe('true');
});

it('expands a collapsed file to show a note', async () => {
  await renderGuide();
  fireEvent.click(fileToggle('src/retry.ts'));
  expect(fileToggle('src/retry.ts').getAttribute('aria-expanded')).toBe('false');

  goToNote('Retry policy');
  expect(fileToggle('src/retry.ts').getAttribute('aria-expanded')).toBe('true');
  expectNoteFocused('0:src/retry.ts:new:7');
});

it('expands a viewed file in another chapter to show a note', async () => {
  await renderGuide();
  fireEvent.click(dockButton('Chapter 3: Client'));
  fireEvent.click(screen.getByTestId('viewed-src/client.ts'));
  expect(fileToggle('src/client.ts').getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(dockButton('Chapter 1: Retry policy'));

  goToNote('Client');
  expect(heading()).toBe('Client');
  expect(fileToggle('src/client.ts').getAttribute('aria-expanded')).toBe('true');
  expectNoteFocused(callCheckId);
});

it('goes to the file of a note in a binary file, which has no lines to show', async () => {
  await renderGuide(
    {
      groups: [
        ...guide.groups,
        {
          name: 'Assets',
          implicit: false,
          slices: [
            {
              path: 'assets/logo.png',
              notes: [{ line: 1, side: 'new', text: 'New logo.', check: 'Check the logo' }],
            },
          ],
        },
      ],
    },
    [...files, logo]
  );
  goToNote('Assets');

  expect(heading()).toBe('Assets');
  const section = screen.getByTestId('file-section-assets/logo.png');
  expect(section.querySelector('[data-guide-note]')).toBeNull();
  expect(scrollIntoView.mock.contexts).toContain(section);
  expect(document.activeElement).toBe(fileToggle('assets/logo.png'));
});

it('focuses the file a journey reference goes to once the sheet closes', async () => {
  await renderGuide();
  fireEvent.click(journeyButton());
  fireEvent.click(
    within(sheet('Review journey')!).getByRole('button', { name: 'Go to src/client.ts' })
  );

  expect(heading()).toBe('Client');
  expect(sheet('Review journey')).toBeNull();
  expect(scrollIntoView.mock.contexts).toContain(screen.getByTestId('file-section-src/client.ts'));
  expect(document.activeElement).toBe(fileToggle('src/client.ts'));

  // A file in the chapter on stage.
  fireEvent.click(dockButton('Chapter 1: Retry policy'));
  fireEvent.click(journeyButton());
  fireEvent.click(
    within(sheet('Review journey')!).getByRole('button', { name: 'Go to src/retry.ts' })
  );
  expect(heading()).toBe('Retry policy');
  expect(sheet('Review journey')).toBeNull();
  expect(document.activeElement).toBe(fileToggle('src/retry.ts'));
});

it('uses the glass text colors in the journey', async () => {
  await renderGuide();
  fireEvent.click(journeyButton());
  const journey = sheet('Review journey')!;
  // The page's label colors drop below AA over some code beneath the glass. The segmented
  // control and the resume button draw their own opaque fill, so they keep the page colors.
  const pageColors = [journey, ...journey.querySelectorAll<HTMLElement>('*')]
    .filter(element => !element.closest('[role="group"], [data-testid="guide-resume"]'))
    .flatMap(element => [...element.classList])
    .filter(token => /^text-(?:label|label-secondary|link)$/.test(token));
  expect(pageColors).toEqual([]);
});

it('has no accessibility violations with the sheet open', async () => {
  await renderGuide();
  fireEvent.click(journeyButton());
  const { violations } = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  expect(violations.map(violation => violation.id)).toEqual([]);

  fireEvent.click(within(sheet('Review journey')!).getByRole('button', { name: /^Checks/ }));
  const checks = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  expect(checks.violations.map(violation => violation.id)).toEqual([]);
});
