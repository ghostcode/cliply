import type { Lang } from '../i18n'

export function formatTime(timestamp: string, lang: Lang = 'zh'): string {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now.getTime() - date.getTime()

  if (diff < 60000) return lang === 'zh' ? '刚刚' : 'just now'
  if (diff < 3600000) {
    const n = Math.floor(diff / 60000)
    return lang === 'zh' ? `${n}分钟前` : `${n}m ago`
  }
  if (diff < 86400000) {
    const n = Math.floor(diff / 3600000)
    return lang === 'zh' ? `${n}小时前` : `${n}h ago`
  }

  return date.toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}
