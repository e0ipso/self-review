import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';
import GuideOverviewPanel from './DiffViewer/GuideOverviewPanel';
import { GuideItinerary } from './GuideItinerary';
import { ReviewProvider } from '../context/ReviewContext';
import { ConfigProvider } from '../context/ConfigContext';
import {
  DiffNavigationProvider,
  useDiffNavigationCommands,
} from '../context/DiffNavigationContext';
import { GuideProvider } from '../context/GuideContext';
import { LocalizationProvider } from '../localization/LocalizationContext';
import { buildGuideStops } from '../utils/guide-stops';
import { partitionGuideChapters } from '../utils/guide-chapters';

afterEach(cleanup);

const file = (path: string): DiffFile => ({
  oldPath: path,
  newPath: path,
  changeType: 'modified',
  hunks: [],
  isBinary: false,
});
const diff = [file('src/retry.ts'), file('docs/retry.md')];
const groups = [
  {
    name: 'Retry policy',
    rationale: 'Read the policy before its callers.',
    implicit: false,
    slices: [{ path: 'src/retry.ts', notes: [] }],
  },
  { name: 'Docs', implicit: false, slices: [{ path: 'docs/retry.md', notes: [] }] },
];

function renderPanel(guide: GuideLoadPayload) {
  let navigation!: ReturnType<typeof useDiffNavigationCommands>;
  function Capture() {
    navigation = useDiffNavigationCommands();
    return null;
  }
  render(
    <ConfigProvider>
      <GuideProvider initialGuide={guide}>
        <DiffNavigationProvider>
          <ReviewProvider
            initialFiles={diff}
            initialSource={{ type: 'directory', sourcePath: '/a' }}
          >
            <Capture />
            <GuideOverviewPanel />
          </ReviewProvider>
        </DiffNavigationProvider>
      </GuideProvider>
    </ConfigProvider>
  );
  return () => navigation;
}

function chapterTarget() {
  const element = document.createElement('section');
  element.tabIndex = -1;
  element.scrollIntoView = vi.fn();
  document.body.append(element);
  return element;
}

it('shows the stops with their reasons for a guide without overview prose', () => {
  renderPanel({ groups });
  const panel = screen.getByRole('region', { name: 'Review walkthrough' });
  const list = within(panel).getByRole('list', { name: 'Walkthrough stops' });
  const stops = within(list).getAllByRole('button');
  expect(stops.map(stop => stop.textContent)).toEqual([
    '1Retry policyRead the policy before its callers.1 file0 of 1 viewed',
    '2Docs1 file0 of 1 viewed',
  ]);
  expect(stops[0].getAttribute('aria-describedby')).toBeTruthy();
});

it('starts the review on the first chapter opener and moves focus there', () => {
  const navigation = renderPanel({ groups });
  const chapter = chapterTarget();
  act(() => navigation().registerChapterElement('group-0', chapter));
  fireEvent.click(screen.getByRole('button', { name: 'Start review' }));
  expect(chapter.scrollIntoView).toHaveBeenCalledOnce();
  expect(document.activeElement).toBe(chapter);
  chapter.remove();
});

it('folds the panel to its heading row and back', () => {
  renderPanel({ groups });
  const toggle = screen.getByRole('button', { name: 'Overview' });
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  fireEvent.click(toggle);
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  expect(screen.queryByRole('list', { name: 'Walkthrough stops' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Start review' })).toBeTruthy();
});

it('turns an exact file path in the prose into a jump and leaves other code alone', () => {
  const navigation = renderPanel({
    overview: 'Start with `src/retry.ts`, not `src/missing.ts`.\n\n```\nsrc/retry.ts\n```',
    groups,
  });
  const section = chapterTarget();
  act(() => navigation().registerFileElement('src/retry.ts', section));
  const reference = screen.getByRole('button', { name: 'Go to src/retry.ts' });
  fireEvent.click(reference);
  expect(section.scrollIntoView).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button', { name: 'Go to src/missing.ts' })).toBeNull();
  expect(screen.getAllByRole('button', { name: /^Go to / })).toHaveLength(1);
  section.remove();
});

it('ranks authored headings below the walkthrough heading', () => {
  renderPanel({ overview: '# Why\n\n## How', groups });
  expect(screen.getByRole('heading', { name: 'Why' }).tagName).toBe('H3');
  expect(screen.getByRole('heading', { name: 'How' }).tagName).toBe('H4');
});

it('localizes the stop list, marks the current stop and keeps authored names verbatim', () => {
  const select = vi.fn();
  const stops = buildGuideStops(diff, partitionGuideChapters(diff, groups));
  render(
    <LocalizationProvider
      direction='rtl'
      messages={{
        '{viewed} of {total} viewed': '{viewed}/{total} seen',
        files: { plural: 'count', forms: { one: '{count} source', other: '{count} sources' } },
      }}
    >
      <GuideItinerary
        stops={stops}
        viewed={new Set(['src/retry.ts'])}
        currentStopId='group-1'
        onSelect={select}
      />
    </LocalizationProvider>
  );
  const [first, second] = screen.getAllByRole('button');
  expect(first.textContent).toContain('Retry policy');
  expect(first.textContent).toContain('1/1 seen');
  expect(first.textContent).toContain('1 source');
  expect(second.getAttribute('aria-current')).toBe('step');
  fireEvent.click(second);
  expect(select).toHaveBeenCalledWith(stops[1]);
});
