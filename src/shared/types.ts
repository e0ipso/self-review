// Re-export all types from the canonical source in @self-review/types.
// This file exists for backward compatibility — all src/ code imports from here.
export type {
  ReviewReads,
  DesktopReadRequest,
  DesktopReadResult,
  ContentLoadRefusal,
  ReviewSaveResult,
  ApplicationLocale,
  ChangeType,
  DiffLineType,
  DiffLine,
  DiffHunk,
  DiffFile,
  DiffSource,
  Suggestion,
  Attachment,
  LineRange,
  Reply,
  ReviewComment,
  CommentSeverity,
  CommentConfidence,
  RemoteForge,
  RemoteSessionInfo,
  RemoteDriftInfo,
  ReviewSourceIdentity,
  ReviewSourceMode,
  ReviewSourceSide,
  RemoteOpenUrlResult,
  FileReviewState,
  ReviewState,
  CategoryDef,
  AppConfig,
  DiffLoadPayload,
  ResumeLoadPayload,
  GuideLoadPayload,
  OutputPathInfo,
  ExpandContextRequest,
  ExpandContextResponse,
  FindInPageAction,
  FindInPageRequest,
  FindInPageResult,
  VersionUpdateInfo,
  PayloadStats,
  ImageLoadResult,
  ReviewGuide,
  GuideGroup,
  GuideSlice,
  GuideNote,
  GuideSide,
  GuideLineRange,
  ResolvedGuideGroup,
  ResolvedGuideSlice,
  SuggestionApplyRequest,
  SuggestionApplyOutcome,
  ApplyDestinationOutcome,
} from '../../packages/types/src/index';

// ===== Electron API (preload bridge) =====
// Electron-specific — not part of @self-review/types.

/** Application metadata shown in the About dialog. */
export interface AppInfo {
  /** App version, from package.json via app.getVersion(). */
  version: string;
  /** App icon as a base64 data URI, or null if it could not be loaded. */
  iconDataUri: string | null;
}

import type {
  DesktopReadRequest,
  DesktopReadResult,
  ContentLoadRefusal,
  ReviewSaveResult,
  ApplicationLocale,
  DiffLoadPayload,
  AppConfig,
  OutputPathInfo,
  ResumeLoadPayload,
  GuideLoadPayload,
  ReviewState,
  ExpandContextRequest,
  ExpandContextResponse,
  FindInPageRequest,
  FindInPageResult,
  VersionUpdateInfo,
  DiffHunk,
  ImageLoadResult,
  RemoteOpenUrlResult,
  SuggestionApplyRequest,
  SuggestionApplyOutcome,
  ApplyDestinationOutcome,
} from '../../packages/types/src/index';
import type {
  MenuCommand,
  MenuPosition,
  UndoCommand,
  UndoMenuState,
  WindowChromeState,
} from './window-chrome';
export type {
  MenuCommand,
  MenuPosition,
  UndoCommand,
  UndoMenuState,
  WindowChromeState,
} from './window-chrome';

/** Subscriptions have independent, idempotent disposers. Invocations are never replayed.
 * Writes keep their main-process owner until the final result, without a retryable timeout.
 */
export interface ElectronAPI {
  /** Optional correlated reads. No AbortSignal crosses structured clone. */
  readContent?: (request: DesktopReadRequest) => Promise<DesktopReadResult>;
  cancelContentRead?: (requestId: string) => void;
  onContentRefused?: (callback: (failure: ContentLoadRefusal) => void) => () => void;
  requestDiffData: () => void;
  onDiffLoad: (callback: (payload: DiffLoadPayload) => void) => () => void;
  requestConfig: () => void;
  onConfigLoad: (
    callback: (payload: AppConfig, outputPathInfo?: OutputPathInfo) => void
  ) => () => void;
  requestResumeData: () => void;
  onResumeLoad: (callback: (payload: ResumeLoadPayload) => void) => () => void;
  onGuideLoad: (callback: (payload: GuideLoadPayload) => void) => () => void;
  submitReview: (state: ReviewState) => void;
  onCloseRequested: (callback: () => void) => () => void;
  saveAndQuit: () => void;
  /** Optional acknowledged state handoff, never publication. */
  handoffReview?: (state: ReviewState) => Promise<void>;
  /** Publish one snapshot. No close until acknowledgeReviewSave receives its receipt. */
  saveReview?: (state: ReviewState) => Promise<ReviewSaveResult>;
  getSaveResult?: () => Promise<ReviewSaveResult | null>;
  acknowledgeReviewSave?: (receipt: string) => void;
  /** Legacy save failure notification; older peers may omit it. */
  onSaveFailed?: (callback: () => void) => () => void;
  getApplicationLocale?: () => Promise<ApplicationLocale>;
  readAttachment: (filePath: string) => Promise<ArrayBuffer | null>;
  discardAndQuit: () => void;
  pickDirectory: () => Promise<string | null>;
  startDirectoryReview: (path: string) => Promise<void>;
  /** Native open dialog for a walkthrough guide; only its result can be opened. */
  pickGuideFile: () => Promise<string | null>;
  /** Open the guide `pickGuideFile` returned and load the diff it pins. */
  openGuide: (path: string) => Promise<RemoteOpenUrlResult>;
  expandContext: (request: ExpandContextRequest) => Promise<ExpandContextResponse | null>;
  changeOutputPath: () => Promise<OutputPathInfo | null>;
  onOutputPathChanged: (callback: (info: OutputPathInfo) => void) => () => void;
  findInPage: (request: FindInPageRequest) => void;
  stopFindInPage: (action: string) => void;
  onFindResult: (callback: (result: FindInPageResult) => void) => () => void;
  requestVersionUpdate: () => void;
  onVersionUpdate: (callback: (info: VersionUpdateInfo) => void) => () => void;
  onShowAbout: (callback: () => void) => () => void;
  getAppInfo: () => Promise<AppInfo>;
  openExternal: (url: string) => Promise<void>;
  loadFileContent: (filePath: string) => Promise<DiffHunk[] | null>;
  loadImage: (filePath: string) => Promise<ImageLoadResult>;
  openRemoteUrl: (url: string) => Promise<RemoteOpenUrlResult>;
  applySuggestion: (request: SuggestionApplyRequest) => Promise<SuggestionApplyOutcome>;
  chooseApplyDestination: () => Promise<ApplyDestinationOutcome>;
  /** Mirror theme, view state and the reviewed path into the native window and menu. */
  setWindowChrome: (state: WindowChromeState) => void;
  /** Native menu commands for the review window. */
  onMenuCommand: (callback: (command: MenuCommand) => void) => () => void;
  /** Open the application menu at a window point; hosts without a menu bar use it. */
  showApplicationMenu: (position: MenuPosition) => void;
  /** Mirror what Edit › Undo can restore into the native menu. */
  setUndoState: (state: UndoMenuState) => void;
  /** Edit › Undo while it offers to restore deleted feedback. */
  onUndoCommand: (callback: (command: UndoCommand) => void) => () => void;
}

/**
 * The bridge the first-party preload exposes. `PRELOAD_BINDINGS` binds every `ElectronAPI`
 * member, including the ones the public type keeps optional, so the bundled renderer can rely
 * on all of them. The optional markers stay on `ElectronAPI` for existing consumers of that type.
 */
export type DesktopBridge = Required<ElectronAPI>;

// Renderer reads go through the correlated, cancellable read channel.
export type DesktopContentAPI = Pick<DesktopBridge, 'readContent' | 'cancelContentRead'>;
export type DesktopFindAPI = Pick<ElectronAPI, 'findInPage' | 'onFindResult'> & {
  stopFindInPage: (action: import('../../packages/types/src/index').FindInPageAction) => void;
};

/** Static facts about the desktop host, exposed by the preload beside `electronAPI`. */
export interface DesktopHostInfo {
  platform: 'darwin' | 'linux';
}

declare global {
  interface Window {
    electronAPI: DesktopBridge;
    desktopHost?: DesktopHostInfo;
  }
}
