import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { DiffFile } from '@self-review/types';

import { installBrowserApiStubs } from '../test-helpers';

installBrowserApiStubs();

import FileTree from './FileTree';
import { ConfigProvider } from '../context/ConfigContext';
import { ReviewProvider } from '../context/ReviewContext';
import { DiffNavigationProvider } from '../context/DiffNavigationContext';

const file: DiffFile = {
  oldPath: 'src/foo.ts',
  newPath: 'src/foo.ts',
  changeType: 'modified',
  isBinary: false,
  hunks: [],
};

describe('FileTree search', () => {
  it('finds a deleted file, whose path lives only in oldPath', () => {
    const deleted: DiffFile = {
      oldPath: 'src/removed.ts',
      newPath: '',
      changeType: 'deleted',
      isBinary: false,
      hunks: [],
    };
    render(
      <ConfigProvider>
        <ReviewProvider initialFiles={[file, deleted]}>
          <DiffNavigationProvider>
            <FileTree />
          </DiffNavigationProvider>
        </ReviewProvider>
      </ConfigProvider>
    );

    fireEvent.change(screen.getByTestId('file-search'), { target: { value: 'removed' } });

    expect(screen.queryByTestId('file-entry-src/removed.ts')).not.toBeNull();
    expect(screen.queryByTestId('file-entry-src/foo.ts')).toBeNull();
  });
});
