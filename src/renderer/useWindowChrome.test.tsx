import React from 'react';
import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { DiffFile, DiffSource, MenuCommand, OutputPathInfo } from '../shared/types';
import { ConfigProvider, useConfig } from '../../packages/react/src/context/ConfigContext';
import { ReviewProvider } from '../../packages/react/src/context/ReviewContext';
import { useFileTreeExpansion } from '../../packages/react/src/context/FileTreeExpansionContext';
import { installBrowserApiStubs } from '../../packages/react/src/test-helpers';
import { useWindowChrome } from './useWindowChrome';

installBrowserApiStubs();

const file: DiffFile = {
  oldPath: 'a.ts',
  newPath: 'a.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [],
};
const writable: OutputPathInfo = {
  resolvedOutputPath: '/repo/review.xml',
  outputPathWritable: true,
};

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
});
afterEach(() => vi.unstubAllGlobals());

function setup(source: DiffSource, output: OutputPathInfo = writable, withFind = true) {
  let send: ((command: MenuCommand) => void) | undefined;
  const api = {
    setWindowChrome: vi.fn(),
    onMenuCommand: vi.fn((callback: (command: MenuCommand) => void) => {
      send = callback;
      return () => {
        send = undefined;
      };
    }),
  };
  const finish = vi.fn();
  const find = vi.fn();
  const toggle = vi.fn();
  let config!: ReturnType<typeof useConfig>['config'];
  function Host() {
    useWindowChrome(api, finish, withFind ? find : undefined);
    config = useConfig().config;
    const expansion = useFileTreeExpansion();
    React.useLayoutEffect(() => expansion?.register({ expand: () => true, toggle }), [expansion]);
    return null;
  }
  const view = render(
    <ConfigProvider
      initialConfig={{ theme: 'dark', diffView: 'split', wordWrap: true }}
      initialOutputPath={output}
    >
      <ReviewProvider initialFiles={[file]} initialSource={source}>
        <Host />
      </ReviewProvider>
    </ConfigProvider>
  );
  return {
    api,
    finish,
    find,
    toggle,
    view,
    config: () => config,
    send: (command: MenuCommand) => act(() => send!(command)),
    subscribed: () => send !== undefined,
  };
}

it('reports theme, view state and the reviewed path to the native window', () => {
  const { api } = setup({ type: 'directory', sourcePath: '/work/generated' });
  expect(api.setWindowChrome).toHaveBeenLastCalledWith({
    theme: 'dark',
    dark: true,
    diffView: 'split',
    wordWrap: true,
    sidebarVisible: true,
    canFinish: true,
    representedPath: '/work/generated',
  });
  expect(document.title).toBe('generated — self-review');
});

it('applies native menu commands to the review', () => {
  const { api, finish, toggle, config, send } = setup({
    type: 'git',
    gitDiffArgs: 'HEAD',
    repository: '/work/app',
  });
  send('view-unified');
  expect(config().diffView).toBe('unified');
  send('toggle-word-wrap');
  expect(config().wordWrap).toBe(false);
  send('theme-light');
  expect(config().theme).toBe('light');
  expect(api.setWindowChrome).toHaveBeenLastCalledWith(
    expect.objectContaining({ theme: 'light', dark: false, diffView: 'unified', wordWrap: false })
  );
  send('toggle-sidebar');
  expect(toggle).toHaveBeenCalledOnce();
  send('finish-review');
  expect(finish).toHaveBeenCalledOnce();
});

it('ignores Finish Review from the menu while the output cannot be written', () => {
  const { api, finish, send } = setup(
    { type: 'directory', sourcePath: '/work/generated' },
    { ...writable, outputPathWritable: false }
  );
  expect(api.setWindowChrome).toHaveBeenLastCalledWith(
    expect.objectContaining({ canFinish: false })
  );
  send('finish-review');
  expect(finish).not.toHaveBeenCalled();
});

it('stops listening to the menu on unmount', () => {
  const { api, view, subscribed } = setup({ type: 'directory', sourcePath: '/work/generated' });
  expect(api.onMenuCommand).toHaveBeenCalledOnce();
  expect(subscribed()).toBe(true);
  view.unmount();
  expect(subscribed()).toBe(false);
});

it('opens Find from the menu, and ignores it where the window has no Find', () => {
  const source: DiffSource = { type: 'directory', sourcePath: '/work/generated' };
  const withFind = setup(source);
  withFind.send('find');
  expect(withFind.find).toHaveBeenCalledOnce();
  withFind.view.unmount();
  const withoutFind = setup(source, writable, false);
  expect(() => withoutFind.send('find')).not.toThrow();
  expect(withoutFind.find).not.toHaveBeenCalled();
});
