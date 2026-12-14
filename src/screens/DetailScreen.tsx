import { useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useSession } from '../context/SessionContext'
import { Focusable, KeyCodes } from '../hooks/useTVRemote'
import VideoCard from '../components/VideoCard'
import { formatViews, formatRelativeTime, formatSubscribers, formatDuration } from '../types/models'
import type { StreamDto, VideoItemDto, CommentsPageDto } from '../types/dto'

export default function DetailScreen() {
  const { videoId } = useParams<{ videoId: string }>()
  const { client } = useSession()
  const navigate = useNavigate()
  const videoUrl = decodeURIComponent(videoId || '')

  const [stream, setStream] = useState<StreamDto | null>(null)
  const [related, setRelated] = useState<VideoItemDto[]>([])
  const [comments, setComments] = useState<CommentsPageDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [liked, setLiked] = useState(false)
  const [watchLater, setWatchLater] = useState(false)
  const [subscribed, setSubscribed] = useState(false)

  const load = useCallback(async () => {
    if (!videoUrl) return
    setLoading(true)
    setError(null)
    try {
      const s = await client.streamFor(videoUrl)
      setStream(s)
      setRelated(s.relatedStreams || [])
      try {
        const c = await client.comments(videoUrl)
        setComments(c)
      } catch { /* comments optional */ }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load video')
    } finally {
      setLoading(false)
    }
  }, [client, videoUrl])

  useEffect(() => {
    load()
  }, [load])

  const play = useCallback(() => {
    navigate(`/player/${encodeURIComponent(videoUrl)}`)
  }, [navigate, videoUrl])

  if (loading) {
    return <div className="main-content"><div className="loading">Loading...</div></div>
  }

  if (error || !stream) {
    return (
      <div className="main-content">
        <div className="error-screen">
          <div className="error-icon">⚠️</div>
          <div className="error-text">{error || 'Video not found'}</div>
          <Focusable className="btn primary" onClick={() => navigate(-1)}>Go back</Focusable>
        </div>
      </div>
    )
  }

  return (
    <div className="main-content">
      <div className="detail-screen">
        <div className="detail-main">
          {stream.thumbnailUrl && (
            <img className="detail-thumbnail" src={stream.thumbnailUrl} alt={stream.title} />
          )}
          <div className="detail-title">{stream.title}</div>
          <div className="detail-channel">
            {stream.uploaderAvatarUrl && (
              <img className="avatar" src={stream.uploaderAvatarUrl} alt={stream.uploaderName} style={{ objectFit: 'cover' }} />
            )}
            <div>
              <div className="name">{stream.uploaderName}</div>
              {stream.uploaderSubscriberCount >= 0 && (
                <div className="subs">{formatSubscribers(stream.uploaderSubscriberCount)}</div>
              )}
            </div>
          </div>
          <div className="detail-actions">
            <Focusable className="btn primary" onClick={play} onKeyDown={(k) => k === KeyCodes.OK} autoFocus>
              ▶ Play
            </Focusable>
            <Focusable
              className={`action-btn ${liked ? 'active' : ''}`}
              onClick={async () => {
                try {
                  if (liked) { await client.removeLike(videoUrl) } else { await client.like(videoUrl) }
                  setLiked(!liked)
                } catch { /* ignore */ }
              }}
            >
              <span className="icon">👍</span>
              {stream.likeCount >= 0 ? String(stream.likeCount) : 'Like'}
            </Focusable>
            <Focusable
              className={`action-btn ${watchLater ? 'active' : ''}`}
              onClick={async () => {
                try {
                  if (watchLater) { await client.removeWatchLater(videoUrl) } else { await client.addWatchLater(videoUrl) }
                  setWatchLater(!watchLater)
                } catch { /* ignore */ }
              }}
            >
              <span className="icon">🕐</span>
              Watch Later
            </Focusable>
            <Focusable
              className={`action-btn ${subscribed ? 'active' : ''}`}
              onClick={async () => {
                try {
                  if (subscribed) { await client.unsubscribe(stream.uploaderUrl) } else { await client.subscribe(stream.uploaderUrl) }
                  setSubscribed(!subscribed)
                } catch { /* ignore */ }
              }}
            >
              <span className="icon">🔔</span>
              {subscribed ? 'Subscribed' : 'Subscribe'}
            </Focusable>
          </div>
          <div style={{ fontSize: 15, color: 'var(--text-secondary)', marginBottom: 8 }}>
            {stream.viewCount >= 0 && <span>{formatViews(stream.viewCount)} • </span>}
            {stream.duration > 0 && <span>{formatDuration(stream.duration)} • </span>}
            {stream.uploaded > 0 && <span>{formatRelativeTime(stream.uploaded * 1000)}</span>}
            {stream.isLive && <span style={{ color: 'var(--accent)', fontWeight: 600 }}> • LIVE</span>}
          </div>
          {stream.description && (
            <div className="detail-description">{stream.description}</div>
          )}

          {comments && comments.comments.length > 0 && (
            <div className="library-section mt-24">
              <div className="library-section-title">Comments</div>
              {comments.comments.slice(0, 10).map((c) => (
                <div key={c.id} style={{ marginBottom: 16, padding: 16, background: 'var(--bg-card)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    {c.authorAvatarUrl && <img src={c.authorAvatarUrl} alt="" style={{ width: 28, height: 28, borderRadius: '50%' }} />}
                    <span style={{ fontWeight: 600, fontSize: 15 }}>{c.author}</span>
                    <span className="text-hint" style={{ fontSize: 13 }}>{c.publishedTime}</span>
                  </div>
                  <div style={{ fontSize: 15, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{c.text}</div>
                  {c.textualLikeCount && <div className="text-hint" style={{ fontSize: 13, marginTop: 4 }}>👍 {c.textualLikeCount}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <div className="shelf mt-24">
          <div className="shelf-title">Up next</div>
          <div className="shelf-row">
            {related.map((v) => (
              <VideoCard key={v.id || v.url} video={v} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
