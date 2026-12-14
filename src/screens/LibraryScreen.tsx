import { useEffect, useState, useCallback } from 'react'
import { useSession } from '../context/SessionContext'
import VideoCard from '../components/VideoCard'
import { Focusable } from '../hooks/useTVRemote'
import type { LibraryVideoDto, VideoItemDto, SavedPlaylistDto, PlaylistDto } from '../types/dto'

function toVideoItem(lib: LibraryVideoDto): VideoItemDto {
  return {
    id: lib.id || lib.url || lib.videoUrl || '',
    title: lib.title,
    url: lib.url || lib.videoUrl || '',
    thumbnailUrl: lib.thumbnail,
    uploaderName: lib.channelName,
    uploaderUrl: lib.channelUrl,
    uploaderAvatarUrl: lib.channelAvatar,
    duration: lib.duration,
    viewCount: lib.viewCount,
    uploaded: lib.publishedAt,
    publishedAt: lib.publishedAt,
    streamType: 'video_stream',
    isShortFormContent: false,
    uploaderVerified: false,
    isLive: false,
    isPostLive: false,
    isLiveContent: false,
  }
}

interface Section {
  id: string
  title: string
  videos: VideoItemDto[]
}

export default function LibraryScreen() {
  const { client } = useSession()
  const [sections, setSections] = useState<Section[]>([])
  const [playlists, setPlaylists] = useState<PlaylistDto[]>([])
  const [savedPlaylists, setSavedPlaylists] = useState<SavedPlaylistDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [history, liked, watchLater, pl, saved] = await Promise.all([
        client.history(60, 0).catch(() => [] as LibraryVideoDto[]),
        client.liked().catch(() => [] as LibraryVideoDto[]),
        client.watchLater().catch(() => [] as LibraryVideoDto[]),
        client.playlists().catch(() => [] as PlaylistDto[]),
        client.savedPlaylists().catch(() => [] as SavedPlaylistDto[]),
      ])
      const secs: Section[] = []
      if (history.length > 0) secs.push({ id: 'history', title: 'Watch History', videos: history.map(toVideoItem) })
      if (watchLater.length > 0) secs.push({ id: 'watchLater', title: 'Watch Later', videos: watchLater.map(toVideoItem) })
      if (liked.length > 0) secs.push({ id: 'liked', title: 'Liked Videos', videos: liked.map(toVideoItem) })
      setSections(secs)
      setPlaylists(pl)
      setSavedPlaylists(saved)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load library')
    } finally {
      setLoading(false)
    }
  }, [client])

  useEffect(() => { load() }, [load])

  if (loading) {
    return <div className="main-content"><div className="loading">Loading library...</div></div>
  }

  if (error) {
    return (
      <div className="main-content">
        <div className="error-screen">
          <div className="error-icon">⚠️</div>
          <div className="error-text">{error}</div>
          <Focusable className="btn primary" onClick={load}>Retry</Focusable>
        </div>
      </div>
    )
  }

  return (
    <div className="main-content">
      {sections.length === 0 && playlists.length === 0 && savedPlaylists.length === 0 && (
        <div className="error-screen">
          <div className="error-text">Your library is empty. Start watching videos!</div>
        </div>
      )}

      {sections.map((section) => (
        <div key={section.id} className="library-section">
          <div className="library-section-title">{section.title}</div>
          <div className="shelf-row">
            {section.videos.map((v) => (
              <VideoCard key={v.id} video={v} />
            ))}
          </div>
        </div>
      ))}

      {playlists.length > 0 && (
        <div className="library-section">
          <div className="library-section-title">Your Playlists</div>
          <div className="video-grid">
            {playlists.map((pl) => (
              <Focusable
                key={pl.id}
                className="video-card"
                onClick={() => window.location.hash = `#/playlist/${encodeURIComponent(pl.id)}`}
              >
                <div className="info" style={{ padding: 24 }}>
                  <div className="title">{pl.name}</div>
                  <div className="meta mt-8">{pl.videoCount} videos</div>
                </div>
              </Focusable>
            ))}
          </div>
        </div>
      )}

      {savedPlaylists.length > 0 && (
        <div className="library-section">
          <div className="library-section-title">Saved Playlists</div>
          <div className="video-grid">
            {savedPlaylists.map((sp) => (
              <Focusable
                key={sp.id}
                className="video-card"
                onClick={() => window.location.hash = `#/playlist/${encodeURIComponent(sp.url)}`}
              >
                {sp.thumbnailUrl && <img className="thumbnail" src={sp.thumbnailUrl} alt={sp.title} loading="lazy" />}
                <div className="info">
                  <div className="title">{sp.title}</div>
                  <div className="channel">{sp.uploaderName}</div>
                  <div className="meta">{sp.streamCount} videos</div>
                </div>
              </Focusable>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
