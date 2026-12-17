import React, { type ReactNode } from 'react';
import { AlertTriangle, Info, OctagonAlert, X, type LucideIcon } from 'lucide-react';
import { useLocalization } from '../localization/LocalizationContext';
import { cn } from '../lib/utils';
import { Button } from './ui/button';

export type InfoBarTone = 'info' | 'warning' | 'danger';

const TONE_ICON: Record<InfoBarTone, { icon: LucideIcon; className: string }> = {
  info: { icon: Info, className: 'text-info' },
  warning: { icon: AlertTriangle, className: 'text-warning' },
  danger: { icon: OctagonAlert, className: 'text-danger' },
};

export interface InfoBarProps {
  tone: InfoBarTone;
  /** `alert` for a failure the reviewer must act on; `status` for a passive notice. */
  role?: 'alert' | 'status';
  /** Push buttons shown at the trailing edge. */
  actions?: ReactNode;
  onDismiss?: () => void;
  dismissTestId?: string;
  className?: string;
  'data-testid'?: string;
  children: ReactNode;
}

/**
 * A full-width notice under the toolbar: tone glyph, message, optional actions and a
 * dismiss control. Notices stack here instead of above the toolbar. Each is a glass strip
 * that the diff scrolls under, so its text takes the glass colors.
 */
export function InfoBar({
  tone,
  role,
  actions,
  onDismiss,
  dismissTestId,
  className,
  children,
  'data-testid': testId,
}: InfoBarProps) {
  const { t } = useLocalization();
  const { icon: Icon, className: iconClass } = TONE_ICON[tone];
  return (
    <div
      role={role}
      data-testid={testId}
      className={cn(
        'glass-strip flex shrink-0 items-start gap-2 px-3 py-1.5 text-callout text-glass-label',
        className
      )}
    >
      <Icon aria-hidden='true' className={cn('mt-1 size-3.5 shrink-0', iconClass)} />
      <div className='min-w-0 flex-1 self-center break-words py-0.5'>{children}</div>
      {actions && <div className='flex shrink-0 items-center gap-2'>{actions}</div>}
      {onDismiss && (
        <Button
          variant='ghost'
          size='icon-sm'
          className='shrink-0 rounded-full text-glass-label-secondary hover:bg-glass-control-hover hover:text-glass-label active:bg-glass-control-pressed'
          onClick={onDismiss}
          data-testid={dismissTestId}
          aria-label={t('Dismiss')}
        >
          <X aria-hidden='true' />
        </Button>
      )}
    </div>
  );
}
