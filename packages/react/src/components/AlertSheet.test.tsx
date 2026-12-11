import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { AlertSheet } from './AlertSheet';
import { Button } from './ui/button';

it('stays open on Escape and closes only through its own buttons', async () => {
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
