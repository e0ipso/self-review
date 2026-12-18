import React from 'react';
import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogTitle,
} from './alert-dialog';

it('is a glass sheet whose default action is the prominent capsule and Cancel a glass capsule', () => {
  render(
    <AlertDialog open>
      <AlertDialogContent data-testid='alert'>
        <AlertDialogTitle>Save your review?</AlertDialogTitle>
        <AlertDialogFooter>
          <AlertDialogAction variant='destructive'>Discard</AlertDialogAction>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction>Save</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  const classes = (element: HTMLElement) => element.className.split(' ');
  expect(classes(screen.getByTestId('alert'))).toContain('glass-overlay');
  expect(classes(screen.getByTestId('alert'))).not.toContain('bg-window');
  const button = (name: string) => classes(screen.getByRole('button', { name }));
  expect(button('Save')).toEqual(expect.arrayContaining(['glass-action', 'rounded-full']));
  expect(button('Cancel')).toEqual(
    expect.arrayContaining(['bg-glass-control', 'text-glass-label', 'rounded-full'])
  );
  expect(button('Discard')).toContain('text-danger');
});
