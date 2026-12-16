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
import { guideStopId } from '../utils/guide-stops';
import { useGuideChapters } from '../hooks/useGuideChapters';
import { useGuideStops } from '../hooks/useGuideStops';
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
  const stops = useGuideStops();
  const stopsById = useMemo(() => new Map(stops.map(stop => [stop.id, stop])), [stops]);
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
            className='pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-label-secondary'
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
            className='ps-7'
            data-testid='file-search'
          />
        </div>
      </div>

      <div className='flex min-h-7 items-center gap-1.5 ps-4 pe-2.5'>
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

      <div ref={listRef} className='flex-1 overflow-y-auto overflow-x-hidden pb-2'>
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
              // Number, color and progress come from the visible stop, not the search-filtered
              // section, so they match the chapter openers and the overview.
              const stop = stopsById.get(guideStopId(section.header));
              const stopEntries = stop?.entries ?? section.entries;
              return (
                <FileTreeGuideSection
                  // Keyed by position, not name alone: nothing forbids a guide
                  // from repeating a group name.
                  key={`section-${sectionIndex}-${section.header.name}`}
                  header={section.header}
                  position={stop?.position ?? sectionIndex}
                  accentIndex={stop?.accentIndex ?? section.header.groupIndex ?? sectionIndex}
                  viewedCount={
                    stopEntries.filter(({ file }) => summaries.get(diffFilePath(file))?.viewed)
                      .length
                  }
                  totalCount={stopEntries.length}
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
