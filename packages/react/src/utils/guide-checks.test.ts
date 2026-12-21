import { expect, it } from 'vitest';
import type { GuideLoadPayload } from '@self-review/types';
import { testDiffFile, testHunkRows } from '../test-helpers';
import { partitionGuideChapters } from '../../../core/src/guide-chapters';
import { collectGuideChecks, countCheckedGuideChecks } from './guide-checks';

const retry = testDiffFile('src/retry.ts', {
  hunks: [testHunkRows('@@ -5,4 +5,5 @@', [' a', ' b', '+c', ' d', ' e'])],
});
const client = testDiffFile('src/client.ts', {
  hunks: [testHunkRows('@@ -1,1 +1,2 @@', [' client', '+call'])],
});
const groups: GuideLoadPayload['groups'] = [
  {
    name: 'Retry',
    implicit: false,
    slices: [
      {
        path: 'src/retry.ts',
        notes: [
          { line: 7, side: 'new', text: 'Adds c.', check: 'Check c' },
          { line: 6, side: 'new', text: 'Context only.' },
        ],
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
];

it('lists the notes with a check in chapter order, with their chapter and file', () => {
  const chapters = partitionGuideChapters([retry, client], groups);
  const checks = collectGuideChecks(chapters);
  expect(
    checks.map(({ note, chapterIndex, file }) => [note.check, chapterIndex, file.newPath])
  ).toEqual([
    ['Check c', 0, 'src/retry.ts'],
    ['Check the call', 1, 'src/client.ts'],
  ]);
  expect(checks.map(check => check.note.id)).toEqual([
    '0:src/retry.ts:new:7',
    '1:src/client.ts:new:2',
  ]);
});

it('counts only the ticked checks the guide still has', () => {
  const checks = collectGuideChecks(partitionGuideChapters([retry, client], groups));
  expect(countCheckedGuideChecks(checks, new Set())).toBe(0);
  expect(countCheckedGuideChecks(checks, new Set(['1:src/client.ts:new:2', 'stale:id']))).toBe(1);
});

it('has no checks without chapters', () => {
  expect(collectGuideChecks([])).toEqual([]);
});
