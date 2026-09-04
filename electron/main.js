var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
import { app, BrowserWindow, ipcMain, clipboard, nativeImage, globalShortcut, Tray, Menu } from 'electron';
import path from 'path';
import log from 'electron-log';
import Store from 'electron-store';
// 配置日志
log.transports.file.level = 'info';
log.info('应用启动中...');
// 初始化存储
var store = new Store({
    name: 'clipboard-data',
    defaults: {
        textItems: [],
        imageItems: [],
        settings: {
            shortcut: 'Alt+V',
            closeBehavior: 'minimize',
            alwaysOnTop: false,
            theme: 'light'
        }
    }
});
var mainWindow = null;
var tray = null;
var clipboardWatcher = null;
var lastTextContent = '';
var lastImageHash = '';
var currentShortcut = '';
var VITE_DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;
function createWindow() {
    var winIconPath = VITE_DEV_SERVER_URL
        ? path.join(__dirname, '../public/clipboard_flat_256.png')
        : path.join(__dirname, '../dist/clipboard_flat_256.png');
    mainWindow = new BrowserWindow({
        width: 400,
        height: 600,
        minWidth: 400,
        minHeight: 600,
        maxWidth: 400,
        maxHeight: 600,
        frame: false,
        resizable: false,
        transparent: true,
        backgroundColor: undefined,
        roundedCorners: true,
        hasShadow: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        },
        icon: winIconPath,
        show: false
    });
    mainWindow.once('ready-to-show', function () {
        var settings = store.get('settings', { alwaysOnTop: false });
        if (mainWindow) {
            mainWindow.setAlwaysOnTop(settings.alwaysOnTop || false);
            mainWindow.show();
        }
        log.info('主窗口已显示');
    });
    // 最小化到托盘
    mainWindow.on('minimize', function (event) {
        event.preventDefault();
        mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.hide();
    });
    mainWindow.on('close', function (event) {
        if (!app.isQuitting) {
            event.preventDefault();
            var settings = store.get('settings', { closeBehavior: 'minimize' });
            if (settings.closeBehavior === 'quit') {
                app.isQuitting = true;
                app.quit();
            }
            else {
                mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.hide();
            }
        }
    });
    if (VITE_DEV_SERVER_URL) {
        mainWindow.loadURL(VITE_DEV_SERVER_URL);
        mainWindow.webContents.openDevTools({ mode: 'detach' });
    }
    else {
        mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    }
    log.info('窗口创建完成');
}
function createTray() {
    var iconName = 'clipboard_flat.png';
    var iconPath = VITE_DEV_SERVER_URL
        ? path.join(__dirname, '../public', iconName)
        : path.join(__dirname, '../dist', iconName);
    var trayIcon = nativeImage.createFromPath(iconPath);
    if (trayIcon.isEmpty()) {
        log.warn('托盘图标加载失败，路径:', iconPath);
        trayIcon = nativeImage.createEmpty();
    }
    tray = new Tray(trayIcon);
    var contextMenu = Menu.buildFromTemplate([
        {
            label: '显示窗口',
            click: function () {
                mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.show();
                mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.focus();
            }
        },
        { type: 'separator' },
        {
            label: '退出',
            click: function () {
                app.isQuitting = true;
                app.quit();
            }
        }
    ]);
    tray.setToolTip('ClipBoard Manager');
    tray.setContextMenu(contextMenu);
    tray.on('click', function () {
        if (mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.isVisible()) {
            mainWindow.hide();
        }
        else {
            mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.show();
            mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.focus();
        }
    });
    log.info('托盘创建完成');
}
function startClipboardWatcher() {
    lastTextContent = clipboard.readText();
    clipboardWatcher = setInterval(function () {
        try {
            // 检查文本变化
            var currentText = clipboard.readText();
            if (currentText && currentText !== lastTextContent) {
                lastTextContent = currentText;
                mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.webContents.send('clipboard-text', currentText);
                log.info('检测到新文本内容');
            }
            // 检查图片变化
            var currentImage = clipboard.readImage();
            if (!currentImage.isEmpty()) {
                var dataUrl = currentImage.toDataURL();
                var hash = hashString(dataUrl);
                if (hash !== lastImageHash) {
                    lastImageHash = hash;
                    mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.webContents.send('clipboard-image', dataUrl);
                    log.info('检测到新图片内容');
                }
            }
        }
        catch (error) {
            log.error('粘贴板监听错误:', error);
        }
    }, 500);
}
function stopClipboardWatcher() {
    if (clipboardWatcher) {
        clearInterval(clipboardWatcher);
        clipboardWatcher = null;
    }
}
function hashString(str) {
    var hash = 0;
    for (var i = 0; i < str.length; i++) {
        var char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return hash.toString();
}
function normalizeShortcut(shortcut) {
    return shortcut
        .replace(/Command/gi, 'CommandOrControl')
        .replace(/Ctrl/gi, 'CommandOrControl')
        .replace(/Super/gi, 'CommandOrControl')
        .replace(/Win/gi, 'CommandOrControl')
        .replace(/Meta/gi, 'CommandOrControl');
}
function registerShortcuts() {
    var settings = store.get('settings', { shortcut: 'Alt+V' });
    var shortcut = normalizeShortcut(settings.shortcut);
    currentShortcut = shortcut;
    globalShortcut.register(shortcut, function () {
        if (mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.isVisible()) {
            mainWindow.hide();
        }
        else {
            mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.show();
            mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.focus();
        }
    });
    log.info('快捷键注册完成:', shortcut);
}
function updateShortcut(newShortcut) {
    globalShortcut.unregisterAll();
    var normalized = normalizeShortcut(newShortcut);
    currentShortcut = normalized;
    globalShortcut.register(normalized, function () {
        if (mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.isVisible()) {
            mainWindow.hide();
        }
        else {
            mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.show();
            mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.focus();
        }
    });
    store.set('settings.shortcut', newShortcut);
    log.info('快捷键更新:', normalized);
}
// IPC 处理器
ipcMain.handle('get-clipboard-data', function () {
    return {
        textItems: store.get('textItems', []),
        imageItems: store.get('imageItems', [])
    };
});
ipcMain.handle('add-text-item', function (_, content) {
    var items = store.get('textItems', []);
    var newItem = {
        id: Date.now().toString(),
        content: content,
        timestamp: new Date().toISOString(),
        charCount: content.length,
        pinned: false,
        pinnedAt: undefined
    };
    var existingIndex = items.findIndex(function (item) { return item.content === content; });
    if (existingIndex !== -1) {
        // 保留原记录的置顶状态
        newItem.pinned = items[existingIndex].pinned === true;
        newItem.pinnedAt = items[existingIndex].pinnedAt;
        items.splice(existingIndex, 1);
    }
    items.unshift(newItem);
    // 仅当非置顶项超过 100 时才淘汰，避免置顶项被弹出
    while (items.length > 100) {
        var lastUnpinnedIndex = (function () {
            for (var i = items.length - 1; i >= 0; i--) {
                if (!items[i].pinned)
                    return i;
            }
            return -1;
        })();
        if (lastUnpinnedIndex === -1)
            break;
        items.splice(lastUnpinnedIndex, 1);
    }
    store.set('textItems', items);
    return newItem;
});
ipcMain.handle('add-image-item', function (_, dataUrl, width, height) {
    var items = store.get('imageItems', []);
    var newItem = {
        id: Date.now().toString(),
        dataUrl: dataUrl,
        timestamp: new Date().toISOString(),
        width: width,
        height: height,
        pinned: false,
        pinnedAt: undefined
    };
    items.unshift(newItem);
    // 仅当非置顶项超过 100 时才淘汰，避免置顶项被弹出
    while (items.length > 100) {
        var lastUnpinnedIndex = (function () {
            for (var i = items.length - 1; i >= 0; i--) {
                if (!items[i].pinned)
                    return i;
            }
            return -1;
        })();
        if (lastUnpinnedIndex === -1)
            break;
        items.splice(lastUnpinnedIndex, 1);
    }
    store.set('imageItems', items);
    return newItem;
});
ipcMain.handle('delete-text-item', function (_, id) {
    var items = store.get('textItems', []);
    var filtered = items.filter(function (item) { return item.id !== id; });
    store.set('textItems', filtered);
    return true;
});
ipcMain.handle('delete-image-item', function (_, id) {
    var items = store.get('imageItems', []);
    var filtered = items.filter(function (item) { return item.id !== id; });
    store.set('imageItems', filtered);
    return true;
});
ipcMain.handle('toggle-pin-item', function (_, type, id) {
    var key = type === 'text' ? 'textItems' : 'imageItems';
    var items = store.get(key, []);
    var idx = items.findIndex(function (item) { return item.id === id; });
    if (idx === -1) {
        return { success: false, error: 'item-not-found' };
    }
    // 统计当前已置顶数量（排除自身）
    var currentPinnedCount = items.filter(function (item) { return item.pinned && item.id !== id; }).length;
    var willPin = !items[idx].pinned;
    if (willPin && currentPinnedCount >= 3) {
        return { success: false, error: 'pin-limit' };
    }
    items[idx] = __assign(__assign({}, items[idx]), { pinned: willPin, pinnedAt: willPin ? new Date().toISOString() : undefined });
    store.set(key, items);
    return { success: true, item: items[idx] };
});
ipcMain.handle('clear-all', function () {
    store.set('textItems', []);
    store.set('imageItems', []);
    return true;
});
ipcMain.handle('copy-to-clipboard', function (_, type, content) {
    try {
        if (type === 'text') {
            clipboard.writeText(content);
            lastTextContent = content;
        }
        else {
            var image = nativeImage.createFromDataURL(content);
            clipboard.writeImage(image);
            lastImageHash = hashString(content);
        }
        return true;
    }
    catch (error) {
        log.error('复制到粘贴板失败:', error);
        return false;
    }
});
ipcMain.handle('window-minimize', function () {
    mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.hide();
    return true;
});
ipcMain.handle('window-close', function () {
    var settings = store.get('settings', { closeBehavior: 'minimize' });
    if (settings.closeBehavior === 'quit') {
        app.isQuitting = true;
        app.quit();
    }
    else {
        mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.hide();
    }
    return true;
});
ipcMain.handle('get-settings', function () {
    return store.get('settings', { shortcut: 'Alt+V' });
});
ipcMain.handle('set-shortcut', function (_, shortcut) {
    updateShortcut(shortcut);
    return true;
});
ipcMain.handle('set-close-behavior', function (_, behavior) {
    store.set('settings.closeBehavior', behavior);
    log.info('关闭行为更新:', behavior);
    return true;
});
ipcMain.handle('set-always-on-top', function (_, alwaysOnTop) {
    store.set('settings.alwaysOnTop', alwaysOnTop);
    mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.setAlwaysOnTop(alwaysOnTop);
    log.info('置顶状态更新:', alwaysOnTop);
    return true;
});
ipcMain.handle('set-theme', function (_, theme) {
    store.set('settings.theme', theme);
    mainWindow === null || mainWindow === void 0 ? void 0 : mainWindow.webContents.send('theme-changed', theme);
    log.info('主题更新:', theme);
    return true;
});
ipcMain.handle('get-platform', function () {
    return process.platform;
});
app.whenReady().then(function () {
    log.info('应用准备就绪');
    createWindow();
    createTray();
    startClipboardWatcher();
    registerShortcuts();
});
app.on('window-all-closed', function () {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
app.on('will-quit', function () {
    globalShortcut.unregisterAll();
    stopClipboardWatcher();
    log.info('应用退出');
});
