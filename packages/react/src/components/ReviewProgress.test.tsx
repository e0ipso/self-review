import { ReviewTestProviders } from '../ReviewTestProviders';
import React from 'react';
import { it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useConfig } from '../context/ConfigContext';
import { useReview } from '../context/ReviewContext';
import ReviewProgress from './ReviewProgress';
it('counts viewed files over the visible paths when untracked files are hidden', () => {
  const files = ['tracked', 'untracked'].map(path => ({
    oldPath: path,
    newPath: path,
    changeType: 'added' as const,
    isBinary: false,
    hunks: [],
    isUntracked: path === 'untracked',
  }));
  function Controls() {
    const { toggleViewed } = useReview();
    const { updateConfig } = useConfig();
    return (
      <button
        onClick={() => {
          toggleViewed('tracked');
          toggleViewed('untracked');
          updateConfig({ showUntracked: false });
        }}
      >
        Hide
      </button>
    );
  }
  render(
    <ReviewTestProviders initialFiles={files}>
      <Controls />
      <ReviewProgress />
    </ReviewTestProviders>
  );
  fireEvent.click(screen.getByText('Hide'));
  expect(screen.getByTestId('review-progress').textContent).toBe('1/1');
  expect(
    screen.getByTestId('review-progress').querySelector('[style]')?.getAttribute('style')
  ).toContain('100%');
});

it('counts review-level comments when the diff has no files', () => {
  function Comment() {
    const { addComment } = useReview();
    return <button onClick={() => addComment('', null, 'Overall', 'note', null)}>Comment</button>;
  }
  render(
    <ReviewTestProviders initialFiles={[]}>
      <Comment />
      <ReviewProgress />
    </ReviewTestProviders>
  );
  fireEvent.click(screen.getByText('Comment'));
  expect(screen.queryByTestId('review-progress')).toBeNull();
  expect(screen.getByTestId('review-stats').textContent).toBe('1');
});
