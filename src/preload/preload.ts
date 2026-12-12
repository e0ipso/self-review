import { contextBridge, ipcRenderer } from 'electron';
import { createElectronAPI } from './bridge';
import { createDesktopHostInfo } from './host-info';

contextBridge.exposeInMainWorld('electronAPI', createElectronAPI(ipcRenderer));
// A read-only constant, not an IPC member: the platform never changes while the window lives.
contextBridge.exposeInMainWorld('desktopHost', createDesktopHostInfo(process.platform));
