import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import confetti from 'canvas-confetti'
import TitleBar from './components/TitleBar'

import TabBar from './components/TabBar'
import TextItemCard from './components/TextItem'
import ImageItemCard from './components/ImageItem'
import EmptyState from './components/EmptyState'
import StatusBar from './components/StatusBar'
import SettingsPage from './components/SettingsPage'
import SearchBar from './components/SearchBar'
import { TabType, TextItem, ImageItem, MAX_PINNED_PER_TYPE } from './types'
import { matchesQuery } from './utils/highlight'
import { useI18n } from './i18n'

type ItemData = (TextItem & { type: 'text' }) | (ImageItem & { type: 'image' })

function BackToTopButton({ mainRef, activeTab, scrollPositions }: { 
  mainRef: React.RefObject<HTMLElement>
  activeTab: TabType
  scrollPositions: React.MutableRefObject<Record<TabType, number>>
}) {
  const [show, setShow] = useState(false)
  const { t } = useI18n()

  useEffect(() => {
    const el = mainRef.current
    if (!el) return
    const onScroll = () => setShow(el.scrollTop > 200)
    el.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => el.removeEventListener('scroll', onScroll)
  }, [mainRef])

  if (!show) return null

  return (
    <button
      onClick={() => {
        if (mainRef.current) {
          mainRef.current.scrollTo({ top: 0, behavior: 'smooth' })
          scrollPositions.current[activeTab] = 0
        }
      }}
      className="absolute bottom-14 right-4 z-40 w-9 h-9 flex items-center justify-center rounded-full bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 shadow-lg border border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
      title={t('backToTop')}
    >
      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M18 15l-6-6-6 6" />
      </svg>
    </button>
  )
}

function App() {
  const { t } = useI18n()
  const [activeTab, setActiveTab] = useState<TabType>('all')
  const [textItems, setTextItems] = useState<TextItem[]>([])
  const [imageItems, setImageItems] = useState<ImageItem[]>([])
  const [tabState, setTabState] = useState<Record<TabType, { selectedId: string | null }>>({
    all: { selectedId: null },
    text: { selectedId: null },
    image: { selectedId: null },
  })
  const scrollPositions = useRef<Record<TabType, number>>({ all: 0, text: 0, image: 0 })
  const prevTabRef = useRef<TabType>(activeTab)

  const selectedId = tabState[activeTab].selectedId
  const setSelectedId = useCallback((id: string | null) => {
    setTabState(prev => ({ ...prev, [activeTab]: { ...prev[activeTab], selectedId: id } }))
  }, [activeTab])
  
  const handleTabChange = useCallback((tab: TabType) => {
    if (mainRef.current) {
      scrollPositions.current[activeTab] = mainRef.current.scrollTop
    }
    setActiveTab(tab)
  }, [activeTab])
  
  const [toast, setToast] = useState<string | null>(null)
  const [isMonitoring, setIsMonitoring] = useState(true)
  const [currentView, setCurrentView] = useState<'home' | 'settings'>('home')
  const [searchQuery, setSearchQuery] = useState('')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const [alwaysOnTop, setAlwaysOnTop] = useState(false)
  const [isDarkMode, setIsDarkMode] = useState(false)
  const mainRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (typeof window !== 'undefined' && window.electronAPI) {
      window.electronAPI.getSettings().then((settings) => {
        if (settings?.alwaysOnTop !== undefined) {
          setAlwaysOnTop(settings.alwaysOnTop)
        }
        if (settings?.theme) {
          setIsDarkMode(settings.theme === 'dark')
        }
      })
    }
  }, [])

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [isDarkMode])

  const showToast = useCallback((message: string) => {
    setToast(message)
    setTimeout(() => setToast(null), 2000)
  }, [])

  // 合并所有项目并按"置顶优先 + 时间倒序"排序
  const allItems = useMemo(() => {
    const merged = [
      ...textItems.map(item => ({ ...item, type: 'text' as const })),
      ...imageItems.map(item => ({ ...item, type: 'image' as const }))
    ]
    return merged.sort((a, b) => {
      const ap = a.pinned === true
      const bp = b.pinned === true
      if (ap !== bp) return ap ? -1 : 1
      // 置顶项之间按 pinnedAt 倒序（最近置顶的在前），非置顶按 timestamp 倒序
      if (ap && bp) {
        const at = a.pinnedAt ? new Date(a.pinnedAt).getTime() : 0
        const bt = b.pinnedAt ? new Date(b.pinnedAt).getTime() : 0
        return bt - at
      }
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    })
  }, [textItems, imageItems])

  const loadData = useCallback(async () => {
    if (typeof window !== 'undefined' && window.electronAPI) {
      const data = await window.electronAPI.getClipboardData()
      setTextItems(data.textItems.map(item => ({ ...item, type: 'text' as const })))
      setImageItems(data.imageItems.map(item => ({ ...item, type: 'image' as const })))
    }
  }, [])

  const triggerConfetti = useCallback(() => {
    const count = 200
    const defaults: confetti.Options = {
      origin: { y: 0.7 },
      zIndex: 9999,
    }

    function fire(particleRatio: number, opts: confetti.Options) {
      confetti({
        ...defaults,
        ...opts,
        particleCount: Math.floor(count * particleRatio),
      })
    }

    fire(0.25, { spread: 26, startVelocity: 55 })
    fire(0.2, { spread: 60 })
    fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 })
    fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 })
    fire(0.1, { spread: 120, startVelocity: 45 })
  }, [])

  const handleCopyText = useCallback(async (item: TextItem) => {
    if (window.electronAPI) {
      await window.electronAPI.copyToClipboard('text', item.content)
      triggerConfetti()
    }
  }, [triggerConfetti])

  const handleCopyImage = useCallback(async (item: ImageItem) => {
    if (window.electronAPI) {
      await window.electronAPI.copyToClipboard('image', item.dataUrl)
      triggerConfetti()
    }
  }, [triggerConfetti])

  const handleDeleteText = useCallback(async (id: string) => {
    if (window.electronAPI) {
      await window.electronAPI.deleteTextItem(id)
      setTextItems(prev => prev.filter(item => item.id !== id))
      showToast(t('toastDeleted'))
    }
  }, [showToast, t])

  const handleDeleteImage = useCallback(async (id: string) => {
    if (window.electronAPI) {
      await window.electronAPI.deleteImageItem(id)
      setImageItems(prev => prev.filter(item => item.id !== id))
      showToast(t('toastDeleted'))
    }
  }, [showToast, t])

  const handleClearAll = useCallback(async () => {
    if (window.electronAPI) {
      await window.electronAPI.clearAll()
      setTextItems([])
      setImageItems([])
      showToast(t('toastCleared'))
    }
  }, [showToast, t])

  // 切换文本项置顶状态
  const handleTogglePinText = useCallback(async (id: string) => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.togglePinItem('text', id)
    if (!result.success) {
      if (result.error === 'pin-limit') {
        showToast(t('toastPinLimit', { max: MAX_PINNED_PER_TYPE }))
      } else {
        showToast(t('toastPinFailed'))
      }
      return
    }
    setTextItems(prev => prev.map(item => item.id === id ? { ...item, ...(result.item as TextItem) } : item))
  }, [showToast, t])

  // 切换图片项置顶状态
  const handleTogglePinImage = useCallback(async (id: string) => {
    if (!window.electronAPI) return
    const result = await window.electronAPI.togglePinItem('image', id)
    if (!result.success) {
      if (result.error === 'pin-limit') {
        showToast(t('toastPinLimit', { max: MAX_PINNED_PER_TYPE }))
      } else {
        showToast(t('toastPinFailed'))
      }
      return
    }
    setImageItems(prev => prev.map(item => item.id === id ? { ...item, ...(result.item as ImageItem) } : item))
  }, [showToast, t])

  // 计算当前已置顶数量（用于禁用置顶按钮）
  const textPinnedCount = useMemo(
    () => textItems.filter(item => item.pinned === true).length,
    [textItems]
  )
  const imagePinnedCount = useMemo(
    () => imageItems.filter(item => item.pinned === true).length,
    [imageItems]
  )
  const canPinText = textPinnedCount < MAX_PINNED_PER_TYPE
  const canPinImage = imagePinnedCount < MAX_PINNED_PER_TYPE

  // 根据当前标签与搜索词筛选项目
  const displayItems = useMemo(() => {
    const base = activeTab === 'all' ? allItems : allItems.filter(item => item.type === activeTab)
    const trimmed = searchQuery.trim()
    if (!trimmed) return base
    // 搜索激活时仅展示匹配文本，图片不展示
    return base.filter(item => item.type === 'text' && matchesQuery(item.content, trimmed))
  }, [activeTab, allItems, searchQuery])

  // 搜索结果匹配数（仅当搜索词非空时返回有效值）
  const searchMatchCount = useMemo(() => {
    if (!searchQuery.trim()) return null
    return displayItems.filter(item => item.type === 'text').length
  }, [displayItems, searchQuery])

  // 加载数据并监听粘贴板
  useEffect(() => {
    loadData()

    if (typeof window !== 'undefined' && window.electronAPI) {
      const unsubText = window.electronAPI.onClipboardText((text: string) => {
        window.electronAPI.addTextItem(text).then(savedItem => {
          setTextItems(prev => {
            const filtered = prev.filter(item => item.content !== text)
            const next = [{ ...savedItem, type: 'text' as const }, ...filtered]
            // 限制最多 100 项，但保留全部置顶项
            if (next.length <= 100) return next
            const pinned: typeof next = []
            const normal: typeof next = []
            for (const it of next) {
              ;(it.pinned === true ? pinned : normal).push(it)
            }
            const keepNormal = Math.max(0, 100 - pinned.length)
            return [...pinned, ...normal.slice(0, keepNormal)]
          })
          showToast(t('toastTextSaved'))
        })
      })

      const unsubImage = window.electronAPI.onClipboardImage((dataUrl: string) => {
        const img = new Image()
        img.onload = () => {
          window.electronAPI.addImageItem(dataUrl, img.width, img.height).then(savedItem => {
            setImageItems(prev => {
              const next = [{ ...savedItem, type: 'image' as const }, ...prev]
              if (next.length <= 100) return next
              const pinned: typeof next = []
              const normal: typeof next = []
              for (const it of next) {
                ;(it.pinned === true ? pinned : normal).push(it)
              }
              const keepNormal = Math.max(0, 100 - pinned.length)
              return [...pinned, ...normal.slice(0, keepNormal)]
            })
            showToast(t('toastImageSaved'))
          })
        }
        img.src = dataUrl
      })

      return () => {
        unsubText()
        unsubImage()
      }
    }
  }, [showToast, loadData, t])

  // 键盘快捷键
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 只在主页视图响应快捷键
      if (currentView !== 'home') return

      // 搜索框聚焦时：仅 Esc 与清空按钮交互逻辑（由 SearchBar 内部处理），其余按键透传
      const isSearchFocused = document.activeElement === searchInputRef.current

      // 全局快捷键：Ctrl/Cmd + F 聚焦到搜索框
      if ((e.ctrlKey || e.metaKey) && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
        return
      }

      if (isSearchFocused) return

      const tabs: TabType[] = ['all', 'text', 'image']
      const currentTabIndex = tabs.indexOf(activeTab)

      if (e.key === 'ArrowRight') {
        e.preventDefault()
        const nextIndex = (currentTabIndex + 1) % tabs.length
        handleTabChange(tabs[nextIndex])
        return
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault()
        const prevIndex = (currentTabIndex - 1 + tabs.length) % tabs.length
        handleTabChange(tabs[prevIndex])
        return
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        if (displayItems.length === 0) return
        if (!selectedId) {
          setSelectedId(displayItems[0].id)
        } else {
          const currentIndex = displayItems.findIndex(i => i.id === selectedId)
          const nextIndex = Math.min(currentIndex + 1, displayItems.length - 1)
          setSelectedId(displayItems[nextIndex].id)
        }
        return
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault()
        if (displayItems.length === 0) return
        if (!selectedId) {
          setSelectedId(displayItems[0].id)
        } else {
          const currentIndex = displayItems.findIndex(i => i.id === selectedId)
          const prevIndex = Math.max(currentIndex - 1, 0)
          setSelectedId(displayItems[prevIndex].id)
        }
        return
      }

      if (e.key === 'Enter' && selectedId) {
        e.preventDefault()
        const item = displayItems.find(i => i.id === selectedId)
        if (item) {
          if (item.type === 'text') {
            handleCopyText(item)
          } else {
            handleCopyImage(item)
          }
          // 通知子组件显示复制成功反馈（复制按钮变对号）
          window.dispatchEvent(new CustomEvent('item-copied', { detail: selectedId }))
        }
        return
      }

      if (e.key === 'Delete' && selectedId) {
        const item = displayItems.find(i => i.id === selectedId)
        if (item) {
          if (item.type === 'text') {
            handleDeleteText(item.id)
          } else {
            handleDeleteImage(item.id)
          }
          // 删除后自动选中下一个项目
          const currentIndex = displayItems.findIndex(i => i.id === selectedId)
          const nextItem = displayItems[currentIndex + 1] || displayItems[currentIndex - 1]
          setSelectedId(nextItem ? nextItem.id : null)
        }
        return
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedId, displayItems, activeTab, currentView, handleTabChange, handleCopyText, handleCopyImage, handleDeleteText, handleDeleteImage, setSelectedId, searchQuery])

  // Tab 切换时保存/恢复滚动位置
  useEffect(() => {
    if (prevTabRef.current !== activeTab) {
      if (mainRef.current) {
        scrollPositions.current[prevTabRef.current] = mainRef.current.scrollTop
        mainRef.current.scrollTop = scrollPositions.current[activeTab]
      }
      prevTabRef.current = activeTab
    }
  }, [activeTab])

  // 选中项变化时滚动到可视区域
  useEffect(() => {
    if (!selectedId) return
    const el = document.querySelector(`[data-item-id="${selectedId}"]`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [selectedId])

  return (
    <div className="flex flex-col h-full bg-gray-50 dark:bg-gray-950">
      {currentView === 'home' ? (
        <>
          <TitleBar
            onOpenSettings={() => setCurrentView('settings')}
            alwaysOnTop={alwaysOnTop}
            onToggleAlwaysOnTop={() => {
              const newValue = !alwaysOnTop
              setAlwaysOnTop(newValue)
              if (window.electronAPI) {
                window.electronAPI.setAlwaysOnTop(newValue)
              }
            }}
          />

          <TabBar activeTab={activeTab} onTabChange={handleTabChange} counts={{ all: allItems.length, text: textItems.length, image: imageItems.length }} />

          <SearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            onClear={() => setSearchQuery('')}
            inputRef={searchInputRef}
          />

          <main ref={mainRef} className="flex-1 overflow-y-auto p-3">
            {displayItems.length === 0 ? (
              searchQuery.trim() ? (
                <div className="flex flex-col items-center justify-center h-full text-center py-12">
                  <svg className="w-16 h-16 text-gray-300 dark:text-gray-600 mb-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="7" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <p className="text-gray-500 dark:text-gray-400 text-sm">{t('noResults', { query: searchQuery.trim() })}</p>
                  <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">{t('noResultsHint')}</p>
                </div>
              ) : (
                <EmptyState type={activeTab === 'all' ? 'text' : activeTab} />
              )
            ) : activeTab === 'text' ? (
              <div className="space-y-2">
                {displayItems.map(item => (
                  <TextItemCard
                    key={item.id}
                    item={item as TextItem}
                    isSelected={selectedId === item.id}
                    onSelect={setSelectedId}
                    onCopy={handleCopyText}
                    onDelete={handleDeleteText}
                    onTogglePin={handleTogglePinText}
                    canPin={canPinText}
                    searchQuery={searchQuery}
                  />
                ))}
              </div>
            ) : activeTab === 'image' ? (
              <div className="grid grid-cols-2 gap-2">
                {displayItems.map(item => (
                  <ImageItemCard
                    key={item.id}
                    item={item as ImageItem}
                    isSelected={selectedId === item.id}
                    onSelect={setSelectedId}
                    onCopy={handleCopyImage}
                    onDelete={handleDeleteImage}
                    onTogglePin={handleTogglePinImage}
                    canPin={canPinImage}
                  />
                ))}
              </div>
            ) : (
              // all 类型：混合展示
              <div className="space-y-2">
                {displayItems.map(item => (
                  item.type === 'text' ? (
                    <TextItemCard
                      key={item.id}
                      item={item as TextItem}
                      isSelected={selectedId === item.id}
                      onSelect={setSelectedId}
                      onCopy={handleCopyText}
                      onDelete={handleDeleteText}
                      onTogglePin={handleTogglePinText}
                      canPin={canPinText}
                      searchQuery={searchQuery}
                    />
                  ) : (
                    <ImageItemCard
                      key={item.id}
                      item={item as ImageItem}
                      isSelected={selectedId === item.id}
                      onSelect={setSelectedId}
                      onCopy={handleCopyImage}
                      onDelete={handleDeleteImage}
                      onTogglePin={handleTogglePinImage}
                      canPin={canPinImage}
                    />
                  )
                ))}
              </div>
            )}
          </main>

          <BackToTopButton mainRef={mainRef} activeTab={activeTab} scrollPositions={scrollPositions} />

          <StatusBar
            textCount={textItems.length}
            imageCount={imageItems.length}
            activeTab={activeTab}
            isMonitoring={isMonitoring}
            textPinnedCount={textPinnedCount}
            imagePinnedCount={imagePinnedCount}
            searchMatchCount={searchMatchCount}
          />

          {toast && (
            <div className="fixed bottom-16 left-1/2 -translate-x-1/2 px-4 py-2 bg-gray-800 text-white text-sm rounded-lg shadow-lg animate-fade-in">
              {toast}
            </div>
          )}
        </>
      ) : (
        <SettingsPage
          onBack={() => setCurrentView('home')}
          isMonitoring={isMonitoring}
          onToggleMonitor={() => setIsMonitoring(!isMonitoring)}
          onClearAll={handleClearAll}
          alwaysOnTop={alwaysOnTop}
          onToggleAlwaysOnTop={() => {
            const newValue = !alwaysOnTop
            setAlwaysOnTop(newValue)
            if (window.electronAPI) {
              window.electronAPI.setAlwaysOnTop(newValue)
            }
          }}
          isDarkMode={isDarkMode}
          onToggleDarkMode={() => {
            const newValue = !isDarkMode
            setIsDarkMode(newValue)
            if (window.electronAPI) {
              window.electronAPI.setTheme(newValue ? 'dark' : 'light')
            }
          }}
        />
      )}
    </div>
  )
}

export default App
