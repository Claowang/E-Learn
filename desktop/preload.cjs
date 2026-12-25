'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const isE2E = ipcRenderer.sendSync('host:is-e2e') === true;

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

const bridge = {
  getApiBase: () => ipcRenderer.sendSync('host:get-api-base'),
  getAuthToken: () => ipcRenderer.sendSync('host:get-auth-token'),
  openSurface: (surfaceId) => ipcRenderer.invoke('host:open-surface', surfaceId),
  hideSurface: () => ipcRenderer.send('host:hide-surface'),
  openWorkbench: (route) => ipcRenderer.invoke('host:open-workbench', route),
  onNavigate: (callback) => subscribe('host:navigate', callback),
  onSurfaceShown: (callback) => subscribe('host:surface-shown', callback),
  onBadge: (callback) => subscribe('host:badge', callback),
  getSettings: () => ipcRenderer.invoke('host:get-settings'),
  updateSettings: (patch) => ipcRenderer.invoke('host:update-settings', patch),
  setBadge: (pluginId, stats) =>
    ipcRenderer.send('host:set-badge', {
      pluginId,
      dueTotal: stats?.dueTotal,
      newAllowance: stats?.newAllowance
    }),
  getServiceStatus: () => ipcRenderer.invoke('host:get-service-status'),
  restartService: () => ipcRenderer.invoke('host:restart-service'),
  getDataInfo: () => ipcRenderer.invoke('host:get-data-info'),
  chooseLegacyFolder: () => ipcRenderer.invoke('host:choose-legacy-folder'),
  importData: (options) => ipcRenderer.invoke('host:import-data', options),
  completeSetup: (pluginId) => ipcRenderer.invoke('host:complete-setup', pluginId),
  openDataDir: () => ipcRenderer.invoke('host:open-data-dir')
};

if (isE2E) {
  bridge.__e2e = {
    quit: () => ipcRenderer.send('host:e2e-quit'),
    closeMain: () => ipcRenderer.send('host:e2e-close-main'),
    getState: () => ipcRenderer.sendSync('host:e2e-state')
  };
}

contextBridge.exposeInMainWorld('desktop', bridge);
