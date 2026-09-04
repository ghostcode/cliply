import { TabType } from '../types'

interface StatusBarProps {
  textCount: number
  imageCount: number
  activeTab: TabType
  isMonitoring: boolean
  textPinnedCount: number
  imagePinnedCount: number
  searchMatchCount: number | null
}

function StatusBar({ textCount, imageCount, activeTab, isMonitoring, textPinnedCount, imagePinnedCount, searchMatchCount }: StatusBarProps) {
  const currentCount = activeTab === 'all'
    ? textCount + imageCount
    : activeTab === 'text' ? textCount : imageCount
  const currentPinned = activeTab === 'all'
    ? textPinnedCount + imagePinnedCount
    : activeTab === 'text' ? textPinnedCount : imagePinnedCount

  const label = activeTab === 'all' ? '全部' : activeTab === 'text' ? '文本' : '图片'

  return (
    <footer className="flex items-center justify-between px-4 h-8 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-400 dark:text-gray-500">
      <div className="flex items-center gap-4">
        <span className={isMonitoring ? 'text-green-500' : ''}>
          {isMonitoring && '● '}
          {label}: {currentCount} 条
        </span>
        {currentPinned > 0 && (
          <span className="text-amber-500">★ 置顶 {currentPinned}</span>
        )}
        {searchMatchCount !== null && (
          <span className="text-indigo-500">匹配 {searchMatchCount}</span>
        )}
      </div>
      <div className="flex items-center gap-1 text-gray-400">
        <kbd className="px-1 py-0.5 bg-gray-100 dark:bg-gray-700 rounded text-xs">Del</kbd>
        <span>删除</span>
      </div>
    </footer>
  )
}

export default StatusBar
