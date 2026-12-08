import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { reviewStatus } from './table';

describe('reviewStatus', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'stack-table-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('requires a desktop save event even when a critique supplied a review file', () => {
    const output = path.join(dir, '01-a.review.xml');
    const log = path.join(dir, '01-a.review.log');
    writeFileSync(output, '<review/>\n');
    expect(reviewStatus(dir, '01-a')).toBe('not started');
    writeFileSync(log, '[main] Loaded review from 01-a.review.xml\n');
    expect(reviewStatus(dir, '01-a')).toBe('no save or review URL, see log');
    writeFileSync(log, `[main] Review written to ${output}\n`);
    expect(reviewStatus(dir, '01-a')).toBe('completed (`01-a.review.xml`)');
    writeFileSync(log, `[main] Review written to ${path.join(dir, 'custom.xml')}\n`);
    expect(reviewStatus(dir, '01-a')).toBe('saved to another file, see log');
  });

  it('gives the URL again when a server restarted after completing', () => {
    writeFileSync(
      path.join(dir, '01-a.review.log'),
      [
        '[serve] Review ready at http://127.0.0.1:1/',
        '[serve] Review complete; stopping.',
        '[serve] Review ready at http://127.0.0.1:2/',
        '',
      ].join('\n')
    );
    expect(reviewStatus(dir, '01-a')).toBe('http://127.0.0.1:2/');
  });
});
