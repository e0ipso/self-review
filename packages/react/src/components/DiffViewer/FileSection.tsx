import { useLocalization } from '../../localization/LocalizationContext';
import React, { useRef, useMemo, useCallback, useId, useState } from 'react';
import { effectiveDiffLayout } from './effective-layout';
import { useFileCommentSelection } from './useFileCommentSelection';
import { useFilePreviewMode } from './useFilePreviewMode';
import { useExpandContext } from './useExpandContext';
import { useLazyFileContent } from './useLazyFileContent';
import type { DiffFile } from '@self-review/types';
import { useReviewCommands, useFileReview, useReviewSource } from '../../context/ReviewContext';
import { useOptionalDiffNavigation } from '../../context/DiffNavigationContext';
import { usePreviewRenderer } from '../../context/PreviewRenderingContext';
import { resolveFilePreview } from '../../services/content-preview';
import type { GuideHunkPart } from '../../../../core/src/guide-chapters';
import { chapterRunStarts, type GuideSplitEntry } from '../../utils/guide-split-file';
import { GuideChapterMarker } from './GuideChapterMarker';
import { useGuideNoteRevealIn, type GuideNoteReveal } from './guide-note-reveal';
import { useLineRevealFocus, useLineRevealIn, type LineReveal } from './line-reveal';
import { SplitFileShownAbove } from './SplitFileControls';
import { useFileSectionExpansion } from './useFileSectionExpansion';
import { FileSectionHeader } from './FileSectionHeader';
import { FileSectionBody } from './FileSectionBody';
import { createCommentAnchorMatcher } from '../../utils/comment-anchors';
import { diffFilePath } from '../../utils/diff-path';

export interface FileSectionProps {
  file: DiffFile;
  entryKey?: string;
  viewMode: 'split' | 'unified';
  expanded?: boolean;
  onToggleExpanded?: (filePath: string, origin?: HTMLElement) => void;
  /** One-liner of the guide slice this section shows; Guided mode only. */
  guideDescription?: string;
  /** The lines of a guide chapter's slice. Unset shows every hunk. */
  hunkParts?: GuideHunkPart[];
  /** Guided mode: the file is split across chapters. */
  split?: GuideSplitEntry;
}

/**
 * The parts a split file shows in full, each chapter's run under its marker.
 * None while an earlier entry of the chapter shows the full file.
 */
function useFullFile(split: GuideSplitEntry | undefined) {
  const parts =
    split?.peeked && !split.fullFileAbove && split.fullParts.length > 0 ? split.fullParts : null;
  return useMemo(() => {
    if (!split || !parts) return null;
    const starts = chapterRunStarts(parts);
    const renderPartLead = (partIndex: number) => {
      if (!starts.has(partIndex)) return null;
      const { chapterIndex } = parts[partIndex];
      const link = split.links.find(candidate => candidate.chapterIndex === chapterIndex);
      return (
        <GuideChapterMarker
          name={link?.name ?? split.name}
          current={!link}
          onJump={() => link && split.onJump(link)}
        />
      );
    };
    return { parts, renderPartLead };
  }, [split, parts]);
}

function FileSection({
  file,
  entryKey,
  viewMode,
  expanded: controlledExpanded,
  onToggleExpanded,
  guideDescription,
  hunkParts,
  split,
}: FileSectionProps) {
  const { t } = useLocalization();
  const { toggleViewed } = useReviewCommands();
  const diffSource = useReviewSource();
  const fileState = useFileReview(diffFilePath(file));
  const bodyId = useId();
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const navigation = useOptionalDiffNavigation();
  const registerFileElement = navigation?.registerFileElement;
  const unregisterFileElement = navigation?.unregisterFileElement;

  const renderer = usePreviewRenderer();
  const preview = useMemo(() => resolveFilePreview(file, renderer), [file, renderer]);
  const { renderViewMode, setRenderViewMode } = useFilePreviewMode(file, preview);

  const filePath = diffFilePath(file);
  // A jump to a guide note or a comment's line needs the raw lines, the only view with note
  // and line rows. Once per jump, so the reader can switch back.
  const lineReveal = useLineRevealIn(filePath, entryKey);
  const reveal = useGuideNoteRevealIn(filePath) ?? lineReveal;
  const [shownReveal, setShownReveal] = useState<GuideNoteReveal | LineReveal | null>(null);
  if (reveal && reveal !== shownReveal) {
    setShownReveal(reveal);
    if (renderViewMode !== 'raw') setRenderViewMode('raw');
  }
  const comments = fileState?.comments ?? [];
  const fileComments = comments.filter(c => c.lineRange === null);
  const hasAnchor = useMemo(() => createCommentAnchorMatcher(file), [file]);
  const orphanedComments = comments.filter(c => !hasAnchor(c));
  const isViewed = fileState?.viewed || false;
  const { expanded, changeExpanded } = useFileSectionExpansion(
    filePath,
    isViewed,
    controlledExpanded,
    onToggleExpanded
  );

  // Registered by path so navigation never builds a CSS selector from the filename.
  const setSectionElement = useCallback(
    (element: HTMLDivElement | null) => {
      const previous = sectionRef.current;
      sectionRef.current = element;
      if (previous && previous !== element) unregisterFileElement?.(filePath, previous);
      if (element) registerFileElement?.(filePath, element);
    },
    [filePath, registerFileElement, unregisterFileElement]
  );

  const { state: contentLoad, retry: retryContentLoad } = useLazyFileContent({
    file,
    filePath,
    expanded,
  });
  useLineRevealFocus(
    lineReveal,
    sectionRef,
    expanded &&
      renderViewMode === 'raw' &&
      (file.contentLoaded !== false || contentLoad.kind === 'error')
  );

  // Expand context state
  const isExpandable = diffSource.type === 'git' && !file.isUntracked && !file.isBinary;

  const { expandLoading, expandError, totalLines, handleExpandContext } = useExpandContext({
    file,
    filePath,
    isExpandable,
    sectionRef,
    expanded,
  });

  const effectiveViewMode = effectiveDiffLayout(viewMode, file.changeType);

  const { lineComments, rawSelection, onCommentRange, fileComment } = useFileCommentSelection(
    file,
    sectionRef,
    effectiveViewMode
  );

  const handleViewedToggle = () => toggleViewed(filePath);
  const fullFile = useFullFile(split);
  // Showing the full file of a collapsed section opens it, so the lines appear.
  const splitControls = useMemo(
    () =>
      split && {
        ...split,
        onTogglePeek: () => {
          if (!split.peeked) changeExpanded(true);
          split.onTogglePeek();
        },
      },
    [split, changeExpanded]
  );

  return (
    <div
      ref={setSectionElement}
      className={`border-b border-separator bg-content${rawSelection.dragState ? ' select-none' : ''}`}
      data-file-path={filePath}
      data-entry-key={entryKey}
      data-testid={`file-section-${filePath}`}
    >
      <FileSectionHeader
        bodyId={bodyId}
        file={file}
        filePath={filePath}
        expanded={expanded}
        isViewed={isViewed}
        isPreviewable={preview.available}
        renderViewMode={renderViewMode}
        commentCount={comments.length}
        onToggle={() => changeExpanded(!expanded, sectionRef.current ?? undefined)}
        onViewedToggle={handleViewedToggle}
        onAddFileComment={() => {
          changeExpanded(true);
          fileComment.openFileComment();
        }}
        onRenderViewModeChange={setRenderViewMode}
        split={splitControls}
      />

      {guideDescription && (
        <div className='border-b border-separator bg-window/50 px-3 py-2'>
          <span
            className='text-callout text-label-secondary'
            data-testid={`file-guide-description-${filePath}`}
          >
            {guideDescription}
          </span>
        </div>
      )}

      <div id={bodyId} hidden={!expanded}>
        {expanded && expandError && (
          <p role='alert' className='m-3 text-body text-danger'>
            {t('Context could not be loaded. Use an expand button to try again.')}
          </p>
        )}
        {expanded && (
          <FileSectionBody
            file={file}
            filePath={filePath}
            hunkParts={fullFile?.parts ?? hunkParts}
            renderPartLead={fullFile?.renderPartLead}
            contentNotice={
              split?.peeked && split.fullFileAbove ? <SplitFileShownAbove /> : undefined
            }
            preview={preview}
            renderViewMode={renderViewMode}
            viewMode={effectiveViewMode}
            contentLoad={contentLoad}
            onRetryContent={retryContentLoad}
            fileComments={fileComments}
            orphanedComments={orphanedComments}
            showingFileComment={fileComment.showingFileComment}
            onCloseFileComment={fileComment.closeFileComment}
            lineComments={lineComments}
            rawSelection={rawSelection}
            onCommentRange={onCommentRange}
            expansion={{
              isExpandable,
              expandLoading,
              totalLines,
              onExpandContext: handleExpandContext,
            }}
          />
        )}
      </div>
    </div>
  );
}

/** Memoized: a section re-renders only for its own file, layout or expansion changes. */
export default React.memo(FileSection);
