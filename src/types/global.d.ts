export interface TextItem {
  id: string
  content: string
  charCount: number
  timestamp: string
  pinned?: boolean
  pinnedAt?: string
}

export interface ImageItem {
  id: string
  dataUrl: string
  width: number
  height: number
  timestamp: string
  pinned?: boolean
  pinnedAt?: string
}

export interface ClipboardData {
  textItems: TextItem[]
  imageItems: ImageItem[]
}

export interface ElectronAPI {
  getClipboardData: () => Promise<ClipboardData>
  addTextItem: (content: string) => Promise<TextItem>
  addImageItem: (dataUrl: string, width: number, height: number) => Promise<ImageItem>
  deleteTextItem: (id: string) => Promise<boolean>
  deleteImageItem: (id: string) => Promise<boolean>
  togglePinItem: (type: 'text' | 'image', id: string) => Promise<{ success: boolean; error?: string; item?: TextItem | ImageItem }>
  clearAll: () => Promise<boolean>
  copyToClipboard: (type: 'text' | 'image', content: string) => Promise<boolean>
  onClipboardText: (callback: (text: string) => void) => () => void
  onClipboardImage: (callback: (dataUrl: string) => void) => () => void
  windowMinimize: () => Promise<boolean>
  windowClose: () => Promise<boolean>
  getSettings: () => Promise<{ shortcut: string; closeBehavior: string; alwaysOnTop: boolean; theme: string; autoLaunch: boolean; language: 'zh' | 'en' }>
  setShortcut: (shortcut: string) => Promise<boolean>
  setCloseBehavior: (behavior: string) => Promise<boolean>
  setAlwaysOnTop: (alwaysOnTop: boolean) => Promise<boolean>
  setTheme: (theme: string) => Promise<boolean>
  setAutoLaunch: (enabled: boolean) => Promise<boolean>
  setLanguage: (language: 'zh' | 'en') => Promise<boolean>
  getPlatform: () => Promise<string>
  getAppVersion: () => Promise<string>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
  // vite.config.ts 注入的构建期版本号，作为非 Electron 环境下的兜底
  const __APP_VERSION__: string
}

export {}
