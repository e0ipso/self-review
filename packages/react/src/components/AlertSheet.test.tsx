import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AlertSheet } from './AlertSheet';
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
