import type { DiffFile } from '@self-review/types';
import { keyDiffEntries } from './diff-entry-keys';
import { diffFilePath } from './diff-path';
import type { GuideChapter } from '../../../core/src/guide-chapters';
import {
  buildGuideDisplaySections,
  type GuideDisplayEntry,
  type GuideDisplayHeader,
} from './guide-display';

/** One visible stop of the walkthrough. */
export interface GuideStop {
  /** Stable across filtering: derived from the chapter's payload group index. */
  id: string;
  /** Zero-based position among the visible stops; drives every displayed number. */
  position: number;
  /** Payload index that selects the stop's color, so colors never shift. */
  accentIndex: number;
  header: GuideDisplayHeader;
  entries: (GuideDisplayEntry & { key: string })[];
}

/** Identity of a group header, stable across filtering. */
function guideStopId(header: GuideDisplayHeader): string {
  return header.groupIndex === undefined ? 'implicit' : `group-${header.groupIndex}`;
}

/** Stops from keyed display sections; headerless (Flat mode) sections yield none. */
function toGuideStops(sections: ReturnType<typeof keyDiffEntries>): GuideStop[] {
  return sections
    .flatMap(({ header, entries }) => (header ? [{ header, entries }] : []))
    .map(({ header, entries }, position) => ({
      id: guideStopId(header),
      position,
      accentIndex: header.groupIndex ?? position,
      header,
      entries,
    }));
}

/**
 * The stops a reviewer can reach: chapters projected onto the diff files on
 * screen. Chapters without a visible file are left out, so every "2 of 3"
 * counts the same stops on every surface. A file split across chapters is an
 * entry of each.
 */
export function buildGuideStops(files: DiffFile[], chapters: GuideChapter[]): GuideStop[] {
  return toGuideStops(keyDiffEntries(files, buildGuideDisplaySections(files, chapters, 'guided')));
}

/** Distinct files across the stops: a file split over several chapters counts once. */
export function countGuideFiles(stops: GuideStop[]): number {
  return new Set(stops.flatMap(stop => stop.entries.map(({ file }) => diffFilePath(file)))).size;
}

/** Viewed entries in a stop. `viewed` holds the paths the file tree shows as viewed. */
export function countViewed(stop: GuideStop, viewed: ReadonlySet<string>): number {
  return stop.entries.filter(({ file }) => viewed.has(diffFilePath(file))).length;
}

/** Where the review continues: the first unviewed entry in guide order. */
export type GuideResume =
  | { kind: 'start'; stop: GuideStop }
  | { kind: 'continue'; stop: GuideStop; entry: GuideStop['entries'][number]; opensStop: boolean }
  | { kind: 'done' };

export function findGuideResume(
  stops: GuideStop[],
  viewed: ReadonlySet<string>
): GuideResume | null {
  if (stops.length === 0) return null;
  if (stops.every(stop => countViewed(stop, viewed) === 0)) {
    return { kind: 'start', stop: stops[0] };
  }
  for (const stop of stops) {
    const index = stop.entries.findIndex(({ file }) => !viewed.has(diffFilePath(file)));
    if (index >= 0) {
      return { kind: 'continue', stop, entry: stop.entries[index], opensStop: index === 0 };
    }
  }
  return { kind: 'done' };
}
