import type { ElectronAPI } from '../../shared/types';
import React, { useState, useEffect } from 'react';
import { Button } from '../../../packages/react/src/components/ui/button';
import { InfoBar } from '../../../packages/react/src/components/InfoBar';
import { useDesktopLocalization } from '../useDesktopLocalization';
import { VersionUpdateInfo } from '../../shared/types';

type UpdateBannerAPI = Pick<
  ElectronAPI,
  'onVersionUpdate' | 'requestVersionUpdate' | 'openExternal'
>;

export default function UpdateBanner({ api = window.electronAPI }: { api?: UpdateBannerAPI }) {
  const { t } = useDesktopLocalization();
  const [updateInfo, setUpdateInfo] = useState<VersionUpdateInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const unsubscribe = api.onVersionUpdate(info => {
      setUpdateInfo(info);
    });
    api.requestVersionUpdate();
    return unsubscribe;
  }, [api]);

  if (!updateInfo || dismissed) return null;

  return (
    <InfoBar
      tone='info'
      role='status'
      data-testid='update-banner'
      onDismiss={() => setDismissed(true)}
      dismissTestId='update-banner-dismiss'
    >
      {t('Self Review v{version} is available.', { version: updateInfo.latestVersion })}{' '}
      <Button
        variant='link'
        size='mini'
        className='h-auto px-0 align-baseline'
        onClick={() => api.openExternal(updateInfo.releaseUrl)}
      >
        {t('View release')}
      </Button>
    </InfoBar>
  );
}
