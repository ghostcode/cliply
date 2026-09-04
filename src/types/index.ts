export type TabType = 'all' | 'text' | 'image'

export const MAX_PINNED_PER_TYPE = 3

export interface ClipboardItem {
  id: string
  timestamp: string
  pinned?: boolean
  pinnedAt?: string
}

export interface TextItem extends ClipboardItem {
  content: string
  charCount: number
}

export interface ImageItem extends ClipboardItem {
  dataUrl: string
  width: number
  height: number
}

export interface ClipboardData {
  textItems: TextItem[]
  imageItems: ImageItem[]
}
