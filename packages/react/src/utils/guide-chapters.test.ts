import { describe, expect, it } from 'vitest';
import type { DiffFile, DiffHunk, ResolvedGuideGroup } from '@self-review/types';
import { testDiffFile, testHunkRows } from '../test-helpers';
import { partitionGuideChapters, projectGuideChapters, type GuideChapter } from './guide-chapters';
import { diffFilePath } from './diff-path';

// Four hunks of one file. New-side spans: 1-5, 21-24, 42-43, and a
// deletion-only hunk with a zero-length new span at 60 (old 60-61).
const top = testHunkRows('@@ -1,4 +1,5 @@', [' a', ' b', '+c', ' d', ' e']);
const middle = testHunkRows('@@ -20,3 +21,4 @@', [' f', '+g', ' h', ' i']);
const bottom = testHunkRows('@@ -40,3 +42,2 @@', [' j', '-k', ' l']);
const removal = testHunkRows('@@ -60,2 +60,0 @@', ['-x', '-y']);
const retry = testDiffFile('src/retry.ts', { hunks: [top, middle, bottom, removal] });
const readme = testDiffFile('README.md', {
  hunks: [testHunkRows('@@ -1,1 +1,2 @@', [' # Title', '+More'])],
});

function group(
  name: string,
  slices: ResolvedGuideGroup['slices'],
  implicit = false
): ResolvedGuideGroup {
  return { name, rationale: implicit ? undefined : `${name} rationale`, implicit, slices };
}

/** What each chapter shows: [chapter name, [path, hunk indexes, alsoIn][]]. */
function layout(chapters: GuideChapter[]) {
  return chapters.map(chapter => [
    chapter.name,
    chapter.slices.map(slice => [diffFilePath(slice.file), slice.hunkIndexes, slice.alsoIn]),
  ]);
}

describe('partitionGuideChapters', () => {
  it('has no chapters without guide groups', () => {
    expect(partitionGuideChapters([retry], [])).toEqual([]);
  });

  it('gives a ranged slice the hunks its range intersects, first claim winning', () => {
    const chapters = partitionGuideChapters(
      [retry],
      [
        group('Wrapper', [{ path: 'src/retry.ts', newLines: { start: 1, end: 22 }, notes: [] }]),
        // Overlaps the middle hunk, which Wrapper already owns.
        group('Callers', [{ path: 'src/retry.ts', newLines: { start: 20, end: 45 }, notes: [] }]),
      ]
    );
    expect(layout(chapters)).toEqual([
      ['Wrapper', [['src/retry.ts', [0, 1], [1, 2]]]],
      ['Callers', [['src/retry.ts', [2], [0, 2]]]],
      ['Everything else', [['src/retry.ts', [3], [0, 1]]]],
    ]);
  });

  it('gives a whole-file slice every hunk earlier slices left unclaimed', () => {
    const chapters = partitionGuideChapters(
      [retry],
      [
        group('Middle', [{ path: 'src/retry.ts', newLines: { start: 22, end: 22 }, notes: [] }]),
        group('Rest', [{ path: 'src/retry.ts', notes: [] }]),
      ]
    );
    expect(layout(chapters)).toEqual([
      ['Middle', [['src/retry.ts', [1], [1]]]],
      ['Rest', [['src/retry.ts', [0, 2, 3], [0]]]],
    ]);
  });

  it('matches a deletion-only hunk by its old range or by the start of its empty new span', () => {
    const byOld = partitionGuideChapters(
      [retry],
      [group('Removal', [{ path: 'src/retry.ts', oldLines: { start: 61, end: 70 }, notes: [] }])]
    );
    expect(layout(byOld)[0]).toEqual(['Removal', [['src/retry.ts', [3], [1]]]]);

    const byNewStart = partitionGuideChapters(
      [retry],
      [group('Removal', [{ path: 'src/retry.ts', newLines: { start: 60, end: 60 }, notes: [] }])]
    );
    expect(layout(byNewStart)[0]).toEqual(['Removal', [['src/retry.ts', [3], [1]]]]);

    const pastIt = partitionGuideChapters(
      [retry],
      [group('Removal', [{ path: 'src/retry.ts', newLines: { start: 61, end: 70 }, notes: [] }])]
    );
    // Nothing claimed: the chapter is dropped and the file stays whole in Everything else.
    expect(layout(pastIt)).toEqual([['Everything else', [['src/retry.ts', [0, 1, 2, 3], []]]]]);
  });

  it('claims a hunk when either side of a two-sided slice intersects it', () => {
    const chapters = partitionGuideChapters(
      [retry],
      [
        group('Both', [
          {
            path: 'src/retry.ts',
            newLines: { start: 1, end: 1 },
            oldLines: { start: 41, end: 41 },
            notes: [],
          },
        ]),
      ]
    );
    expect(layout(chapters)[0]).toEqual(['Both', [['src/retry.ts', [0, 2], [1]]]]);
  });

  it('matches a renamed file by its new path', () => {
    const renamed = testDiffFile('src/new.ts', { oldPath: 'src/old.ts', hunks: [top] });
    const chapters = partitionGuideChapters(
      [renamed],
      [group('Move', [{ path: 'src/new.ts', description: 'moved', notes: [] }])]
    );
    expect(chapters).toHaveLength(1);
    expect(chapters[0].slices[0]).toMatchObject({ file: renamed, hunkIndexes: [0] });
    expect(chapters[0].slices[0].description).toBe('moved');
  });

  it('shows a file without hunks whole, under the first slice that names it', () => {
    const logo = testDiffFile('logo.png', { isBinary: true });
    const blank = testDiffFile('empty.txt', { changeType: 'added' });
    const chapters = partitionGuideChapters(
      [logo, blank, readme],
      [
        group('Assets', [{ path: 'logo.png', newLines: { start: 1, end: 2 }, notes: [] }]),
        group('Again', [{ path: 'logo.png', notes: [] }]),
        group('Everything else', [{ path: 'empty.txt', notes: [] }], true),
      ]
    );
    expect(layout(chapters)).toEqual([
      ['Assets', [['logo.png', [], []]]],
      [
        'Everything else',
        [
          ['empty.txt', [], []],
          ['README.md', [0], []],
        ],
      ],
    ]);
  });

  it('shows a file whose hunks are not loaded yet under every slice that names it', () => {
    const lazy = testDiffFile('src/large.ts', { contentLoaded: false });
    const chapters = partitionGuideChapters(
      [lazy],
      [
        group('First', [{ path: 'src/large.ts', newLines: { start: 1, end: 9 }, notes: [] }]),
        group('Second', [{ path: 'src/large.ts', newLines: { start: 90, end: 99 }, notes: [] }]),
      ]
    );
    expect(layout(chapters)).toEqual([
      ['First', [['src/large.ts', [], [1]]]],
      ['Second', [['src/large.ts', [], [0]]]],
    ]);
  });

  it('sweeps unmentioned files and unclaimed hunks into the payload implicit group, in diff order', () => {
    const chapters = partitionGuideChapters(
      [readme, retry],
      [
        group('Wrapper', [{ path: 'src/retry.ts', newLines: { start: 1, end: 5 }, notes: [] }]),
        group('Everything else', [{ path: 'README.md', notes: [] }], true),
      ]
    );
    expect(layout(chapters)).toEqual([
      ['Wrapper', [['src/retry.ts', [0], [1]]]],
      [
        'Everything else',
        [
          ['README.md', [0], []],
          ['src/retry.ts', [1, 2, 3], [0]],
        ],
      ],
    ]);
    expect(chapters[1]).toMatchObject({ implicit: true, groupIndex: 1, rationale: undefined });
    expect(chapters[1].slices.every(slice => slice.description === undefined)).toBe(true);
  });

  it('synthesizes Everything else for unclaimed hunks when the payload has no implicit group', () => {
    const chapters = partitionGuideChapters(
      [retry],
      [group('Wrapper', [{ path: 'src/retry.ts', newLines: { start: 1, end: 5 }, notes: [] }])]
    );
    expect(
      chapters.map(({ name, implicit, groupIndex }) => ({ name, implicit, groupIndex }))
    ).toEqual([
      { name: 'Wrapper', implicit: false, groupIndex: 0 },
      { name: 'Everything else', implicit: true, groupIndex: undefined },
    ]);
  });

  it('drops slices that claim nothing and chapters left empty, numbering alsoIn by surviving chapters', () => {
    const chapters = partitionGuideChapters(
      [retry],
      [
        group('Stale', [{ path: 'src/retry.ts', newLines: { start: 900, end: 999 }, notes: [] }]),
        group('Top', [{ path: 'src/retry.ts', newLines: { start: 1, end: 5 }, notes: [] }]),
        group('Duplicate', [{ path: 'src/retry.ts', newLines: { start: 1, end: 5 }, notes: [] }]),
        group('Rest', [{ path: 'src/retry.ts', notes: [] }]),
      ]
    );
    expect(layout(chapters)).toEqual([
      ['Top', [['src/retry.ts', [0], [1]]]],
      ['Rest', [['src/retry.ts', [1, 2, 3], [0]]]],
    ]);
    expect(chapters.map(chapter => chapter.groupIndex)).toEqual([1, 3]);
  });

  it('keeps several slices of one file in a chapter in guide order', () => {
    const chapters = partitionGuideChapters(
      [retry, readme],
      [
        group('Flow', [
          { path: 'src/retry.ts', newLines: { start: 42, end: 43 }, description: 'b', notes: [] },
          { path: 'README.md', description: 'docs', notes: [] },
          { path: 'src/retry.ts', newLines: { start: 1, end: 5 }, description: 't', notes: [] },
        ]),
      ]
    );
    expect(layout(chapters)[0]).toEqual([
      'Flow',
      [
        ['src/retry.ts', [2], [1]],
        ['README.md', [0], []],
        ['src/retry.ts', [0], [1]],
      ],
    ]);
    expect(chapters[0].slices.map(slice => slice.description)).toEqual(['b', 'docs', 't']);
  });

  it('partitions duplicate diff entries of one path independently', () => {
    const copy = { ...retry };
    const chapters = partitionGuideChapters(
      [retry, copy],
      [group('Top', [{ path: 'src/retry.ts', newLines: { start: 1, end: 5 }, notes: [] }])]
    );
    expect(chapters[0].slices.map(slice => [slice.file, slice.hunkIndexes])).toEqual([
      [retry, [0]],
      [copy, [0]],
    ]);
    expect(chapters[1].slices.map(slice => [slice.file, slice.hunkIndexes])).toEqual([
      [retry, [1, 2, 3]],
      [copy, [1, 2, 3]],
    ]);
  });
});

describe('guide notes in chapters', () => {
  const chapters = partitionGuideChapters(
    [retry],
    [
      group('Wrapper', [
        {
          path: 'src/retry.ts',
          newLines: { start: 1, end: 5 },
          notes: [
            { line: 3, side: 'new', text: 'adds c', check: 'Is c needed?' },
            // Line 43 is real, but the bottom hunk belongs to another chapter.
            { line: 43, side: 'new', text: 'stale anchor', check: 'Still true?' },
            { line: 3, side: 'new', text: 'second note on the same line', check: 'Again?' },
          ],
        },
      ]),
      group('Cleanup', [
        {
          path: 'src/retry.ts',
          oldLines: { start: 40, end: 42 },
          notes: [{ line: 41, side: 'old', text: 'drops k' }],
        },
      ]),
    ]
  );

  it('anchors a note to the matching line of a hunk its slice owns', () => {
    expect(chapters[0].slices[0].notes[0]).toMatchObject({
      text: 'adds c',
      anchor: { hunkIndex: 0, lineIndex: 2 },
      fallbackToTop: false,
    });
    expect(chapters[1].slices[0].notes[0]).toMatchObject({
      text: 'drops k',
      anchor: { hunkIndex: 2, lineIndex: 1 },
      fallbackToTop: false,
    });
  });

  it('keeps a note whose line the slice does not show, at the top of the slice', () => {
    expect(chapters[0].slices[0].notes[1]).toMatchObject({
      text: 'stale anchor',
      anchor: null,
      fallbackToTop: true,
    });
  });

  it('gives every note a deterministic, unique check ID', () => {
    expect(chapters[0].slices[0].notes.map(note => note.id)).toEqual([
      '0:src/retry.ts:new:3',
      '0:src/retry.ts:new:43',
      '0:src/retry.ts:new:3#1',
    ]);
    expect(chapters[1].slices[0].notes.map(note => note.id)).toEqual(['1:src/retry.ts:old:41']);
    // Recomputing gives the same IDs, so check state survives a re-render.
    expect(
      partitionGuideChapters(
        [retry],
        [
          group('Wrapper', [
            {
              path: 'src/retry.ts',
              newLines: { start: 1, end: 5 },
              notes: [{ line: 3, side: 'new', text: 'x' }],
            },
          ]),
        ]
      )[0].slices[0].notes[0].id
    ).toBe('0:src/retry.ts:new:3');
  });
});

describe('partition coverage', () => {
  // Deterministic pseudo-random cases: overlapping, two-sided, stale and
  // whole-file slices over several files. Every hunk must land in exactly
  // one chapter, and alsoIn must name exactly the other chapters of a file.
  function random(seed: number) {
    let state = seed;
    return (limit: number) => {
      state = (state * 1103515245 + 12345) % 2147483648;
      return state % limit;
    };
  }

  function makeFile(path: string, hunkCount: number, next: (limit: number) => number): DiffFile {
    const hunks: DiffHunk[] = Array.from({ length: hunkCount }, (_, index) => ({
      header: '',
      oldStart: 1 + index * 20,
      oldLines: next(6),
      newStart: 1 + index * 20 + next(3),
      newLines: next(6),
      lines: [],
    }));
    return testDiffFile(path, { hunks });
  }

  function range(next: (limit: number) => number) {
    const start = 1 + next(120);
    return { start, end: start + next(30) };
  }

  it('assigns every hunk of the diff to exactly one chapter', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const next = random(seed);
      const files = ['a.ts', 'b.ts', 'c.ts', 'd.ts'].map(path => makeFile(path, next(6), next));
      const groups: ResolvedGuideGroup[] = Array.from({ length: 1 + next(4) }, (_, index) =>
        group(
          `G${index}`,
          Array.from({ length: 1 + next(3) }, () => {
            const kind = next(4);
            return {
              path: files[next(3)].newPath,
              newLines: kind === 0 || kind === 2 ? range(next) : undefined,
              oldLines: kind === 1 || kind === 2 ? range(next) : undefined,
              notes: [],
            };
          })
        )
      );
      // d.ts is never named, as core leaves it for the implicit group.
      groups.push(group('Everything else', [{ path: 'd.ts', notes: [] }], true));

      const chapters = partitionGuideChapters(files, groups);
      const owners = new Map<string, number>();
      const chaptersByFile = new Map<DiffFile, Set<number>>();
      chapters.forEach((chapter, chapterIndex) => {
        expect(chapter.slices.length).toBeGreaterThan(0);
        for (const slice of chapter.slices) {
          const seen = chaptersByFile.get(slice.file) ?? new Set();
          chaptersByFile.set(slice.file, seen.add(chapterIndex));
          for (const hunkIndex of slice.hunkIndexes) {
            const key = `${slice.file.newPath}#${hunkIndex}`;
            expect(owners.has(key), `seed ${seed}: ${key} shown twice`).toBe(false);
            owners.set(key, chapterIndex);
          }
        }
      });
      const expected = files.flatMap(file => file.hunks.map((_, i) => `${file.newPath}#${i}`));
      expect([...owners.keys()].sort(), `seed ${seed}`).toEqual(expected.sort());
      // A file without hunks is shown once, whole.
      for (const file of files.filter(candidate => candidate.hunks.length === 0)) {
        const slices = chapters.flatMap(chapter => chapter.slices.filter(s => s.file === file));
        expect(
          slices.map(slice => slice.hunkIndexes),
          `seed ${seed}`
        ).toEqual([[]]);
      }
      chapters.forEach((chapter, chapterIndex) => {
        for (const slice of chapter.slices) {
          const others = [...chaptersByFile.get(slice.file)!].filter(i => i !== chapterIndex);
          expect(slice.alsoIn, `seed ${seed}`).toEqual(others.sort((a, b) => a - b));
        }
      });
    }
  });
});

describe('projectGuideChapters', () => {
  // Two hunks of one file as loaded: a change at new line 3 and one at new line 22.
  const loadedTop = testHunkRows('@@ -1,4 +1,5 @@', [' a', ' b', '+c', ' d', ' e']);
  const loadedMiddle = testHunkRows('@@ -20,3 +21,4 @@', [' f', '+g', ' h', ' i']);
  const loaded = [testDiffFile('src/retry.ts', { hunks: [loadedTop, loadedMiddle] })];
  const groups = [
    group('Wrapper', [
      {
        path: 'src/retry.ts',
        newLines: { start: 1, end: 18 },
        notes: [
          { line: 3, side: 'new', text: 'adds c' },
          { line: 22, side: 'new', text: 'belongs to Callers' },
        ],
      },
    ]),
    group('Callers', [{ path: 'src/retry.ts', notes: [] }]),
  ];
  const chapters = partitionGuideChapters(loaded, groups);
  const between = Array.from({ length: 15 }, (_, index) => ` line ${index + 5}`);

  /** The changed lines each chapter shows, by chapter name. */
  function shownChanges(projected: GuideChapter[]) {
    return projected.map(chapter => [
      chapter.name,
      chapter.slices.flatMap(slice =>
        slice.parts.flatMap(({ hunkIndex, start, end }) =>
          slice.file.hunks[hunkIndex].lines
            .slice(start, end)
            .filter(line => line.type !== 'context')
            .map(line => line.content)
        )
      ),
    ]);
  }

  it('returns the partition unchanged while no hunk changed since loading', () => {
    expect(projectGuideChapters(chapters, loaded, loaded)).toBe(chapters);
    expect(shownChanges(chapters)).toEqual([
      ['Wrapper', ['c']],
      ['Callers', ['g']],
    ]);
  });

  it('keeps each hunk in its chapter when context expansion widens its span', () => {
    const expanded = [
      {
        ...loaded[0],
        hunks: [
          testHunkRows('@@ -1,9 +1,10 @@', [' a', ' b', '+c', ' d', ' e', ...between.slice(0, 5)]),
          testHunkRows('@@ -15,10 +16,11 @@', [
            ...between.slice(10),
            ' f',
            '+g',
            ' h',
            ' i',
            ' j',
            ' k',
          ]),
        ],
      },
    ];
    // Partitioning the expanded hunks would move the middle hunk into Wrapper's range.
    expect(layout(partitionGuideChapters(expanded, groups))).toEqual([
      ['Wrapper', [['src/retry.ts', [0, 1], []]]],
    ]);

    const projected = projectGuideChapters(chapters, loaded, expanded);
    expect(layout(projected)).toEqual(layout(chapters));
    expect(shownChanges(projected)).toEqual(shownChanges(chapters));
    expect(projected.flatMap(chapter => chapter.slices.map(slice => slice.file))).toEqual([
      expanded[0],
      expanded[0],
    ]);
    expect(projected[1].slices[0].parts).toEqual([{ hunkIndex: 1, start: 0, end: 11 }]);
  });

  it('cuts a hunk that expansion merged across chapters halfway between their changes', () => {
    const merged = testHunkRows('@@ -1,22 +1,24 @@', [
      ' a',
      ' b',
      '+c',
      ' d',
      ' e',
      ...between,
      ' f',
      '+g',
      ' h',
      ' i',
    ]);
    const expanded = [{ ...loaded[0], hunks: [merged] }];
    const projected = projectGuideChapters(chapters, loaded, expanded);

    expect(shownChanges(projected)).toEqual(shownChanges(chapters));
    // Eighteen unchanged lines separate the two changes; each chapter gets nine.
    expect(projected.map(chapter => chapter.slices[0].parts)).toEqual([
      [{ hunkIndex: 0, start: 0, end: 12 }],
      [{ hunkIndex: 0, start: 12, end: 24 }],
    ]);
    expect(layout(projected)).toEqual([
      ['Wrapper', [['src/retry.ts', [0], [1]]]],
      ['Callers', [['src/retry.ts', [0], [0]]]],
    ]);
    // Notes anchor in the current hunks, and only within the chapter's part.
    expect(projected[0].slices[0].notes).toMatchObject([
      { id: '0:src/retry.ts:new:3', anchor: { hunkIndex: 0, lineIndex: 2 }, fallbackToTop: false },
      { id: '0:src/retry.ts:new:22', anchor: null, fallbackToTop: true },
    ]);
  });

  it('keeps a file whose hunks are not loaded yet whole in every slice', () => {
    const lazy = [testDiffFile('src/retry.ts', { contentLoaded: false })];
    const lazyChapters = partitionGuideChapters(lazy, groups);
    const projected = projectGuideChapters(lazyChapters, lazy, [{ ...lazy[0] }]);
    expect(projected.map(chapter => chapter.slices[0].parts)).toEqual([[], []]);
  });
});
