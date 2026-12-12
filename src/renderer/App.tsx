import React, { useState, useEffect } from 'react';
import { useOutputPath } from '../../packages/react/src/context/ConfigContext';
import { useReviewSource } from '../../packages/react/src/context/ReviewContext';
import { ReviewProviders } from '../../packages/react/src/ReviewProviders';
import { Button } from '../../packages/react/src/components/ui/button';
import Toolbar from '../../packages/react/src/components/Toolbar';
import { ReviewShell } from '../../packages/react/src/components/ReviewShell';
import { EmptyState, LoadingState } from '../../packages/react/src/components/EmptyState';
import { ReviewSurface } from '../../packages/react/src/components/ReviewSurface';
import { AlertTriangle } from 'lucide-react';
import { usePlatform } from '../../packages/react/src/context/PlatformContext';
import CloseConfirmDialog from './components/CloseConfirmDialog';
import AboutDialog from './components/AboutDialog';
import { FindBar } from './components/FindBar';
import WelcomeScreen from './components/WelcomeScreen';
import UpdateBanner from './components/UpdateBanner';
import { ApplicationMenuButton } from './components/ApplicationMenuButton';
import { ReviewShellErrorBoundary } from '../../packages/react/src/components/ReviewShellErrorBoundary';
import { hasOnlyPrimaryModifier } from '../../packages/react/src/utils/platform';
import type { AppConfig, OutputPathInfo, ApplicationLocale } from '../shared/types';

import { resolveApplicationLocale, resolveDesktopCatalog } from '../shared/localization';
import { ElectronRequests } from './electron-requests';
import { createElectronAdapter } from './electron-adapter';
import { receiveDesktopContent } from './desktop-content';
import { useDesktopLocalization } from './useDesktopLocalization';
import { useSaveReview, SaveReviewBoundary, DesktopSaveStatus } from './useSaveReview';
import { useWindowChrome } from './useWindowChrome';
import { useUndoMenu } from './useUndoMenu';
import { useFindBar, type FindBarState } from './useFindBar';
import {
  DesktopHostProvider,
  preloadDesktopHost,
  useDesktopHost,
  type DesktopHost,
} from './desktop-host';
import {
  LocalizationProvider,
  useLocalization,
} from '../../packages/react/src/localization/LocalizationContext';

/** Save and close stay outside the shell boundary, so a display failure cannot strand the review. */
function AppContent() {
  const { api } = useDesktopHost();
  const handleFinishReview = useSaveReview(api);
  const diffSource = useReviewSource();
  const find = useFindBar();
  const welcome = diffSource.type === 'welcome';
  useWindowChrome(api, handleFinishReview, welcome ? undefined : find.show);
  useUndoMenu(api);
  return (
    <>
      {welcome ? (
        <ReviewShellErrorBoundary onSave={handleFinishReview}>
          <WelcomeScreen api={api} />
        </ReviewShellErrorBoundary>
      ) : (
        <DesktopReview onFinishReview={handleFinishReview} find={find} />
      )}
      <CloseConfirmDialog api={api} />
    </>
  );
}

function DesktopReview({
  onFinishReview,
  find,
}: {
  onFinishReview: () => void;
  find: FindBarState;
}) {
  const { api } = useDesktopHost();
  const platform = usePlatform();
  const { setOutputPathInfo } = useOutputPath();
  const showFind = find.show;

  // ⌘F on macOS, Ctrl+F elsewhere, opens Find or focuses its field again; other modifier
  // combinations stay with the focused control.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (hasOnlyPrimaryModifier(e, platform === 'darwin') && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        showFind();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showFind, platform]);

  // Forward IPC output-path changes into the package config context
  useEffect(() => {
    return api.onOutputPathChanged(info => {
      setOutputPathInfo(info);
    });
  }, [api, setOutputPathInfo]);

  return (
    <>
      <div className='flex h-screen flex-col overflow-hidden bg-window text-label mac:bg-transparent'>
        <ReviewShell
          onSave={onFinishReview}
          toolbar={<Toolbar onFinishReview={onFinishReview} />}
          toolbarAccessory={
            <FindBar
              isOpen={find.isOpen}
              focusRequest={find.focusRequest}
              onClose={find.close}
              api={api}
            />
          }
          notices={<UpdateBanner api={api} />}
          saveStatus={<DesktopSaveStatus />}
          windowControls={platform === 'linux' ? <ApplicationMenuButton api={api} /> : undefined}
        />
      </div>
      <AboutDialog api={api} />
    </>
  );
}

/** Window chrome for screens without a review: themed, with a draggable title bar area. */
function HostScreen({ children }: { children?: React.ReactNode }) {
  return (
    <ReviewSurface platform={useDesktopHost().platform}>
      <div className='flex h-screen flex-col bg-window text-label'>
        <div className='window-drag h-(--sr-toolbar-height) shrink-0' />
        {children}
      </div>
    </ReviewSurface>
  );
}

function DesktopApp() {
  const { api, platform } = useDesktopHost();
  const { t } = useDesktopLocalization();
  const [host, setHost] = useState<{
    bridge: ReturnType<typeof createElectronAdapter>;
    config: AppConfig;
    outputPathInfo?: OutputPathInfo;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const { locale, direction } = useLocalization();
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = direction;
  }, [locale, direction]);

  // Each effect setup owns a new adapter, including StrictMode's setup/cleanup replay.
  useEffect(() => {
    let active = true;
    const bridge = createElectronAdapter(api);
    const offConfig = api.onConfigLoad((config, outputPathInfo) => {
      if (active)
        setHost(previous =>
          previous?.bridge === bridge
            ? { bridge, config, outputPathInfo: outputPathInfo ?? previous.outputPathInfo }
            : previous
        );
    });
    setHost(null);
    setError(null);
    void receiveDesktopContent<{ config: AppConfig; outputPathInfo?: OutputPathInfo }>(
      bridge.requests,
      api,
      'config',
      callback =>
        api.onConfigLoad((config, outputPathInfo) => callback({ config, outputPathInfo })),
      api.requestConfig
    ).then(
      value => {
        if (active) setHost({ bridge, ...value });
      },
      reason => {
        if (active) setError(reason instanceof Error ? reason.message : String(reason));
      }
    );
    return () => {
      active = false;
      offConfig();
      bridge.dispose();
    };
  }, [api, attempt]);

  if (error)
    return (
      <HostScreen>
        <EmptyState
          role='alert'
          icon={AlertTriangle}
          title={t('The review could not be loaded')}
          actions={
            <Button size='sm' onClick={() => setAttempt(value => value + 1)}>
              {t('Retry')}
            </Button>
          }
        >
          {error}
        </EmptyState>
      </HostScreen>
    );
  if (!host)
    return (
      <HostScreen>
        <LoadingState label={t('Loading review')} />
      </HostScreen>
    );
  return (
    <ReviewProviders
      adapter={host.bridge.adapter}
      initialConfig={host.config}
      initialOutputPath={host.outputPathInfo}
      platform={platform}
    >
      <SaveReviewBoundary api={api}>
        <AppContent />
      </SaveReviewBoundary>
    </ReviewProviders>
  );
}

function LocalizedApp() {
  const { api, platform } = useDesktopHost();
  const [locale, setLocale] = useState<ApplicationLocale | null>(null);
  useEffect(() => {
    let active = true;
    const requests = new ElectronRequests();
    void requests
      .invoke(() => api.getApplicationLocale())
      .then(
        value => {
          if (active)
            setLocale({ ...resolveApplicationLocale(value.locale), direction: value.direction });
        },
        () => {
          if (active) setLocale({ locale: 'en', direction: 'ltr' });
        }
      );
    return () => {
      active = false;
      requests.dispose();
    };
  }, [api]);
  if (!locale) return <HostScreen />;
  return (
    <LocalizationProvider
      locale={locale.locale}
      direction={locale.direction}
      messages={resolveDesktopCatalog(locale.locale, platform)}
    >
      <DesktopApp />
    </LocalizationProvider>
  );
}

/**
 * The desktop renderer. Components receive the preload bridge through `DesktopHostProvider`;
 * `host` defaults to the preload's globals and is read once, at mount.
 */
export default function App({ host }: { host?: DesktopHost } = {}) {
  const [resolved] = useState(() => host ?? preloadDesktopHost());
  return (
    <DesktopHostProvider host={resolved}>
      <LocalizedApp />
    </DesktopHostProvider>
  );
}
