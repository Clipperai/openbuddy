import { contextBridge, ipcRenderer } from 'electron';

// The only bridge the panel gets: ask, key setup, screenshot preview, close.
contextBridge.exposeInMainWorld('api', {
  keyStatus: () => ipcRenderer.invoke('key-status') as Promise<{ hasKey: boolean }>,
  saveKey: (key: string) => ipcRenderer.invoke('save-key', key) as Promise<{ ok: boolean }>,
  getShot: () => ipcRenderer.invoke('get-shot') as Promise<string>,
  ask: (question: string) =>
    ipcRenderer.invoke('ask', question) as Promise<{ ok: boolean; answer?: string; error?: string }>,
  closePanel: () => ipcRenderer.send('close-panel'),
  onShot: (cb: (dataUrl: string) => void) => {
    ipcRenderer.on('shot', (_e, dataUrl: string) => cb(dataUrl));
  },
});
