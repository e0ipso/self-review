import React from 'react';
import { Menu } from 'lucide-react';
import type { DesktopBridge } from '../../shared/types';
import { Button } from '../../../packages/react/src/components/ui/button';
import { useDesktopLocalization } from '../useDesktopLocalization';

/** Opens the native application menu below itself, for title bars without a menu bar. */
export function ApplicationMenuButton({
  api = window.electronAPI,
}: {
  api?: Pick<DesktopBridge, 'showApplicationMenu'>;
}) {
  const { t } = useDesktopLocalization();
  return (
    <Button
      variant='ghost'
      size='icon'
      aria-label={t('Application menu')}
      data-testid='application-menu-btn'
      className='text-label-secondary hover:text-label'
      onClick={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        api.showApplicationMenu({ x: bounds.left, y: bounds.bottom });
      }}
    >
      <Menu aria-hidden='true' />
    </Button>
  );
}
