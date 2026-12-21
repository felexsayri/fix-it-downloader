const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  download: (params) => ipcRenderer.invoke('start-download', params),
  onLog: (callback) => ipcRenderer.on('download-log', (event, data) => callback(data))
});
