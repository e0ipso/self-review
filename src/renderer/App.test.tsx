import React, { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DesktopBridge, DiffLoadPayload, ResumeLoadPayload, AppConfig } from '../shared/types';
import { DEFAULT_CONFIG } from '../../packages/react/src/config-defaults';
const shell = vi.hoisted(() => ({ toolbarError: null as Error | null }));
vi.mock('../../packages/react/src/components/Toolbar', () => ({
  default: ({ onFinishReview }: { onFinishReview: () => void }) => {
    if (shell.toolbarError) throw shell.toolbarError;
    return <button onClick={onFinishReview}>Finish</button>;
  },
}));
vi.mock('../../packages/react/src/components/Layout', () => ({
  default: ({
    toolbar,
    toolbarAccessory,
    notices,
  }: {
    toolbar?: React.ReactNode;
    toolbarAccessory?: React.ReactNode;
    notices?: React.ReactNode;
  }) => (
    <div>
      {toolbar}
      {toolbarAccessory}
      {notices}
      Review files
    </div>
  ),
}));
vi.mock('./components/AboutDialog', () => ({ default: () => null }));
vi.mock('./components/FindBar', () => ({
  FindBar: ({ isOpen }: { isOpen: boolean }) => (isOpen ? <div>Find bar</div> : null),
}));
vi.mock('./components/UpdateBanner', () => ({ default: () => null }));
vi.mock('./components/CloseConfirmDialog', () => ({ default: () => null }));
import App from './App';
afterEach(() => {
  vi.unstubAllGlobals();
  shell.toolbarError = null;
});

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});

it('recreates effect-owned adapters under StrictMode and publishes the current state', async () => {
  const diffs = new Set<(value: DiffLoadPayload) => void>();
  const resumes = new Set<(value: ResumeLoadPayload) => void>();
  const configs = new Set<(value: AppConfig) => void>();
  const subscribe =
    <T,>(listeners: Set<(value: T) => void>) =>
    (callback: (value: T) => void) => {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    };
  const api = {
    getApplicationLocale: vi.fn(async () => ({ locale: 'ar-EG', direction: 'rtl' as const })),
    onDiffLoad: subscribe(diffs),
    requestDiffData: () =>
      queueMicrotask(() => {
        for (const callback of diffs)
          callback({ files: [], source: { type: 'directory', sourcePath: '/review' } });
      }),
    onResumeLoad: subscribe(resumes),
    requestResumeData: () =>
      queueMicrotask(() => {
        for (const callback of resumes) callback({ comments: [], viewedFiles: [] });
      }),
    onConfigLoad: subscribe(configs),
    requestConfig: () =>
      queueMicrotask(() => {
        for (const callback of configs) callback(DEFAULT_CONFIG);
      }),
    onGuideLoad: () => () => {},
    onOutputPathChanged: () => () => {},
    ...reviewBridge(),
  } as unknown as DesktopBridge & ReturnType<typeof reviewBridge>;
  window.electronAPI = api;
  const view = render(
    <StrictMode>
      <App />
    </StrictMode>
  );
  await screen.findByText('Review files');
  expect(document.documentElement.lang).toBe('ar-EG');
  expect(document.documentElement.dir).toBe('rtl');
  fireEvent.click(screen.getByText('Finish'));
  expect(api.saveReview).toHaveBeenCalledWith(
    expect.objectContaining({ source: { type: 'directory', sourcePath: '/review' } })
  );
  await act(async () => {
    for (const callback of diffs)
      callback({ files: [], source: { type: 'directory', sourcePath: '/replacement' } });
  });
  await waitFor(() => expect(screen.getByText('Finish')).toBeTruthy());
  fireEvent.click(screen.getByText('Finish'));
  expect(api.saveReview).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('alert').textContent).toContain('still loading');
  await act(async () => {
    for (const callback of resumes) callback({ comments: [], viewedFiles: [] });
  });
  fireEvent.click(screen.getByText('Finish'));
  expect(api.saveReview).toHaveBeenCalledTimes(2);
  expect(api.saveReview).toHaveBeenLastCalledWith(
    expect.objectContaining({ source: { type: 'directory', sourcePath: '/replacement' } })
  );
  view.unmount();
  expect(diffs.size + resumes.size + configs.size).toBe(0);
});

it('shows a config refusal immediately, releases listeners and recovers after Retry', async () => {
  const configs = new Set<(value: AppConfig) => void>();
  const refusals = new Set<(value: import('../shared/types').ContentLoadRefusal) => void>();
  const subscribe =
    <T,>(listeners: Set<(value: T) => void>) =>
    (callback: (value: T) => void) => {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    };
  const requestConfig = vi.fn(() => {
    for (const callback of refusals)
      callback({ kind: 'config', message: 'Configuration exceeds desktop delivery limits.' });
  });
  window.electronAPI = {
    readContent: vi.fn(),
    cancelContentRead: vi.fn(),
    onConfigLoad: subscribe(configs),
    onContentRefused: subscribe(refusals),
    requestConfig,
    onResumeLoad: () => () => {},
  } as unknown as DesktopBridge;
  const view = render(<App />);
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Configuration exceeds desktop delivery limits.'
  );
  expect(refusals.size).toBe(0);
  expect(configs.size).toBe(1);
  requestConfig.mockImplementation(() => {
    for (const callback of configs) callback(DEFAULT_CONFIG);
  });
  // Keep this recovered review at its loading boundary; no diff has arrived yet.
  Object.assign(window.electronAPI, {
    onDiffLoad: () => () => {},
    requestDiffData: () => {},
    requestResumeData: () => {},
    onGuideLoad: () => () => {},
    onOutputPathChanged: () => () => {},
    onSaveFailed: () => () => {},
    setWindowChrome: vi.fn(),
    onMenuCommand: () => () => {},
    setUndoState: vi.fn(),
    onUndoCommand: () => () => {},
  });
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByRole('status', { name: 'Loading review' });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(requestConfig).toHaveBeenCalledTimes(2);
  view.unmount();
  expect(configs.size + refusals.size).toBe(0);
});

/** Read and publication members of the bridge; every save waits for a receipt that never comes. */
function reviewBridge() {
  return {
    readContent: vi.fn(),
    cancelContentRead: vi.fn(),
    onContentRefused: () => () => {},
    saveReview: vi.fn(() => new Promise<never>(() => {})),
    acknowledgeReviewSave: vi.fn(),
    getSaveResult: vi.fn(async () => null),
    onSaveFailed: () => () => {},
    setWindowChrome: vi.fn(),
    onMenuCommand: () => () => {},
    setUndoState: vi.fn(),
    onUndoCommand: () => () => {},
  };
}

/** A loaded directory review. */
function loadedReviewApi() {
  const diffs: Array<(value: DiffLoadPayload) => void> = [];
  const resumes: Array<(value: ResumeLoadPayload) => void> = [];
  const configs: Array<(value: AppConfig) => void> = [];
  const on =
    <T,>(listeners: Array<(value: T) => void>) =>
    (callback: (value: T) => void) => {
      listeners.push(callback);
      return () => {};
    };
  const emit = <T,>(listeners: Array<(value: T) => void>, value: T) =>
    queueMicrotask(() => listeners.forEach(callback => callback(value)));
  return {
    getApplicationLocale: async () => ({ locale: 'en', direction: 'ltr' as const }),
    onDiffLoad: on(diffs),
    requestDiffData: () =>
      emit(diffs, { files: [], source: { type: 'directory', sourcePath: '/review' } }),
    onResumeLoad: on(resumes),
    requestResumeData: () => emit(resumes, { comments: [], viewedFiles: [] }),
    onConfigLoad: on(configs),
    requestConfig: () => emit(configs, DEFAULT_CONFIG),
    onGuideLoad: () => () => {},
    onOutputPathChanged: () => () => {},
    ...reviewBridge(),
  } as unknown as DesktopBridge & ReturnType<typeof reviewBridge>;
}

it('keeps the review saveable when the shell fails to render', async () => {
  const api = loadedReviewApi();
  window.electronAPI = api;
  shell.toolbarError = new Error('toolbar exploded');
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    render(<App />);
    const fallback = await screen.findByTestId('review-shell-error');
    expect(fallback.textContent).toContain('The review could not be displayed.');
    expect(fallback.textContent).toContain('toolbar exploded');
    fireEvent.click(screen.getByRole('button', { name: 'Save review' }));
    expect(api.saveReview).toHaveBeenCalledOnce();
  } finally {
    consoleError.mockRestore();
  }
});

it('opens Find with the platform shortcut only, and keeps it open on a second press', async () => {
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Linux x86_64');
  window.electronAPI = loadedReviewApi();
  render(<App />);
  await screen.findByText('Review files');
  fireEvent.keyDown(document, { key: 'f', ctrlKey: true, shiftKey: true });
  expect(screen.queryByText('Find bar')).toBeNull();
  fireEvent.keyDown(document, { key: 'f', metaKey: true });
  expect(screen.queryByText('Find bar')).toBeNull();
  fireEvent.keyDown(document, { key: 'f', ctrlKey: true });
  expect(screen.getByText('Find bar')).toBeTruthy();
  fireEvent.keyDown(document, { key: 'f', ctrlKey: true });
  expect(screen.getByText('Find bar')).toBeTruthy();
  vi.restoreAllMocks();
});

it('runs on an injected host without reading the preload globals', async () => {
  const api = {
    getApplicationLocale: vi.fn(async () => ({ locale: 'en', direction: 'ltr' as const })),
    onConfigLoad: () => () => {},
    onContentRefused: () => () => {},
    readContent: vi.fn(),
    cancelContentRead: vi.fn(),
    requestConfig: vi.fn(),
    onResumeLoad: () => () => {},
  } as unknown as DesktopBridge;
  const previous = window.electronAPI;
  const guard = vi.fn(() => {
    throw new Error('window.electronAPI was read');
  });
  Object.defineProperty(window, 'electronAPI', { get: guard, configurable: true });
  try {
    const view = render(<App host={{ api, platform: 'darwin' }} />);
    const loading = await screen.findByRole('status', { name: 'Loading review' });
    expect(loading.closest('[data-platform]')?.getAttribute('data-platform')).toBe('darwin');
    expect(api.getApplicationLocale).toHaveBeenCalledOnce();
    expect(api.requestConfig).toHaveBeenCalled();
    expect(guard).not.toHaveBeenCalled();
    view.unmount();
  } finally {
    Object.defineProperty(window, 'electronAPI', {
      value: previous,
      writable: true,
      configurable: true,
    });
  }
});
