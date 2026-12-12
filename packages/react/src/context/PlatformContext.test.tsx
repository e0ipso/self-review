import React from 'react';
import { render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ConfigProvider } from './ConfigContext';
import { PlatformProvider, modKeyLabel, usePlatform, type ReviewPlatform } from './PlatformContext';
import { ReviewProviders } from '../ReviewProviders';

const macBrowser = { platform: 'MacIntel', userAgent: '' };
const linuxBrowser = { platform: 'Linux x86_64', userAgent: '' };

it('labels the modifier from the desktop platform, ignoring the browser', () => {
  expect(modKeyLabel('darwin', linuxBrowser)).toBe('⌘');
  expect(modKeyLabel('linux', macBrowser)).toBe('Ctrl');
});

it('asks the browser only for a web host', () => {
  expect(modKeyLabel('web', macBrowser)).toBe('⌘');
  expect(modKeyLabel('web', { platform: '', userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0)' })).toBe(
    '⌘'
  );
  expect(modKeyLabel('web', linuxBrowser)).toBe('Ctrl');
  expect(modKeyLabel('web', undefined)).toBe('Ctrl');
});

it('renders the host platform once, on the review root', () => {
  let seen: ReviewPlatform | undefined;
  function Probe() {
    seen = usePlatform();
    return null;
  }
  const { container } = render(
    <PlatformProvider platform='darwin'>
      <ConfigProvider initialConfig={{ theme: 'light' }}>
        <Probe />
      </ConfigProvider>
    </PlatformProvider>
  );
  expect(container.querySelector('.self-review')?.getAttribute('data-platform')).toBe('darwin');
  expect(seen).toBe('darwin');
});

afterEach(() => vi.unstubAllGlobals());

it('treats an embedding without a platform as a browser host', () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  );
  const { container } = render(
    <ReviewProviders
      adapter={{
        loadDiff: async () => ({
          files: [],
          source: { type: 'git', gitDiffArgs: '', repository: '' },
        }),
      }}
      initialConfig={{ theme: 'light' }}
    >
      <span />
    </ReviewProviders>
  );
  expect(container.querySelector('.self-review')?.getAttribute('data-platform')).toBe('web');
});
