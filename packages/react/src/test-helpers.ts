/**
 * jsdom does not implement the browser APIs the providers touch during their
 * passive effects. Tests that render a provider tree install these stubs so the
 * render call fails on the behaviour under test, not on a missing global.
 *
 * Not part of the package entry point — `tsup` only bundles `src/index.ts`.
 */
import type { DiffFile, DiffHunk, DiffLine } from '@self-review/types';

export function testDiffFile(path: string, overrides: Partial<DiffFile> = {}): DiffFile {
  return {
    oldPath: path,
    newPath: path,
    changeType: 'modified',
    isBinary: false,
    hunks: [],
    ...overrides,
  };
}

export function testHunk(header: string, lines: DiffLine[]): DiffHunk {
  const range = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(header);
  if (!range) throw new Error(`Invalid fixture hunk: ${header}`);
  return {
    header,
    oldStart: Number(range[1]),
    oldLines: Number(range[2] ?? 1),
    newStart: Number(range[3]),
    newLines: Number(range[4] ?? 1),
    lines,
  };
}

/** Use ordinary unified-diff rows when a fixture's line numbers are contiguous. */
export function testHunkRows(header: string, rows: string[]): DiffHunk {
  const hunk = testHunk(header, []);
  let oldNumber = hunk.oldStart;
  let newNumber = hunk.newStart;
  for (const row of rows) {
    const marker = row[0];
    if (marker !== ' ' && marker !== '+' && marker !== '-') {
      throw new Error(`Missing diff marker in ${header}`);
    }
    hunk.lines.push({
      type: marker === ' ' ? 'context' : marker === '+' ? 'addition' : 'deletion',
      oldLineNumber: marker === '+' ? null : oldNumber++,
      newLineNumber: marker === '-' ? null : newNumber++,
      content: row.slice(1),
    });
  }
  return hunk;
}

class MockIntersectionObserver implements IntersectionObserver {
  readonly root: Element | null = null;
  readonly rootMargin = '';
  readonly thresholds: ReadonlyArray<number> = [];
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

export function installBrowserApiStubs(): void {
  if (typeof ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class implements ResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
  }
  (globalThis as { IntersectionObserver: typeof IntersectionObserver }).IntersectionObserver =
    MockIntersectionObserver as unknown as typeof IntersectionObserver;

  if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
    window.matchMedia = (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    });
  }
}
