import { useLocalization } from '../../localization/LocalizationContext';
import React, { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { reviewElement, reviewElements } from '../../utils/review-root';
import { diffViewportBottom, diffViewportTop } from '../../utils/diff-viewport';
import { useReviewExpansion } from '../../context/ReviewDisplayContext';
import { useDiffReview } from '../../context/ReviewContext';
import { useAppearance, usePortalContainer } from '../../context/ConfigContext';
import { useGuide } from '../../context/GuideContext';
import { keyDiffEntries } from '../../utils/diff-entry-keys';
import { buildGuideDisplaySections } from '../../utils/guide-display';
import { useGuideChapters } from '../../hooks/useGuideChapters';
import FileSection from './FileSection';
import PreviewErrorBoundary from './PreviewErrorBoundary';
import { EmptyDiffMessage } from './EmptyDiffMessage';
import { DiffDiagnostics } from './DiffDiagnostics';
import GuideChapterStage, { type GuideStageEntry } from './GuideChapterStage';
import { GuideNoteRevealProvider } from './guide-note-reveal';
import { LineRevealProvider } from './line-reveal';
import GuideDock from '../GuideDock';
import ReviewDock from '../ReviewDock';
import type { GuideSplitEntry } from '../../utils/guide-split-file';
import { diffFilePath } from '../../utils/diff-path';

export default function DiffViewer() {
  const { t } = useLocalization();
  const { diffFiles, diffSource, diagnostics = [], sessionId } = useDiffReview();
  const config = useAppearance();
  const portalContainer = usePortalContainer();
  const { mode: guideMode, journeyTab, commentsSheetOpen } = useGuide();
  const chapters = useGuideChapters();

  const displaySections = useMemo(
    () => keyDiffEntries(diffFiles, buildGuideDisplaySections(diffFiles, chapters, guideMode)),
    [diffFiles, chapters, guideMode]
  );
  const guided = guideMode === 'guided' && chapters.length > 0;
  // An open dock sheet covers the diff, which takes no focus or input.
  const covered = journeyTab !== null || commentsSheetOpen;

  const { expanded: expandedState, setExpanded } = useReviewExpansion();
  const isExpanded = (filePath: string) => expandedState.get(filePath) ?? false;
  // The toggle keeps one identity, so memoized sections skip renders for other files' changes.
  const expandedRef = useRef(expandedState);
  useLayoutEffect(() => {
    expandedRef.current = expandedState;
  }, [expandedState]);

  const collapseAnchor = useRef<{
    section: HTMLElement;
    container: HTMLElement;
    edge: 'top' | 'bottom';
    position: number;
  } | null>(null);

  // Keep the clicked header or the content after a stuck section in place.
  useLayoutEffect(() => {
    const anchor = collapseAnchor.current;
    collapseAnchor.current = null;
    if (anchor?.container.contains(anchor.section)) {
      anchor.container.scrollTop +=
        anchor.section.getBoundingClientRect()[anchor.edge] - anchor.position;
    }
  }, [expandedState]);

  const handleToggleExpanded = useCallback(
    (filePath: string, origin?: HTMLElement) => {
      const isCurrentlyExpanded = expandedRef.current.get(filePath) ?? false;

      if (isCurrentlyExpanded) {
        const scrollContainer = reviewElement<HTMLElement>(
          portalContainer,
          '[data-scroll-container="diff"]'
        );
        if (scrollContainer) {
          const viewportTop = diffViewportTop(scrollContainer);
          const viewportBottom = diffViewportBottom(scrollContainer);
          const candidates =
            origin && scrollContainer.contains(origin)
              ? [origin]
              : reviewElements<HTMLElement>(
                  portalContainer,
                  '[data-entry-key][data-file-path]'
                ).filter(section => section.dataset.filePath === filePath);

          for (const section of candidates) {
            const { top, bottom } = section.getBoundingClientRect();
            if (bottom <= viewportTop || top >= viewportBottom) continue;
            const edge = top < viewportTop ? 'bottom' : 'top';
            if (edge === 'top' && section !== origin) continue;
            collapseAnchor.current = {
              section,
              container: scrollContainer,
              edge,
              position: edge === 'top' ? top : bottom,
            };
            break;
          }
        }
      }

      setExpanded(filePath, !isCurrentlyExpanded);
    },
    [portalContainer, setExpanded]
  );

  if (diffFiles.length === 0) {
    const message = <EmptyDiffMessage diffSource={diffSource} diagnostics={diagnostics} />;
    if (diffSource.type === 'welcome' || diffSource.type === 'loading') return message;
    // Review-level comments need the dock even when no file changed.
    return (
      <div className='flex flex-1 flex-col'>
        <div className='flex flex-1 flex-col' inert={covered || undefined}>
          {message}
        </div>
        <ReviewDock />
      </div>
    );
  }

  const renderEntry = (
    { file, key, description, slice }: GuideStageEntry,
    split?: GuideSplitEntry
  ) => {
    const filePath = diffFilePath(file);
    return (
      <PreviewErrorBoundary key={`${sessionId}:${key}`} filePath={filePath} resetKeys={[file]}>
        <FileSection
          file={file}
          entryKey={key}
          viewMode={config.diffView}
          expanded={isExpanded(filePath)}
          onToggleExpanded={handleToggleExpanded}
          guideDescription={description}
          // A file without hunks has no parts and shows whole.
          hunkParts={slice?.parts.length ? slice.parts : undefined}
          split={split}
        />
      </PreviewErrorBoundary>
    );
  };

  return (
    // A column, so the dock row sits at the bottom of a short diff.
    <div className='flex flex-1 flex-col' data-testid='diff-viewer' data-diff-viewer>
      <LineRevealProvider>
        {diagnostics.length > 0 && (
          <div className='px-4 pt-4'>
            <DiffDiagnostics
              diagnostics={diagnostics}
              title={t('Part of this diff could not be reviewed')}
            />
          </div>
        )}
        {guided ? (
          <GuideNoteRevealProvider>
            <div inert={covered || undefined}>
              <GuideChapterStage
                chapters={chapters}
                sections={displaySections}
                renderEntry={renderEntry}
              />
            </div>
            <GuideDock chapters={chapters} sections={displaySections} />
          </GuideNoteRevealProvider>
        ) : (
          <>
            <div inert={covered || undefined}>
              {displaySections.flatMap(section => section.entries.map(entry => renderEntry(entry)))}
            </div>
            <ReviewDock />
          </>
        )}
      </LineRevealProvider>
    </div>
  );
}
