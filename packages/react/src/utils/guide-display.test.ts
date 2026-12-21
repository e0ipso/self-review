import { describe, it, expect } from 'vitest';
import type { DiffFile, ResolvedGuideGroup } from '@self-review/types';
import { testHunkRows } from '../test-helpers';
import { buildGuideDisplaySections } from './guide-display';
import { partitionGuideChapters } from '../../../core/src/guide-chapters';

function makeFile(path: string, oldPath?: string): DiffFile {
  return {
    oldPath: oldPath ?? path,
    newPath: path,
    changeType: 'modified',
    isBinary: false,
    hunks: [],
  };
}

// Flat/diff order: alphabetical-ish, deliberately different from guide order.
const readme = makeFile('README.md');
const login = makeFile('src/auth/login.ts');
const config = makeFile('src/config.ts');
const legacy = makeFile('src/legacy.ts');
const feature = makeFile('src/new-feature.ts');

const allFiles = [readme, login, config, legacy, feature];

const groups: ResolvedGuideGroup[] = [
  {
    name: 'Core change',
    rationale: 'The retry wrapper everything else calls',
    implicit: false,
    slices: [
      { path: 'src/new-feature.ts', description: 'adds the retry wrapper', notes: [] },
      { path: 'src/auth/login.ts', description: 'switches login to the wrapper', notes: [] },
    ],
  },
  {
    name: 'Config',
    rationale: 'Knobs for the new behavior',
    implicit: false,
    slices: [{ path: 'src/config.ts', description: 'adds retry limits', notes: [] }],
  },
  {
    name: 'Everything else',
    implicit: true,
    slices: [
      { path: 'README.md', notes: [] },
      { path: 'src/legacy.ts', notes: [] },
    ],
  },
];

const chapters = partitionGuideChapters(allFiles, groups);

describe('buildGuideDisplaySections', () => {
  it('returns a single headerless section with files in input order in flat mode', () => {
    const sections = buildGuideDisplaySections(allFiles, chapters, 'flat');
    expect(sections).toHaveLength(1);
    expect(sections[0].header).toBeUndefined();
    expect(sections[0].entries.map(e => e.file)).toEqual(allFiles);
    // Flat mode is today's tree: no guide annotations at all.
    expect(sections[0].entries.every(e => e.description === undefined && !e.slice)).toBe(true);
  });

  it('returns the identity section when there are no chapters, regardless of mode', () => {
    for (const none of [null, []]) {
      const sections = buildGuideDisplaySections(allFiles, none, 'guided');
      expect(sections).toHaveLength(1);
      expect(sections[0].header).toBeUndefined();
      expect(sections[0].entries.map(e => e.file)).toEqual(allFiles);
    }
  });

  it('orders chapters and files within chapters in guide order in guided mode', () => {
    const sections = buildGuideDisplaySections(allFiles, chapters, 'guided');
    expect(sections.map(s => s.header?.name)).toEqual(['Core change', 'Config', 'Everything else']);
    expect(sections[0].entries.map(e => e.file)).toEqual([feature, login]);
    expect(sections[0].entries.map(e => e.description)).toEqual([
      'adds the retry wrapper',
      'switches login to the wrapper',
    ]);
    expect(sections[0].entries.map(e => e.slice)).toEqual(chapters[0].slices);
    expect(sections[0].header).toEqual({
      name: 'Core change',
      rationale: 'The retry wrapper everything else calls',
      implicit: false,
      chapterIndex: 0,
      groupIndex: 0,
    });
    expect(sections[1].entries.map(e => e.file)).toEqual([config]);
  });

  it('renders the implicit chapter last with its payload name and no descriptions', () => {
    const sections = buildGuideDisplaySections(allFiles, chapters, 'guided');
    const last = sections[sections.length - 1];
    expect(last.header).toEqual({
      name: 'Everything else',
      rationale: undefined,
      implicit: true,
      chapterIndex: 2,
      groupIndex: 2,
    });
    expect(last.entries.map(e => e.file)).toEqual([readme, legacy]);
    expect(last.entries.every(e => e.description === undefined)).toBe(true);
  });

  it('hides chapters emptied by search filtering and filters within chapters', () => {
    // Simulates a search that only matches login + readme.
    const sections = buildGuideDisplaySections([readme, login], chapters, 'guided');
    expect(sections.map(s => s.header?.name)).toEqual(['Core change', 'Everything else']);
    expect(sections[0].entries.map(e => e.file)).toEqual([login]);
    expect(sections[1].entries.map(e => e.file)).toEqual([readme]);
  });

  it('keeps chapter and group indexes stable when search filtering omits earlier chapters', () => {
    // The surviving section sits at position 0 but must still identify as
    // chapter 1, so numbering, accents and activation match the other surfaces.
    const sections = buildGuideDisplaySections([config], chapters, 'guided');
    expect(sections).toHaveLength(1);
    expect(sections[0].header?.name).toBe('Config');
    expect(sections[0].header?.chapterIndex).toBe(1);
    expect(sections[0].header?.groupIndex).toBe(1);
  });

  it('lists a file split across chapters under each of them', () => {
    const retry: DiffFile = {
      ...makeFile('src/retry.ts'),
      hunks: [
        testHunkRows('@@ -1,1 +1,2 @@', [' a', '+b']),
        testHunkRows('@@ -40,1 +41,2 @@', [' c', '+d']),
      ],
    };
    const split = partitionGuideChapters(
      [retry, readme],
      [
        {
          name: 'Top',
          implicit: false,
          slices: [{ path: 'src/retry.ts', newLines: { start: 1, end: 2 }, notes: [] }],
        },
        {
          name: 'Everything else',
          implicit: true,
          slices: [{ path: 'README.md', notes: [] }],
        },
      ]
    );
    const sections = buildGuideDisplaySections([retry, readme], split, 'guided');
    expect(sections.map(s => [s.header?.name, s.entries.map(e => e.slice?.hunkIndexes)])).toEqual([
      ['Top', [[0]]],
      ['Everything else', [[1], []]],
    ]);
    expect(sections[1].entries.map(e => e.file)).toEqual([retry, readme]);
  });

  it('returns no sections when no files survive filtering', () => {
    expect(buildGuideDisplaySections([], chapters, 'guided')).toEqual([]);
  });
});

it('retains every duplicate display path in a guided chapter', () => {
  const first = makeFile('shared', 'original');
  const second = makeFile('shared');
  const duplicateFiles = [first, second];
  const result = buildGuideDisplaySections(
    duplicateFiles,
    partitionGuideChapters(duplicateFiles, [
      {
        name: 'Read both',
        implicit: false,
        slices: [{ path: 'shared', description: 'Shared path', notes: [] }],
      },
    ]),
    'guided'
  );
  expect(result.flatMap(section => section.entries.map(entry => entry.file))).toEqual(
    duplicateFiles
  );
  expect(result[0].entries.map(entry => entry.description)).toEqual(['Shared path', 'Shared path']);
});
