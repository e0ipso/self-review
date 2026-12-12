import { ReviewTestProviders } from '../../ReviewTestProviders';
import { testDiffFile, testHunk } from '../../test-helpers';
import React from 'react';
import { it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import type { DiffFile } from '@self-review/types';
import UnifiedView from './UnifiedView';
import SplitView from './SplitView';
import * as diffUtils from './diff-utils';
vi.mock('../Comments/CommentInput', () => ({ default: () => <div /> }));
it.each([UnifiedView, SplitView])(
  'extracts the selected range only once for a many-line view',
  View => {
    const file: DiffFile = testDiffFile('a.ts', {
      hunks: [
        testHunk(
          '@@ -1,200 +1,200 @@',
          Array.from({ length: 200 }, (_, index) => ({
            type: 'context',
            oldLineNumber: index + 1,
            newLineNumber: index + 1,
            content: `line ${index + 1}`,
          }))
        ),
      ],
    });
    const extract = vi.spyOn(diffUtils, 'extractOriginalCode');
    render(
      <ReviewTestProviders initialFiles={[file]}>
        <View
          file={file}
          commentRange={{ start: 10, end: 10, side: 'new' }}
          dragState={null}
          onDragStart={vi.fn()}
          onCancelComment={vi.fn()}
          onCommentSaved={vi.fn()}
        />
      </ReviewTestProviders>
    );
    expect(extract).toHaveBeenCalledTimes(1);
  }
);
