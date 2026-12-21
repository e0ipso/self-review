// @self-review/react — Embeddable React components for code review

// Main entry components
export { ReviewPanel } from './ReviewPanel';
export type { ReviewPanelProps, ReviewPanelHandle } from './ReviewPanel';
export { SingleFileReview } from './SingleFileReview';
export type { SingleFileReviewProps, SingleFileReviewHandle } from './SingleFileReview';
export type { ReviewHandle } from './hooks/useReviewBridge';

// Adapter interface
export type { ReviewAdapter, ConfigAdapter, ReviewOperationError } from './adapter';

// Re-export types consumers commonly need
export type {
  DiffFile,
  DiffHunk,
  DiffLine,
  DiffLineType,
  ChangeType,
  DiffSource,
  DiffLoadPayload,
  ReviewComment,
  Reply,
  ReviewState,
  FileReviewState,
  Suggestion,
  LineRange,
  Attachment,
  AppConfig,
  CategoryDef,
  OutputPathInfo,
  ExpandContextRequest,
  ExpandContextResponse,
  ResumeLoadPayload,
  PayloadStats,
  GuideLoadPayload,
  ResolvedGuideGroup,
  ResolvedGuideSlice,
  ReviewGuide,
  GuideGroup,
  GuideSlice,
  GuideNote,
  GuideSide,
  GuideLineRange,
  SuggestionApplyRequest,
  SuggestionApplyOutcome,
} from '@self-review/types';

// Compatibility contexts for existing custom compositions.
// Prefer supported feature hooks when a consumer needs only part of the state.
export {
  ReviewProvider,
  useReview,
  useReviewSaveTransaction,
  useReviewSessionId,
  useReviewSnapshotId,
} from './context/ReviewContext';
export type {
  ReviewContextValue,
  ReviewProviderProps,
  ReviewSaveSnapshot,
  ReviewSaveTransaction,
} from './context/ReviewContext';
export {
  ConfigProvider,
  useConfig,
  defaultConfig,
  useConfiguration,
  useAppearance,
  useResolvedTheme,
  useCategories,
  useOutputPath,
  usePortalContainer,
} from './context/ConfigContext';
export type {
  ConfigContextValue,
  ConfigProviderProps,
  ConfigurationValue,
  AppearanceValue,
  OutputPathValue,
} from './context/ConfigContext';
export { PlatformProvider, usePlatform, modKeyLabel } from './context/PlatformContext';
export type { ReviewPlatform, PlatformProviderProps } from './context/PlatformContext';
export { DiffNavigationProvider, useDiffNavigationContext } from './context/DiffNavigationContext';
export { ReviewAdapterProvider, useAdapter } from './context/ReviewAdapterContext';
export { GuideProvider, useGuide } from './context/GuideContext';
export type { GuideContextValue, GuideProviderProps, JourneyTab } from './context/GuideContext';

// Guided display helpers
export { buildGuideDisplaySections } from './utils/guide-display';
export type {
  GuideMode,
  GuideDisplayHeader,
  GuideDisplayEntry,
  GuideDisplaySection,
} from './utils/guide-display';
export { partitionGuideChapters } from '../../core/src/guide-chapters';
export type {
  GuideChapter,
  GuideChapterSlice,
  GuideChapterNote,
  GuideHunkPart,
  GuideNoteAnchor,
} from '../../core/src/guide-chapters';

// Individual components (for advanced/custom composition)
export { default as DiffViewer } from './components/DiffViewer/DiffViewer';
export { default as FileSection } from './components/DiffViewer/FileSection';
export { default as FileTree } from './components/FileTree';
export { default as Layout } from './components/Layout';
export { default as Toolbar } from './components/Toolbar';
export type { ToolbarProps } from './components/Toolbar';
export type { LayoutProps } from './components/Layout';
export { ReviewShell } from './components/ReviewShell';
export type { ReviewShellProps } from './components/ReviewShell';
export { default as StatusBar } from './components/StatusBar';
export type { StatusBarProps } from './components/StatusBar';
export { InfoBar } from './components/InfoBar';
export type { InfoBarProps, InfoBarTone } from './components/InfoBar';
export { EmptyState, LoadingState } from './components/EmptyState';
export type { EmptyStateProps } from './components/EmptyState';
export { ReviewNotice } from './context/ReviewNoticeContext';
export { ReviewSurface } from './components/ReviewSurface';
export { AlertSheet, AlertSheetAction } from './components/AlertSheet';
export type { AlertSheetProps } from './components/AlertSheet';
export { SaveStatusIndicator } from './components/SaveStatusIndicator';
export type { SaveIndicatorState } from './components/SaveStatusIndicator';
export { useReviewTitle } from './hooks/useReviewTitle';
export { reviewTitle, documentTitle } from './utils/review-title';
export type { ReviewTitle } from './utils/review-title';
export { useFileTreeExpansion, useFileTreeCollapsed } from './context/FileTreeExpansionContext';
export { Button } from './components/ui/button';
export { default as RemoteDriftBanner } from './components/RemoteDriftBanner';
export { default as ImportDiagnosticsBanner } from './components/ImportDiagnosticsBanner';

// Hooks
export { useReviewState } from './hooks/useReviewState';
export { useDiffNavigation } from './hooks/useDiffNavigation';

export {
  LocalizationProvider,
  useLocalization,
  createLocalization,
} from './localization/LocalizationContext';
export type {
  LocalizationOptions,
  LocalizedMessage,
  MessageKey,
  MessageValues,
} from './localization/LocalizationContext';
export { useReviewCommands, useFileReview } from './context/ReviewContext';

export { ReviewProviders } from './ReviewProviders';
export type { ReviewProvidersProps } from './ReviewProviders';
export { useOptionalApplySession } from './context/ReviewContext';

export {
  PreviewRenderingProvider,
  usePreviewRenderer,
  useDiagramRenderer,
} from './context/PreviewRenderingContext';
export type {
  PreviewRenderer,
  PreviewRenderProps,
  PreviewRenderingProviderProps,
} from './context/PreviewRenderingContext';
export { createDiagramRenderService } from './services/diagram-service';
export type { DiagramRenderRequest, DiagramRenderService } from './services/diagram-service';
export type { ContentPreview } from './services/content-preview';

export { ReviewServicesProvider, useReviewServices } from './context/ReviewServicesContext';
export type { ReviewServices } from './context/ReviewServicesContext';

// Scoped display commands, supplied automatically by ReviewProvider.
export { useReviewExpansion, useCommentDisclosure } from './context/ReviewDisplayContext';
export { useNavigationReview } from './context/ReviewContext';

export { useInteractionLock } from './hooks/useInteractionLock';

export { useReviewDraftWork, useReviewDraftGuard } from './hooks/useReviewDraft';
export { UnfinishedReviewDraftError } from './context/review-drafts';

export type { ReviewCommands } from './context/review-commands';
export { useReviewLoadState } from './context/ReviewLoadContext';
export type { ReviewLoadState } from './context/ReviewLoadContext';
export { ReviewRecovery } from './components/ReviewRecovery';
export { ReviewLoadRecovery } from './components/ReviewLoadRecovery';
export { ReviewDraftRecovery } from './components/Comments/ReviewDraftRecovery';

export { ReviewShortcutProvider, useReviewShortcutPolicy } from './context/ReviewShortcutContext';
export type { ReviewShortcutPolicy } from './context/ReviewShortcutContext';
export { ReviewShortcutToggle } from './components/ReviewShortcutToggle';
export { KeyboardNavigationManager } from './components/KeyboardNavigationManager';

export { ReviewShellErrorBoundary } from './components/ReviewShellErrorBoundary';
export type { ReviewShellErrorBoundaryProps } from './components/ReviewShellErrorBoundary';
export { useUnsavedReviewWork } from './hooks/useUnsavedReviewWork';
