import { useNavigate } from 'react-router-dom'
import { Focusable, KeyCodes } from '../hooks/useTVRemote'
import { formatDuration, formatViews, formatRelativeTime } from '../types/models'
import type { VideoItemDto } from '../types/dto'

interface VideoCardProps {
  video: VideoItemDto
  onPlay?: (video: VideoItemDto) => void
  autoFocus?: boolean
}

export default function VideoCard({ video, onPlay, autoFocus }: VideoCardProps) {
  const navigate = useNavigate()

  const handleClick = () => {
    navigate(`/detail/${encodeURIComponent(video.url || video.id)}`)
  }

  const handleKeyDown = (key: number): boolean => {
    if (key === KeyCodes.PLAY || key === KeyCodes.ENTER && false) {
      onPlay?.(video)
      return true
    }
    return false
  }

  return (
    <Focusable className="video-card" onClick={handleClick} onKeyDown={handleKeyDown} autoFocus={autoFocus}>
      {video.thumbnailUrl && (
        <img className="thumbnail" src={video.thumbnailUrl} alt={video.title} loading="lazy" />
      )}
      {video.isLive && <span className="live-badge">LIVE</span>}
      {video.duration > 0 && !video.isLive && (
        <span className="duration">{formatDuration(video.duration)}</span>
      )}
      <div className="info">
        <div className="title">{video.title}</div>
        <div className="channel">{video.uploaderName}</div>
        <div className="meta">
          {video.viewCount >= 0 && <span>{formatViews(video.viewCount)} • </span>}
          {video.publishedAt > 0 && <span>{formatRelativeTime(video.publishedAt * 1000)}</span>}
        </div>
      </div>
    </Focusable>
  )
}
