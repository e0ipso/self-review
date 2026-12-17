import * as React from 'react';
import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog';
import { cn } from '../../lib/utils';
import { buttonVariants, type ButtonProps } from './button';
import { DialogContent, DialogDescription, type WithClassName } from './dialog';

// An alert opens with focus on Cancel, so Return or Space never confirms a
// destructive choice by accident. AlertDialogCancel registers itself here.
const CancelRefContext =
  React.createContext<React.MutableRefObject<HTMLButtonElement | null> | null>(null);

const AlertDialog = AlertDialogPrimitive.Root;

/** Focus starts on AlertDialogCancel when there is one; pass `initialFocus` to choose another. */
const AlertDialogContent = React.forwardRef<
  HTMLDivElement,
  WithClassName<AlertDialogPrimitive.Popup.Props>
>(({ initialFocus, ...props }, ref) => {
  const cancelRef = React.useRef<HTMLButtonElement | null>(null);
  return (
    <CancelRefContext.Provider value={cancelRef}>
      <DialogContent
        ref={ref}
        initialFocus={initialFocus ?? (() => cancelRef.current ?? true)}
        showClose={false}
        {...props}
      />
    </CancelRefContext.Provider>
  );
});
AlertDialogContent.displayName = 'AlertDialogContent';

const AlertDialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-col gap-1.5 text-start', className)} {...props} />
);
AlertDialogHeader.displayName = 'AlertDialogHeader';

const AlertDialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('flex flex-wrap items-center justify-end gap-2', className)} {...props} />
);
AlertDialogFooter.displayName = 'AlertDialogFooter';

const AlertDialogTitle = React.forwardRef<
  HTMLHeadingElement,
  WithClassName<AlertDialogPrimitive.Title.Props>
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Title ref={ref} className={cn('text-headline', className)} {...props} />
));
AlertDialogTitle.displayName = 'AlertDialogTitle';

type AlertDialogButtonProps = WithClassName<Omit<AlertDialogPrimitive.Close.Props, 'render'>> &
  Pick<ButtonProps, 'variant' | 'size'>;

/** Alert buttons are capsules on the glass sheet; a glass capsule takes the glass text. */
export function alertButtonClassName(
  variant: ButtonProps['variant'],
  size: ButtonProps['size'],
  className?: string
) {
  return cn(
    buttonVariants({ variant, size }),
    'rounded-full',
    variant === 'glass' && 'text-glass-label',
    className
  );
}

/**
 * A button that closes the alert after its click handler. The default action is
 * the prominent capsule; pass `variant='destructive'` for a destructive one.
 */
const AlertDialogAction = React.forwardRef<HTMLButtonElement, AlertDialogButtonProps>(
  ({ className, variant = 'prominent', size, ...props }, ref) => (
    <AlertDialogPrimitive.Close
      ref={ref}
      className={alertButtonClassName(variant, size, className)}
      {...props}
    />
  )
);
AlertDialogAction.displayName = 'AlertDialogAction';

/** Closes the alert. It takes the initial focus. */
const AlertDialogCancel = React.forwardRef<HTMLButtonElement, AlertDialogButtonProps>(
  ({ className, variant = 'glass', size, ...props }, forwardedRef) => {
    const cancelRef = React.useContext(CancelRefContext);
    const ref = React.useCallback(
      (node: HTMLButtonElement | null) => {
        if (cancelRef) cancelRef.current = node;
        if (typeof forwardedRef === 'function') forwardedRef(node);
        else if (forwardedRef) forwardedRef.current = node;
      },
      [cancelRef, forwardedRef]
    );
    return (
      <AlertDialogPrimitive.Close
        ref={ref}
        className={alertButtonClassName(variant, size, className)}
        {...props}
      />
    );
  }
);
AlertDialogCancel.displayName = 'AlertDialogCancel';

export {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  DialogDescription as AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
};
