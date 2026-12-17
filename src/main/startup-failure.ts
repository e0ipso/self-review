// How a failed desktop startup reads on stderr.
import { GuideModeError } from '../../packages/core/src/guide-mode';
import { PinnedCommitUnavailableError } from '../../packages/core/src/materializer';

/**
 * `console.error` arguments for a startup failure. A guide refusal is the reviewer's to fix, so it
 * prints as its message alone; any other failure keeps the error object and its stack.
 */
export function startupFailureReport(error: unknown): unknown[] {
  return error instanceof GuideModeError || error instanceof PinnedCommitUnavailableError
    ? [`[main] ${error.message}`]
    : ['[main] Initialization error:', error];
}
