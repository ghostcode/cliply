/**
 * 在文本中高亮匹配的子串（不区分大小写），返回分段数组。
 * 每段形如 { text, match: boolean }，渲染时 match=true 的段落用 <mark> 包裹。
 *
 * 规则：
 * - query 为空时返回 [{ text, match: false }]
 * - query 全部空白时不做匹配
 * - 大小写不敏感
 * - 高亮匹配时不破坏原始大小写
 */
export interface HighlightSegment {
  text: string
  match: boolean
}

export function buildHighlightSegments(content: string, query: string): HighlightSegment[] {
  if (!content) return []
  const trimmed = query.trim()
  if (!trimmed) return [{ text: content, match: false }]

  const lowerContent = content.toLowerCase()
  const lowerQuery = trimmed.toLowerCase()

  const segments: HighlightSegment[] = []
  let cursor = 0

  while (cursor < content.length) {
    const idx = lowerContent.indexOf(lowerQuery, cursor)
    if (idx === -1) {
      segments.push({ text: content.slice(cursor), match: false })
      break
    }
    if (idx > cursor) {
      segments.push({ text: content.slice(cursor, idx), match: false })
    }
    segments.push({ text: content.slice(idx, idx + trimmed.length), match: true })
    cursor = idx + trimmed.length
  }

  return segments
}

/**
 * 判断文本是否包含搜索词（不区分大小写）。用于过滤。
 */
export function matchesQuery(content: string, query: string): boolean {
  const trimmed = query.trim()
  if (!trimmed) return true
  return content.toLowerCase().includes(trimmed.toLowerCase())
}
