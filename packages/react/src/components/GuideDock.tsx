import React, { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { useGuide, type JourneyTab } from '../context/GuideContext';
import { usePortalContainer } from '../context/ConfigContext';
import {
  useDiffNavigationCommands,
  type DiffNavigationCommands,
} from '../context/DiffNavigationContext';
import { useChapterChecks } from '../hooks/useGuideChecks';
import { useChapterText } from '../hooks/useChapterText';
import { isTextInputFocused } from '../hooks/useKeyboardNavigation';
import { reviewElements } from '../utils/review-root';
import { diffFilePath } from '../utils/diff-path';
import type { keyDiffEntries } from '../utils/diff-entry-keys';
import type { GuideChapter } from '../utils/guide-chapters';
import type { GuideCheck } from '../utils/guide-checks';
import {
  chapterStepForKey,
  dockStepWindow,
  lensSpringFrames,
  ownsArrowKeys,
  type LensSpan,
} from '../utils/guide-dock';
import { cn } from '../lib/utils';
import { LiquidGlass } from './ui/liquid-glass';
import { GuideJourneySheet } from './GuideJourneySheet';

type KeyedSection = ReturnType<typeof keyDiffEntries>[number];

/** Chapter steps the dock shows at once; the rest are a step or the Journey away. */
const VISIBLE_STEPS = 5;
const LENS_SPRING_MS = 500;

export interface GuideDockProps {
  chapters: GuideChapter[];
  /** The Chapter Stage's keyed sections (`buildGuideDisplaySections`), to find a note's entry. */
  sections: KeyedSection[];
}

/** Where a check's note is: its row, or the file entry that shows it. */
interface NoteTarget {
  noteId: string;
  path: string;
  entryKey: string;
}

function noteTargetOf(sections: KeyedSection[], check: GuideCheck): NoteTarget | null {
  for (const { header, entries } of sections) {
    if (header?.chapterIndex !== check.chapterIndex) continue;
    for (const { key, file, slice } of entries) {
      if (slice?.notes.some(note => note.id === check.note.id)) {
        return { noteId: check.note.id, path: diffFilePath(file), entryKey: key };
      }
    }
  }
  return null;
}

/**
 * Focuses a note's check and centers its row. A note in a file shown as a
 * rendered preview, collapsed or binary has no row: its file header takes
 * focus instead, where the jump already scrolled.
 */
function focusNote(
  root: HTMLElement | null,
  navigation: DiffNavigationCommands,
  target: NoteTarget
) {
  const row = reviewElements<HTMLElement>(root, '[data-guide-note]').find(
    element => element.dataset.guideNote === target.noteId
  );
  if (row) {
    row.scrollIntoView({ block: 'center' });
    (row.querySelector<HTMLElement>('[role="checkbox"]') ?? row).focus({ preventScroll: true });
    return;
  }
  const section = navigation.getFileElement(target.path, target.entryKey);
  section?.querySelector<HTMLElement>('[aria-controls]')?.focus({ preventScroll: true });
}

/** Whether a key event is this review's: from inside it, or with nothing focused. */
function ownsKeyEvent(root: HTMLElement, event: KeyboardEvent): boolean {
  const { target } = event;
  if (target instanceof Node && target !== document.body && target !== document.documentElement) {
    return root.contains(target);
  }
  // The review the reader used last, or the only one.
  return root.hasAttribute('data-review-active') || !document.querySelector('[data-review-active]');
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * ← and → step through the chapters while the sheet is closed, unless a
 * modifier is held or the focused control uses the keys itself (text entry,
 * menus, lists, the file tree). Escape closes the sheet.
 */
function useChapterKeys(handlers: {
  open: boolean;
  direction: 'ltr' | 'rtl';
  onStep: (step: -1 | 1) => void;
  onEscape: () => void;
}) {
  const root = usePortalContainer();
  const latest = useRef(handlers);
  useLayoutEffect(() => {
    latest.current = handlers;
  });
  useEffect(() => {
    if (!root) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || !ownsKeyEvent(root, event)) return;
      const { open, direction, onStep, onEscape } = latest.current;
      if (event.key === 'Escape') {
        if (!open) return;
        event.preventDefault();
        onEscape();
        return;
      }
      if (open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const step = chapterStepForKey(event.key, direction);
      if (step === 0) return;
      if (isTextInputFocused() || ownsArrowKeys(event.target)) return;
      event.preventDefault();
      onStep(step);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [root]);
}

/**
 * Moves focus into the sheet when it opens, and back out when it closes.
 * The control that opened or switched the sheet from outside it is the
 * opener. On close, focus left in the sheet (or lost) returns to it, after
 * the stage has moved focus for a chapter the sheet brought on stage; a
 * pending note jump takes focus first.
 */
function useSheetFocus(
  tab: JourneyTab | null,
  refs: { sheet: RefObject<HTMLElement | null>; fallback: RefObject<HTMLElement | null> },
  takeNoteJump: () => void
) {
  const { sheet: sheetRef, fallback: fallbackRef } = refs;
  const opener = useRef<HTMLElement | null>(null);
  const shown = useRef<JourneyTab | null>(tab);

  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    if (!tab || !sheet) return;
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused !== document.body && !sheet.contains(focused)) {
      opener.current = focused;
    }
    if (shown.current !== null) return;
    const first =
      sheet.querySelector<HTMLElement>('[data-pressed]') ??
      sheet.querySelector<HTMLElement>('[data-sheet-close]');
    first?.focus({ preventScroll: true });
  }, [tab, sheetRef]);

  useEffect(() => {
    const previous = shown.current;
    shown.current = tab;
    const sheet = sheetRef.current;
    if (tab || !previous || !sheet) return;
    takeNoteJump();
    const focused = document.activeElement;
    if (focused && focused !== document.body && !sheet.contains(focused)) {
      opener.current = null;
      return;
    }
    const target = opener.current?.isConnected ? opener.current : fallbackRef.current;
    opener.current = null;
    target?.focus({ preventScroll: true });
  }, [tab, sheetRef, fallbackRef, takeNoteJump]);
}

/** Springs the lens under the current step; places it without motion on resize. */
function useLens(
  active: number,
  refs: { steps: RefObject<HTMLElement | null>; lens: RefObject<HTMLElement | null> }
) {
  const { steps: stepsRef, lens: lensRef } = refs;
  const placed = useRef<LensSpan | null>(null);
  const spring = useRef<Animation | null>(null);

  const place = useCallback(
    (animate: boolean) => {
      const steps = stepsRef.current;
      const lens = lensRef.current;
      const step = steps?.querySelector<HTMLElement>('[aria-current="step"]');
      if (!steps || !lens || !step) return;
      const box = steps.getBoundingClientRect();
      const rect = step.getBoundingClientRect();
      const to = { left: rect.left - box.left, right: rect.right - box.left };
      lens.style.width = `${to.right - to.left}px`;
      lens.style.transform = `translateX(${to.left}px)`;
      const from = placed.current;
      placed.current = to;
      if (!animate || !from || typeof lens.animate !== 'function' || prefersReducedMotion()) {
        return;
      }
      spring.current?.cancel();
      spring.current = lens.animate(lensSpringFrames(from, to), {
        duration: LENS_SPRING_MS,
        easing: 'linear',
      });
    },
    [stepsRef, lensRef]
  );

  useLayoutEffect(() => place(true), [active, place]);

  useLayoutEffect(() => {
    const steps = stepsRef.current;
    if (!steps || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => place(false));
    observer.observe(steps);
    return () => {
      observer.disconnect();
      spring.current?.cancel();
    };
  }, [stepsRef, place]);
}

/**
 * Publishes the dock row's height on the diff scroller as
 * `--sr-guide-dock-inset`, the bottom scroll margin of focusable diff
 * content (styles.css), so focus never rests under the dock. A scroll padding
 * would also cover the sticky dock itself, and focusing a dock control would
 * then scroll to the row's place in flow. The row sits in flow at the end of
 * the stage, so the last lines scroll clear of it.
 */
function useScrollerBottomInset(layerRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const layer = layerRef.current;
    const scroller = layer?.closest<HTMLElement>('[data-scroll-container="diff"]');
    if (!layer || !scroller) return;
    const measure = () => {
      scroller.style.setProperty('--sr-guide-dock-inset', `${layer.offsetHeight}px`);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(layer);
    return () => {
      observer?.disconnect();
      scroller.style.removeProperty('--sr-guide-dock-inset');
    };
  }, [layerRef]);
}

/**
 * The floating Liquid Glass dock of Guided mode, at the bottom center of the
 * diff: `Journey ^ | ‹ 1 [2 Name] 3 4 ›`, with the Journey sheet above it.
 * Rendered by the owner of the Chapter Stage, as the stage's last sibling,
 * so its effects run after the stage's.
 */
export default function GuideDock({ chapters, sections }: GuideDockProps) {
  const { t, direction } = useLocalization();
  const {
    activeChapterIndex,
    setActiveChapterIndex,
    nextChapter,
    previousChapter,
    journeyTab,
    setJourneyTab,
    journeySheetId,
  } = useGuide();
  const root = usePortalContainer();
  const navigation = useDiffNavigationCommands();
  const { checks, checked } = useChapterChecks(chapters);
  const count = chapters.length;
  const active = Math.min(Math.max(activeChapterIndex, 0), count - 1);
  const open = journeyTab !== null;

  const layerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const journeyRef = useRef<HTMLButtonElement>(null);
  const stepsRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const pendingNote = useRef<NoteTarget | null>(null);

  const takeNoteJump = useCallback(() => {
    const target = pendingNote.current;
    pendingNote.current = null;
    if (target) focusNote(root, navigation, target);
  }, [root, navigation]);

  useScrollerBottomInset(layerRef);
  useLens(active, { steps: stepsRef, lens: lensRef });
  useSheetFocus(journeyTab, { sheet: sheetRef, fallback: journeyRef }, takeNoteJump);
  // The sheet belongs to this dock: leaving Guided mode closes it.
  useEffect(() => () => setJourneyTab(null), [setJourneyTab]);

  const close = useCallback(() => setJourneyTab(null), [setJourneyTab]);
  const goTo = (index: number) => {
    setJourneyTab(null);
    setActiveChapterIndex(index);
  };
  const jumpToCheck = (check: GuideCheck) => {
    setJourneyTab(null);
    const target = noteTargetOf(sections, check);
    if (!target) {
      setActiveChapterIndex(check.chapterIndex);
      return;
    }
    pendingNote.current = target;
    navigation.scrollToFile(target.path, target.entryKey);
  };

  useChapterKeys({
    open,
    direction,
    onStep: step => (step < 0 ? previousChapter(count) : nextChapter(count)),
    onEscape: close,
  });

  const journeyOpen = journeyTab === 'journey';
  const atStart = active <= 0;
  const atEnd = active >= count - 1;
  const [previousKey, nextKey] =
    direction === 'rtl' ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
  return (
    <div
      ref={layerRef}
      className='@container/guide-dock pointer-events-none sticky bottom-0 z-30 mt-auto flex justify-center px-3 pt-4 pb-4.5'
      data-guide-dock-layer=''
      data-testid='guide-dock-layer'
    >
      <div
        aria-hidden='true'
        className='guide-dock-scrim absolute inset-x-0 bottom-0'
        data-open={open}
        onClick={close}
      />
      <div className='relative w-full max-w-111'>
        <GuideJourneySheet
          ref={sheetRef}
          className='pointer-events-auto absolute inset-x-0.75 bottom-[calc(100%+0.5625rem)]'
          chapters={chapters}
          checks={checks}
          checked={checked}
          onClose={close}
          onNavigate={close}
          onJumpToCheck={jumpToCheck}
        />
        <LiquidGlass
          as='nav'
          variant='dock'
          aria-label={t('Chapter navigation')}
          data-guide-dock=''
          className='pointer-events-auto h-15 rounded-full text-body font-medium'
        >
          <div className='flex h-full items-center gap-0.5 px-2.5 py-2'>
            <button
              ref={journeyRef}
              type='button'
              aria-expanded={journeyOpen}
              aria-controls={journeySheetId}
              onClick={() => setJourneyTab(journeyOpen ? null : 'journey')}
              className={cn(
                'guide-dock-control focus-ring flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 font-semibold',
                journeyOpen && 'text-glass-link'
              )}
            >
              <BookOpen aria-hidden='true' className='size-5 shrink-0' />
              <span className='@max-[24rem]/guide-dock:sr-only'>{t('Journey')}</span>
              <ChevronUp
                aria-hidden='true'
                className={cn(
                  'size-3 shrink-0 transition-transform duration-300 @max-[24rem]/guide-dock:hidden',
                  journeyOpen && 'rotate-180'
                )}
              />
            </button>
            <div aria-hidden='true' className='mx-1.5 h-5 w-px shrink-0 bg-glass-label/20' />
            <button
              type='button'
              aria-label={t('Previous chapter')}
              title={t('Previous chapter')}
              aria-keyshortcuts={previousKey}
              aria-disabled={atStart}
              onClick={() => !atStart && goTo(active - 1)}
              className='guide-dock-control focus-ring flex size-10 shrink-0 items-center justify-center rounded-full'
            >
              <ChevronLeft aria-hidden='true' className='size-5 rtl:-scale-x-100' />
            </button>
            <div
              ref={stepsRef}
              className='relative flex h-full min-w-0 flex-1 items-center gap-0.5'
            >
              <div
                ref={lensRef}
                aria-hidden='true'
                data-guide-dock-lens=''
                className='guide-dock-lens pointer-events-none absolute inset-y-0 left-0 my-auto h-10 origin-left rounded-full'
              />
              {dockStepWindow(count, active, VISIBLE_STEPS).map(index => (
                <DockStep
                  key={index}
                  chapter={chapters[index]}
                  index={index}
                  current={index === active}
                  onSelect={() => goTo(index)}
                />
              ))}
            </div>
            <button
              type='button'
              aria-label={t('Next chapter')}
              title={t('Next chapter')}
              aria-keyshortcuts={nextKey}
              aria-disabled={atEnd}
              onClick={() => !atEnd && goTo(active + 1)}
              className='guide-dock-control focus-ring flex size-10 shrink-0 items-center justify-center rounded-full'
            >
              <ChevronRight aria-hidden='true' className='size-5 rtl:-scale-x-100' />
            </button>
          </div>
        </LiquidGlass>
      </div>
    </div>
  );
}

function DockStep({
  chapter,
  index,
  current,
  onSelect,
}: {
  chapter: GuideChapter;
  index: number;
  current: boolean;
  onSelect: () => void;
}) {
  const { t, number } = useLocalization();
  const { name } = useChapterText(chapter);
  const label = t('Chapter {index}: {name}', { index: index + 1, name });
  return (
    <button
      type='button'
      aria-label={label}
      title={label}
      aria-current={current ? 'step' : undefined}
      onClick={onSelect}
      className={cn(
        'guide-dock-control focus-ring relative flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 font-semibold tabular-nums',
        current ? 'flex-none text-glass-link' : 'flex-1'
      )}
    >
      {number(index + 1)}
      {current && (
        <span className='guide-dock-step-name min-w-0 max-w-30 truncate @max-[22rem]/guide-dock:hidden'>
          {name}
        </span>
      )}
    </button>
  );
}
