import { expect, it, vi } from 'vitest';
import { createDesktopReads } from './desktop-reads';
import { ElectronRequests } from './electron-requests';
import type { DesktopContentAPI, DesktopReadRequest, DesktopReadResult } from '../shared/types';

function answer(request: DesktopReadRequest): DesktopReadResult {
  switch (request.kind) {
    case 'file':
      return { kind: 'file', hunks: [] };
    case 'image':
      return { kind: 'image', image: { error: 'missing' } };
    case 'attachment':
      return { kind: 'attachment', data: null };
    case 'context':
      return { kind: 'context', context: { hunks: [], totalLines: 0 } };
  }
}

it('binds the correlated read channel once, so a later bridge mutation changes nothing', async () => {
  const api: DesktopContentAPI = {
    readContent: vi.fn(async (request: DesktopReadRequest) => answer(request)),
    cancelContentRead: vi.fn(),
  };
  const readContent = api.readContent;
  const reads = createDesktopReads(api, new ElectronRequests());
  api.readContent = vi.fn();
  await expect(reads.loadFileContent('a', new AbortController().signal)).resolves.toEqual([]);
  expect(readContent).toHaveBeenCalledOnce();
  expect(api.readContent).not.toHaveBeenCalled();
});

it('reads every content kind and retries explicitly after a failure', async () => {
  const api: DesktopContentAPI = {
    readContent: vi.fn(async (request: DesktopReadRequest) => answer(request)),
    cancelContentRead: vi.fn(),
  };
  const requests = new ElectronRequests();
  const reads = createDesktopReads(api, requests);
  const signal = new AbortController().signal;
  await expect(reads.loadFileContent('a', signal)).resolves.toEqual([]);
  await expect(reads.loadImage('a', signal)).resolves.toEqual({ error: 'missing' });
  await expect(reads.readAttachment('a', signal)).resolves.toBeNull();
  await expect(reads.expandContext({ filePath: 'a', contextLines: 1 }, signal)).resolves.toEqual({
    hunks: [],
    totalLines: 0,
  });
  vi.mocked(api.readContent).mockRejectedValueOnce(new Error('read failed'));
  await expect(reads.loadFileContent('a', signal)).rejects.toThrow('read failed');
  await expect(reads.loadFileContent('a', signal)).resolves.toEqual([]);
  requests.dispose();
});

it('refuses a reply of the wrong kind instead of guessing', async () => {
  const api: DesktopContentAPI = {
    readContent: vi.fn(async () => ({ kind: 'image' as const, image: { error: 'x' } })),
    cancelContentRead: vi.fn(),
  };
  const reads = createDesktopReads(api, new ElectronRequests());
  await expect(reads.loadFileContent('a', new AbortController().signal)).rejects.toThrow(
    'Unexpected desktop read response.'
  );
});
