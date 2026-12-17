import { testDiffFile } from '../../test-helpers';
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type {
  DiffFile,
  DiffLoadPayload,
  LineRange,
  Suggestion,
  SuggestionApplyOutcome,
} from '@self-review/types';

import { ConfigProvider } from '../../context/ConfigContext';
import { ReviewProvider } from '../../context/ReviewContext';
import { ReviewAdapterProvider } from '../../context/ReviewAdapterContext';
import type { ReviewAdapter } from '../../adapter';
import SuggestionApplyControl from './SuggestionApplyControl';

const FILE_PATH = 'src/auth/login.ts';
const LINE_RANGE: LineRange = { side: 'new', start: 5, end: 5 };
const SUGGESTION: Suggestion = { originalCode: 'const a = 1;', proposedCode: 'const a = 2;' };

function diffFile(path: string): DiffFile {
  return testDiffFile(path);
}

/** A diff payload whose remote provenance the control branches on. */
function remotePayload(temporaryClone: boolean): DiffLoadPayload {
  return {
    files: [diffFile(FILE_PATH)],
    source: { type: 'git', gitDiffArgs: '', repository: '/clone' },
    remote: {
      remoteUrl: 'https://github.com/o/r/pull/1',
      remoteBaseSha: 'aaa',
      remoteHeadSha: 'bbb',
      remoteForge: 'github',
      threadSyncAvailable: true,
      temporaryClone,
    },
  };
}

/**
 * Mount the control alone under an adapter. Nothing supplies a review
 * context here, which is what a host with no remote session looks like.
 */
function renderControl(adapter: ReviewAdapter) {
  return render(
    <ReviewAdapterProvider adapter={adapter}>
      <SuggestionApplyControl filePath={FILE_PATH} lineRange={LINE_RANGE} suggestion={SUGGESTION} />
    </ReviewAdapterProvider>
  );
}

/** Mount the control inside a real review session, so `remote` is populated. */
function renderInSession(adapter: ReviewAdapter) {
  return render(
    <ReviewAdapterProvider adapter={adapter}>
      <ConfigProvider initialConfig={{}}>
        <ReviewProvider>
          <SuggestionApplyControl
            filePath={FILE_PATH}
            lineRange={LINE_RANGE}
            suggestion={SUGGESTION}
          />
        </ReviewProvider>
      </ConfigProvider>
    </ReviewAdapterProvider>
  );
}

const noopAdapter: ReviewAdapter = { loadDiff: async () => remotePayload(false) };

describe('SuggestionApplyControl', () => {
  it('abandons a destination picker when a pushed review replaces its owner', async () => {
    let push!: (payload: DiffLoadPayload) => void;
    let resolve!: (value: { status: 'chosen'; destinationRoot: string }) => void;
    const applySuggestion = vi.fn();
    const adapter: ReviewAdapter = {
      loadDiff: async () => remotePayload(true),
      onDiffLoad: cb => {
        push = cb;
        return () => {};
      },
      chooseApplyDestination: () =>
        new Promise(r => {
          resolve = r;
        }),
      applySuggestion,
    };
    renderInSession(adapter);
    const button = await screen.findByTestId('suggestion-apply-choose-destination');
    fireEvent.click(button);
    act(() =>
      push({ ...remotePayload(true), source: { type: 'directory', sourcePath: '/replacement' } })
    );
    await act(async () => resolve({ status: 'chosen', destinationRoot: '/destination' }));
    expect(applySuggestion).not.toHaveBeenCalled();
    expect(screen.queryByTestId('suggestion-apply-button')).toBeNull();
    expect(screen.getByTestId('suggestion-apply-choose-destination')).toBeTruthy();
  });

  it('renders nothing when the host cannot apply', () => {
    renderControl(noopAdapter);

    // No control at all, rather than a disabled one. A host with nowhere to
    // write offers nothing to click (PRD Section 5.4.8).
    expect(screen.queryByTestId('suggestion-apply')).toBeNull();
  });

  it('renders the control when the host can apply', () => {
    renderControl({ ...noopAdapter, applySuggestion: vi.fn() });

    expect(screen.getByTestId('suggestion-apply')).toBeTruthy();
    expect(screen.getByTestId('suggestion-apply-button').textContent).toContain('Apply');
  });

  it('offers Apply as a glass capsule on a row with no header bar', () => {
    renderControl({ ...noopAdapter, applySuggestion: vi.fn() });

    const button = screen.getByTestId('suggestion-apply-button');
    expect(button.className).toMatch(/\brounded-full\b/);
    expect(button.className).toMatch(/\bbg-glass-control\b/);
    expect(screen.getByTestId('suggestion-apply').className).not.toMatch(/\b(border|bg)-/);
  });

  it('reports an applied outcome and retires the button', async () => {
    const applySuggestion = vi.fn(
      async (): Promise<SuggestionApplyOutcome> => ({
        status: 'applied',
        filePath: FILE_PATH,
        replacedLines: 1,
      })
    );
    renderControl({ ...noopAdapter, applySuggestion });

    fireEvent.click(screen.getByTestId('suggestion-apply-button'));

    const outcome = await screen.findByTestId('suggestion-apply-outcome');
    expect(outcome.getAttribute('data-status')).toBe('applied');
    expect(outcome.textContent).toBe(`Applied to ${FILE_PATH}. Replaced 1 line.`);
    expect(applySuggestion).toHaveBeenCalledWith({
      filePath: FILE_PATH,
      lineRange: LINE_RANGE,
      suggestion: SUGGESTION,
    });
    // The matched lines are no longer on disk, so there is nothing to press
    // again.
    expect(screen.queryByTestId('suggestion-apply-button')).toBeNull();
  });

  it('reports a refusal with its reason and keeps the button', async () => {
    renderControl({
      ...noopAdapter,
      applySuggestion: async () => ({
        status: 'refused',
        filePath: FILE_PATH,
        reason: 'context-mismatch',
        detail: 'Those lines no longer match the code this suggestion was written against.',
      }),
    });

    fireEvent.click(screen.getByTestId('suggestion-apply-button'));

    const outcome = await screen.findByTestId('suggestion-apply-outcome');
    expect(outcome.getAttribute('data-status')).toBe('refused');
    expect(outcome.getAttribute('data-reason')).toBe('context-mismatch');
    expect(outcome.textContent).toContain('Not applied. Those lines no longer match');
    // A refusal is recoverable. Fix the file, press it again.
    expect(screen.getByTestId('suggestion-apply-button')).toBeTruthy();
  });

  it('reports a missing host reply as unknown, leaking nothing', async () => {
    renderControl({
      ...noopAdapter,
      applySuggestion: async () => {
        throw new Error('EACCES: /home/someone/.ssh/id_rsa');
      },
    });

    fireEvent.click(screen.getByTestId('suggestion-apply-button'));

    const outcome = await screen.findByTestId('suggestion-apply-outcome');
    expect(outcome.getAttribute('data-status')).toBe('unknown');
    expect(outcome.textContent).toContain('The apply outcome is unknown');
    expect(screen.queryByTestId('suggestion-apply-button')).toBeNull();
    expect(outcome.textContent).not.toContain('EACCES');
  });

  it('asks for a destination after the host refuses for want of one, then applies', async () => {
    const applySuggestion = vi
      .fn<() => Promise<SuggestionApplyOutcome>>()
      .mockResolvedValueOnce({
        status: 'refused',
        filePath: FILE_PATH,
        reason: 'destination-required',
        detail: 'Choose a destination directory to apply into.',
      })
      .mockResolvedValueOnce({ status: 'applied', filePath: FILE_PATH, replacedLines: 2 });
    const chooseApplyDestination = vi.fn(async () => ({
      status: 'chosen' as const,
      destinationRoot: '/work/repo',
    }));
    renderControl({ ...noopAdapter, applySuggestion, chooseApplyDestination });

    fireEvent.click(screen.getByTestId('suggestion-apply-button'));

    // The refusal flips the same control into asking for somewhere to write.
    const chooseButton = await screen.findByTestId('suggestion-apply-choose-destination');
    expect(chooseButton.textContent).toContain('Choose destination');

    fireEvent.click(chooseButton);

    await waitFor(() => {
      expect(screen.getByTestId('suggestion-apply-outcome').getAttribute('data-status')).toBe(
        'applied'
      );
    });
    expect(chooseApplyDestination).toHaveBeenCalledTimes(1);
    expect(applySuggestion).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('suggestion-apply-outcome').textContent).toBe(
      `Applied to ${FILE_PATH}. Replaced 2 lines.`
    );
  });

  it('asks for a destination up front in a temporary-clone session', async () => {
    const applySuggestion = vi.fn(
      async (): Promise<SuggestionApplyOutcome> => ({
        status: 'applied',
        filePath: FILE_PATH,
        replacedLines: 1,
      })
    );
    const chooseApplyDestination = vi.fn(async () => ({
      status: 'chosen' as const,
      destinationRoot: '/work/repo',
    }));
    renderInSession({
      loadDiff: async () => remotePayload(true),
      applySuggestion,
      chooseApplyDestination,
    });

    // No attempt has been made, and none should be. The clone is deleted when
    // the review ends, so the session says up front that it has nowhere to
    // write.
    const chooseButton = await screen.findByTestId('suggestion-apply-choose-destination');
    expect(screen.getByTestId('suggestion-apply').textContent).toContain(
      'cloned into a temporary directory'
    );
    expect(applySuggestion).not.toHaveBeenCalled();

    fireEvent.click(chooseButton);

    await waitFor(() => {
      expect(screen.getByTestId('suggestion-apply-outcome').getAttribute('data-status')).toBe(
        'applied'
      );
    });
    expect(applySuggestion).toHaveBeenCalledTimes(1);
  });
});

describe('SuggestionApplyControl: reviewed-path gating', () => {
  const applied = async (): Promise<SuggestionApplyOutcome> => ({
    status: 'applied',
    filePath: FILE_PATH,
    replacedLines: 1,
  });

  function renderForPath(filePath: string, adapter: ReviewAdapter) {
    return render(
      <ReviewAdapterProvider adapter={adapter}>
        <ConfigProvider initialConfig={{}}>
          <ReviewProvider>
            <SuggestionApplyControl
              filePath={filePath}
              lineRange={LINE_RANGE}
              suggestion={SUGGESTION}
            />
          </ReviewProvider>
        </ConfigProvider>
      </ReviewAdapterProvider>
    );
  }

  it('offers no apply button for a file the reviewed diff does not contain', async () => {
    const applySuggestion = vi.fn(applied);
    renderForPath('src/not-in-diff.ts', { ...noopAdapter, applySuggestion });

    const control = await screen.findByTestId('suggestion-apply-unreviewed');
    expect(control.textContent).toContain('not in the reviewed diff');
    expect(control.className).not.toMatch(/\b(border|bg)-/);
    expect(screen.queryByTestId('suggestion-apply-button')).toBeNull();
    expect(screen.queryByTestId('suggestion-apply-choose-destination')).toBeNull();
    expect(applySuggestion).not.toHaveBeenCalled();
  });

  it('gates the review-level sentinel path the same way', async () => {
    renderForPath('', { ...noopAdapter, applySuggestion: vi.fn(applied) });

    await screen.findByTestId('suggestion-apply-unreviewed');
    expect(screen.queryByTestId('suggestion-apply-button')).toBeNull();
  });

  it('offers the button for a file the reviewed diff contains', async () => {
    renderForPath(FILE_PATH, { ...noopAdapter, applySuggestion: vi.fn(applied) });

    expect(await screen.findByTestId('suggestion-apply-button')).toBeTruthy();
    expect(screen.queryByTestId('suggestion-apply-unreviewed')).toBeNull();
  });
});

it('retains a committed write with a lost reply across collapse and requires inspection before a separate retry', async () => {
  let destination = SUGGESTION.originalCode;
  let loseReply!: () => void;
  const applySuggestion = vi.fn(
    () =>
      new Promise<SuggestionApplyOutcome>((_resolve, reject) => {
        destination = SUGGESTION.proposedCode;
        loseReply = () => reject(Object.assign(new Error('disconnected'), { uncertain: true }));
      })
  );
  const adapter = { ...noopAdapter, applySuggestion };
  function Harness({ open }: { open: boolean }) {
    return (
      <ReviewAdapterProvider adapter={adapter}>
        <ConfigProvider initialConfig={{}}>
          <ReviewProvider>
            {open && (
              <SuggestionApplyControl
                filePath={FILE_PATH}
                lineRange={LINE_RANGE}
                suggestion={SUGGESTION}
              />
            )}
          </ReviewProvider>
        </ConfigProvider>
      </ReviewAdapterProvider>
    );
  }
  const view = render(<Harness open />);
  await waitFor(() => expect(screen.queryByTestId('suggestion-apply-unreviewed')).toBeNull());
  fireEvent.click(screen.getByTestId('suggestion-apply-button'));
  expect(destination).toBe(SUGGESTION.proposedCode);
  view.rerender(<Harness open={false} />);
  await act(async () => loseReply());
  view.rerender(<Harness open />);
  expect(screen.getByTestId('suggestion-apply-outcome').getAttribute('data-status')).toBe(
    'unknown'
  );
  expect(screen.queryByTestId('suggestion-apply-button')).toBeNull();
  const allow = screen.getByRole('button', { name: 'Allow a separate retry' });
  expect(allow.hasAttribute('disabled')).toBe(true);
  fireEvent.click(allow);
  expect(applySuggestion).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(allow);
  expect(applySuggestion).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('suggestion-apply-button')).toBeTruthy();
});

it('keeps an explicitly uncommitted host rejection retryable and distinguishes picker cancellation', async () => {
  const applySuggestion = vi.fn(async () => {
    throw Object.assign(new Error('local size limit'), { uncertain: false });
  });
  const view = renderControl({ ...noopAdapter, applySuggestion });
  fireEvent.click(screen.getByTestId('suggestion-apply-button'));
  expect((await screen.findByTestId('suggestion-apply-outcome')).getAttribute('data-status')).toBe(
    'refused'
  );
  expect(screen.getByTestId('suggestion-apply-button')).toBeTruthy();
  view.unmount();
  const chooseApplyDestination = vi.fn(async () => ({ status: 'cancelled' as const }));
  const otherApply = vi.fn();
  renderInSession({
    loadDiff: async () => remotePayload(true),
    applySuggestion: otherApply,
    chooseApplyDestination,
  });
  fireEvent.click(await screen.findByTestId('suggestion-apply-choose-destination'));
  await waitFor(() =>
    expect(screen.getByTestId('suggestion-apply-choose-destination').hasAttribute('disabled')).toBe(
      false
    )
  );
  expect(otherApply).not.toHaveBeenCalled();
  expect(screen.queryByTestId('suggestion-apply-outcome')).toBeNull();
});
