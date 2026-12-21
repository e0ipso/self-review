import React, {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useLocalization } from '../../localization/LocalizationContext';
import { useGuide } from '../../context/GuideContext';
import { usePortalContainer } from '../../context/ConfigContext';
import { useDiffNavigationCommands, type EntryShown } from '../../context/DiffNavigationContext';
import { useActiveChapter } from '../../hooks/useActiveChapter';
import { reviewElement } from '../../utils/review-root';
import { diffFilePath } from '../../utils/diff-path';
import type { keyDiffEntries } from '../../utils/diff-entry-keys';
import type { GuideChapter, GuideChapterNote } from '../../../../core/src/guide-chapters';
import { guideChapterKey } from '../../utils/guide-chapter-key';
import {
  fullFileParts,
  type GuideSplitEntry,
  type GuideSplitLink,
} from '../../utils/guide-split-file';
import { useChapterText } from '../../hooks/useChapterText';
import { Button } from '../ui/button';
import { GuideNotesContext, NO_GUIDE_NOTES } from './guide-notes-context';

type KeyedSection = ReturnType<typeof keyDiffEntries>[number];
export type GuideStageEntry = KeyedSection['entries'][number];

export interface GuideChapterStageProps {
  chapters: GuideChapter[];
  /** Keyed display sections of every chapter (`buildGuideDisplaySections`). */
  sections: KeyedSection[];
  renderEntry: (entry: GuideStageEntry, split?: GuideSplitEntry) => ReactNode;
}

/** The chapter and entry key that show an entry; the first match when no key is given. */
function findEntry(sections: KeyedSection[], path: string, entryKey?: string) {
  for (const { header, entries } of sections) {
    for (const entry of entries) {
      if (header && diffFilePath(entry.file) === path && (entryKey ?? entry.key) === entry.key) {
        return { chapterIndex: header.chapterIndex, key: entry.key };
      }
    }
  }
  return null;
}

/** Entry key of a file's section in a chapter, when the chapter shows it. */
function entryKeyIn(sections: KeyedSection[], chapterIndex: number, file: GuideStageEntry['file']) {
  const section = sections.find(candidate => candidate.header?.chapterIndex === chapterIndex);
  return section?.entries.find(entry => entry.file === file)?.key;
}

/**
 * The split-file state of each entry of the chapter on stage, by entry key.
 * Only entries whose file other chapters also show have one.
 */
function useSplitEntries(
  chapters: GuideChapter[],
  sections: KeyedSection[],
  active: number,
  goTo: (chapterIndex: number) => void
) {
  const { t } = useLocalization();
  const { isPeekExpanded, togglePeek } = useGuide();
  const navigation = useDiffNavigationCommands();
  const jump = useCallback(
    (path: string, link: GuideSplitLink) => {
      if (link.entryKey) navigation.scrollToFile(path, link.entryKey);
      else goTo(link.chapterIndex);
    },
    [navigation, goTo]
  );
  return useMemo(() => {
    const nameOf = (chapter: GuideChapter) =>
      chapter.implicit ? t('Everything else') : chapter.name;
    const chapterKey = guideChapterKey(chapters[active]);
    const splits = new Map<string, GuideSplitEntry>();
    const shown = new Set<string>();
    const section = sections.find(candidate => candidate.header?.chapterIndex === active);
    for (const { key, file, slice } of section?.entries ?? []) {
      if (!slice || slice.alsoIn.length === 0) continue;
      const path = diffFilePath(file);
      const fullFileAbove = shown.has(path);
      shown.add(path);
      splits.set(key, {
        chapterIndex: active,
        name: nameOf(chapters[active]),
        links: slice.alsoIn.map(chapterIndex => ({
          chapterIndex,
          name: nameOf(chapters[chapterIndex]),
          entryKey: entryKeyIn(sections, chapterIndex, file),
        })),
        // Without parts of its own (no hunks yet), the file is shown whole already.
        fullParts: slice.parts.length > 0 ? fullFileParts(chapters, active, slice) : [],
        peeked: isPeekExpanded(chapterKey, path),
        fullFileAbove,
        onTogglePeek: () => togglePeek(chapterKey, path),
        onJump: link => jump(path, link),
      });
    }
    return splits;
  }, [chapters, sections, active, t, isPeekExpanded, togglePeek, jump]);
}

/**
 * The notes each entry shows, by entry key. A peeked file shows its full lines
 * in its first entry of the chapter, so that entry also shows the notes of the
 * chapter's other slices of the file, and those entries show none.
 */
function entryNotes(
  entries: GuideStageEntry[],
  splits: Map<string, GuideSplitEntry>
): Map<string, readonly GuideChapterNote[]> {
  const notes = new Map<string, readonly GuideChapterNote[]>();
  const fullFileNotes = new Map<string, GuideChapterNote[]>();
  for (const { key, file, slice } of entries) {
    const own = slice?.notes ?? NO_GUIDE_NOTES;
    const split = splits.get(key);
    if (!split?.peeked) {
      notes.set(key, own);
      continue;
    }
    const path = diffFilePath(file);
    const shared = fullFileNotes.get(path);
    if (shared) {
      shared.push(...own);
      notes.set(key, NO_GUIDE_NOTES);
    } else {
      const first = [...own];
      fullFileNotes.set(path, first);
      notes.set(key, first);
    }
  }
  return notes;
}

/**
 * Guided mode: one chapter at a time, under a compact header and above a link
 * to the next chapter. A change of chapter starts at the top of the diff with
 * focus on the chapter heading, unless focus is on a guide dock control. A jump to an entry of another chapter, from
 * the sidebar or elsewhere, brings that chapter on stage at the entry and
 * leaves focus where it was.
 *
 * The stage follows the chapter's identity, not its position: when chapters
 * before it appear or disappear (Show New Files), it keeps its chapter.
 */
export default function GuideChapterStage({
  chapters,
  sections,
  renderEntry,
}: GuideChapterStageProps) {
  const { activeChapterKey, setActiveChapterKey } = useGuide();
  const { active, goTo } = useActiveChapter(chapters);
  const navigation = useDiffNavigationCommands();
  const portalContainer = usePortalContainer();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const shownKey = guideChapterKey(chapters[active]);

  // The first chapter keeps the stage when a chapter appears before it later.
  useEffect(() => {
    if (activeChapterKey === null) setActiveChapterKey(shownKey);
  }, [activeChapterKey, shownKey, setActiveChapterKey]);

  const latest = useRef({ sections, active, goTo });
  useLayoutEffect(() => {
    latest.current = { sections, active, goTo };
  });
  const reveal = useRef<{ path: string; key: string; onShown?: EntryShown } | null>(null);
  useEffect(
    () =>
      navigation.installEntryRevealer({
        holds: (path, entryKey) => findEntry(latest.current.sections, path, entryKey) !== null,
        reveal: (path, entryKey, onShown) => {
          const target = findEntry(latest.current.sections, path, entryKey);
          if (!target || target.chapterIndex === latest.current.active) return;
          reveal.current = { path, key: target.key, onShown };
          latest.current.goTo(target.chapterIndex);
        },
      }),
    [navigation]
  );

  // Only a request for another chapter moves the reader. A chapter list that
  // changes under the stage never does, nor does keeping the first chapter.
  const shown = useRef({ requested: activeChapterKey, chapter: shownKey });
  useEffect(() => {
    const previous = shown.current;
    shown.current = { requested: activeChapterKey, chapter: shownKey };
    if (previous.requested === activeChapterKey || previous.chapter === shownKey) return;
    const target = reveal.current;
    reveal.current = null;
    if (target) {
      const element = navigation.getFileElement(target.path, target.key);
      element?.scrollIntoView({ block: 'start' });
      if (element) target.onShown?.(element);
      return;
    }
    const scroller = reviewElement<HTMLElement>(portalContainer, '[data-scroll-container="diff"]');
    if (scroller) scroller.scrollTop = 0;
    // A dock control keeps focus, so it can be pressed again.
    if (document.activeElement?.closest('[data-guide-dock]')) return;
    headingRef.current?.focus({ preventScroll: true });
  }, [activeChapterKey, shownKey, navigation, portalContainer]);

  const splits = useSplitEntries(chapters, sections, active, goTo);
  const section = sections.find(candidate => candidate.header?.chapterIndex === active);
  const entries = section?.entries;
  const notes = useMemo(() => entryNotes(entries ?? [], splits), [entries, splits]);
  return (
    <section aria-labelledby={headingId} data-testid='guide-chapter-stage'>
      <ChapterHeader
        chapter={chapters[active]}
        index={active}
        total={chapters.length}
        headingId={headingId}
        headingRef={headingRef}
      />
      {entries?.map(entry => (
        <GuideNotesContext.Provider key={entry.key} value={notes.get(entry.key) ?? NO_GUIDE_NOTES}>
          {renderEntry(entry, splits.get(entry.key))}
        </GuideNotesContext.Provider>
      ))}
      <ChapterFooter chapters={chapters} index={active} onNext={() => goTo(active + 1)} />
    </section>
  );
}

function ChapterHeader({
  chapter,
  index,
  total,
  headingId,
  headingRef,
}: {
  chapter: GuideChapter;
  index: number;
  total: number;
  headingId: string;
  headingRef: React.Ref<HTMLHeadingElement>;
}) {
  const { t } = useLocalization();
  const { name, rationale } = useChapterText(chapter);
  // Same inline inset as the sticky file header's path, so the two align.
  return (
    <header className='px-3 pt-4 pb-3.5' data-testid='guide-chapter-header'>
      <div className='flex items-baseline justify-between gap-3'>
        <h2
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className='focus-ring min-w-0 break-words rounded-sm text-title-2 text-label'
        >
          {name}
        </h2>
        <span className='shrink-0 text-callout tabular-nums text-label-secondary'>
          {t('{count} of {total}', { count: index + 1, total })}
        </span>
      </div>
      {rationale && <p className='mt-1 max-w-[66ch] text-body text-label-secondary'>{rationale}</p>}
    </header>
  );
}

function ChapterFooter({
  chapters,
  index,
  onNext,
}: {
  chapters: GuideChapter[];
  index: number;
  onNext: () => void;
}) {
  const { t } = useLocalization();
  const { setJourneyTab } = useGuide();
  const next = chapters[index + 1];
  const nextName = useChapterText(next ?? chapters[index]).name;
  return (
    <footer
      className='mx-3 mt-3 flex items-center justify-between gap-3 border-t border-separator pt-4 pb-8 text-callout text-label-secondary'
      data-testid='guide-chapter-footer'
    >
      <span className='tabular-nums'>
        {t('Chapter {index} of {total}', { index: index + 1, total: chapters.length })}
      </span>
      {next ? (
        <Button
          type='button'
          variant='link'
          size='sm'
          className='h-auto min-w-0 whitespace-normal px-0 text-end'
          aria-label={t('Next chapter: {name}', { name: nextName })}
          onClick={onNext}
        >
          {nextName}
          <ArrowRight aria-hidden='true' className='rtl:-scale-x-100' />
        </Button>
      ) : (
        <Button
          type='button'
          variant='link'
          size='sm'
          className='h-auto px-0'
          onClick={() => setJourneyTab('journey')}
        >
          {t('Back to Journey')}
          <BookOpen aria-hidden='true' />
        </Button>
      )}
    </footer>
  );
}
