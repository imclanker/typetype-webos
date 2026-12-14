import { useEffect, useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { useSession } from '../context/SessionContext'
import VideoCard from '../components/VideoCard'
import { Focusable } from '../hooks/useTVRemote'
import type { PublicPlaylistDto, VideoItemDto } from '../types/dto'

export default function PlaylistScreen() {
  const params = useParams<{ '*': string }>()
  const playlistUrl = decodeURIComponent(params['*'] || '')
  const { client } = useSession()

  const [playlist, setPlaylist] = useState<PublicPlaylistDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nextPage, setNextPage] = useState<string | null>(null)

  const load = useCallback(async (page?: string | null) => {
    if (!playlistUrl) return
    if (!page) setLoading(true)
    setError(null)
    try {
      const pl = await client.publicPlaylist(playlistUrl, page ?? null)
      if (page && playlist) {
        setPlaylist({ ...pl, videos: [...playlist.videos, ...pl.videos] })
      } else {
        setPlaylist(pl)
      }
      setNextPage(pl.nextpage || null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load playlist')
    } finally {
      setLoading(false)
    }
  }, [client, playlistUrl, playlist])

  useEffect(() => { load() }, [load])

  if (loading && !playlist) {
    return <div className="main-content"><div className="loading">Loading playlist...</div></div>
  }

  if (error || !playlist) {
    return (
      <div className="main-content">
        <div className="error-screen">
          <div className="error-icon">⚠️</div>
          <div className="error-text">{error || 'Playlist not found'}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="main-content">
      <div className="channel-header">
        {playlist.playlist.thumbnailUrl && (
          <img className="channel-avatar" src={playlist.playlist.thumbnailUrl} alt={playlist.playlist.title} style={{ objectFit: 'cover', borderRadius: 12 }} />
        )}
        <div>
          <div style={{ fontSize: 32, fontWeight: 700 }}>{playlist.playlist.title}</div>
          <div className="text-secondary" style={{ fontSize: 18, marginTop: 4 }}>
            {playlist.playlist.uploaderName} • {playlist.videos.length} videos
          </div>
        </div>
      </div>

      <div className="library-section">
        <div className="video-grid">
          {playlist.videos.map((v: VideoItemDto) => (
            <VideoCard key={v.id || v.url} video={v} />
          ))}
        </div>
        {nextPage && (
          <div style={{ textAlign: 'center', marginTop: 24 }}>
            <Focusable className="btn" onClick={() => load(nextPage)}>Load more</Focusable>
          </div>
        )}
      </div>
    </div>
  )
}
