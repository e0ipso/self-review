import { describe, expect, it } from 'vitest';
import type { DiffFile, ResolvedGuideGroup } from '@self-review/types';
import { testHunkRows } from '../test-helpers';
import { partitionGuideChapters } from '../../../core/src/guide-chapters';
import { buildGuideStops, countGuideFiles, findGuideResume } from './guide-stops';

const file = (path: string): DiffFile => ({
  oldPath: path,
  newPath: path,
  changeType: 'modified',
  hunks: [],
  isBinary: false,
});

const groups: ResolvedGuideGroup[] = [
  { name: 'New files', implicit: false, slices: [{ path: 'new.ts', notes: [] }] },
  {
    name: 'Core',
    implicit: false,
    slices: [
      { path: 'a.ts', notes: [] },
      { path: 'b.ts', notes: [] },
    ],
  },
  { name: 'Everything else', implicit: true, slices: [{ path: 'c.ts', notes: [] }] },
];

function stopsFor(files: DiffFile[], guideGroups: ResolvedGuideGroup[]) {
  return buildGuideStops(files, partitionGuideChapters(files, guideGroups));
}

describe('buildGuideStops', () => {
  it('numbers visible stops consecutively and keeps colors and identities from the payload', () => {
    // new.ts is hidden (for example, an untracked file with untracked files off).
    const stops = stopsFor([file('a.ts'), file('b.ts'), file('c.ts')], groups);
    expect(stops.map(stop => [stop.id, stop.position, stop.accentIndex])).toEqual([
      ['group-1', 0, 1],
      ['group-2', 1, 2],
    ]);
    expect(stops[0].entries.map(entry => entry.file.newPath)).toEqual(['a.ts', 'b.ts']);
  });

  it('puts files the guide never names in a trailing ungrouped stop', () => {
    const stops = stopsFor([file('a.ts'), file('stray.ts')], groups.slice(0, 2));
    expect(stops.map(stop => [stop.id, stop.header.implicit])).toEqual([
      ['group-1', false],
      ['implicit', true],
    ]);
  });

  it('lists a split file in every stop that owns part of it', () => {
    const split: DiffFile = {
      ...file('a.ts'),
      hunks: [
        testHunkRows('@@ -1,1 +1,2 @@', [' x', '+y']),
        testHunkRows('@@ -50,1 +51,2 @@', [' z', '+w']),
      ],
    };
    const stops = stopsFor(
      [split],
      [
        {
          name: 'Top',
          implicit: false,
          slices: [{ path: 'a.ts', newLines: { start: 1, end: 2 }, notes: [] }],
        },
      ]
    );
    expect(stops.map(stop => [stop.id, stop.header.chapterIndex, stop.entries.length])).toEqual([
      ['group-0', 0, 1],
      ['implicit', 1, 1],
    ]);
    expect(stops[0].entries[0].key).not.toBe(stops[1].entries[0].key);
  });
});

describe('findGuideResume', () => {
  const stops = stopsFor([file('a.ts'), file('b.ts'), file('c.ts')], groups);

  it('starts at the first stop before anything is viewed', () => {
    expect(findGuideResume(stops, new Set())).toEqual({ kind: 'start', stop: stops[0] });
  });

  it('continues at the first unviewed file in guide order', () => {
    const resume = findGuideResume(stops, new Set(['a.ts']));
    expect(resume?.kind).toBe('continue');
    if (resume?.kind !== 'continue') return;
    expect(resume.entry.file.newPath).toBe('b.ts');
    expect(resume.opensStop).toBe(false);
  });

  it('opens the next stop when the file starts it, and finishes when all are viewed', () => {
    const resume = findGuideResume(stops, new Set(['a.ts', 'b.ts']));
    expect(resume).toMatchObject({ kind: 'continue', stop: stops[1], opensStop: true });
    expect(findGuideResume(stops, new Set(['a.ts', 'b.ts', 'c.ts']))).toEqual({ kind: 'done' });
  });

  it('has nothing to offer without stops', () => {
    expect(findGuideResume([], new Set())).toBeNull();
  });
});

describe('countGuideFiles', () => {
  it('counts a file split across chapters once', () => {
    // Unloaded content: the file stays under every slice that names it.
    const split: DiffFile = { ...file('split.ts'), contentLoaded: false };
    const stops = stopsFor(
      [split, file('a.ts')],
      [
        { name: 'One', implicit: false, slices: [{ path: 'split.ts', notes: [] }] },
        {
          name: 'Two',
          implicit: false,
          slices: [
            { path: 'split.ts', notes: [] },
            { path: 'a.ts', notes: [] },
          ],
        },
      ]
    );
    expect(stops.reduce((sum, stop) => sum + stop.entries.length, 0)).toBe(3);
    expect(countGuideFiles(stops)).toBe(2);
  });
});
