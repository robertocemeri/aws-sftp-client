const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sftp', {
  connect: (config) => ipcRenderer.invoke('sftp:connect', config),
  disconnect: () => ipcRenderer.invoke('sftp:disconnect'),
  list: (path) => ipcRenderer.invoke('sftp:list', path),
  download: (remotePath, fileName) => ipcRenderer.invoke('sftp:download', remotePath, fileName),
  downloadMultiple: (files) => ipcRenderer.invoke('sftp:downloadMultiple', files),
  upload: (remoteDir) => ipcRenderer.invoke('sftp:upload', remoteDir),
  delete: (remotePath) => ipcRenderer.invoke('sftp:delete', remotePath),
  mkdir: (remotePath) => ipcRenderer.invoke('sftp:mkdir', remotePath),
});
