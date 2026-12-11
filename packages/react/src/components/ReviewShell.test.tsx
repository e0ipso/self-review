import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { installBrowserApiStubs } from '../test-helpers';
import { ReviewPanel } from '../ReviewPanel';
import { ReviewProviders } from '../ReviewProviders';
import { ReviewShell } from './ReviewShell';
import type { ReviewAdapter } from '../adapter';

installBrowserApiStubs();
class NoopResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = NoopResizeObserver;

const following = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

it('places a load failure under the toolbar, never above the window chrome', async () => {
  const adapter: ReviewAdapter = { loadDiff: vi.fn().mockRejectedValue(new Error('')) };
  render(
    <ReviewPanel adapter={adapter}>
      <div data-testid='host-toolbar'>Host toolbar</div>
    </ReviewPanel>
  );
  const alert = await screen.findByRole('alert');
  const toolbar = screen.getByTestId('host-toolbar');
  const diff = document.querySelector('[data-scroll-container="diff"]')!;
  expect(alert.textContent).toContain('The review could not be loaded.');
  expect(following(toolbar, alert)).toBe(true);
  expect(following(alert, diff)).toBe(true);
  expect(screen.getByTestId('status-bar')).toBeTruthy();
  expect(screen.queryByRole('status', { name: 'Loading review' })).toBeNull();
});

it('shows progress in the content pane until the first payload arrives', async () => {
  const adapter: ReviewAdapter = { loadDiff: () => new Promise(() => {}) };
  render(<ReviewPanel adapter={adapter} />);
  expect(await screen.findByRole('status', { name: 'Loading review' })).toBeTruthy();
});

it('contains a shell render failure inside the panel', async () => {
  function Broken(): never {
    throw new Error('toolbar exploded');
  }
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    render(
      <ReviewPanel adapter={{ loadDiff: () => new Promise(() => {}) }}>
        <Broken />
      </ReviewPanel>
    );
    expect((await screen.findByTestId('review-shell-error')).textContent).toContain(
      'toolbar exploded'
    );
  } finally {
    error.mockRestore();
  }
});

it('attaches the toolbar accessory between the toolbar and the info bars', async () => {
  const adapter: ReviewAdapter = { loadDiff: vi.fn().mockRejectedValue(new Error('')) };
  render(
    <ReviewProviders adapter={adapter}>
      <ReviewShell
        toolbar={<div data-testid='host-toolbar'>Host toolbar</div>}
        toolbarAccessory={<div data-testid='find-strip'>Find</div>}
      />
    </ReviewProviders>
  );
  const alert = await screen.findByRole('alert');
  const strip = screen.getByTestId('find-strip');
  expect(following(screen.getByTestId('host-toolbar'), strip)).toBe(true);
  expect(following(strip, alert)).toBe(true);
});
