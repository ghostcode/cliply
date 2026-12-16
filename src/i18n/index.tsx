import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export type Lang = 'zh' | 'en'

// 中文为基准字典，英文必须覆盖完全相同的键
const zh = {
  // 标签 / 通用
  tabAll: '全部',
  tabText: '文本',
  tabImage: '图片',
  deleteShortcut: '删除',

  // 标题栏
  pinWindow: '置顶窗口',
  unpinWindow: '取消置顶',
  settings: '设置',
  minimize: '最小化',
  close: '关闭',

  // 搜索栏
  searchPlaceholder: '搜索文本...',
  searchAria: '搜索文本',
  clearSearch: '清空搜索',

  // 状态栏
  statusCount: '{label}: {n} 条',
  statusPinned: '★ 置顶 {n}',
  statusMatches: '匹配 {n}',

  // 文本 / 图片卡片
  chars: '{n} 字符',
  copied: '已复制',
  copy: '复制',
  unpin: '取消置顶',
  pin: '置顶',
  pinLimitTitle: '已达置顶上限 ({max}个)',
  delete: '删除',
  clickPreview: '点击预览图片',
  pastedImage: '粘贴图片',
  preview: '预览',

  // 图片预览弹层
  closeEsc: '关闭 (ESC)',
  previewImage: '预览图片',
  previewHint: '滚轮缩放 · 拖拽平移 · 点击外部或按 ESC 关闭',

  // 空状态
  emptyText: '暂无文本记录',
  emptyImage: '暂无图片记录',
  emptyTextHint: '复制文本后会自动保存到这里',
  emptyImageHint: '复制图片后会自动保存到这里',

  // App 提示
  backToTop: '回到顶部',
  toastDeleted: '已删除',
  toastCleared: '已清空全部',
  toastPinLimit: '置顶已达上限 ({max}个)',
  toastPinFailed: '置顶失败',
  toastTextSaved: '文本已保存',
  toastImageSaved: '图片已保存',
  noResults: '没有匹配 "{query}" 的结果',
  noResultsHint: '试试其他关键词，或清空搜索',

  // 设置页
  back: '返回',
  settingsTitle: '设置',
  shortcutLabel: '全局快捷键',
  shortcutRecording: '按下快捷键组合...',
  shortcutReset: '重置',
  shortcutHint: '点击按钮后按下快捷键组合（如 Alt+V）',
  closeBehaviorLabel: '关闭窗口行为',
  closeMinimize: '最小化到托盘',
  closeQuit: '直接退出应用',
  closeHint: '点击关闭按钮时的默认行为',
  alwaysOnTopLabel: '窗口置顶',
  alwaysOnTopOn: '已开启置顶',
  alwaysOnTopOff: '未开启置顶',
  alwaysOnTopHint: '开启后窗口将始终保持在最前面',
  autoLaunchLabel: '开机启动',
  autoLaunchOn: '开机自动启动',
  autoLaunchOff: '不启动',
  autoLaunchLoading: '正在读取平台信息...',
  autoLaunchHint: '启动电脑后自动运行，默认不启动；打包安装后生效',
  autoLaunchUnsupported: '当前平台暂不支持开机启动设置',
  languageLabel: '界面语言',
  languageZh: '中文',
  languageEn: 'English',
  languageHint: '选择应用界面的显示语言',
  themeLabel: '主题外观',
  themeLight: '浅色模式',
  themeDark: '暗黑模式',
  themeHint: '选择应用整体外观风格',
  monitorLabel: '粘贴板监听',
  monitoring: '监听中',
  paused: '已暂停',
  pauseMonitor: '暂停监听',
  startMonitor: '开始监听',
  dataLabel: '数据管理',
  clearAllButton: '清空全部粘贴板内容',
  clearHint: '此操作不可恢复，请谨慎操作',
  clearConfirmTitle: '确认清空',
  clearConfirmBody: '确定要清空全部粘贴板内容吗？此操作不可恢复。',
  cancel: '取消',
  confirm: '确定',
  aboutVersion: '版本'
} as const

const en: Record<keyof typeof zh, string> = {
  tabAll: 'All',
  tabText: 'Text',
  tabImage: 'Images',
  deleteShortcut: 'Delete',

  pinWindow: 'Always on top',
  unpinWindow: 'Unpin window',
  settings: 'Settings',
  minimize: 'Minimize',
  close: 'Close',

  searchPlaceholder: 'Search text...',
  searchAria: 'Search text',
  clearSearch: 'Clear search',

  statusCount: '{label}: {n}',
  statusPinned: '★ {n} pinned',
  statusMatches: '{n} matched',

  chars: '{n} chars',
  copied: 'Copied',
  copy: 'Copy',
  unpin: 'Unpin',
  pin: 'Pin',
  pinLimitTitle: 'Pin limit reached ({max})',
  delete: 'Delete',
  clickPreview: 'Click to preview image',
  pastedImage: 'Pasted image',
  preview: 'Preview',

  closeEsc: 'Close (ESC)',
  previewImage: 'Preview image',
  previewHint: 'Scroll to zoom · Drag to pan · Click outside or press ESC to close',

  emptyText: 'No text items yet',
  emptyImage: 'No images yet',
  emptyTextHint: 'Copied text will be saved here automatically',
  emptyImageHint: 'Copied images will be saved here automatically',

  backToTop: 'Back to top',
  toastDeleted: 'Deleted',
  toastCleared: 'All cleared',
  toastPinLimit: 'Pin limit reached ({max})',
  toastPinFailed: 'Failed to pin',
  toastTextSaved: 'Text saved',
  toastImageSaved: 'Image saved',
  noResults: 'No results for "{query}"',
  noResultsHint: 'Try another keyword, or clear the search',

  back: 'Back',
  settingsTitle: 'Settings',
  shortcutLabel: 'Global shortcut',
  shortcutRecording: 'Press a shortcut...',
  shortcutReset: 'Reset',
  shortcutHint: 'Click the button, then press a combo (e.g. Alt+V)',
  closeBehaviorLabel: 'Close behavior',
  closeMinimize: 'Hide to tray',
  closeQuit: 'Quit app',
  closeHint: 'What happens when you click the close button',
  alwaysOnTopLabel: 'Always on top',
  alwaysOnTopOn: 'Enabled',
  alwaysOnTopOff: 'Disabled',
  alwaysOnTopHint: 'Keep the window above all other windows',
  autoLaunchLabel: 'Launch at login',
  autoLaunchOn: 'Launch at login',
  autoLaunchOff: 'Do not launch',
  autoLaunchLoading: 'Reading platform info...',
  autoLaunchHint: 'Start automatically after login, off by default; applies to installed builds',
  autoLaunchUnsupported: 'Launch at login is not supported on this platform',
  languageLabel: 'Language',
  languageZh: '中文',
  languageEn: 'English',
  languageHint: 'Choose the language used across the app',
  themeLabel: 'Appearance',
  themeLight: 'Light',
  themeDark: 'Dark',
  themeHint: 'Choose the overall look of the app',
  monitorLabel: 'Clipboard monitoring',
  monitoring: 'Monitoring',
  paused: 'Paused',
  pauseMonitor: 'Pause',
  startMonitor: 'Resume',
  dataLabel: 'Data',
  clearAllButton: 'Clear all clipboard history',
  clearHint: 'This cannot be undone',
  clearConfirmTitle: 'Clear everything?',
  clearConfirmBody: 'Clear all clipboard history? This cannot be undone.',
  cancel: 'Cancel',
  confirm: 'Confirm',
  aboutVersion: 'Version'
}

export type MsgKey = keyof typeof zh
export type TParams = Record<string, string | number>
export type TFn = (key: MsgKey, params?: TParams) => string

const dict: Record<Lang, Record<MsgKey, string>> = { zh, en }

export function translate(lang: Lang, key: MsgKey, params?: TParams): string {
  let text = dict[lang][key] ?? key
  if (params) {
    for (const name of Object.keys(params)) {
      text = text.split(`{${name}}`).join(String(params[name]))
    }
  }
  return text
}

interface I18nValue {
  lang: Lang
  t: TFn
  setLang: (lang: Lang) => void
}

const I18nContext = createContext<I18nValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('zh')

  useEffect(() => {
    if (!window.electronAPI) return
    window.electronAPI.getSettings().then((settings) => {
      if (settings?.language === 'en' || settings?.language === 'zh') {
        setLangState(settings.language)
      }
    })
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    window.electronAPI?.setLanguage(next)
  }, [])

  const t = useMemo<TFn>(
    () => (key, params) => translate(lang, key, params),
    [lang]
  )

  const value = useMemo<I18nValue>(() => ({ lang, t, setLang }), [lang, t, setLang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider')
  return ctx
}
