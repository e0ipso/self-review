import type { IpcRenderer } from 'electron';
import type { DesktopBridge } from '../shared/types';
import { IPC_BINDINGS as PRELOAD_BINDINGS } from '../shared/ipc-contract';

export function createElectronAPI(
  ipcRenderer: Pick<IpcRenderer, 'on' | 'removeListener' | 'send' | 'invoke'>
): DesktopBridge {
  function subscribe(channel: string, callback: (...args: unknown[]) => void): () => void {
    const handler = (_event: Electron.IpcRendererEvent, ...args: unknown[]) => callback(...args);
    ipcRenderer.on(channel, handler);
    let disposed = false;
    return () => {
      if (disposed) return;
      disposed = true;
      ipcRenderer.removeListener(channel, handler);
    };
  }

  const api: Record<string, unknown> = {};
  for (const [method, [mode, channel]] of Object.entries(PRELOAD_BINDINGS)) {
    switch (mode) {
      case 'invoke':
        api[method] = (...args: unknown[]) => ipcRenderer.invoke(channel, ...args);
        break;
      case 'send':
        api[method] = (...args: unknown[]) => {
          ipcRenderer.send(channel, ...args);
        };
        break;
      case 'subscribe':
        api[method] = (callback: (...args: unknown[]) => void) => subscribe(channel, callback);
        break;
    }
  }
  // Object iteration erases the per-method tuples. The exhaustive catalog binds every
  // ElectronAPI member, optional ones included; these wrappers forward arguments unchanged.
  return api as unknown as DesktopBridge;
}
