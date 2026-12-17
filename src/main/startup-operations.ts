// Environment and engine selection for desktop startup, bound by main.
import { parseCliInvocation } from './cli';
import { loadConfigWithProvenance } from '../../packages/core/src/config';
import { resolveStartupSourceAsync } from '../../packages/core/src/startup-mode';
import type { StartupSource } from '../../packages/core/src/startup-mode';
import {
  loadLocalReview,
  loadResumeDocument,
  resolveOutputTarget,
  resolveStartupDiffArgs,
} from '../../packages/core/src/startup';
import { bootstrapRemoteDiff } from '../../packages/core/src/remote-mode';
import type { inspectOutputPath } from '../../packages/core/src/review-publisher';
import { inspectDesktopOutput } from './desktop-session';
import type { ReviewOutputTarget } from '../../packages/core/src/review-publisher';
import type { ReviewSession } from '../../packages/core/src/review-session';
import type { AppConfig } from '../shared/types';
import { loadResumeDocumentAsync } from './resume-document-loader';
import { openGuideReview } from './guide-opening';

/** A local source, a PR/MR URL (`remoteUrl`), or the guide named as the only argument. */
export type StartupPlanSource =
  | StartupSource
  | { mode: 'remote' }
  | { mode: 'guide'; path: string };

export interface StartupPlan {
  config: AppConfig;
  /** Empty in guide mode: the guide pins its diff. */
  gitDiffArgs: string[];
  source: StartupPlanSource;
  output: ReviewOutputTarget;
  remoteUrl: string | null;
  resumeFrom: string | null;
}

async function prepare(cwd: string, signal: AbortSignal): Promise<StartupPlan> {
  const cli = await parseCliInvocation({ cwd, signal });
  const loadedConfig = loadConfigWithProvenance({ cwd });
  const output = resolveOutputTarget(cli.outputPath, loadedConfig, cwd);
  const resumeFrom = cli.resumeFrom;
  if (cli.guidePath !== null) {
    // The guide pins its own diff, so default-diff-args and the source probe do not apply.
    const source = { mode: 'guide' as const, path: cli.guidePath };
    return {
      config: loadedConfig.config,
      gitDiffArgs: [],
      source,
      output,
      remoteUrl: null,
      resumeFrom,
    };
  }
  const { config, gitDiffArgs } = resolveStartupDiffArgs(cli.gitDiffArgs, loadedConfig, cwd);
  const source = cli.remoteUrl
    ? { mode: 'remote' as const }
    : await resolveStartupSourceAsync(gitDiffArgs, cwd, { signal, timeoutMs: 30_000 });
  return { config, gitDiffArgs, source, output, remoteUrl: cli.remoteUrl, resumeFrom };
}
export interface StartupOperations {
  prepare: typeof prepare;
  /** Advisory only. Old providers may omit inspection; supplied effects never fall back to disk. */
  inspectOutput?: (
    output: ReviewOutputTarget,
    attachmentOrigins: ReviewSession['attachmentOrigins']
  ) =>
    | Pick<NonNullable<ReturnType<typeof inspectOutputPath>>, 'code' | 'message'>
    | null
    | Promise<Pick<NonNullable<ReturnType<typeof inspectOutputPath>>, 'code' | 'message'> | null>;
  loadLocal: (
    plan: StartupPlan,
    cwd: string,
    signal: AbortSignal
  ) => ReturnType<typeof loadLocalReview>;
  loadRemote: (
    url: string,
    cwd: string,
    ignore: string[],
    signal: AbortSignal
  ) => ReturnType<typeof bootstrapRemoteDiff>;
  /** Awaitable resume effect. The legacy default retains the synchronous core API. */
  resume: (
    session: Parameters<typeof loadResumeDocument>[0],
    path: string,
    signal?: AbortSignal
  ) => ReturnType<typeof loadResumeDocument> | Promise<ReturnType<typeof loadResumeDocument>>;
  /** Guide mode: validate the guide and load the diff it pins. Commits nothing. */
  openGuide: typeof openGuideReview;
  reportDiagnostic: (message: string) => void;
}
export const defaultStartupOperations: StartupOperations = {
  prepare,
  inspectOutput: (output, _origins) => inspectDesktopOutput(output),
  loadLocal: (plan, cwd, signal) => {
    if (plan.source.mode === 'remote')
      throw new Error('Remote startup requires its lifetime owner.');
    if (plan.source.mode === 'guide') throw new Error('Guide startup loads through openGuide.');
    return loadLocalReview(
      plan.source,
      plan.gitDiffArgs,
      plan.config,
      cwd,
      message => console.error(`[main] ${message}`),
      { signal, timeoutMs: 30_000 }
    );
  },
  loadRemote: (url, cwd, ignore, signal) => bootstrapRemoteDiff(url, cwd, ignore, {}, { signal }),
  resume: loadResumeDocument,
  openGuide: openGuideReview,
  reportDiagnostic: message => console.error(message),
};

/** Bind startup effects to the session whose lifecycle main owns. */
export function createDesktopStartupOperations(desktop: {
  readonly review: ReviewSession;
  readonly remote: { readonly closed: boolean };
}): StartupOperations {
  return {
    ...defaultStartupOperations,
    resume: (session, path, signal) => {
      const source = session.diffData;
      return loadResumeDocumentAsync(session, path, {
        signal,
        timeoutMs: 30_000,
        isCurrent: () =>
          desktop.review === session && !desktop.remote.closed && session.diffData === source,
      });
    },
  };
}
