import * as React from 'react';
import { AlertDialog as AlertDialogPrimitive } from '@base-ui/react/alert-dialog';
import { cn } from '../../lib/utils';
import { buttonVariants, type ButtonProps } from './button';
import { usePortalContainer } from '../../context/ConfigContext';
import { sheetBackdropClassName, sheetPopupClassName, type WithClassName } from './dialog';

// An alert opens with focus on Cancel, so Return or Space never confirms a
// destructive choice by accident. AlertDialogCancel registers itself here.
const CancelRefContext =
  React.createContext<React.MutableRefObject<HTMLButtonElement | null> | null>(null);

const AlertDialog = AlertDialogPrimitive.Root;

const AlertDialogTrigger = AlertDialogPrimitive.Trigger;

const AlertDialogPortal = AlertDialogPrimitive.Portal;

const AlertDialogOverlay = React.forwardRef<
  HTMLDivElement,
  WithClassName<AlertDialogPrimitive.Backdrop.Props>
>(({ className, ...props }, ref) => (
  <AlertDialogPrimitive.Backdrop
    ref={ref}
    className={cn(sheetBackdropClassName, className)}
    {...props}
  />
));
AlertDialogOverlay.displayName = 'AlertDialogOverlay';

/** Focus starts on AlertDialogCancel when there is one; pass `initialFocus` to choose another. */
const AlertDialogContent = React.forwardRef<
  HTMLDivElement,
  WithClassName<AlertDialogPrimitive.Popup.Props>
>(({ className, initialFocus, ...props }, ref) => {
  const portalContainer = usePortalContainer();
  const cancelRef = React.useRef<HTMLButtonElement | null>(null);
  return (
    <CancelRefContext.Provider value={cancelRef}>
      <AlertDialogPortal container={portalContainer ?? undefined}>
        <AlertDialogOverlay />
        <AlertDialogPrimitive.Popup
          ref={ref}
          initialFocus={initialFocus ?? (() => cancelRef.current ?? true)}
          className={cn(sheetPopupClassName, className)}
          {...props}
        />
      </AlertDialogPortal>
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

const AlertDialogDescription = React.forwardRef<
  HTMLParagraphElement,
  WithClassName<Omit<AlertDialogPrimitive.Description.Props, 'render'>> & {
    /** Render the only child as the description, for content that is not a paragraph. */
    asChild?: boolean;
  }
>(({ className, asChild, children, ...props }, ref) => {
  const classes = cn('text-body text-label-secondary', className);
  return asChild && React.isValidElement(children) ? (
    <AlertDialogPrimitive.Description ref={ref} className={classes} {...props} render={children} />
  ) : (
    <AlertDialogPrimitive.Description ref={ref} className={classes} {...props}>
      {children}
    </AlertDialogPrimitive.Description>
  );
});
AlertDialogDescription.displayName = 'AlertDialogDescription';

type AlertDialogButtonProps = WithClassName<Omit<AlertDialogPrimitive.Close.Props, 'render'>> &
  Pick<ButtonProps, 'variant' | 'size'>;

/**
 * A button that closes the alert after its click handler. The default action is
 * accent-filled; pass `variant='destructive'` for a destructive one.
 */
const AlertDialogAction = React.forwardRef<HTMLButtonElement, AlertDialogButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <AlertDialogPrimitive.Close
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
AlertDialogAction.displayName = 'AlertDialogAction';

/** Closes the alert. It takes the initial focus. */
const AlertDialogCancel = React.forwardRef<HTMLButtonElement, AlertDialogButtonProps>(
  ({ className, variant = 'secondary', size, ...props }, forwardedRef) => {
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
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);
AlertDialogCancel.displayName = 'AlertDialogCancel';

export {
  AlertDialog,
  AlertDialogPortal,
  AlertDialogOverlay,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
};
