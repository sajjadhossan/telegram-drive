const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('tgDriveDesktop', {
  platform: process.platform,
  arch: process.arch,
  isElectron: true,
});
