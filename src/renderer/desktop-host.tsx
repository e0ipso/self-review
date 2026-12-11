import React, { createContext, useContext, type ReactNode } from 'react';
import type { DesktopBridge, DesktopHostInfo } from '../shared/types';

/** The preload bridge and host facts the desktop renderer runs against. */
export interface DesktopHost {
  api: DesktopBridge;
  platform: DesktopHostInfo['platform'];
}

const DesktopHostContext = createContext<DesktopHost | null>(null);

/** The first-party preload's globals. Only the renderer entry reads them. */
export function preloadDesktopHost(): DesktopHost {
  return { api: window.electronAPI, platform: window.desktopHost?.platform ?? 'linux' };
}

export function DesktopHostProvider({
  host,
  children,
}: {
  host: DesktopHost;
  children: ReactNode;
}) {
  return <DesktopHostContext.Provider value={host}>{children}</DesktopHostContext.Provider>;
}

export function useDesktopHost(): DesktopHost {
  const host = useContext(DesktopHostContext);
  if (!host) throw new Error('useDesktopHost must be used inside DesktopHostProvider.');
  return host;
}
