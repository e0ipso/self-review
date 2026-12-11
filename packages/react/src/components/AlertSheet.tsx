import React, { type ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from './ui/alert-dialog';

export interface AlertSheetProps {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /** Footer buttons: a destructive action first, with `me-auto`; the default action last. */
  actions: ReactNode;
  /** Keeps the sheet operable while the review is locked for a save (`data-save-recovery`). */
  saveRecovery?: boolean;
  'data-testid'?: string;
}

/**
 * A blocking decision attached under the toolbar. Only its own buttons dismiss it: the
 * sheet is controlled and takes no `onOpenChange`, so Escape and outside presses leave it open.
 */
export function AlertSheet({
  open,
  title,
  description,
  children,
  actions,
  saveRecovery,
  'data-testid': testId,
}: AlertSheetProps) {
  return (
    <AlertDialog open={open}>
      <AlertDialogContent data-save-recovery={saveRecovery ? '' : undefined} data-testid={testId}>
        {open && (
          <>
            <AlertDialogHeader>
              <AlertDialogTitle>{title}</AlertDialogTitle>
              {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
            </AlertDialogHeader>
            {children}
            <AlertDialogFooter>{actions}</AlertDialogFooter>
          </>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
