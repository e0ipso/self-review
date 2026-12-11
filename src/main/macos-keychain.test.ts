import { describe, expect, it, vi } from 'vitest';
import { useMockKeychain } from './macos-keychain';

describe('useMockKeychain', () => {
  it('selects the mock Keychain on macOS', () => {
    const appendSwitch = vi.fn();
    useMockKeychain({ appendSwitch }, 'darwin');
    expect(appendSwitch).toHaveBeenCalledExactlyOnceWith('use-mock-keychain');
  });

  it.each(['linux', 'win32'] as const)('leaves %s switches alone', platform => {
    const appendSwitch = vi.fn();
    useMockKeychain({ appendSwitch }, platform);
    expect(appendSwitch).not.toHaveBeenCalled();
  });
});
