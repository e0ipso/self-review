// @self-review/types — Shared TypeScript type definitions.
// Zero runtime dependencies. Used by @self-review/core, @self-review/react,
// and the Electron app's src/shared/types.ts.

// ===== Git Diff Types =====

export type ChangeType = 'added' | 'modified' | 'deleted' | 'renamed' | 'copied';

export type DiffLineType = 'context' | 'addition' | 'deletion';

export interface DiffLine {
  type: DiffLineType;
  oldLineNumber: number | null;
  newLineNumber: number | null;
  content: string;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface DiffFile {
  oldPath: string;
  newPath: string;
  changeType: ChangeType;
  isBinary: boolean;
  hunks: DiffHunk[];
  isUntracked?: boolean;
  contentLoaded?: boolean;
  /** Set when a safety budget stopped the loader reading this file; `hunks` is then empty and this is shown instead. */
  omittedReason?: string;
}

// ===== Diff Source Types =====

export type DiffSource =
  | { type: 'git'; gitDiffArgs: string; repository: string }
  | { type: 'directory'; sourcePath: string }
  | { type: 'file'; sourcePath: string }
  | { type: 'welcome' }
  | { type: 'loading' };

// ===== Review Source Identity =====

export type ReviewSourceMode = 'git' | 'directory' | 'file' | 'remote';

/**
 * One side of a review's comparison, readable again later. A commit's SHA is resolved at load time.
 * `none` has no content; a read from `unknown` fails visibly rather than falling back to the working tree.
 */
export type ReviewSourceSide =
  | { kind: 'working-tree' }
  | { kind: 'index' }
  | { kind: 'commit'; sha: string }
  | { kind: 'directory' }
  | { kind: 'file'; path: string }
  | { kind: 'none' }
  | { kind: 'unknown'; reason: string };

/** What a session reviews, recorded once at commit. Reads and path authorization resolve against this, never the cwd. */
export interface ReviewSourceIdentity {
  mode: ReviewSourceMode;
  /** Physical directory (symlinks resolved) every reviewed path is relative to. */
  sourceRoot: string;
  invocationCwd: string;
  gitDiffArgv: string[];
  /** `/`-separated directory under `sourceRoot` that reviewed paths are relative to; empty except for `--relative` git reviews. */
  pathPrefix: string;
  oldSide: ReviewSourceSide;
  newSide: ReviewSourceSide;
  /** Empty-tree object id in this repository's hash format, for an unborn staged comparison. */
  emptyTreeSha?: string;
  /** Internal per-file snapshots for synthetic additions mixed into a git comparison. */
  fileSources?: ReadonlyMap<string, { oldSide: ReviewSourceSide; newSide: ReviewSourceSide }>;
}

// ===== Review State Types =====

export interface Suggestion {
  originalCode: string;
  proposedCode: string;
}

export interface Attachment {
  id: string;
  fileName: string;
  mediaType: string;
  data?: ArrayBuffer; // Present in-memory during session, stripped before XML serialization
}

export interface LineRange {
  side: 'old' | 'new';
  start: number;
  end: number;
}

/**
 * How consequential a finding is if it is real, most to least.
 * See SeverityEnum in self-review-v3.xsd for the semantics of each value.
 */
export type CommentSeverity = 'critical' | 'major' | 'minor' | 'info';

/**
 * How sure the author is that a finding is real, most to least.
 * See ConfidenceEnum in self-review-v3.xsd for the semantics of each value.
 */
export type CommentConfidence = 'high' | 'medium' | 'low';

/**
 * The forge hosting a remote pull/merge request.
 * See RemoteForgeEnum in self-review-v3.xsd.
 */
export type RemoteForge = 'github' | 'gitlab';

/**
 * One turn in the conversation about a comment.
 *
 * A reply is deliberately thin. It carries no category, no severity, no
 * confidence and no suggestion: all four are properties of the finding, and
 * the finding is the root comment. A counter-proposal goes in `body` as a
 * fenced code block.
 *
 * Ordering is positional. The array order is the document order is the
 * conversation order, in all three directions. Nothing sorts replies.
 */
export interface Reply {
  /**
   * In-memory render key only. Like `ReviewComment.id`, this is regenerated
   * on every parse and is never written to XML — the tree supplies parent
   * linkage and document order supplies ordering, so nothing needs naming.
   */
  id: string;
  body: string;
  /** Absent means the human reviewer, present means a bot or LLM. */
  author?: string;
  attachments?: Attachment[];
  /**
   * Identifier of the remote comment this reply was fetched from, in the
   * forge's own id space (see `ReviewState.remoteForge`). Undefined for
   * replies authored locally. Never an ordering signal: array order stays
   * conversation order.
   */
  remoteId?: string;
}

export interface ReviewComment {
  id: string;
  /**
   * Path of the reviewed file. `''` (`REVIEW_LEVEL_FILE_PATH` in core) marks a
   * review-level comment; see `ReviewState.reviewLevelComments`.
   */
  filePath: string;
  lineRange: LineRange | null; // null = file-level or review-level comment
  body: string;
  category: string;
  suggestion: Suggestion | null;
  author?: string;
  // Thresholding signals. Undefined means the author took no position, and a
  // consumer must treat that as below any floor it applies.
  severity?: CommentSeverity;
  confidence?: CommentConfidence;
  orphaned?: boolean; // for --resume-from conflict handling
  attachments?: Attachment[];
  /** Ordered conversation turns on this comment. Undefined when there are none. */
  replies?: Reply[];
  /**
   * Identifier of the remote discussion thread or comment this comment was
   * fetched from, in the forge's own id space (see `ReviewState.remoteForge`).
   * Undefined for comments authored locally.
   */
  remoteId?: string;
}

export interface FileReviewState {
  path: string;
  changeType: ChangeType;
  viewed: boolean;
  comments: ReviewComment[];
}

export interface ReviewState {
  timestamp: string;
  source: DiffSource;
  files: FileReviewState[];
  /**
   * Review-level comments, in document order: feedback about the change as a
   * whole, or about code the diff does not touch. They serialize as
   * `<comment>` children of `<review>`, before every `<file>`.
   *
   * Each entry is a `ReviewComment` with `filePath: ''`
   * (`REVIEW_LEVEL_FILE_PATH` in core), `lineRange: null` and
   * `suggestion: null`. Replies, attachments, author, severity, confidence and
   * `remoteId` work as on file comments. A location outside the diff goes in
   * `body` as plain text, such as `utils/retry.ts:40`. The `''` marker is what
   * tells these apart in flat comment lists such as
   * `ResumeLoadPayload.comments`; no `FileReviewState` has `path: ''`.
   *
   * Undefined and `[]` both mean none, and neither changes the serialized
   * document.
   */
  reviewLevelComments?: ReviewComment[];
  // Remote provenance. Set only for a review taken against a remote PR/MR;
  // a purely local review carries none of these, and absent behaves like
  // absent severity/confidence: the serializer omits the attribute and the
  // parser leaves the field undefined.
  /** URL of the remote pull/merge request under review. */
  remoteUrl?: string;
  /** Commit SHA the remote diff was computed from, for drift detection. */
  remoteBaseSha?: string;
  /** Commit SHA of the remote PR/MR head at fetch time, for drift detection. */
  remoteHeadSha?: string;
  /** Which forge hosts the remote PR/MR. Names the id space of remoteId values. */
  remoteForge?: RemoteForge;
}

// ===== Remote PR/MR Session Types =====

/**
 * Provenance and status of a remote PR/MR session, recorded at
 * materialization time. Rides on `DiffLoadPayload.remote` so the renderer
 * can display remote context; the main process injects the same provenance
 * into the submitted `ReviewState` before serialization, so the renderer
 * never needs to copy these fields back.
 */
export interface RemoteSessionInfo {
  /** URL of the remote pull/merge request under review. */
  remoteUrl: string;
  /** Resolved SHA of the PR/MR base branch tip. */
  remoteBaseSha: string;
  /** Live SHA of the PR/MR head at materialization time. */
  remoteHeadSha: string;
  /** Which forge hosts the PR/MR. */
  remoteForge: RemoteForge;
  /**
   * False when the forge CLI was unavailable and discussion threads could
   * not be fetched; the review still opens fully (diff only).
   */
  threadSyncAvailable: boolean;
  /**
   * True when the diff was materialized into a temporary clone the app
   * removes on exit, false when it reused a clone the user already owns.
   *
   * The distinction is a write boundary, not a detail: PRD Section 5.4.8
   * bars applying a suggestion inside a temporary clone, so a front end
   * branches on this to ask for a destination directory first.
   */
  temporaryClone: boolean;
}

/**
 * Drift comparison between a resumed document's recorded remote head SHA
 * and the live head SHA observed at materialization. Sent only when a
 * `--resume-from` document carries `remote-head-sha` in a remote session.
 */
export interface RemoteDriftInfo {
  /** `remote-head-sha` recorded in the resumed document. */
  recordedHeadSha: string;
  /** Live head SHA from this session's materialization. */
  liveHeadSha: string;
  /** True when the two SHAs differ (the PR/MR moved since the review). */
  drifted: boolean;
}

/**
 * Result of the `remote:open-url` channel (Renderer → Main, invoke).
 * On success the main process pushes `diff:load` (and `resume:load` when
 * threads were fetched) to the requesting window before resolving.
 */
export type RemoteOpenUrlResult = { ok: true } | { ok: false; error: string };

// ===== Walkthrough Guide Types =====
// The guide is a read-only sidecar (self-review-guide-v2.xsd) generated
// before the review starts. It labels and orders files, and line ranges
// within them, for orientation; it can never hide them. The XSD documents
// the vocabulary and the tolerance contract.

/** The diff side a guide line number refers to: `new` for added and context lines, `old` for deleted lines. */
export type GuideSide = 'new' | 'old';

/** A 1-based, inclusive line range on one side of the diff. `start` is never greater than `end`. */
export interface GuideLineRange {
  start: number;
  end: number;
}

/**
 * A short insight anchored to one line of its slice's file, shown inline in
 * the diff. A note whose anchor matches no line shown in its slice is shown
 * at the top of the slice instead of being dropped.
 */
export interface GuideNote {
  /** 1-based line number on `side`. */
  line: number;
  /** Diff side of the anchor line; `new` when the guide omits it. */
  side: GuideSide;
  /** Plain prose explaining what the line does or why it matters. */
  text: string;
  /**
   * One verification prompt the reviewer can tick off. Check state is
   * session-local and never written to review.xml.
   */
  check?: string;
}

/**
 * One file, or part of one file, inside a guide group. The path must match a
 * diff file (repository-relative, same convention as review.xml); slices
 * whose path matches nothing in the diff are silently dropped by the
 * consumer. Without a range the slice covers the whole file; a range claims
 * the diff hunks whose span on that side intersects it, and the first slice
 * to claim a hunk keeps it. The same path may appear in several slices.
 */
export interface GuideSlice {
  /** File path relative to the repository root. For renames, the new path. */
  path: string;
  /** One-line description of the role this file, or this part of it, plays in the change. */
  description: string;
  /** New-side range; absent when the slice gives none. */
  newLines?: GuideLineRange;
  /** Old-side range; absent when the slice gives none. */
  oldLines?: GuideLineRange;
  /** Line-anchored insights, in document order. Empty when the slice has none. */
  notes: GuideNote[];
}

/**
 * A named chapter of related slices in the walkthrough. Groups are labels
 * for orientation, never suppressions: every group and every slice in it is
 * shown. Array position is reading order.
 */
export interface GuideGroup {
  /** Short display name shown as the chapter heading, e.g. "Core change". */
  name: string;
  /** One line explaining why these changes form a group and what to look for. */
  rationale: string;
  /** The slices in this group, in reading order. At least one entry. */
  slices: GuideSlice[];
}

/**
 * A parsed v2 walkthrough guide. Files in the diff that no slice mentions,
 * and hunks that no slice claims, are presented by the consumer in an
 * implicit trailing "Everything else" group; that group is derived and never
 * part of this state.
 */
export interface ReviewGuide {
  /**
   * Review-level orientation prose shown before the first chapter. Markdown;
   * may include a fenced code block labelled "mermaid" for a diagram.
   * Absent when the guide has no overview.
   */
  overview?: string;
  /** Ordered reading groups. Array position is reading order. */
  groups: GuideGroup[];
  /** The diff the guide describes; absent when the root carries none of it. */
  provenance?: GuideProvenance;
}

/**
 * The guide root's diff-identity attributes, each present only when the guide gives it. Guide mode
 * checks which combinations load; see GuideType in self-review-guide-v2.xsd.
 */
export interface GuideProvenance {
  /** Display label only. */
  gitDiffArgs?: string;
  /** Repository root hint. */
  repository?: string;
  baseSha?: string;
  headSha?: string;
  diffFingerprint?: string;
  remoteUrl?: string;
  remoteForge?: RemoteForge;
  remoteBaseSha?: string;
  remoteHeadSha?: string;
}

/**
 * One slice inside a resolved display group. It carries the same data as
 * {@link GuideSlice}, but the description is optional: the whole-file
 * slices of the implicit "Everything else" group have no guide-authored
 * one-liner.
 */
export interface ResolvedGuideSlice {
  /** File path relative to the repository root. For renames, the new path. */
  path: string;
  /** One-line description from the guide; absent for implicit-group slices. */
  description?: string;
  /** New-side range; absent for whole-file slices. */
  newLines?: GuideLineRange;
  /** Old-side range; absent for whole-file slices. */
  oldLines?: GuideLineRange;
  /** Line-anchored insights; empty for implicit-group slices. */
  notes: GuideNote[];
}

/**
 * A display group produced by reconciling a {@link ReviewGuide} with the
 * actual diff file list. Slices whose path is missing from the diff are
 * dropped, a group left without slices is dropped, every slice of a file
 * split across groups is kept, and diff files no slice mentions land as
 * whole-file slices in a terminal implicit group (in diff order) marked
 * with `implicit: true` so the UI can label it. Hunk-level ownership is
 * resolved by the consumer.
 */
export interface ResolvedGuideGroup {
  /** Display name for the chapter heading. */
  name: string;
  /** One-line rationale from the guide; absent for the implicit group. */
  rationale?: string;
  /** True only for the derived trailing "Everything else" group. */
  implicit: boolean;
  /** The slices shown under this group, in display order. Never empty. */
  slices: ResolvedGuideSlice[];
}

// ===== Configuration Types =====

export interface CategoryDef {
  name: string;
  description: string;
  color: string;
}

export interface AppConfig {
  theme: 'light' | 'dark' | 'system';
  diffView: 'split' | 'unified';
  fontSize: number;
  outputFormat: string;
  outputFile: string;
  ignore: string[];
  categories: CategoryDef[];
  defaultDiffArgs: string;
  showUntracked: boolean;
  showUntrackedExplicit: boolean;
  wordWrap: boolean;
  maxFiles: number;
  maxTotalLines: number;
}

// ===== IPC Payload Types =====

export interface DiffLoadPayload {
  files: DiffFile[];
  source: DiffSource;
  isLargePayload?: boolean;
  /** What the loader could not show faithfully, one message each. Diagnostics with no files is a failed load, not "no changes". */
  diagnostics?: string[];
  /**
   * Present only for a remote PR/MR session. After materialization, remote
   * mode is git mode: `source` stays `type: 'git'` with `repository` set to
   * the materialized clone's root, and this field carries the remote
   * provenance and thread-sync status alongside it.
   */
  remote?: RemoteSessionInfo;
}

export interface ResumeLoadPayload {
  /**
   * Comments to restore, as one flat list. In a remote session this includes
   * fetched forge threads mapped to `ReviewComment`s. Review-level comments
   * (a resumed document's `<review>/<comment>` elements, and forge threads
   * with no file anchor) carry `filePath: ''` (`REVIEW_LEVEL_FILE_PATH`), no
   * line range and no suggestion. The renderer keeps them in
   * `ReviewState.reviewLevelComments`, so they save as review-level
   * `<comment>` elements, never as a `<file>`.
   */
  comments: ReviewComment[];
  /** Paths the prior review marked as done. Absent when nothing was marked. */
  viewedFiles?: string[];
  /**
   * Remote head drift, present only when a resumed document recorded a
   * `remote-head-sha` in a remote session. See {@link RemoteDriftInfo}.
   */
  remoteDrift?: RemoteDriftInfo;
  /** One line per resumed comment downgraded to file-level feedback (unusable anchor or unappliable suggestion). */
  importDiagnostics?: string[];
}

/**
 * Payload for the `guide:load` channel (Main → Renderer). Sent only when a
 * valid v2 walkthrough guide sidecar was discovered; carries display-ready
 * data — the overview plus groups already reconciled against the parsed
 * diff's file list — so the renderer stays free of tolerance logic.
 * Metadata only (paths, names, descriptions, line ranges, notes), bounded by
 * the guide input budget: safe to send in large-payload mode.
 */
export interface GuideLoadPayload {
  /** Review-level orientation prose (Markdown, optionally Mermaid). */
  overview?: string;
  /** Resolved display groups, in reading order. */
  groups: ResolvedGuideGroup[];
}

// ===== Output Path Types =====

export interface OutputPathInfo {
  resolvedOutputPath: string;
  outputPathWritable: boolean;
}

// ===== Expand Context Types =====

export interface ExpandContextRequest {
  filePath: string;
  contextLines: number;
}

export interface ExpandContextResponse {
  hunks: DiffHunk[];
  totalLines: number;
}

// ===== Find in Page Types =====

export interface FindInPageRequest {
  text: string;
  forward: boolean;
  findNext: boolean;
}

export interface FindInPageResult {
  activeMatchOrdinal: number;
  matches: number;
  finalUpdate: boolean;
}

// ===== Version Update Types =====

export interface VersionUpdateInfo {
  latestVersion: string;
  releaseUrl: string;
}

// ===== Image Preview Types =====

export type ImageLoadResult = { dataUri: string } | { error: string };

// ===== Payload Guard Types =====

export interface PayloadStats {
  fileCount: number;
  totalLines: number;
  exceedsFiles: boolean;
  exceedsLines: boolean;
  exceedsAny: boolean;
}

// ===== Suggestion Apply Types =====
//
// The contract between the review UI and whatever host can write files.
// It is deliberately narrower and looser than the apply engine's own result
// type in @self-review/core. Narrower: the front end is handed no absolute
// path, so the host projects the engine result onto this shape rather than
// forwarding it. Looser: the UI never switches on a reason, it renders the
// sentence the engine already wrote, and the host refuses for reasons the
// engine cannot see, having no writable destination for one. So `reason` is
// a plain string here rather than the engine's closed union.

/** One apply attempt, as the UI knows it. The host names the destination. */
export interface SuggestionApplyRequest {
  /** Path of the file to modify, relative to the review's source root. */
  filePath: string;
  /** The comment's anchor. `null` (file-level) is always refused. */
  lineRange: LineRange | null;
  suggestion: Suggestion;
}

export interface SuggestionApplyApplied {
  status: 'applied';
  /** Echoed from the request, so a caller can attribute the result. */
  filePath: string;
  /** How many on-disk lines the proposal replaced. */
  replacedLines: number;
}

export interface SuggestionApplyRefused {
  status: 'refused';
  filePath: string;
  /** Stable machine-readable reason, for logs and tests. Never file content. */
  reason: string;
  /** One sentence naming the refusal, safe to show to the reviewer. */
  detail: string;
}

export type SuggestionApplyOutcome = SuggestionApplyApplied | SuggestionApplyRefused;

/**
 * The destination directory an apply writes into was named by the user.
 * Only a temporary-clone review needs one; every other review already has
 * a destination the user controls.
 */
export interface ApplyDestinationChosen {
  status: 'chosen';
  /** Absolute directory every later apply in this session resolves against. */
  destinationRoot: string;
}

/** The user dismissed the picker. Nothing changed. */
export interface ApplyDestinationCancelled {
  status: 'cancelled';
}

/** The picked directory cannot be written into. Nothing changed. */
export interface ApplyDestinationRejected {
  status: 'rejected';
  /** Stable machine-readable reason, for logs and tests. Never a file path. */
  reason: string;
  /** One sentence naming the rejection, safe to show to the reviewer. */
  detail: string;
}

export type ApplyDestinationOutcome =
  | ApplyDestinationChosen
  | ApplyDestinationCancelled
  | ApplyDestinationRejected;

/** Optional desktop publication protocol. Success is sent before the caller acknowledges receipt
 * and allows shutdown. A rejection is not a promise that publication did not commit.
 */
export type ReviewSaveResult =
  | { status: 'saved'; receipt: string }
  | { status: 'failed'; message: string; detail: string }
  | { status: 'busy' };

/** Resolved once by the host, shared by native and renderer presentation. */
export interface ApplicationLocale {
  locale: string;
  direction: 'ltr' | 'rtl';
}

/** Chromium find-session actions. Desktop retains its legacy string bridge signature. */
export type FindInPageAction = 'clearSelection' | 'keepSelection' | 'activateSelection';
/** Optional per-operation read cancellation. Legacy adapter methods remain usable on old hosts. */
export interface ReviewReads {
  loadFileContent?: (filePath: string, signal: AbortSignal) => Promise<DiffHunk[] | null>;
  loadImage?: (filePath: string, signal: AbortSignal) => Promise<ImageLoadResult>;
  readAttachment?: (reference: string, signal: AbortSignal) => Promise<ArrayBuffer | null>;
  expandContext?: (
    request: ExpandContextRequest,
    signal: AbortSignal
  ) => Promise<ExpandContextResponse | null>;
}

/** Closed read allowlist. Signals stay in their process; cancellation names one request. */
export type DesktopReadRequest = {
  /** Positive decimal safe integer, monotonic across adapters in one renderer document. */
  id: string;
} & (
  | { kind: 'file'; filePath: string }
  | { kind: 'image'; filePath: string }
  | { kind: 'attachment'; reference: string }
  | { kind: 'context'; request: ExpandContextRequest }
);

export type DesktopReadResult =
  | { kind: 'file'; hunks: DiffHunk[] | null }
  | { kind: 'image'; image: ImageLoadResult }
  | { kind: 'attachment'; data: ArrayBuffer | null }
  | { kind: 'context'; context: ExpandContextResponse | null }
  | { kind: 'error'; message: string; code: string };

/** A rejected pushed load never substitutes an empty successful payload. */
export interface ContentLoadRefusal {
  kind: 'diff' | 'config' | 'resume';
  message: string;
}
