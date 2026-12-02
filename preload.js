// The only bridge between the page and the computer: saving a file through a dialog, opening a link in another program, and receiving a file the app was opened with.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('wsDesktop', {
  save: (name, data) => ipcRenderer.invoke('ws-save', name, data),
  openExternal: (url) => ipcRenderer.invoke('ws-open-external', url),
  onOpenFile: (cb) => ipcRenderer.on('ws-open-file', (e, d) => cb(d)),
  ready: () => ipcRenderer.send('ws-ready'),
  version: () => ipcRenderer.invoke('ws-version')
});
