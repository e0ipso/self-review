import { expect, it } from 'vitest';
import { GuideModeError } from '../../packages/core/src/guide-mode';
import { PinnedCommitUnavailableError } from '../../packages/core/src/materializer';
import { startupFailureReport } from './startup-failure';

it('prints a guide refusal as its own message, without a stack', () => {
  const refusal = new GuideModeError('invalid-guide', '/g.xml', 'Invalid guide /g.xml: bad root.');
  expect(startupFailureReport(refusal)).toEqual(['[main] Invalid guide /g.xml: bad root.']);
  const gone = new PinnedCommitUnavailableError(
    'head',
    'b'.repeat(40),
    'origin',
    'git fetch failed'
  );
  expect(startupFailureReport(gone)).toEqual([`[main] ${gone.message}`]);
});

it('keeps the error object for any other startup failure', () => {
  const error = new Error('boom');
  expect(startupFailureReport(error)).toEqual(['[main] Initialization error:', error]);
  expect(startupFailureReport('text')).toEqual(['[main] Initialization error:', 'text']);
});
