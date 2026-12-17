// Resolve one review session the way the desktop does. Each phase below cites
// the phase of `initializeApp` (src/main/main.ts) it mirrors; the shared decisions are core's startup module.
//
// Two orderings are load-bearing: everything resolves before the caller opens
// the listener, so no request races a half-built session; and the guide lands
// on the session during startup, since `GET /api/diff` answers from there.
//
// A guide loads only in guide mode, from the path the reviewer named. Serve has
// no remote mode, so a PR/MR guide is refused before anything loads.
//
// The desktop's large-payload prompt and directory picker are native dialogs
// with no browser equivalent, so the first becomes automatic and the second
// becomes a startup error.

import { nonThrowingReporter } from './diagnostic-reporter';
import { resolve } from 'node:path';
import {
  classifyGuideSource,
  commitDiffData,
  computePayloadStats,
  countTotalLines,
  createReviewSession,
  resolveOutputTarget,
  resolveStartupDiffArgs,
} from '@self-review/core';
import type * as core from '@self-review/core';
import type { resolveCompatibleStartupSource } from './startup-compatibility';
import type {
  AppConfig,
  GitExecutionOptions,
  LoadedConfig,
  LoadedLocalReview,
  ReviewOutputTarget,
  ReviewSession,
} from '@self-review/core';
import { detectServeInvocation } from './args';
import type { ServeArgs } from './args';
import type { loadResumeDocumentAsync } from './resume-document-loader';

export interface ServeStartup {
  /** Carries the source identity every path-taking route authorizes against (audit A6). */
  session: ReviewSession;
  /** Fixed for the process lifetime. */
  output: ReviewOutputTarget;
}

/** The effects startup uses, independent of the process environment and transport. */
export interface StartupOperations {
  loadConfigWithProvenance: typeof core.loadConfigWithProvenance;
  inspectOutput: (output: ReviewOutputTarget) => ReturnType<typeof core.inspectOutputPath>;
  resolveSource: typeof resolveCompatibleStartupSource;
  loadLocalReview: typeof core.loadLocalReview;
  /** Selected once at composition; absent with Core 2.0.4 or original injected operations. */
  commitLoadedReview?: typeof core.commitLoadedReview;
  loadResumeDocument: typeof core.loadResumeDocument;
  /** First-party cancellable parsing. Omitted by original injected operation sets. */
  loadResumeDocumentAsync?: typeof loadResumeDocumentAsync;
  /** Sidecar discovery; startup no longer calls it. */
  loadGuide: typeof core.loadGuide;
  loadGuideDocument: typeof core.loadGuideDocument;
  loadGuidedLocalReview: typeof core.loadGuidedLocalReview;
}

/** Serve has no remote mode, so it cannot load the PR/MR snapshot a remote guide pins. */
export class RemoteGuideRefusedError extends Error {
  readonly code = 'remote-guide-unsupported';
  readonly guidePath: string;

  constructor(guidePath: string) {
    super(
      `Refusing guide ${guidePath}: PR/MR guides are supported only in the desktop app. ` +
        `Open it with \`self-review ${guidePath}\`.`
    );
    this.name = 'RemoteGuideRefusedError';
    this.guidePath = guidePath;
  }
}

/** What either startup mode loaded. */
interface LoadedStartupReview {
  review: LoadedLocalReview;
  config: AppConfig;
  guide: ReviewSession['guideData'];
}

interface LoadContext {
  cwd: string;
  operations: StartupOperations;
  options: GitExecutionOptions;
  log: (message: string) => void;
}

export interface StartupHost {
  cwd: string;
  reportDiagnostic: (message: string) => void;
  operations: StartupOperations;
}

/** Throws when startup cannot produce a servable session; the caller reports and exits. */
export async function resolveSessionWithHost(
  args: ServeArgs,
  options: GitExecutionOptions,
  host: StartupHost
): Promise<ServeStartup> {
  options.signal?.throwIfAborted();
  // Phase 2 (main.ts): configuration and the output path.
  const { cwd, operations, reportDiagnostic } = host;
  const report = nonThrowingReporter(reportDiagnostic);
  const log = (message: string) => report(`[serve] ${message}`);
  const loadedConfig = operations.loadConfigWithProvenance({ cwd, reportDiagnostic: report });
  const output = resolveOutputTarget(args.outputPath, loadedConfig, cwd);
  // Advisory (the publisher re-checks at submit), but refusing an output that can never be written beats serving a review with no way out.
  const problem = operations.inspectOutput(output);
  if (problem) {
    throw new Error(
      `Output path is not writable (${problem.code}): ${problem.message} ` +
        'Pass a writable path with --output, or set output-file in .self-review.yaml.'
    );
  }
  log(`Output path: ${output.path} (${output.origin})`);

  const resumePath = args.resumeFrom ? resolve(cwd, args.resumeFrom) : null;
  const context: LoadContext = { cwd, operations, options, log };

  // Phases 3 and 4 (main.ts): what to review. A lone guide path pins the diff itself.
  const invocation = await detectServeInvocation(args, cwd, options);
  const {
    review: loadedReview,
    config,
    guide: guideData,
  } = invocation.kind === 'guide'
    ? await loadGuidedReview(invocation.path, loadedConfig, context, [
        invocation.path,
        output.path,
        ...(resumePath ? [resumePath] : []),
      ])
    : await loadLegacyReview(args.gitDiffArgs, loadedConfig, context);
  const { payload: diffData, identity } = loadedReview;
  log(`Loaded ${diffData.files.length} files`);
  if (guideData) {
    log(`Walkthrough guide loaded: ${guideData.groups.length} groups`);
  }

  // Phase 4b (main.ts): large payload. Nobody to ask before the browser connects, so lazy loading just turns on.
  const stats = computePayloadStats(diffData.files.length, countTotalLines(diffData.files), config);
  if (stats.exceedsAny) {
    log(
      `Large payload: ${stats.fileCount} files, ${stats.totalLines} lines ` +
        `(thresholds ${config.maxFiles} files, ${config.maxTotalLines} lines) — ` +
        'serving file contents on demand'
    );
    diffData.isLargePayload = true;
  }

  // Phase 5 (main.ts): resume.
  const session = createReviewSession();
  if (resumePath) {
    try {
      if (operations.loadResumeDocumentAsync)
        await operations.loadResumeDocumentAsync(session, resumePath, options);
      else operations.loadResumeDocument(session, resumePath);
    } catch (error) {
      throw new Error(
        `Could not read the resume file ${resumePath}: ` +
          (error instanceof Error ? error.message : String(error))
      );
    }
    log(
      `Resumed ${session.resumeComments.length} comments and ` +
        `${session.resumeViewedFiles.length} viewed files from ${resumePath}`
    );
    for (const diagnostic of session.resumeImportDiagnostics) {
      log(`Resume import: ${diagnostic}`);
    }
  }

  if (options.signal?.aborted) throw options.signal.reason;

  // Phase 6 (main.ts) — assemble. Everything the routes read is on the
  // session before the caller opens the listener.
  // commitDiffData captures the reviewed paths that authorize every apply, and the source identity.
  if (loadedReview.loadedReview && operations.commitLoadedReview)
    operations.commitLoadedReview(session, diffData, loadedReview.loadedReview);
  else commitDiffData(session, diffData, identity);
  // The guide must be on the session before listening; GET /api/diff answers from there.
  session.guideData = guideData;
  session.config = config;
  session.outputPathInfo = { resolvedOutputPath: output.path, outputPathWritable: true };

  return { session, output };
}

/** Git diff arguments or a path to review, with no guide. */
async function loadLegacyReview(
  cliGitDiffArgs: string[],
  loadedConfig: LoadedConfig,
  { cwd, operations, options, log }: LoadContext
): Promise<LoadedStartupReview> {
  const { gitDiffArgs, config } = resolveStartupDiffArgs(cliGitDiffArgs, loadedConfig, cwd);
  // Welcome mode is refused: a browser has no directory picker.
  const source = await operations.resolveSource(gitDiffArgs, cwd, options);
  log(`Startup mode: ${source.mode}`);
  if (source.mode === 'welcome') {
    throw new Error(
      'Nothing to review: this is not a git repository and no path was given. ' +
        'Run self-review-serve inside a git repository, or pass a directory or file to review.'
    );
  }
  const review = await operations.loadLocalReview(source, gitDiffArgs, config, cwd, log, options);
  return { review, config, guide: null };
}

/** Loads exactly the diff a local guide pins; `exclusions` are self-review's own files. */
async function loadGuidedReview(
  guidePath: string,
  loadedConfig: LoadedConfig,
  { cwd, operations, options, log }: LoadContext,
  exclusions: string[]
): Promise<LoadedStartupReview> {
  log('Startup mode: guide');
  const guide = await operations.loadGuideDocument(guidePath, { signal: options.signal });
  const source = classifyGuideSource(guide, guidePath);
  if (source.kind === 'remote') throw new RemoteGuideRefusedError(guidePath);
  const loaded = await operations.loadGuidedLocalReview(
    { guide, guidePath, source },
    loadedConfig.config,
    cwd,
    log,
    { ...options, fingerprintExclusions: exclusions }
  );
  log(`Guide diff: ${loaded.gitDiffArgs.join(' ')} in ${loaded.repository}`);
  return { review: loaded, config: loaded.config, guide: loaded.guide };
}
