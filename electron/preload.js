import { contextBridge, ipcRenderer } from 'electron';
var electronAPI = {
    getClipboardData: function () { return ipcRenderer.invoke('get-clipboard-data'); },
    addTextItem: function (content) { return ipcRenderer.invoke('add-text-item', content); },
    addImageItem: function (dataUrl, width, height) {
        return ipcRenderer.invoke('add-image-item', dataUrl, width, height);
    },
    deleteTextItem: function (id) { return ipcRenderer.invoke('delete-text-item', id); },
    deleteImageItem: function (id) { return ipcRenderer.invoke('delete-image-item', id); },
    togglePinItem: function (type, id) {
        return ipcRenderer.invoke('toggle-pin-item', type, id);
    },
    clearAll: function () { return ipcRenderer.invoke('clear-all'); },
    copyToClipboard: function (type, content) {
        return ipcRenderer.invoke('copy-to-clipboard', type, content);
    },
    onClipboardText: function (callback) {
        var listener = function (_, text) { return callback(text); };
        ipcRenderer.on('clipboard-text', listener);
        return function () { return ipcRenderer.removeListener('clipboard-text', listener); };
    },
    onClipboardImage: function (callback) {
        var listener = function (_, dataUrl) { return callback(dataUrl); };
        ipcRenderer.on('clipboard-image', listener);
        return function () { return ipcRenderer.removeListener('clipboard-image', listener); };
    },
    windowMinimize: function () { return ipcRenderer.invoke('window-minimize'); },
    windowClose: function () { return ipcRenderer.invoke('window-close'); },
    getSettings: function () { return ipcRenderer.invoke('get-settings'); },
    setShortcut: function (shortcut) { return ipcRenderer.invoke('set-shortcut', shortcut); },
    setCloseBehavior: function (behavior) { return ipcRenderer.invoke('set-close-behavior', behavior); },
    setAlwaysOnTop: function (alwaysOnTop) { return ipcRenderer.invoke('set-always-on-top', alwaysOnTop); },
    setTheme: function (theme) { return ipcRenderer.invoke('set-theme', theme); },
    getPlatform: function () { return ipcRenderer.invoke('get-platform'); }
};
contextBridge.exposeInMainWorld('electronAPI', electronAPI);
