import type { ElectronAPI } from '../../shared/types';
import React, { useState, useEffect } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../../packages/react/src/components/ui/alert-dialog';
import { useDesktopLocalization } from '../useDesktopLocalization';
import type { AppInfo } from '../../shared/types';

const REPOSITORY_URL = 'https://github.com/e0ipso/self-review';

type AboutDialogAPI = Pick<ElectronAPI, 'onShowAbout' | 'getAppInfo' | 'openExternal'>;

export default function AboutDialog({ api = window.electronAPI }: { api?: AboutDialogAPI }) {
  const { t } = useDesktopLocalization();
  const [isOpen, setIsOpen] = useState(false);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);

  useEffect(() => {
    const unsubscribe = api.onShowAbout(() => setIsOpen(true));
    return unsubscribe;
  }, [api]);

  useEffect(() => {
    let live = true;
    api
      .getAppInfo()
      .then(info => {
        if (live) setAppInfo(info);
      })
      .catch(() => {
        // App info unavailable — the dialog still renders without it.
      });
    return () => {
      live = false;
    };
  }, [api]);

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogContent className='max-w-sm'>
        <AlertDialogHeader className='items-center text-center'>
          {appInfo?.iconDataUri && (
            <img src={appInfo.iconDataUri} alt='' className='mb-2 size-16' />
          )}
          <AlertDialogTitle className='text-center'>self-review</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className='space-y-1 text-center'>
              {appInfo && (
                <p className='text-body text-label'>
                  {t('Version {version}', { version: appInfo.version })}
                </p>
              )}
              <p className='text-callout'>{t('GitHub-style PR review UI for local git diffs')}</p>
              <p className='pt-1 text-caption'>© 2026 Mateu Aguiló Bosch</p>
              <p className='text-caption'>
                <a
                  href={REPOSITORY_URL}
                  onClick={e => {
                    e.preventDefault();
                    api.openExternal(REPOSITORY_URL);
                  }}
                  className='focus-ring cursor-pointer rounded-sm text-link hover:underline'
                >
                  github.com/e0ipso/self-review
                </a>
              </p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={() => setIsOpen(false)}>{t('OK')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
