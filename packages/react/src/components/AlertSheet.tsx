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
  /**
   * Footer buttons, as capsules on the glass sheet: a destructive action first, with `me-auto`;
   * the default action last, `variant='prominent'`; others `variant='glass'`.
   */
  actions: ReactNode;
  /** The sheet's Cancel action, also run by Escape. Without it, Escape leaves the sheet open. */
  onCancel?: () => void;
  /** Keeps the sheet operable while the review is locked for a save (`data-save-recovery`). */
  saveRecovery?: boolean;
  'data-testid'?: string;
}

/**
 * A blocking decision attached under the toolbar. It is controlled: outside presses never
 * dismiss it, and Escape runs `onCancel` when the sheet has a Cancel action.
 */
export function AlertSheet({
  open,
  title,
  description,
  children,
  actions,
  onCancel,
  saveRecovery,
  'data-testid': testId,
}: AlertSheetProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={next => {
        if (!next) onCancel?.();
      }}
    >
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
