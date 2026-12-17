import React, { type ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  alertButtonClassName,
} from './ui/alert-dialog';
import type { ButtonProps } from './ui/button';

export interface AlertSheetProps {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  /**
   * Footer buttons, `AlertSheetAction` capsules on the glass sheet: a destructive action first,
   * `variant='destructive'` with `me-auto`; others `variant='glass'`; the default action last.
   */
  actions: ReactNode;
  /** The sheet's Cancel action, also run by Escape. Without it, Escape leaves the sheet open. */
  onCancel?: () => void;
  /** Keeps the sheet operable while the review is locked for a save (`data-save-recovery`). */
  saveRecovery?: boolean;
  'data-testid'?: string;
}

/**
 * A footer action of an `AlertSheet`: the alert capsule of `AlertDialogAction`, prominent by
 * default. It only runs its handler: the sheet is controlled, so its host decides when it closes.
 */
export const AlertSheetAction = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'prominent', size, ...props }, ref) => (
    <button ref={ref} className={alertButtonClassName(variant, size, className)} {...props} />
  )
);
AlertSheetAction.displayName = 'AlertSheetAction';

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
