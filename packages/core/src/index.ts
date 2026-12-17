// @self-review/core — Node.js API for diff parsing, git operations, XML serialization, and configuration

// Types
export type {
  ChangeType,
  DiffLineType,
  DiffLine,
  DiffHunk,
  DiffFile,
  DiffSource,
  Suggestion,
  SuggestionApplyRequest,
  SuggestionApplyOutcome,
  ApplyDestinationOutcome,
  Attachment,
  LineRange,
  ReviewComment,
  CommentSeverity,
  CommentConfidence,
  FileReviewState,
  ReviewState,
  CategoryDef,
  AppConfig,
  DiffLoadPayload,
  ResumeLoadPayload,
  OutputPathInfo,
  ExpandContextRequest,
  ExpandContextResponse,
  FindInPageRequest,
  FindInPageResult,
  VersionUpdateInfo,
  PayloadStats,
  ImageLoadResult,
  ReviewSourceIdentity,
  ReviewSourceMode,
  ReviewSourceSide,
  ReviewGuide,
  GuideProvenance,
  GuideGroup,
  GuideSlice,
  GuideNote,
  GuideSide,
  GuideLineRange,
  ResolvedGuideGroup,
  ResolvedGuideSlice,
} from './types';

// Diff parsing
export { parseDiff, parseDiffWithDiagnostics } from './diff-parser';
export { parseDiffWithDiagnosticsAsync } from './diff-parser-async';
export type { DiffParseResult, DiffParseOptions } from './diff-parser';

// Transport-neutral runtime review DTO validation
export { validateReviewState } from './review-state-validation';

// XML I/O
export { serializeReview, ASSET_DIR_NAME } from './xml-serializer';
export type {
  SerializedReview,
  SerializeOptions,
  PlannedAsset,
  AssetNamer,
} from './xml-serializer';
export { parseReviewXml, parseReviewXmlString } from './xml-parser';
export type { ParsedReview } from './xml-parser';
export { ReviewXmlError, XmlIllegalCharacterError } from './xml-errors';
export type { ReviewXmlErrorCode, XmlIllegalCharacterLocation } from './xml-errors';

// Review output publication (the one way review XML and attachments reach disk)
export { publishReview, inspectOutputPath, ReviewPublishError } from './review-publisher';
export type {
  ReviewPublishErrorCode,
  ReviewOutputOrigin,
  ReviewOutputTarget,
  PublishReviewOptions,
  PublishReviewResult,
} from './review-publisher';

// Attachment provenance
export {
  parseAttachmentReference,
  resolveAttachmentOrigins,
  authorizeAttachmentReference,
  readAssetFile,
  relocateAttachments,
  AttachmentRelocationError,
} from './attachment-origins';
export type {
  AttachmentOrigins,
  AttachmentReadResult,
  AttachmentReadOptions,
  AttachmentReadFailureReason,
} from './attachment-origins';

// No-follow filesystem primitives shared by every core writer
export {
  SafeFsError,
  nodeFsLayer,
  assertNoSymlinkAncestors,
  writeExclusiveNoFollow,
  atomicReplace,
  inspectReplaceTarget,
  snapshotIdentity,
  sameFile,
  classifyFsError,
} from './safe-fs';
export type {
  SafeFsErrorCode,
  FsLayer,
  FileIdentity,
  WriteExclusiveOptions,
  AtomicReplaceOptions,
  AtomicReplaceResult,
} from './safe-fs';
export { atomicReplaceAsync, nodeAsyncFsLayer } from './safe-fs-async';
export type { AtomicReplaceAsyncOptions, AsyncFsLayer, AsyncFileHandle } from './safe-fs-async';

// Line-anchor validation (shared by the resume importer and Apply)
export { validateLineAnchor, validateLineRange } from './anchor-validation';
export type { AnchorCheck, AnchorFields, AnchorSide, LineAnchor } from './anchor-validation';

// Walkthrough guide schema
export { GUIDE_XSD_SCHEMA } from './guide-schema';

// Walkthrough guide parsing and reconciliation
export { parseGuideXml, reconcileGuide, IMPLICIT_GUIDE_GROUP_NAME } from './guide-parser';
export type { GuideParseResult } from './guide-parser';

// Git operations
export {
  GitCommandError,
  runGitDiffAsync,
  getRepoRootAsync,
  getUntrackedFilesAsync,
  generateUntrackedDiffs,
  withParserCompatibleDiffArgs,
  PARSER_COMPATIBLE_GIT_CONFIG,
  PARSER_COMPATIBLE_DIFF_FLAGS,
} from './git';
export type { GitExecutionOptions } from './git';

// Forge providers (remote PR/MR conversation plane)
export {
  parseForgeUrl,
  ForgeCliUnavailableError,
  CommandCancelledError,
  isCommandCancelled,
} from './forge-provider';
export type {
  ForgeName,
  ForgeUrl,
  ForgeAnchorSide,
  ForgeThreadAnchor,
  ForgeThreadTurn,
  ForgeThread,
  FetchThreadsOptions,
  ForgeCommandResult,
  ForgeCommandOptions,
  ForgeCommandRunner,
  CommandCancelReason,
  ForgeProvider,
} from './forge-provider';

// Synthetic diffs (for non-git files/directories)
export {
  generateSyntheticDiffs,
  loadSyntheticFiles,
  generateSyntheticDiffsAsync,
  loadSyntheticFilesAsync,
} from './synthetic-diff';
export type {
  SyntheticDiffOptions,
  SyntheticDiffResult,
  AsyncSyntheticDiffOptions,
} from './synthetic-diff';

// Directory/file scanning
export { scanDirectory, scanFile } from './directory-scanner';
export type { SourceScanOptions, SourceScanResult } from './directory-scanner';

// Input safety budgets
export {
  MAX_SOURCE_ENTRIES,
  BINARY_SNIFF_BYTES,
  MAX_SOURCE_FILE_BYTES,
  MAX_SOURCE_TOTAL_BYTES,
  MAX_SOURCE_FILE_LINES,
  MAX_SOURCE_TOTAL_LINES,
  MAX_DIFF_FILES,
  MAX_DIFF_HUNKS,
  MAX_DIFF_DIAGNOSTICS,
  MAX_DIFF_DIAGNOSTIC_CHARS,
  MAX_GIT_DIFF_OUTPUT_BYTES,
  MAX_GUIDE_BYTES,
  MAX_RESUME_XML_BYTES,
  MAX_RESUME_ATTACHMENTS,
  MAX_REVIEW_ATTACHMENTS,
  MAX_PUBLICATION_ASSET_BYTES,
  MAX_IMAGE_BYTES,
  DEFAULT_SOURCE_BUDGETS,
  resolveSourceBudgets,
  formatBytes,
} from './input-budgets';
export type { SourceBudgets } from './input-budgets';
export { readFileWithinBudget, readFileWithinBudgetSync } from './bounded-read';
export type { BoundedReadOptions, BoundedReadResult } from './bounded-read';

// Source identity and snapshot reads of reviewed content
export {
  describeGitDiffSides,
  resolveGitSourceIdentity,
  resolveLocalSourceIdentity,
  resolveReviewedPathPrefix,
  rootRelativeReviewedPath,
  canonicalSourcePath,
} from './source-identity';
export type {
  GitDiffSideSpec,
  GitDiffSides,
  GitSourceIdentityOptions,
  LocalSourceIdentityOptions,
} from './source-identity';
export { authorizeReviewedPath, readReviewedContent } from './snapshot-reader';
export type {
  ReviewedSnapshot,
  ReviewedPathRefusal,
  ReviewedPathAuthorization,
  SnapshotReadFailure,
  SnapshotReadResult,
  SnapshotReadOptions,
} from './snapshot-reader';

// Per-call library diagnostics
export type { DiagnosticReporter } from './diagnostics';

// Configuration, with provenance
export { loadConfig, loadConfigWithProvenance } from './config';
export type {
  ConfigValueOrigin,
  ConfigProvenance,
  ConfigSource,
  LoadedConfig,
  LoadConfigOptions,
} from './config';

// Payload sizing
export {
  computePayloadStats,
  countTotalLines,
  getGitDiffStats,
  getGitDiffStatsResult,
} from './payload-sizing';

export type { GitDiffStats, GitDiffStatsResult } from './payload-sizing';

// Ignore filter
export { createIgnoreFilter } from './ignore-filter';

// File system utilities
export { checkWritability } from './fs-utils';

// Anchored suggestion application (writes a reviewed working file)
export { applySuggestion, applySuggestionAsync, isRepositoryControlPath } from './apply-suggestion';
export type {
  ApplyRefusalReason,
  ApplySuggestionOptions,
  ApplySuggestionAsyncOptions,
  ApplySuggestionRequest,
  ApplySuggestionApplied,
  ApplySuggestionRefused,
  ApplySuggestionResult,
} from './apply-suggestion';

// File type detection utilities
export {
  getLanguageFromPath,
  getRenderedTextMode,
  isHtmlFile,
  isMarkdownFile,
  isPreviewableImage,
  isPreviewableRenderedText,
  isPreviewableSvg,
} from './file-type-utils';
export type { RenderedTextMode } from './file-type-utils';

// GitHub forge provider (gh CLI backed)
export { createGitHubProvider } from './github-provider';

// Forge thread → ReviewComment mapper (remote PR/MR fetch direction)
export { mapThreadsToReviewComments, REVIEW_LEVEL_FILE_PATH } from './thread-mapper';

// GitLab forge provider (glab CLI backed)
export { createGitLabProvider } from './gitlab-provider';

// Clone-aware diff materializer (remote PR/MR git plane)
export {
  detectExistingClone,
  materialize,
  resolveRemoteDefaultBranch,
  defaultGitRunner,
  DEFAULT_GIT_COMMAND_TIMEOUT_MS,
  PinnedCommitUnavailableError,
} from './materializer';
export type {
  ExistingClone,
  MaterializeMode,
  MaterializeOptions,
  MaterializeResult,
  MaterializeTarget,
  PinnedRemoteShas,
  PinnedShaRole,
} from './materializer';

// Review session orchestration (transport agnostic; each handler takes the
// session it acts on and reads no module-scope state)
export {
  createReviewSession,
  preparePayload,
  getDiffLoad,
  loadImage,
  getFileHunks,
  getConfigLoad,
  submitReviewState,
  takeReviewState,
  readAttachment,
  recordResumedAttachments,
  getResumeLoad,
  expandContext,
  prepareDirectoryReview,
  commitReviewStart,
  commitDiffData,
  locateReviewedFile,
  resolveSourceBaseDir,
  resolveApplyDestination,
  applySuggestionForSession,
  applySuggestionForSessionAsync,
} from './review-handlers';
export type {
  ReviewSession,
  ReviewStartResult,
  ContextExpansionDependencies,
  ApplySuggestionForSessionAsyncOptions,
} from './review-handlers';

// Startup mode detection (git, directory, file, welcome)
export { determineMode, resolveStartupSource, resolveStartupSourceAsync } from './startup-mode';
export type { StartupSource } from './startup-mode';

// Guide mode: a lone guide path names the diff to review
export {
  detectGuideInvocation,
  detectGuideInvocationInArgs,
  loadGuideDocument,
  classifyGuideSource,
  rootIsInGuideNamespace,
  GuideModeError,
  GUIDE_NAMESPACE,
  GUIDE_SNIFF_BYTES,
} from './guide-mode';
export type {
  GuideModeErrorCode,
  GuideInvocation,
  GuidePrefixProbe,
  GuidePrefixResult,
  GuideDocumentReader,
  DetectGuideInvocationOptions,
  LoadGuideDocumentOptions,
  GuideSource,
} from './guide-mode';
export {
  resolveGuideRepository,
  computeDiffFingerprint,
  loadFingerprintedLocalReview,
  loadGuidedLocalReview,
  GUIDE_WORKING_TREE_CHANGED,
} from './guide-local';
export type {
  LocalGuideSource,
  ResolveGuideRepositoryOptions,
  FingerprintedLocalReview,
  GuidedLoadOptions,
  GuidedLocalReviewRequest,
  LoadedGuidedLocalReview,
} from './guide-local';

// Startup steps both front ends share
export {
  resolveOutputTarget,
  publishOptionsFor,
  resolveStartupDiffArgs,
  loadLocalReview,
  loadResumeDocument,
  adoptResumeDocument,
  ConfiguredDiffArgsError,
} from './startup';
export type { ResolvedDiffArgs, LoadedLocalReview } from './startup';

// Application flag extraction shared by both command lines
export {
  extractApplicationOptions,
  ApplicationOptionError,
  REVIEW_CLI_OPTIONS,
} from './cli-options';
export type { ApplicationOptionsSpec, ExtractedApplicationOptions } from './cli-options';

// Walkthrough guide sidecar discovery and tolerant loading
export { deriveGuidePath, resolveGuidePath, loadGuide } from './guide-loader';
export type { LoadGuideOptions } from './guide-loader';

// Git diff loading, staged/untracked defaulting, and argument normalisation
export { loadGitDiffWithUntracked, dedupeUntrackedByPath } from './git-diff-loader';
export type { LoadGitDiffOptions, LoadGitDiffResult, LoadedDiffText } from './git-diff-loader';
export { applyStagedUntrackedDefault } from './staged-untracked';
export {
  normalizeGitDiffArgs,
  tokenizeGitDiffArgs,
  formatGitDiffArgs,
  classifyGitDiffArgs,
  findUnsupportedGitDiffOptions,
  findWriteCapableGitDiffOptions,
  describeDiffPathRelativity,
  consumesNextArgument,
} from './git-diff-args';
export type { DiffPathRelativity } from './git-diff-args';

// Remote PR/MR session bootstrap and the load/filter/map step shared with fetch-comments
export {
  startRemoteSession,
  loadRemoteReview,
  bootstrapRemoteDiff,
  mergeRemoteThreads,
  applyRemoteProvenance,
  computeRemoteDrift,
  defaultRemoteSessionDeps,
} from './remote-mode';
export type {
  MaterializedRemoteSession,
  RemoteSession,
  RemoteSessionDeps,
  RemoteLifetimeOptions,
  StartRemoteSessionOptions,
  RemoteReviewLoad,
  RemoteBootstrapResult,
  RemoteBootstrapOptions,
} from './remote-mode';

// Headless fetch-comments orchestrator
export { buildRemoteReviewState, runFetchComments } from './fetch-comments';
export type {
  FetchCommentsDeps,
  BuildRemoteReviewStateArgs,
  FetchCommentsOptions,
} from './fetch-comments';

export { decodeSuggestionApplyRequest, MAX_CONTEXT_LINES } from './review-request-validation';
export type { RequestDecodeResult } from './review-request-validation';

// Focused read capabilities; all existing filesystem exports above remain available.
export { readContainedFileBounded } from './safe-fs-async';
export { nodeReadFsLayer, boundedReadFsFromSync } from './safe-fs-read';
export type {
  AsyncReadHandle,
  AsyncReadFsLayer,
  BoundedAsyncReadFsLayer,
  SyncReadFsLayer,
} from './safe-fs-read';

export type { SourceReadFsLayer, ScanFsLayer, ScanEntry, ScanDirectoryHandle } from './scan-fs';
export { nodeScanFsLayer } from './node-scan-fs';

export { nodePublicationFileSystem } from './publication-fs';
export type { PublicationFileSystem, PublicationInspection } from './publication-fs';
export { nodeTemporaryCloneStorage } from './materializer';
export type { TemporaryCloneStorage } from './materializer';
export { nodeApplyDestinationInspection } from './review-suggestions';
export type { ApplyDestinationInspection, SuggestionOperationOptions } from './review-suggestions';

export { loadGitReviewSnapshot } from './loaded-git-review';
export type { GitSnapshotDependencies } from './loaded-git-review';

export type { LoadedReview } from './loaded-snapshot';
export { loadedReviewIdentity, loadedReviewPaths } from './loaded-snapshot';
export { readLoadedReviewContent } from './snapshot-reader';
export { commitLoadedReview } from './review-session';
export type { LocalReviewDependencies, LocalReviewLoadOptions } from './startup';
export { resolveLocalSourceIdentityAsync } from './source-identity';
export type { LocalSourcePaths } from './source-identity';
