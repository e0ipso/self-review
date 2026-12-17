import { useLocalization } from '../localization/LocalizationContext';
import React, { useState, useMemo, useId, useRef } from 'react';
import {
  useDiffReview,
  useNavigationReview,
  useReviewCommands,
  useReviewSessionId,
} from '../context/ReviewContext';
import { useActiveFileEntryKey, useDiffNavigationContext } from '../context/DiffNavigationContext';
import { useGuide } from '../context/GuideContext';
import { keyDiffEntries } from '../utils/diff-entry-keys';
import { buildGuideDisplaySections } from '../utils/guide-display';
import { useGuideChapters } from '../hooks/useGuideChapters';
import { useActiveChapter } from '../hooks/useActiveChapter';
import { diffFilePath } from '../utils/diff-path';
import { createPathFilter } from '../utils/path-filter';
import { useSourceListNavigation, focusSourceList } from '../hooks/useSourceListNavigation';
import { Input } from './ui/input';
import { Search } from 'lucide-react';
import { FileTreeEntry } from './FileTreeEntry';
import { FileTreeGuideSection } from './FileTreeGuideSection';
import { FileTreeContextMenu, type FileTreeMenuTarget } from './FileTreeContextMenu';
import { CountCapsule } from './CountCapsule';
import FileTreeControls from './FileTreeControls';

export default function FileTree() {
  return <SessionFileTree key={useReviewSessionId()} />;
}

function SessionFileTree() {
  const { t, number, locale } = useLocalization();
  const { diffFiles } = useDiffReview();
  const summaries = useNavigationReview();
  const { toggleViewed } = useReviewCommands();
  const { activeFilePath, scrollToFile } = useDiffNavigationContext();
  const activeEntryKey = useActiveFileEntryKey();
  const { mode } = useGuide();
  const chapters = useGuideChapters();
  const { active: activeChapter, goTo: showChapter } = useActiveChapter(chapters);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuTarget, setMenuTarget] = useState<FileTreeMenuTarget | null>(null);
  const headingId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  const filtering = searchQuery.trim() !== '';
  const filteredFiles = useMemo(() => {
    if (!filtering) return diffFiles;
    const matches = createPathFilter(searchQuery, locale);
    // A deleted file has an empty newPath; match on the path the tree displays.
    return diffFiles.filter(file => matches(diffFilePath(file)));
  }, [diffFiles, filtering, searchQuery, locale]);

  // Ordering/annotation layer: flat mode (or no guide) yields a single
  // headerless section with the files untouched.
  const displaySections = useMemo(
    () => keyDiffEntries(diffFiles, buildGuideDisplaySections(filteredFiles, chapters, mode)),
    [diffFiles, filteredFiles, chapters, mode]
  );
  const rows = useMemo(
    () =>
      displaySections.flatMap(section =>
        section.entries.map(({ file, key }) => ({ key, path: diffFilePath(file) }))
      ),
    [displaySections]
  );
  const actions = useMemo(
    () => ({ open: scrollToFile, toggle: toggleViewed }),
    [scrollToFile, toggleViewed]
  );
  const selectedKey = activeEntryKey ?? rows.find(row => row.path === activeFilePath)?.key ?? null;
  const navigation = useSourceListNavigation(rows, selectedKey, actions);
  const menuActions = useMemo(
    () => ({ isViewed: (path: string) => summaries.get(path)?.viewed ?? false, toggleViewed }),
    [summaries, toggleViewed]
  );

  return (
    <div className='flex h-full flex-col' data-testid='file-tree'>
      <div className='px-2.5 pt-2.5 pb-1'>
        <div className='relative'>
          <Search
            className='pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-label-secondary'
            aria-hidden='true'
          />
          <Input
            type='search'
            placeholder={t('Filter files...')}
            aria-label={t('Filter files...')}
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={event => {
              if (event.key === 'ArrowDown' && focusSourceList(listRef.current))
                event.preventDefault();
            }}
            // A capsule on the control fill, like the search fields of macOS. It keeps its
            // border: the contrast e2e test requires a 3:1 field boundary.
            className='rounded-full bg-control ps-7.5'
            data-testid='file-search'
          />
        </div>
      </div>

      {/* The heading starts on the rows' badge column, like a source-list section title. */}
      <div className='flex min-h-7 items-center gap-1.5 ps-3 pe-2.5'>
        <span id={headingId} className='text-caption font-semibold text-label-secondary'>
          {t('Changed files')}
        </span>
        <CountCapsule data-testid='file-count'>
          {filtering
            ? t('{count} of {total}', { count: filteredFiles.length, total: diffFiles.length })
            : number(diffFiles.length)}
        </CountCapsule>
        <div className='ms-auto'>
          <FileTreeControls />
        </div>
      </div>

      {/* The 12 px padding keeps every row clear of the soft edge at rest. */}
      <div ref={listRef} className='scroll-edge-soft flex-1 overflow-y-auto overflow-x-hidden py-3'>
        {rows.length > 0 ? (
          <FileTreeContextMenu
            role='tree'
            aria-labelledby={headingId}
            className='group/tree'
            onKeyDown={navigation.onKeyDown}
            onFocus={navigation.onFocus}
            target={menuTarget}
            onTargetChange={setMenuTarget}
            actions={menuActions}
          >
            {displaySections.map((section, sectionIndex) => {
              const entryNodes = section.entries.map(({ file, description, key }) => {
                const filePath = diffFilePath(file);
                const summary = summaries.get(filePath);
                return (
                  <FileTreeEntry
                    key={key}
                    rowKey={key}
                    file={file}
                    isActive={selectedKey === key}
                    isTabStop={navigation.tabStopKey === key}
                    isMenuTarget={menuTarget?.key === key}
                    commentCount={summary?.commentCount ?? 0}
                    viewed={summary?.viewed ?? false}
                    guideDescription={description}
                    onScrollToFile={scrollToFile}
                    onToggleViewed={toggleViewed}
                  />
                );
              });
              if (!section.header)
                return (
                  <React.Fragment key={`section-${sectionIndex}-flat`}>{entryNodes}</React.Fragment>
                );
              // Number and progress come from the whole chapter, not the search-filtered
              // section, so they match the chapter on stage.
              const { chapterIndex, groupIndex } = section.header;
              const { slices } = chapters[chapterIndex];
              return (
                <FileTreeGuideSection
                  // Keyed by position, not name alone: nothing forbids a guide
                  // from repeating a group name.
                  key={`section-${chapterIndex}-${section.header.name}`}
                  header={section.header}
                  position={chapterIndex}
                  accentIndex={groupIndex ?? chapterIndex}
                  viewedCount={
                    slices.filter(({ file }) => summaries.get(diffFilePath(file))?.viewed).length
                  }
                  totalCount={slices.length}
                  active={chapterIndex === activeChapter}
                  onActivate={() => showChapter(chapterIndex)}
                  isFirst={sectionIndex === 0}
                  isLast={sectionIndex === displaySections.length - 1}
                >
                  {entryNodes}
                </FileTreeGuideSection>
              );
            })}
          </FileTreeContextMenu>
        ) : (
          <p className='px-4 py-8 text-center text-callout text-label-secondary'>
            {t(searchQuery ? 'No files match your search' : 'No files in diff')}
          </p>
        )}
      </div>
    </div>
  );
}
