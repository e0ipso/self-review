import { expect, it } from 'vitest';
import { testDiffFile } from '../test-helpers';
import { keyDiffEntries } from './diff-entry-keys';

it('keys every appearance of a file split across chapters uniquely, keeping the first key', () => {
  const split = testDiffFile('split.ts');
  const other = testDiffFile('other.ts');
  const [flat] = keyDiffEntries([split, other], [{ entries: [{ file: split }, { file: other }] }]);
  const guided = keyDiffEntries(
    [split, other],
    [
      { entries: [{ file: split }] },
      { entries: [{ file: other }, { file: split }] },
      { entries: [{ file: split }] },
    ]
  );
  const keys = guided.flatMap(section => section.entries.map(entry => entry.key));
  expect(new Set(keys).size).toBe(4);
  // Unsplit files and first appearances keep their flat-mode identity.
  expect(keys[0]).toBe(flat.entries[0].key);
  expect(keys[1]).toBe(flat.entries[1].key);
});
