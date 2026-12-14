export interface Channel {
  id: string
  name: string
  handle: string
  subscribers: string
  url?: string
  avatarUrl?: string | null
}

export interface Video {
  id: string
  title: string
  channel: Channel
  durationSeconds: number
  views: string
  publishedAtMillis: number
  genre: string
  description: string
  resumeFraction?: number | null
  isLive: boolean
  isLiveRecording: boolean
  thumbnailUrl?: string | null
  url: string
}

export interface Shelf {
  id: string
  title: string
  videos: Video[]
  wide: boolean
}

export type ContentSourceType = 'youtube' | 'bilibili' | 'niconico' | 'twitch' | 'unknown'

export const SOURCE_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  bilibili: 'Bilibili',
  niconico: 'NicoNico',
  twitch: 'Twitch',
  unknown: 'Other',
}

export function formatDuration(seconds: number): string {
  if (seconds <= 0) return 'LIVE'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  return `${m}:${String(s).padStart(2, '0')}`
}

export function formatViews(count: number): string {
  if (count < 0) return ''
  if (count >= 1_000_000_000) return `${(count / 1_000_000_000).toFixed(1)}B views`
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M views`
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K views`
  return `${count} views`
}

export function formatRelativeTime(millis: number): string {
  if (millis <= 0) return ''
  const now = Date.now()
  const diff = now - millis
  const days = Math.floor(diff / 86_400_000)
  if (days >= 365) return `${Math.floor(days / 365)} year${Math.floor(days / 365) > 1 ? 's' : ''} ago`
  if (days >= 30) return `${Math.floor(days / 30)} month${Math.floor(days / 30) > 1 ? 's' : ''} ago`
  if (days >= 7) return `${Math.floor(days / 7)} week${Math.floor(days / 7) > 1 ? 's' : ''} ago`
  if (days >= 1) return `${days} day${days > 1 ? 's' : ''} ago`
  const hours = Math.floor(diff / 3_600_000)
  if (hours >= 1) return `${hours} hour${hours > 1 ? 's' : ''} ago`
  const mins = Math.floor(diff / 60_000)
  if (mins >= 1) return `${mins} minute${mins > 1 ? 's' : ''} ago`
  return 'just now'
}

export function formatSubscribers(count: number): string {
  if (count < 0) return ''
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M subscribers`
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K subscribers`
  return `${count} subscribers`
}
