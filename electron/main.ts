import { app, BrowserWindow, ipcMain, clipboard, nativeImage, globalShortcut, Tray, Menu } from 'electron'
import path from 'path'
import log from 'electron-log'
import Store from 'electron-store'

// 配置日志
log.transports.file.level = 'info'
log.info('应用启动中...')

// 初始化存储
const store = new Store({
  name: 'clipboard-data',
  defaults: {
    textItems: [],
    imageItems: [],
    settings: {
      shortcut: 'Alt+V',
      closeBehavior: 'minimize',
      alwaysOnTop: false,
      theme: 'light',
      autoLaunch: false,
      language: 'zh'
    }
  }
})

// 托盘菜单文案（随界面语言切换）
type AppLang = 'zh' | 'en'
const trayLabels: Record<AppLang, { show: string; quit: string }> = {
  zh: { show: '显示窗口', quit: '退出' },
  en: { show: 'Show window', quit: 'Quit' }
}
let currentLang: AppLang = 'zh'

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let clipboardWatcher: NodeJS.Timeout | null = null
let lastTextContent = ''
let lastImageHash = ''
let currentShortcut = ''

// 单实例锁：禁止应用多开
const hasSingleInstanceLock = app.requestSingleInstanceLock()

if (!hasSingleInstanceLock) {
  log.info('检测到已有实例正在运行，当前实例退出')
  app.quit()
} else {
  // 当第二个实例试图启动时，聚焦并唤醒已有窗口
  app.on('second-instance', () => {
    log.info('检测到第二个实例启动，聚焦到已有窗口')
    showWindow()
  })
}

const VITE_DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL

// 唤出窗口（兼容最小化状态：先 restore 再 show）
function showWindow() {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  if (!mainWindow.isVisible()) mainWindow.show()
  mainWindow.focus()
}

// 切换显示/隐藏（托盘与快捷键共用）
function toggleWindow() {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) {
    showWindow()
  } else if (mainWindow.isVisible()) {
    mainWindow.hide()
  } else {
    showWindow()
  }
}

function createWindow() {
  const winIconPath = VITE_DEV_SERVER_URL
    ? path.join(__dirname, '../public/clipboard_flat_256.png')
    : path.join(__dirname, '../dist/clipboard_flat_256.png')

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
  })

  mainWindow.once('ready-to-show', () => {
    const settings = store.get('settings', { alwaysOnTop: false }) as any
    if (mainWindow) {
      mainWindow.setAlwaysOnTop(settings.alwaysOnTop || false)
      mainWindow.show()
    }
    log.info('主窗口已显示')
  })

  // 点击最小化按钮时不拦截，让其真正最小化到任务栏（任务栏保留图标与横线）

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault()
      const settings = store.get('settings', { closeBehavior: 'minimize' }) as any
      if (settings.closeBehavior === 'quit') {
        app.isQuitting = true
        app.quit()
      } else {
        mainWindow?.hide()
      }
    }
  })

  if (VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  log.info('窗口创建完成')
}

function createTray() {
  const iconName = 'clipboard_flat.png'
  const iconPath = VITE_DEV_SERVER_URL
    ? path.join(__dirname, '../public', iconName)
    : path.join(__dirname, '../dist', iconName)

  let trayIcon = nativeImage.createFromPath(iconPath)

  if (trayIcon.isEmpty()) {
    log.warn('托盘图标加载失败，路径:', iconPath)
    trayIcon = nativeImage.createEmpty()
  }

  tray = new Tray(trayIcon)

  applyTrayMenu()
  tray.setToolTip('Cliply')

  tray.on('click', () => {
    toggleWindow()
  })

  log.info('托盘创建完成')
}

// 用当前语言重建托盘右键菜单
function applyTrayMenu() {
  if (!tray) return
  const labels = trayLabels[currentLang]
  const contextMenu = Menu.buildFromTemplate([
    {
      label: labels.show,
      click: () => {
        showWindow()
      }
    },
    { type: 'separator' },
    {
      label: labels.quit,
      click: () => {
        app.isQuitting = true
        app.quit()
      }
    }
  ])
  tray.setContextMenu(contextMenu)
}

function startClipboardWatcher() {
  lastTextContent = clipboard.readText()

  clipboardWatcher = setInterval(() => {
    try {
      // 检查文本变化
      const currentText = clipboard.readText()
      if (currentText && currentText !== lastTextContent) {
        lastTextContent = currentText
        mainWindow?.webContents.send('clipboard-text', currentText)
        log.info('检测到新文本内容')
      }

      // 检查图片变化
      const currentImage = clipboard.readImage()
      if (!currentImage.isEmpty()) {
        const dataUrl = currentImage.toDataURL()
        const hash = hashString(dataUrl)
        if (hash !== lastImageHash) {
          lastImageHash = hash
          mainWindow?.webContents.send('clipboard-image', dataUrl)
          log.info('检测到新图片内容')
        }
      }
    } catch (error) {
      log.error('粘贴板监听错误:', error)
    }
  }, 500)
}

function stopClipboardWatcher() {
  if (clipboardWatcher) {
    clearInterval(clipboardWatcher)
    clipboardWatcher = null
  }
}

function hashString(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return hash.toString()
}

function normalizeShortcut(shortcut: string): string {
  return shortcut
    .replace(/Command/gi, 'CommandOrControl')
    .replace(/Ctrl/gi, 'CommandOrControl')
    .replace(/Super/gi, 'CommandOrControl')
    .replace(/Win/gi, 'CommandOrControl')
    .replace(/Meta/gi, 'CommandOrControl')
}

function registerShortcuts() {
  const settings = store.get('settings', { shortcut: 'Alt+V' }) as any
  const shortcut = normalizeShortcut(settings.shortcut)
  currentShortcut = shortcut

  globalShortcut.register(shortcut, () => {
    toggleWindow()
  })

  log.info('快捷键注册完成:', shortcut)
}

function updateShortcut(newShortcut: string) {
  globalShortcut.unregisterAll()
  const normalized = normalizeShortcut(newShortcut)
  currentShortcut = normalized

  globalShortcut.register(normalized, () => {
    toggleWindow()
  })

  store.set('settings.shortcut', newShortcut)
  log.info('快捷键更新:', normalized)
}

// 应用开机启动设置（登录项 API 仅 Windows / macOS 有效）
function applyAutoLaunch(enabled: boolean): boolean {
  if (process.platform !== 'win32' && process.platform !== 'darwin') {
    log.info('当前平台不支持开机启动:', process.platform)
    return false
  }

  // 开发模式下不要把 electron 可执行文件写进系统启动项，仅保存偏好
  if (!app.isPackaged) {
    log.info('开发模式仅保存开机启动偏好，不写入系统启动项:', enabled)
    return true
  }

  try {
    app.setLoginItemSettings({ openAtLogin: enabled })
    log.info('开机启动状态已应用:', enabled)
    return true
  } catch (error) {
    log.error('设置开机启动失败:', error)
    return false
  }
}

// IPC 处理器
ipcMain.handle('get-clipboard-data', () => {
  return {
    textItems: store.get('textItems', []),
    imageItems: store.get('imageItems', [])
  }
})

ipcMain.handle('add-text-item', (_, content: string) => {
  const items = store.get('textItems', []) as any[]
  const newItem = {
    id: Date.now().toString(),
    content,
    timestamp: new Date().toISOString(),
    charCount: content.length,
    pinned: false,
    pinnedAt: undefined
  }

  const existingIndex = items.findIndex(item => item.content === content)
  if (existingIndex !== -1) {
    // 保留原记录的置顶状态
    newItem.pinned = items[existingIndex].pinned === true
    newItem.pinnedAt = items[existingIndex].pinnedAt
    items.splice(existingIndex, 1)
  }

  items.unshift(newItem)

  // 仅当非置顶项超过 100 时才淘汰，避免置顶项被弹出
  while (items.length > 100) {
    const lastUnpinnedIndex = (() => {
      for (let i = items.length - 1; i >= 0; i--) {
        if (!items[i].pinned) return i
      }
      return -1
    })()
    if (lastUnpinnedIndex === -1) break
    items.splice(lastUnpinnedIndex, 1)
  }

  store.set('textItems', items)
  return newItem
})

ipcMain.handle('add-image-item', (_, dataUrl: string, width: number, height: number) => {
  const items = store.get('imageItems', []) as any[]
  const newItem = {
    id: Date.now().toString(),
    dataUrl,
    timestamp: new Date().toISOString(),
    width,
    height,
    pinned: false,
    pinnedAt: undefined
  }

  items.unshift(newItem)

  // 仅当非置顶项超过 100 时才淘汰，避免置顶项被弹出
  while (items.length > 100) {
    const lastUnpinnedIndex = (() => {
      for (let i = items.length - 1; i >= 0; i--) {
        if (!items[i].pinned) return i
      }
      return -1
    })()
    if (lastUnpinnedIndex === -1) break
    items.splice(lastUnpinnedIndex, 1)
  }

  store.set('imageItems', items)
  return newItem
})

ipcMain.handle('delete-text-item', (_, id: string) => {
  const items = store.get('textItems', []) as any[]
  const filtered = items.filter(item => item.id !== id)
  store.set('textItems', filtered)
  return true
})

ipcMain.handle('delete-image-item', (_, id: string) => {
  const items = store.get('imageItems', []) as any[]
  const filtered = items.filter(item => item.id !== id)
  store.set('imageItems', filtered)
  return true
})

ipcMain.handle('toggle-pin-item', (_, type: 'text' | 'image', id: string) => {
  const key = type === 'text' ? 'textItems' : 'imageItems'
  const items = store.get(key, []) as any[]
  const idx = items.findIndex(item => item.id === id)
  if (idx === -1) {
    return { success: false, error: 'item-not-found' as const }
  }

  // 统计当前已置顶数量（排除自身）
  const currentPinnedCount = items.filter(item => item.pinned && item.id !== id).length
  const willPin = !items[idx].pinned

  if (willPin && currentPinnedCount >= 3) {
    return { success: false, error: 'pin-limit' as const }
  }

  items[idx] = {
    ...items[idx],
    pinned: willPin,
    pinnedAt: willPin ? new Date().toISOString() : undefined
  }

  store.set(key, items)
  return { success: true as const, item: items[idx] }
})

ipcMain.handle('clear-all', () => {
  store.set('textItems', [])
  store.set('imageItems', [])
  return true
})

ipcMain.handle('copy-to-clipboard', (_, type: 'text' | 'image', content: string) => {
  try {
    if (type === 'text') {
      clipboard.writeText(content)
      lastTextContent = content
    } else {
      const image = nativeImage.createFromDataURL(content)
      clipboard.writeImage(image)
      lastImageHash = hashString(content)
    }
    return true
  } catch (error) {
    log.error('复制到粘贴板失败:', error)
    return false
  }
})

ipcMain.handle('window-minimize', () => {
  // 真正最小化：任务栏保留图标与横线，点击任务栏可还原
  mainWindow?.minimize()
  return true
})

ipcMain.handle('window-close', () => {
  const settings = store.get('settings', { closeBehavior: 'minimize' }) as any
  if (settings.closeBehavior === 'quit') {
    app.isQuitting = true
    app.quit()
  } else {
    mainWindow?.hide()
  }
  return true
})

ipcMain.handle('get-settings', () => {
  const settings = store.get('settings', {
    shortcut: 'Alt+V',
    closeBehavior: 'minimize',
    alwaysOnTop: false,
    theme: 'light',
    autoLaunch: false,
    language: 'zh'
  }) as any
  return {
    ...settings,
    autoLaunch: settings.autoLaunch === true,
    language: settings.language === 'en' ? 'en' : 'zh'
  }
})

ipcMain.handle('set-shortcut', (_, shortcut: string) => {
  updateShortcut(shortcut)
  return true
})

ipcMain.handle('set-close-behavior', (_, behavior: string) => {
  store.set('settings.closeBehavior', behavior)
  log.info('关闭行为更新:', behavior)
  return true
})

ipcMain.handle('set-always-on-top', (_, alwaysOnTop: boolean) => {
  store.set('settings.alwaysOnTop', alwaysOnTop)
  mainWindow?.setAlwaysOnTop(alwaysOnTop)
  log.info('置顶状态更新:', alwaysOnTop)
  return true
})

ipcMain.handle('set-theme', (_, theme: string) => {
  store.set('settings.theme', theme)
  mainWindow?.webContents.send('theme-changed', theme)
  log.info('主题更新:', theme)
  return true
})

ipcMain.handle('set-auto-launch', (_, enabled: boolean) => {
  if (!applyAutoLaunch(enabled)) return false
  store.set('settings.autoLaunch', enabled)
  log.info('开机启动偏好更新:', enabled)
  return true
})

ipcMain.handle('set-language', (_, language: string) => {
  const next: AppLang = language === 'en' ? 'en' : 'zh'
  currentLang = next
  store.set('settings.language', next)
  applyTrayMenu()
  log.info('界面语言更新:', next)
  return true
})

ipcMain.handle('get-platform', () => {
  return process.platform
})

// 打包后 app.getVersion() 读取的是随包发布的 package.json，是版本号最权威的来源
ipcMain.handle('get-app-version', () => {
  const version = app.getVersion()
  log.info('应用版本:', version)
  return version
})

// 扩展 app 类型
declare module 'electron' {
  interface App {
    isQuitting?: boolean
  }
}

app.whenReady().then(() => {
  // 未取得单实例锁时不进行任何初始化
  if (!hasSingleInstanceLock) return

  log.info('应用准备就绪')
  const settings = store.get('settings') as any
  currentLang = settings?.language === 'en' ? 'en' : 'zh'
  createWindow()
  createTray()
  startClipboardWatcher()
  registerShortcuts()

  // 以保存的偏好同步系统启动项（默认 false，不注册开机启动）
  applyAutoLaunch(settings?.autoLaunch === true)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  stopClipboardWatcher()
  log.info('应用退出')
})
