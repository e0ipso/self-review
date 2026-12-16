import { useLocalization } from '../../localization/LocalizationContext';
import React, { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { reviewElement, reviewElements } from '../../utils/review-root';
import { diffViewportTop } from '../../utils/diff-viewport';
import { useReviewExpansion } from '../../context/ReviewDisplayContext';
import { useDiffReview } from '../../context/ReviewContext';
import { useAppearance, usePortalContainer } from '../../context/ConfigContext';
import { useGuide } from '../../context/GuideContext';
import { keyDiffEntries } from '../../utils/diff-entry-keys';
import { buildGuideDisplaySections } from '../../utils/guide-display';
import { toGuideStops } from '../../utils/guide-stops';
import { useGuideChapters } from '../../hooks/useGuideChapters';
import FileSection from './FileSection';
import PreviewErrorBoundary from './PreviewErrorBoundary';
import { EmptyDiffMessage } from './EmptyDiffMessage';
import { DiffDiagnostics } from './DiffDiagnostics';
import GuideOverviewPanel from './GuideOverviewPanel';
import GuideChapterDivider from './GuideChapterDivider';
import { diffFilePath } from '../../utils/diff-path';

export default function DiffViewer() {
  const { t } = useLocalization();
  const { diffFiles, diffSource, diagnostics = [], sessionId } = useDiffReview();
  const config = useAppearance();
  const portalContainer = usePortalContainer();
  const { mode: guideMode } = useGuide();
  const chapters = useGuideChapters();

  const displaySections = useMemo(
    () => keyDiffEntries(diffFiles, buildGuideDisplaySections(diffFiles, chapters, guideMode)),
    [diffFiles, chapters, guideMode]
  );
  // In Guided mode every section has a header, so stops and sections share an index.
  const stops = useMemo(() => toGuideStops(displaySections), [displaySections]);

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
          const viewportBottom = scrollContainer.getBoundingClientRect().bottom;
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
    return <EmptyDiffMessage diffSource={diffSource} diagnostics={diagnostics} />;
  }

  return (
    <div className='flex-1' data-testid='diff-viewer' data-diff-viewer>
      {diagnostics.length > 0 && (
        <div className='px-4 pt-4'>
          <DiffDiagnostics
            diagnostics={diagnostics}
            title={t('Part of this diff could not be reviewed')}
          />
        </div>
      )}
      <GuideOverviewPanel />
      {displaySections.map((section, sectionIndex) => (
        <React.Fragment key={`chapter-${sectionIndex}-${section.header?.name ?? 'flat'}`}>
          {section.header && stops[sectionIndex] && (
            <GuideChapterDivider stop={stops[sectionIndex]} totalStops={stops.length} />
          )}
          {section.entries.map(({ file, key, description }) => {
            const filePath = diffFilePath(file);
            return (
              <PreviewErrorBoundary
                key={`${sessionId}:${key}`}
                filePath={filePath}
                resetKeys={[file]}
              >
                <FileSection
                  file={file}
                  entryKey={key}
                  viewMode={config.diffView}
                  expanded={isExpanded(filePath)}
                  onToggleExpanded={handleToggleExpanded}
                  guideDescription={description}
                  guideAccentIndex={stops[sectionIndex]?.accentIndex}
                />
              </PreviewErrorBoundary>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  );
}
