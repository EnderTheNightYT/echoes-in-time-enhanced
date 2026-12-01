const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('arsDesktop', {
  configuration: () => ipcRenderer.invoke('desktop:configuration'),
  configure: origin => ipcRenderer.invoke('desktop:configure', origin),
  signIn: () => ipcRenderer.invoke('desktop:sign-in'),
  takeSession: () => ipcRenderer.invoke('desktop:take-session'),
  onSession: callback => { const listener = () => callback(); ipcRenderer.on('desktop:session-ready', listener); return () => ipcRenderer.removeListener('desktop:session-ready', listener); },
});
