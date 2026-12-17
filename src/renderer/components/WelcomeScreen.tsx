import { useDesktopLocalization } from '../useDesktopLocalization';
import { remoteOpenFailure } from './remote-open-failure';
import type { ElectronAPI } from '../../shared/types';
import React, { useEffect, useState } from 'react';
import { parseForgeUrl } from '../../../packages/core/src/browser';
import { Button } from '../../../packages/react/src/components/ui/button';
import { Input } from '../../../packages/react/src/components/ui/input';
import { usePlatform } from '../../../packages/react/src/context/PlatformContext';
import { ApplicationMenuButton } from './ApplicationMenuButton';
import { Card } from '../../../packages/react/src/components/ui/card';

function Logo({ className }: { className?: string }) {
  return (
    <svg
      xmlns='http://www.w3.org/2000/svg'
      viewBox='0 0 512 512'
      className={className}
      aria-hidden='true'
    >
      <defs>
        <linearGradient id='bg' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0%' stopColor='#1e293b' />
          <stop offset='100%' stopColor='#0f172a' />
        </linearGradient>
      </defs>
      <rect width='512' height='512' rx='96' ry='96' fill='url(#bg)' />
      <rect x='60' y='144' width='392' height='56' rx='12' fill='#dc2626' opacity='0.2' />
      <rect x='78' y='168' width='20' height='6' rx='3' fill='#f87171' />
      <rect x='120' y='164' width='140' height='20' rx='6' fill='#f87171' opacity='0.8' />
      <rect x='276' y='164' width='80' height='20' rx='6' fill='#f87171' opacity='0.5' />
      <rect x='120' y='228' width='100' height='16' rx='5' fill='#94a3b8' opacity='0.35' />
      <rect x='236' y='228' width='60' height='16' rx='5' fill='#94a3b8' opacity='0.25' />
      <rect x='60' y='268' width='392' height='56' rx='12' fill='#16a34a' opacity='0.2' />
      <rect x='78' y='293' width='20' height='6' rx='3' fill='#4ade80' />
      <rect x='85' y='286' width='6' height='20' rx='3' fill='#4ade80' />
      <rect x='120' y='288' width='172' height='20' rx='6' fill='#4ade80' opacity='0.8' />
      <rect x='308' y='288' width='64' height='20' rx='6' fill='#4ade80' opacity='0.5' />
      <rect x='120' y='352' width='80' height='16' rx='5' fill='#94a3b8' opacity='0.35' />
      <circle cx='400' cy='400' r='56' fill='#0f172a' opacity='0.6' />
      <circle cx='400' cy='400' r='48' fill='#22c55e' />
      <polyline
        points='378,400 394,416 424,384'
        fill='none'
        stroke='#fff'
        strokeWidth='9'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  );
}

type WelcomeScreenAPI = Pick<
  ElectronAPI,
  | 'pickDirectory'
  | 'startDirectoryReview'
  | 'pickGuideFile'
  | 'openGuide'
  | 'openRemoteUrl'
  | 'onCloseRequested'
  | 'discardAndQuit'
  | 'showApplicationMenu'
>;

export default function WelcomeScreen({ api = window.electronAPI }: { api?: WelcomeScreenAPI }) {
  const { t } = useDesktopLocalization();
  const platform = usePlatform();
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remoteUrl, setRemoteUrl] = useState('');
  const [remoteError, setRemoteError] = useState<string | null>(null);
  const [guideLoading, setGuideLoading] = useState(false);
  const [guideError, setGuideError] = useState<string | null>(null);
  const busy = loading || guideLoading;

  useEffect(() => {
    return api.onCloseRequested(() => {
      api.discardAndQuit();
    });
  }, [api]);

  const handleBrowse = async () => {
    try {
      const path = await api.pickDirectory();
      if (path) setSelectedPath(path);
    } catch (error) {
      setError(error instanceof Error ? error.message : t('Failed to choose directory'));
    }
  };

  const handleOpenGuide = async () => {
    setGuideError(null);
    setGuideLoading(true);
    try {
      const path = await api.pickGuideFile();
      if (!path) {
        setGuideLoading(false);
        return;
      }
      const result = await api.openGuide(path);
      // Success replaces this screen; keep the controls disabled until it does.
      if (result.ok === false) {
        setGuideError(result.error);
        setGuideLoading(false);
      }
    } catch (err) {
      setGuideError(err instanceof Error ? err.message : 'Failed to open the guide');
      setGuideLoading(false);
    }
  };

  const handleOpenRemoteUrl = async () => {
    const url = remoteUrl.trim();
    if (!parseForgeUrl(url)) {
      setRemoteError(
        'Not a recognized PR/MR URL. Expected a GitHub pull request (…/pull/N) or GitLab merge request (…/-/merge_requests/N) URL.'
      );
      return;
    }
    setRemoteError(null);
    setLoading(true);
    try {
      const result = await api.openRemoteUrl(url);
      if (result.ok === false) {
        setRemoteError(result.error);
        setLoading(false);
      }
    } catch (err) {
      setRemoteError(err instanceof Error ? err.message : 'Failed to open remote PR/MR');
      setLoading(false);
    }
  };

  const handleStartReview = async () => {
    if (!selectedPath) return;
    setError(null);
    setLoading(true);
    try {
      await api.startDirectoryReview(selectedPath);
    } catch (err) {
      console.error('[WelcomeScreen] Failed to start directory review:', err);
      setError(err instanceof Error ? err.message : t('Failed to start review'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      data-testid='welcome-screen'
      className='titlebar-insets flex h-screen flex-col bg-window text-label'
    >
      <div className='window-drag flex h-(--sr-toolbar-height) shrink-0 items-center ps-[calc(var(--sr-titlebar-inset-start)+12px)]'>
        {platform === 'linux' && <ApplicationMenuButton api={api} />}
      </div>
      <div className='min-h-0 flex-1 overflow-y-auto'>
        <main className='mx-auto w-full max-w-lg space-y-6 px-4 pb-8 sm:px-6'>
          <div className='text-center space-y-4'>
            <Logo className='size-16 mx-auto' />
            <div className='space-y-2'>
              <h1 className='text-large-title font-semibold'>self-review</h1>
              <p className='text-body text-label-secondary'>
                {t(
                  'GitHub-style PR review UI for local git diffs. Designed for solo developers reviewing AI-generated code.'
                )}
              </p>
            </div>
          </div>

          <Card>
            <ul role='list' className='divide-y divide-separator'>
              <li className='space-y-1 px-4 py-3'>
                <h2 className='text-headline'>{t('Walkthrough Guide')}</h2>
                <p className='text-callout text-label-secondary'>
                  {t('Open a guide file to review the exact diff it was written for')}
                </p>
                <div className='mt-3 space-y-2'>
                  <Button
                    data-testid='guide-browse-button'
                    variant='secondary'
                    aria-describedby={guideError ? 'guide-error' : undefined}
                    onClick={handleOpenGuide}
                    disabled={busy}
                  >
                    {guideLoading ? t('Loading...') : t('Browse...')}
                  </Button>
                  {guideError && (
                    <p
                      id='guide-error'
                      role='alert'
                      data-testid='guide-error'
                      className='text-callout text-danger'
                    >
                      {remoteOpenFailure(guideError, t)}
                    </p>
                  )}
                </div>
              </li>
              <li className='space-y-1 px-4 py-3'>
                <h2 className='text-headline'>{t('Remote Mode')}</h2>
                <p className='text-callout text-label-secondary'>
                  {t('Review a GitHub pull request or GitLab merge request by URL')}
                </p>
                <form
                  className='mt-3 space-y-2'
                  noValidate
                  onSubmit={event => {
                    event.preventDefault();
                    void handleOpenRemoteUrl();
                  }}
                >
                  <div className='flex items-center gap-2'>
                    <Input
                      data-testid='remote-url-input'
                      aria-label={t('GitHub PR or GitLab MR URL')}
                      aria-describedby={remoteError ? 'remote-url-error' : undefined}
                      aria-invalid={!!remoteError}
                      type='url'
                      placeholder='https://github.com/owner/repo/pull/42'
                      value={remoteUrl}
                      onChange={e => setRemoteUrl(e.target.value)}
                      disabled={busy}
                    />
                    <Button
                      data-testid='remote-url-submit'
                      type='submit'
                      variant='secondary'
                      disabled={busy}
                    >
                      {loading ? t('Loading...') : t('Open')}
                    </Button>
                  </div>
                  {remoteError && (
                    <p
                      id='remote-url-error'
                      role='alert'
                      data-testid='remote-url-error'
                      className='text-callout text-danger'
                    >
                      {remoteOpenFailure(remoteError, t)}
                    </p>
                  )}
                </form>
              </li>
              <li className='space-y-1 px-4 py-3'>
                <h2 className='text-headline'>{t('Directory Mode')}</h2>
                <p className='text-callout text-label-secondary'>
                  {t('Shows all files as new additions — useful for reviewing generated code')}
                </p>
                <div className='mt-3 space-y-2'>
                  <div className='flex items-center gap-2'>
                    <Button
                      data-testid='browse-button'
                      variant='secondary'
                      onClick={handleBrowse}
                      disabled={busy}
                    >
                      {t('Browse...')}
                    </Button>
                    {selectedPath && (
                      <span
                        data-testid='directory-path'
                        className='truncate text-callout text-label-secondary'
                        title={selectedPath}
                      >
                        {selectedPath}
                      </span>
                    )}
                  </div>
                  {selectedPath && (
                    <Button onClick={handleStartReview} disabled={busy} className='w-full'>
                      {loading ? t('Loading...') : t('Start Review')}
                    </Button>
                  )}
                  {error && (
                    <p
                      role='alert'
                      data-testid='welcome-error'
                      className='text-callout text-danger'
                    >
                      {error}
                    </p>
                  )}
                </div>
              </li>
            </ul>
          </Card>
        </main>
      </div>
    </div>
  );
}
