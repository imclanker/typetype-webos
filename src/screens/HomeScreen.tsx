import { useEffect, useState, useCallback } from 'react'
import { useSession } from '../context/SessionContext'
import VideoCard from '../components/VideoCard'
import type { VideoItemDto, HomeRecommendationsDto } from '../types/dto'

interface ShelfData {
  id: string
  title: string
  videos: VideoItemDto[]
}

export default function HomeScreen() {
  const { client } = useSession()
  const [featured, setFeatured] = useState<VideoItemDto[]>([])
  const [shelves, setShelves] = useState<ShelfData[]>([])
  const [trending, setTrending] = useState<VideoItemDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [recs, trend] = await Promise.all([
        client.homeRecommendations(30).catch(() => ({ items: [] as VideoItemDto[], hasMore: false })),
        client.trending(0).catch(() => [] as VideoItemDto[]),
      ])
      const items = recs.items || []
      setFeatured(items.slice(0, 10))
      setShelves([
        { id: 'recommended', title: 'Recommended for you', videos: items.slice(10, 30) },
      ])
      setTrending(trend)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load home feed')
    } finally {
      setLoading(false)
    }
  }, [client])

  useEffect(() => {
    load()
  }, [load])

  if (loading && featured.length === 0 && trending.length === 0) {
    return (
      <div className="main-content">
        <div className="video-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ width: 'var(--card-width)', height: 'var(--card-height)' }} />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="main-content">
        <div className="error-screen">
          <div className="error-icon">⚠️</div>
          <div className="error-text">{error}</div>
          <button className="btn primary" onClick={load}>Retry</button>
        </div>
      </div>
    )
  }

  const allShelves: ShelfData[] = [
    ...(featured.length > 0 ? [{ id: 'featured', title: 'Featured', videos: featured }] : []),
    ...shelves,
    ...(trending.length > 0 ? [{ id: 'trending', title: 'Trending', videos: trending }] : []),
  ]

  return (
    <div className="main-content">
      {allShelves.map((shelf) => (
        <div key={shelf.id} className="shelf">
          <div className="shelf-title">{shelf.title}</div>
          <div className="shelf-row">
            {shelf.videos.map((video) => (
              <VideoCard key={video.id || video.url} video={video} />
            ))}
          </div>
        </div>
      ))}
      {allShelves.length === 0 && !loading && (
        <div className="error-screen">
          <div className="error-text">No videos found. Check your instance connection.</div>
        </div>
      )}
    </div>
  )
}
