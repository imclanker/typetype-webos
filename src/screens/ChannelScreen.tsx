import { useEffect, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useSession } from '../context/SessionContext'
import VideoCard from '../components/VideoCard'
import { Focusable } from '../hooks/useTVRemote'
import { formatSubscribers } from '../types/models'
import type { ChannelPageDto, VideoItemDto, PlaylistItemDto } from '../types/dto'

export default function ChannelScreen() {
  const params = useParams<{ '*': string }>()
  const channelUrl = decodeURIComponent(params['*'] || '')
  const { client } = useSession()
  const navigate = useNavigate()

  const [channel, setChannel] = useState<ChannelPageDto | null>(null)
  const [playlists, setPlaylists] = useState<PlaylistItemDto[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nextPage, setNextPage] = useState<string | null>(null)
  const [subscribed, setSubscribed] = useState(false)

  const load = useCallback(async (page?: string | null) => {
    if (!channelUrl) return
    if (!page) setLoading(true)
    setError(null)
    try {
      const ch = await client.channelPage(channelUrl, page ?? null)
      if (page && channel) {
        setChannel({ ...ch, videos: [...channel.videos, ...ch.videos] })
      } else {
        setChannel(ch)
      }
      setNextPage(ch.nextpage || null)
      if (!page) {
        try {
          const pl = await client.channelPlaylists(channelUrl)
          setPlaylists(pl.playlists || [])
        } catch { /* optional */ }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load channel')
    } finally {
      setLoading(false)
    }
  }, [client, channelUrl, channel])

  useEffect(() => { load() }, [load])

  if (loading && !channel) {
    return <div className="main-content"><div className="loading">Loading channel...</div></div>
  }

  if (error || !channel) {
    return (
      <div className="main-content">
        <div className="error-screen">
          <div className="error-icon">⚠️</div>
          <div className="error-text">{error || 'Channel not found'}</div>
          <Focusable className="btn primary" onClick={() => navigate(-1)}>Go back</Focusable>
        </div>
      </div>
    )
  }

  return (
    <div className="main-content">
      <div className="channel-header">
        {channel.avatarUrl && (
          <img className="channel-avatar" src={channel.avatarUrl} alt={channel.name} style={{ objectFit: 'cover' }} />
        )}
        <div>
          <div style={{ fontSize: 32, fontWeight: 700 }}>{channel.name}</div>
          {channel.subscriberCount >= 0 && (
            <div className="text-secondary" style={{ fontSize: 18, marginTop: 4 }}>
              {formatSubscribers(channel.subscriberCount)}
            </div>
          )}
          {channel.description && (
            <div className="text-secondary" style={{ fontSize: 15, marginTop: 8, maxWidth: 800 }}>
              {channel.description}
            </div>
          )}
        </div>
        <div style={{ marginLeft: 'auto' }}>
          <Focusable
            className={`btn ${subscribed ? '' : 'primary'}`}
            onClick={async () => {
              try {
                if (subscribed) { await client.unsubscribe(channelUrl) } else { await client.subscribe(channelUrl) }
                setSubscribed(!subscribed)
              } catch { /* ignore */ }
            }}
          >
            {subscribed ? 'Subscribed ✓' : 'Subscribe'}
          </Focusable>
        </div>
      </div>

      {playlists.length > 0 && (
        <div className="shelf">
          <div className="shelf-title">Playlists</div>
          <div className="shelf-row">
            {playlists.map((pl) => (
              <Focusable
                key={pl.url}
                className="video-card"
                onClick={() => navigate(`/playlist/${encodeURIComponent(pl.url)}`)}
              >
                <img className="thumbnail" src={pl.thumbnailUrl} alt={pl.title} loading="lazy" />
                <div className="info">
                  <div className="title">{pl.title}</div>
                  <div className="meta">{pl.streamCount} videos</div>
                </div>
              </Focusable>
            ))}
          </div>
        </div>
      )}

      <div className="library-section">
        <div className="library-section-title">Videos</div>
        <div className="video-grid">
          {channel.videos.map((v: VideoItemDto) => (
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
