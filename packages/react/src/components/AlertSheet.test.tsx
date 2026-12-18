import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AlertSheet, AlertSheetAction } from './AlertSheet';
import { Button } from './ui/button';

it('stays open on Escape without a Cancel action and closes only through its own buttons', async () => {
  const decide = vi.fn();
  function Host() {
    const [open, setOpen] = React.useState(true);
    return (
      <AlertSheet
        open={open}
        title='Discard changes?'
        data-testid='sheet'
        actions={
          <Button
            onClick={() => {
              decide();
              setOpen(false);
            }}
          >
            Keep
          </Button>
        }
      />
    );
  }
  render(<Host />);
  const sheet = screen.getByRole('alertdialog', { name: 'Discard changes?' });
  fireEvent.keyDown(sheet, { key: 'Escape' });
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(screen.getByTestId('sheet')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Keep' }));
  expect(decide).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByTestId('sheet')).toBeNull());
});

it('runs the Cancel action on Escape', async () => {
  const cancel = vi.fn();
  function Host() {
    const [open, setOpen] = React.useState(true);
    const onCancel = () => {
      cancel();
      setOpen(false);
    };
    return (
      <AlertSheet
        open={open}
        title='Allow a retry?'
        data-testid='sheet'
        onCancel={onCancel}
        actions={<Button onClick={onCancel}>Cancel</Button>}
      />
    );
  }
  render(<Host />);
  fireEvent.keyDown(screen.getByRole('alertdialog', { name: 'Allow a retry?' }), {
    key: 'Escape',
  });
  expect(cancel).toHaveBeenCalledOnce();
  await waitFor(() => expect(screen.queryByTestId('sheet')).toBeNull());
});

it('renders its actions as alert capsules that leave the controlled sheet open', () => {
  const discard = vi.fn();
  const cancel = vi.fn();
  render(
    <AlertSheet
      open
      title='Save outcome unknown'
      data-testid='sheet'
      onCancel={cancel}
      actions={
        <>
          <AlertSheetAction variant='destructive' className='me-auto' onClick={discard}>
            Discard
          </AlertSheetAction>
          <AlertSheetAction variant='glass'>Later</AlertSheetAction>
          <AlertSheetAction>Check</AlertSheetAction>
        </>
      }
    />
  );
  const classes = (name: string) => screen.getByRole('button', { name }).className.split(' ');
  expect(classes('Check')).toEqual(expect.arrayContaining(['glass-action', 'rounded-full']));
  expect(classes('Later')).toEqual(
    expect.arrayContaining(['bg-glass-control', 'text-glass-label', 'rounded-full'])
  );
  expect(classes('Discard')).toEqual(
    expect.arrayContaining(['text-danger', 'rounded-full', 'me-auto'])
  );
  fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
  expect(discard).toHaveBeenCalledOnce();
  expect(cancel).not.toHaveBeenCalled();
  expect(screen.getByTestId('sheet')).toBeTruthy();
});
