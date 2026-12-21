import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { DiffFile, GuideLoadPayload } from '@self-review/types';
import GuideOverviewContent from './DiffViewer/GuideOverviewContent';
import { GuideItinerary } from './GuideItinerary';
import { ReviewProvider } from '../context/ReviewContext';
import { ConfigProvider } from '../context/ConfigContext';
import {
  DiffNavigationProvider,
  useDiffNavigationCommands,
} from '../context/DiffNavigationContext';
import { GuideProvider, useGuide } from '../context/GuideContext';
import { LocalizationProvider } from '../localization/LocalizationContext';
import { buildGuideStops } from '../utils/guide-stops';
import { partitionGuideChapters } from '../../../core/src/guide-chapters';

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

function renderOverview(guide: GuideLoadPayload) {
  let navigation!: ReturnType<typeof useDiffNavigationCommands>;
  let guideState!: ReturnType<typeof useGuide>;
  function Capture() {
    navigation = useDiffNavigationCommands();
    guideState = useGuide();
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
            <GuideOverviewContent />
          </ReviewProvider>
        </DiffNavigationProvider>
      </GuideProvider>
    </ConfigProvider>
  );
  return { navigation: () => navigation, guide: () => guideState };
}

function fileTarget() {
  const element = document.createElement('section');
  element.tabIndex = -1;
  element.scrollIntoView = vi.fn();
  document.body.append(element);
  return element;
}

it('lists the chapters with their reasons and marks the one on stage', () => {
  renderOverview({ groups });
  const list = screen.getByRole('list', { name: 'Walkthrough stops' });
  const stops = within(list).getAllByRole('button');
  expect(stops.map(stop => stop.textContent)).toEqual([
    '1Retry policyRead the policy before its callers.1 file0 of 1 viewed',
    '2Docs1 file0 of 1 viewed',
  ]);
  expect(stops[0].getAttribute('aria-describedby')).toBeTruthy();
  expect(stops.map(stop => stop.getAttribute('aria-current'))).toEqual(['step', null]);
});

it('brings a chosen chapter on stage', () => {
  const { guide } = renderOverview({ groups });
  fireEvent.click(screen.getByRole('button', { name: 'Docs' }));
  expect(guide().activeChapterKey).toBe(1);
  const stops = within(screen.getByRole('list', { name: 'Walkthrough stops' })).getAllByRole(
    'button'
  );
  expect(stops.map(stop => stop.getAttribute('aria-current'))).toEqual([null, 'step']);
  act(() => guide().setActiveChapterKey(1));
  fireEvent.click(screen.getByRole('button', { name: 'Start review' }));
  expect(guide().activeChapterKey).toBe(0);
});

it('turns an exact file path in the prose into a jump and leaves other code alone', () => {
  const { navigation } = renderOverview({
    overview: 'Start with `src/retry.ts`, not `src/missing.ts`.\n\n```\nsrc/retry.ts\n```',
    groups,
  });
  const section = fileTarget();
  act(() => navigation().registerFileElement('src/retry.ts', section));
  const reference = screen.getByRole('button', { name: 'Go to src/retry.ts' });
  fireEvent.click(reference);
  expect(section.scrollIntoView).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button', { name: 'Go to src/missing.ts' })).toBeNull();
  expect(screen.getAllByRole('button', { name: /^Go to / })).toHaveLength(1);
  section.remove();
});

it('ranks authored headings below the walkthrough heading', () => {
  renderOverview({ overview: '# Why\n\n## How', groups });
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
