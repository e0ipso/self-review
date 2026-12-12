import { testHunk } from './test-helpers';
import React from 'react';
import { expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SingleFileReview } from './SingleFileReview';
it('accepts the same preview renderer as ReviewPanel', () => {
  const file = {
    oldPath: '',
    newPath: 'schema.custom',
    changeType: 'added' as const,
    isBinary: false,
    hunks: [
      testHunk('@@ -0,0 +1 @@', [
        { type: 'addition' as const, content: 'x', oldLineNumber: null, newLineNumber: 1 },
      ]),
    ],
  };
  render(
    <SingleFileReview
      file={file}
      previewRenderer={{
        supports: () => true,
        defaultMode: 'rendered',
        component: () => <div data-testid='host-preview'>Host preview</div>,
      }}
    />
  );
  expect(screen.getByTestId('host-preview')).toBeTruthy();
});
