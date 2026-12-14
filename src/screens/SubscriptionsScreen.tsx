import { useEffect, useState, useCallback } from 'react'
import { useSession } from '../context/SessionContext'
import VideoCard from '../components/VideoCard'
import { Focusable } from '../hooks/useTVRemote'
import type { VideoItemDto } from '../types/dto'

export default function SubscriptionsScreen() {
  const { client } = useSession()
  const [videos, setVideos] = useState<VideoItemDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nextPage, setNextPage] = useState<string | null>(null)

  const load = useCallback(async (cursor?: string | null) => {
    if (!cursor) setLoading(true)
    setError(null)
    try {
      const feed = await client.subscriptionsFeed(24, cursor ?? null)
      if (cursor) {
        setVideos((prev) => [...prev, ...feed.videos])
      } else {
        setVideos(feed.videos)
      }
      setNextPage(feed.nextpage || null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load subscriptions feed')
    } finally {
      setLoading(false)
    }
  }, [client])

  useEffect(() => { load() }, [load])

  if (loading && videos.length === 0) {
    return <div className="main-content"><div className="loading">Loading subscriptions...</div></div>
  }

  if (error && videos.length === 0) {
    return (
      <div className="main-content">
        <div className="error-screen">
          <div className="error-icon">⚠️</div>
          <div className="error-text">{error}</div>
          <Focusable className="btn primary" onClick={() => load()}>Retry</Focusable>
        </div>
      </div>
    )
  }

  return (
    <div className="main-content">
      <div className="library-section">
        <div className="library-section-title">Subscription Feed</div>
        {videos.length === 0 ? (
          <div className="error-text" style={{ fontSize: 20 }}>No videos from your subscriptions yet.</div>
        ) : (
          <div className="video-grid">
            {videos.map((v) => (
              <VideoCard key={v.id || v.url} video={v} />
            ))}
          </div>
        )}
        {nextPage && (
          <div style={{ textAlign: 'center', marginTop: 24 }}>
            <Focusable className="btn" onClick={() => load(nextPage)}>Load more</Focusable>
          </div>
        )}
      </div>
    </div>
  )
}
