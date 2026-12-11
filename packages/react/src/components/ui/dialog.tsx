import * as React from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useLocalization } from '../../localization/LocalizationContext';
import { usePortalContainer } from '../../context/ConfigContext';

// Sheets: dialogs hang below the toolbar over a light scrim. Alert dialogs
// (alert-dialog.tsx) share these classes and the Base UI dialog parts.

export const sheetBackdropClassName =
  'fixed inset-0 z-50 bg-scrim transition-opacity duration-150 ease-out data-[ending-style]:opacity-0 data-[starting-style]:opacity-0';

export const sheetPopupClassName =
  'fixed left-1/2 top-(--sr-sheet-top) z-50 grid max-h-(--sr-sheet-max-height) w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 gap-4 overflow-y-auto rounded-2xl border border-separator bg-window p-5 text-label shadow-sheet outline-none transition-opacity duration-150 ease-out data-[ending-style]:opacity-0 data-[starting-style]:opacity-0';

/** Base UI parts also take a `className` function; these wrappers merge strings only. */
export type WithClassName<Props> = Omit<Props, 'className'> & { className?: string };

const Dialog = DialogPrimitive.Root;

const DialogPortal = DialogPrimitive.Portal;

const DialogClose = DialogPrimitive.Close;

const DialogTrigger = React.forwardRef<
  HTMLButtonElement,
  WithClassName<Omit<DialogPrimitive.Trigger.Props, 'render'>> & {
    /** Render the only child as the trigger, merging these props and the ref into it. */
    asChild?: boolean;
  }
>(({ asChild, children, ...props }, ref) =>
  asChild && React.isValidElement(children) ? (
    <DialogPrimitive.Trigger ref={ref} {...props} render={children} />
  ) : (
    <DialogPrimitive.Trigger ref={ref} {...props}>
      {children}
    </DialogPrimitive.Trigger>
  )
);
DialogTrigger.displayName = 'DialogTrigger';

const DialogOverlay = React.forwardRef<
  HTMLDivElement,
  WithClassName<DialogPrimitive.Backdrop.Props>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Backdrop
    ref={ref}
    className={cn(sheetBackdropClassName, className)}
    {...props}
  />
));
DialogOverlay.displayName = 'DialogOverlay';

const DialogContent = React.forwardRef<HTMLDivElement, WithClassName<DialogPrimitive.Popup.Props>>(
  ({ className, children, ...props }, ref) => {
    const portalContainer = usePortalContainer();
    const { t } = useLocalization();
    return (
      <DialogPortal container={portalContainer ?? undefined}>
        <DialogOverlay />
        <DialogPrimitive.Popup ref={ref} className={cn(sheetPopupClassName, className)} {...props}>
          {children}
          <DialogPrimitive.Close className='focus-ring absolute end-3 top-3 inline-flex size-6 items-center justify-center rounded-md text-label-secondary transition-colors hover:bg-control-hover hover:text-label disabled:pointer-events-none'>
            <X className='size-3.5' />
            <span className='sr-only'>{t('Close')}</span>
          </DialogPrimitive.Close>
        </DialogPrimitive.Popup>
      </DialogPortal>
    );
  }
);
DialogContent.displayName = 'DialogContent';

const DialogTitle = React.forwardRef<
  HTMLHeadingElement,
  WithClassName<DialogPrimitive.Title.Props>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title ref={ref} className={cn('text-title', className)} {...props} />
));
DialogTitle.displayName = 'DialogTitle';

const DialogDescription = React.forwardRef<
  HTMLParagraphElement,
  WithClassName<DialogPrimitive.Description.Props>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-body text-label-secondary', className)}
    {...props}
  />
));
DialogDescription.displayName = 'DialogDescription';

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogDescription,
};
