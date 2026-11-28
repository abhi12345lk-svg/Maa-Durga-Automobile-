const { contextBridge, ipcRenderer } = require('electron');

// Expose safe desktop capabilities to the React frontend
contextBridge.exposeInMainWorld('electronAPI', {
  isDesktopApp: true,
  platform: process.platform,
  
  // Backup & File Dialogs
  selectBackupFile: () => ipcRenderer.invoke('dialog:select-backup-file'),
  selectBackupDestination: (defaultName) => ipcRenderer.invoke('dialog:select-backup-destination', defaultName),
  
  // System Info & App Controls
  getSystemStatus: () => ipcRenderer.invoke('app:get-system-status'),
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close')
});
