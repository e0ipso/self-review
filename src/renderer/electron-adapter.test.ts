import { afterEach, it, expect, vi } from 'vitest';
import type { DesktopReadRequest, DiffLoadPayload, ResumeLoadPayload } from '../shared/types';
import { createElectronAdapter } from './electron-adapter';
import { ElectronRequests } from './electron-requests';

function fixture() {
  const diffs = new Set<(payload: DiffLoadPayload) => void>();
  const resumes = new Set<(payload: ResumeLoadPayload) => void>();
  const subscribe =
    <T>(listeners: Set<(value: T) => void>) =>
    (callback: (value: T) => void) => {
      listeners.add(callback);
      return () => {
        listeners.delete(callback);
      };
    };
  // Each read kind answers through its own mock, behind the one correlated read channel.
  const reads = { file: vi.fn(), image: vi.fn(), attachment: vi.fn(), context: vi.fn() };
  const readContent = vi.fn(async (request: DesktopReadRequest) => {
    switch (request.kind) {
      case 'file':
        return { kind: 'file' as const, hunks: await reads.file(request.filePath) };
      case 'image':
        return { kind: 'image' as const, image: await reads.image(request.filePath) };
      case 'attachment':
        return { kind: 'attachment' as const, data: await reads.attachment(request.reference) };
      case 'context':
        return { kind: 'context' as const, context: await reads.context(request.request) };
    }
  });
  const api = {
    onDiffLoad: subscribe(diffs),
    onResumeLoad: subscribe(resumes),
    requestDiffData: vi.fn(),
    requestResumeData: vi.fn(),
    submitReview: vi.fn(),
    readContent,
    cancelContentRead: vi.fn(),
    onContentRefused: vi.fn(() => () => {}),
    handoffReview: vi.fn(async () => {}),
    saveReview: vi.fn(
      async (): Promise<import('../shared/types').ReviewSaveResult> => ({
        status: 'busy',
      })
    ),
    acknowledgeReviewSave: vi.fn(),
    getSaveResult: vi.fn(async () => null),
    changeOutputPath: vi.fn(),
    applySuggestion: vi.fn(),
    chooseApplyDestination: vi.fn(),
    onGuideLoad: vi.fn(() => () => {}),
  };
  const bridge = createElectronAdapter(api, new ElectronRequests(100, 3));
  return {
    api,
    reads,
    bridge,
    diffs,
    resumes,
    diff: async (value: DiffLoadPayload) => {
      await Promise.resolve();
      for (const callback of diffs) callback(value);
    },
    resume: async (value: ResumeLoadPayload) => {
      await Promise.resolve();
      for (const callback of resumes) callback(value);
    },
  };
}
afterEach(() => vi.useRealTimers());

it('reads through the correlated channel and keeps pre-aborted reads transport-free', async () => {
  const f = fixture();
  const abort = new AbortController();
  abort.abort();
  await expect(f.bridge.adapter.reads!.loadFileContent!('a.ts', abort.signal)).rejects.toThrow(
    /cancelled/
  );
  expect(f.api.readContent).not.toHaveBeenCalled();
  f.reads.file.mockResolvedValue([]);
  await expect(
    f.bridge.adapter.reads!.loadFileContent!('a.ts', new AbortController().signal)
  ).resolves.toEqual([]);
  f.reads.context.mockResolvedValue({ hunks: [], totalLines: 1 });
  await expect(
    f.bridge.adapter.reads!.expandContext!(
      { filePath: 'a.ts', contextLines: 1 },
      new AbortController().signal
    )
  ).resolves.toEqual({ hunks: [], totalLines: 1 });
  f.reads.attachment.mockResolvedValue(new ArrayBuffer(1));
  await expect(
    f.bridge.adapter.reads!.readAttachment!('a.png', new AbortController().signal)
  ).resolves.toHaveProperty('byteLength', 1);
  f.bridge.dispose();
});

it('settles initial requests and distinguishes resume acknowledgements from later pushes', async () => {
  const f = fixture();
  const push = vi.fn();
  f.bridge.adapter.onResumeLoad!(push);
  const initial = f.bridge.adapter.loadResumedReview!();
  const empty = { comments: [], viewedFiles: [] };
  await f.resume(empty);
  expect(await initial).toBe(empty);
  expect(push).not.toHaveBeenCalled();
  const later = { ...empty, viewedFiles: ['later.ts'] };
  await f.diff({ source: { type: 'directory', sourcePath: '/later' }, files: [] });
  await f.resume(later);
  expect(push).toHaveBeenCalledExactlyOnceWith(later);
  const loading = f.bridge.adapter.loadDiff();
  const payload: DiffLoadPayload = { files: [], source: { type: 'welcome' } };
  await f.diff(payload);
  expect(await loading).toBe(payload);
  expect(f.diffs.size).toBe(0);
  f.bridge.dispose();
  expect(f.resumes.size).toBe(0);
});

it('rejects every pending initial/read request on disposal and drops late pushes', async () => {
  const f = fixture();
  f.reads.image.mockReturnValue(new Promise(() => {}));
  const pending = [
    f.bridge.adapter.loadDiff(),
    f.bridge.adapter.loadResumedReview!(),
    f.bridge.adapter.loadImage!('a.png'),
  ];
  const results = Promise.allSettled(pending);
  const push = vi.fn();
  f.bridge.adapter.onDiffLoad!(push);
  f.bridge.dispose();
  f.bridge.dispose();
  expect(
    (await results).every(
      value => value.status === 'rejected' && /disposed/.test(String(value.reason))
    )
  ).toBe(true);
  await f.diff({ files: [], source: { type: 'welcome' } });
  expect(push).not.toHaveBeenCalled();
  expect(f.diffs.size + f.resumes.size).toBe(0);
  await expect(f.bridge.adapter.loadDiff()).rejects.toThrow(/disposed/);
});

it('bounds read deadlines and admission, removes listeners, and never times out or replays Apply', async () => {
  vi.useFakeTimers();
  const f = fixture();
  f.reads.image.mockReturnValue(new Promise(() => {}));
  const pending = [
    f.bridge.adapter.loadDiff(),
    f.bridge.adapter.loadResumedReview!(),
    f.bridge.adapter.loadImage!('a.png'),
  ];
  const results = Promise.allSettled(pending);
  await expect(f.bridge.adapter.readAttachment!('x')).rejects.toThrow(/Too many/);
  await vi.advanceTimersByTimeAsync(101);
  expect(
    (await results).every(
      value => value.status === 'rejected' && /timed out/.test(String(value.reason))
    )
  ).toBe(true);
  expect(f.diffs.size).toBe(0);
  let finish!: (value: { status: 'applied'; filePath: string; replacedLines: number }) => void;
  f.api.applySuggestion.mockReturnValue(
    new Promise(resolve => {
      finish = resolve;
    })
  );
  const request = {
    filePath: 'a.ts',
    lineRange: null,
    suggestion: { originalCode: '', proposedCode: '' },
  };
  const applied = f.bridge.adapter.applySuggestion!(request);
  await vi.advanceTimersByTimeAsync(10_000);
  finish({ status: 'applied', filePath: 'a.ts', replacedLines: 1 });
  await expect(applied).resolves.toMatchObject({ status: 'applied' });
  expect(f.api.applySuggestion).toHaveBeenCalledOnce();
  f.bridge.dispose();
});

it('handles reordered asynchronous invocation replies without cross-settling them', async () => {
  const f = fixture();
  const replies: Array<(value: null) => void> = [];
  f.reads.file.mockImplementation(() => new Promise(resolve => replies.push(resolve)));
  const first = f.bridge.adapter.loadFileContent!('a');
  const second = f.bridge.adapter.loadFileContent!('b');
  await Promise.resolve();
  replies[1](null);
  await expect(second).resolves.toBeNull();
  let settled = false;
  void first.then(
    () => {
      settled = true;
    },
    () => {}
  );
  await Promise.resolve();
  expect(settled).toBe(false);
  f.bridge.dispose();
  await expect(first).rejects.toThrow(/disposed/);
});

it('releases a failed resume request before later hydration and drops callbacks after unsubscribe', async () => {
  const f = fixture();
  f.api.requestResumeData.mockImplementationOnce(() => {
    throw new Error('send failed');
  });
  await expect(f.bridge.adapter.loadResumedReview!()).rejects.toThrow('send failed');
  const pushed = vi.fn();
  const stop = f.bridge.adapter.onDiffLoad!(pushed);
  const late = [...f.diffs][0];
  stop();
  stop();
  late({ files: [], source: { type: 'welcome' } });
  expect(pushed).not.toHaveBeenCalled();
  f.bridge.adapter.onResumeLoad!(pushed);
  await f.resume({ comments: [], viewedFiles: ['later.ts'] });
  expect(pushed).toHaveBeenCalledExactlyOnceWith({ comments: [], viewedFiles: ['later.ts'] });
  f.bridge.dispose();
});

it('hands off state and publishes only after an acknowledged receipt', async () => {
  const f = fixture();
  let finish!: (value: import('../shared/types').ReviewSaveResult) => void;
  f.api.saveReview.mockImplementation(
    () =>
      new Promise(resolve => {
        finish = resolve;
      })
  );
  const state = { timestamp: 'now', source: { type: 'welcome' as const }, files: [] };
  await f.bridge.adapter.handoffReview!(state);
  expect(f.api.handoffReview).toHaveBeenCalledWith(state);
  expect(f.api.saveReview).not.toHaveBeenCalled();
  const saved = f.bridge.adapter.publishReview!(state);
  expect(f.api.acknowledgeReviewSave).not.toHaveBeenCalled();
  finish({ status: 'saved', receipt: 'written' });
  await saved;
  expect(f.api.acknowledgeReviewSave).toHaveBeenCalledExactlyOnceWith('written');
  f.bridge.dispose();
});

const state = { timestamp: 'now', source: { type: 'welcome' as const }, files: [] };
const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

function publicationFixture(requests = new ElectronRequests()) {
  const base = fixture();
  base.bridge.dispose();
  const api = {
    ...base.api,
    saveReview: vi.fn(
      async (): Promise<import('../shared/types').ReviewSaveResult> => ({
        status: 'saved',
        receipt: 'written',
      })
    ),
    acknowledgeReviewSave: vi.fn(),
  };
  return { api, bridge: createElectronAdapter(api, requests) };
}

it.each([
  null,
  [],
  {},
  { status: 'unknown' },
  { status: 'saved' },
  { status: 'saved', receipt: '' },
  { status: 'saved', receipt: 42 },
  { status: 'failed', message: 'refused' },
  { status: 'failed', detail: 'disk full' },
])('keeps malformed publication results uncertain and never acknowledges %j', async value => {
  const f = publicationFixture();
  f.api.saveReview.mockResolvedValue(value as import('../shared/types').ReviewSaveResult);
  await expect(f.bridge.adapter.publishReview!(state)).rejects.toMatchObject({ uncertain: true });
  expect(f.api.acknowledgeReviewSave).not.toHaveBeenCalled();
  f.bridge.dispose();
});

it('distinguishes explicit refusal, busy, transport failure and failed acknowledgement', async () => {
  const f = publicationFixture();
  f.api.saveReview.mockResolvedValueOnce({ status: 'failed', message: 'No write', detail: 'Full' });
  await expect(f.bridge.adapter.publishReview!(state)).rejects.toMatchObject({
    uncertain: false,
    message: 'No write',
    details: ['Full'],
  });
  f.api.saveReview.mockResolvedValueOnce({ status: 'busy' });
  await expect(f.bridge.adapter.publishReview!(state)).rejects.toMatchObject({ uncertain: true });
  for (const uncertain of [undefined, false]) {
    f.api.saveReview.mockRejectedValueOnce(Object.assign(new Error('transport'), { uncertain }));
    await expect(f.bridge.adapter.publishReview!(state)).rejects.toMatchObject({
      uncertain: uncertain !== false,
    });
  }
  f.api.saveReview.mockImplementationOnce(() => {
    throw new Error('sync transport');
  });
  await expect(f.bridge.adapter.publishReview!(state)).rejects.toMatchObject({ uncertain: true });
  f.api.acknowledgeReviewSave.mockImplementationOnce(() => {
    throw Object.assign(new Error('ack failed'), { uncertain: false });
  });
  await expect(f.bridge.adapter.publishReview!(state)).rejects.toMatchObject({ uncertain: true });
  expect(f.api.acknowledgeReviewSave).toHaveBeenCalledExactlyOnceWith('written');
  f.bridge.dispose();
});

it('preserves request admission and prevents acknowledgements after direct request disposal', async () => {
  const requests = new ElectronRequests(100, 1);
  const f = publicationFixture(requests);
  let release!: (value: void) => void;
  const occupying = requests.run<void>(resolve => {
    release = resolve;
  }, true);
  await expect(f.bridge.adapter.publishReview!(state)).rejects.toThrow(/Too many/);
  expect(f.api.saveReview).not.toHaveBeenCalled();
  release();
  await occupying;
  let finish!: (value: import('../shared/types').ReviewSaveResult) => void;
  f.api.saveReview.mockReturnValueOnce(new Promise(resolve => (finish = resolve)));
  const pending = f.bridge.adapter.publishReview!(state);
  const stopped = expect(pending).rejects.toThrow(/outcome is unknown/);
  requests.dispose();
  await stopped;
  finish({ status: 'saved', receipt: 'late' });
  await flush();
  expect(f.api.acknowledgeReviewSave).not.toHaveBeenCalled();
  f.bridge.dispose();
});

it.each(['deadline', 'dispose'] as const)(
  'stops publication waiting on %s without replaying or acknowledging a late receipt',
  async stop => {
    vi.useFakeTimers();
    const f = publicationFixture();
    let finish!: (value: import('../shared/types').ReviewSaveResult) => void;
    f.api.saveReview.mockReturnValueOnce(new Promise(resolve => (finish = resolve)));
    const pending = f.bridge.adapter.publishReview!(state);
    const result = Promise.allSettled([pending]);
    if (stop === 'deadline') await vi.advanceTimersByTimeAsync(60_001);
    else f.bridge.dispose();
    finish({ status: 'saved', receipt: 'late' });
    expect((await result)[0].status).toBe('rejected');
    await flush();
    expect(f.api.saveReview).toHaveBeenCalledOnce();
    expect(f.api.acknowledgeReviewSave).not.toHaveBeenCalled();
    f.bridge.dispose();
    expect(vi.getTimerCount()).toBe(0);
  }
);

it('keeps the read channel bound at composition across all adapter entry points', async () => {
  const f = fixture();
  f.reads.file.mockResolvedValue([]);
  const readContent = f.api.readContent;
  f.api.readContent = vi.fn();
  await expect(f.bridge.adapter.loadFileContent!('a.ts')).resolves.toEqual([]);
  await expect(
    f.bridge.adapter.reads!.loadFileContent!('a.ts', new AbortController().signal)
  ).resolves.toEqual([]);
  expect(readContent).toHaveBeenCalledTimes(2);
  expect(f.api.readContent).not.toHaveBeenCalled();
  f.bridge.dispose();
});
