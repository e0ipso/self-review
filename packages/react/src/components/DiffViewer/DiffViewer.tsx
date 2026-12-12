import { useLocalization } from '../../localization/LocalizationContext';
import React, { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { reviewElement } from '../../utils/review-root';
import { diffViewportTop } from '../../utils/diff-viewport';
import { useReviewExpansion } from '../../context/ReviewDisplayContext';
import { useDiffReview } from '../../context/ReviewContext';
import { useAppearance, usePortalContainer } from '../../context/ConfigContext';
import { useGuide } from '../../context/GuideContext';
import { useOptionalDiffNavigation } from '../../context/DiffNavigationContext';
import { keyDiffEntries } from '../../utils/diff-entry-keys';
import { buildGuideDisplaySections } from '../../utils/guide-display';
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
  const { guide, mode: guideMode } = useGuide();
  const navigation = useOptionalDiffNavigation();

  const displaySections = useMemo(
    () =>
      keyDiffEntries(
        diffFiles,
        buildGuideDisplaySections(diffFiles, guide?.groups ?? null, guideMode)
      ),
    [diffFiles, guide, guideMode]
  );
  const totalStops = displaySections.filter(section => section.header).length;
  const implicitLast = Boolean(displaySections[displaySections.length - 1]?.header?.implicit);

  const { expanded: expandedState, setExpanded } = useReviewExpansion();
  const isExpanded = (filePath: string) => expandedState.get(filePath) ?? false;
  // The toggle keeps one identity, so memoized sections skip renders for other files' changes.
  const expandedRef = useRef(expandedState);
  useLayoutEffect(() => {
    expandedRef.current = expandedState;
  }, [expandedState]);

  const scrollAdjustRef = useRef<number>(0);

  // Compensate before paint so the viewport does not jump when a section shrinks.
  useLayoutEffect(() => {
    if (scrollAdjustRef.current > 0) {
      const scrollContainer = reviewElement<HTMLElement>(
        portalContainer,
        '[data-scroll-container="diff"]'
      );
      if (scrollContainer) {
        scrollContainer.scrollTop -= scrollAdjustRef.current;
      }
      scrollAdjustRef.current = 0;
    }
  }, [expandedState]);

  const handleToggleExpanded = useCallback(
    (filePath: string) => {
      const isCurrentlyExpanded = expandedRef.current.get(filePath) ?? false;

      if (isCurrentlyExpanded) {
        const scrollContainer = reviewElement<HTMLElement>(
          portalContainer,
          '[data-scroll-container="diff"]'
        );
        const sectionEl = navigation?.getFileElement(filePath);

        if (scrollContainer && sectionEl) {
          const sectionRect = sectionEl.getBoundingClientRect();

          // A stuck header stays in place while its body disappears.
          if (sectionRect.top < diffViewportTop(scrollContainer)) {
            const header = sectionEl.firstElementChild as HTMLElement | null;
            const delta = sectionEl.scrollHeight - (header?.offsetHeight ?? 0);
            if (delta > 0) scrollAdjustRef.current = delta;
          }
        }
      }

      setExpanded(filePath, !isCurrentlyExpanded);
    },
    [navigation, portalContainer, setExpanded]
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
          {section.header && (
            <GuideChapterDivider
              header={section.header}
              index={sectionIndex}
              totalStops={totalStops}
              implicitLast={implicitLast}
              entries={section.entries}
            />
          )}
          {section.entries.map(({ file, key }) => {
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
                />
              </PreviewErrorBoundary>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  );
}
