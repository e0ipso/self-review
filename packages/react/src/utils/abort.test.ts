import { describe, expect, it, vi } from 'vitest';
import { combineAbortSignals } from './abort';

describe('combineAbortSignals', () => {
  it('aborts with the reason of the first input that aborts', () => {
    const first = new AbortController();
    const second = new AbortController();
    const { signal } = combineAbortSignals([first.signal, second.signal]);
    expect(signal.aborted).toBe(false);
    second.abort('second');
    first.abort('first');
    expect(signal.aborted).toBe(true);
    expect(signal.reason).toBe('second');
  });

  it('starts aborted when an input already is', () => {
    const done = new AbortController();
    done.abort('early');
    const { signal } = combineAbortSignals([new AbortController().signal, done.signal]);
    expect(signal.reason).toBe('early');
  });

  it('removes its listeners from long-lived inputs on dispose', () => {
    const owner = new AbortController();
    const remove = vi.spyOn(owner.signal, 'removeEventListener');
    const { signal, dispose } = combineAbortSignals([owner.signal]);
    dispose();
    expect(remove).toHaveBeenCalledOnce();
    owner.abort();
    expect(signal.aborted).toBe(false);
  });
});
