import * as React from 'react';
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { useLocalization } from '../../localization/LocalizationContext';
import { usePortalContainer } from '../../context/ConfigContext';
import { useDialogPresence } from '../../context/DialogPresenceContext';

// Sheets hang below the toolbar over a light scrim, on the regular glass of every overlay.

const sheetBackdropClassName =
  'fixed inset-0 z-50 bg-scrim transition-opacity duration-150 ease-out data-[ending-style]:opacity-0 data-[starting-style]:opacity-0';

const sheetPopupClassName =
  'fixed left-1/2 top-(--sr-sheet-top) z-50 grid max-h-(--sr-sheet-max-height) w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 gap-4 overflow-y-auto rounded-2xl glass-overlay p-5 text-glass-label outline-none transition-opacity duration-150 ease-out data-[ending-style]:opacity-0 data-[starting-style]:opacity-0';

/** Base UI parts also take a `className` function; these wrappers merge strings only. */
export type WithClassName<Props> = Omit<Props, 'className'> & { className?: string };

const Dialog = DialogPrimitive.Root;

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

// The popup mounts only while the dialog is open (or fading out), so this marks the dialog open.
function DialogPresence(): null {
  useDialogPresence();
  return null;
}

const DialogContent = React.forwardRef<
  HTMLDivElement,
  WithClassName<DialogPrimitive.Popup.Props> & { showClose?: boolean }
>(({ className, children, showClose = true, ...props }, ref) => {
  const portalContainer = usePortalContainer();
  const { t } = useLocalization();
  return (
    <DialogPrimitive.Portal container={portalContainer ?? undefined}>
      <DialogPrimitive.Backdrop className={sheetBackdropClassName} />
      <DialogPrimitive.Popup ref={ref} className={cn(sheetPopupClassName, className)} {...props}>
        <DialogPresence />
        {children}
        {showClose && (
          <DialogPrimitive.Close className='focus-ring absolute end-3 top-3 inline-flex size-6 items-center justify-center rounded-full text-glass-label-secondary transition-colors hover:bg-glass-control-hover hover:text-glass-label active:bg-glass-control-pressed disabled:pointer-events-none'>
            <X className='size-3.5' />
            <span className='sr-only'>{t('Close')}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPrimitive.Portal>
  );
});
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
  WithClassName<DialogPrimitive.Description.Props> & { asChild?: boolean }
>(({ className, asChild, children, ...props }, ref) => {
  const classes = cn('text-body text-glass-label-secondary', className);
  const render = asChild && React.isValidElement(children) ? children : props.render;
  return (
    <DialogPrimitive.Description ref={ref} className={classes} {...props} render={render}>
      {render === children ? undefined : children}
    </DialogPrimitive.Description>
  );
});
DialogDescription.displayName = 'DialogDescription';

export { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription };
