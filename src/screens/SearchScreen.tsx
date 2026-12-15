import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../context/SessionContext'
import { Focusable } from '../hooks/useTVRemote'
import VideoCard from '../components/VideoCard'
import OnScreenKeyboard from '../components/OnScreenKeyboard'
import type { VideoItemDto, SearchResultDto, SearchHistoryDto, PlaylistItemDto, ChannelItemDto } from '../types/dto'

export default function SearchScreen() {
  const { client } = useSession()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [showKeyboard, setShowKeyboard] = useState(true)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [results, setResults] = useState<SearchResultDto | null>(null)
  const [history, setHistory] = useState<SearchHistoryDto[]>([])
  const [searching, setSearching] = useState(false)
  const [nextPage, setNextPage] = useState<string | null>(null)

  const loadHistory = useCallback(async () => {
    try {
      const h = await client.searchHistory()
      setHistory(h)
    } catch { /* ignore */ }
  }, [client])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const doSearch = useCallback(async (q: string, page?: string | null) => {
    if (!q.trim()) return
    setShowKeyboard(false)
    setSearching(true)
    try {
      const res = await client.search(q.trim(), 0, null, page ?? null)
      if (page) {
        setResults((prev) => prev ? { ...res, items: [...prev.items, ...res.items] } : res)
      } else {
        setResults(res)
      }
      setNextPage(res.nextpage || null)
    } catch { /* ignore */ }
    setSearching(false)
  }, [client])

  const onInputChange = useCallback(async (value: string) => {
    setQuery(value)
    if (value.length >= 2) {
      try {
        const s = await client.suggestions(value)
        setSuggestions(s.slice(0, 8))
      } catch { /* ignore */ }
    } else {
      setSuggestions([])
    }
  }, [client])

  return (
    <div className="main-content">
      {showKeyboard ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, paddingTop: 16 }}>
          <OnScreenKeyboard
            value={query}
            onChange={onInputChange}
            onSubmit={() => doSearch(query)}
            onClose={() => { if (results) setShowKeyboard(false) }}
            placeholder="Search videos, channels, playlists..."
          />
          {suggestions.length > 0 && (
            <div className="search-suggestions">
              {suggestions.map((s) => (
                <Focusable key={s} className="suggestion-chip" onClick={() => { setQuery(s); doSearch(s) }}>
                  {s}
                </Focusable>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="search-input-row">
          <Focusable className="search-input" onClick={() => setShowKeyboard(true)} style={{ cursor: 'pointer' }}>
            {query || 'Search videos, channels, playlists...'}
          </Focusable>
          <Focusable className="btn primary" onClick={() => doSearch(query)}>
            Search
          </Focusable>
        </div>
      )}

      {!results && !showKeyboard && history.length > 0 && (
        <div className="library-section">
          <div className="library-section-title">Recent searches</div>
          <div className="search-suggestions">
            {history.slice(0, 10).map((h) => (
              <Focusable key={h.id} className="suggestion-chip" onClick={() => { setQuery(h.term); doSearch(h.term) }}>
                {h.term}
              </Focusable>
            ))}
          </div>
        </div>
      )}

      {searching && !results && <div className="loading">Searching...</div>}

      {results && (
        <>
          {results.channels.length > 0 && (
            <div className="library-section">
              <div className="library-section-title">Channels</div>
              <div className="shelf-row">
                {results.channels.map((ch: ChannelItemDto) => (
                  <Focusable
                    key={ch.url}
                    className="video-card"
                    onClick={() => navigate(`/channel/${encodeURIComponent(ch.url)}`)}
                  >
                    <img className="thumbnail" src={ch.thumbnailUrl} alt={ch.name} loading="lazy" style={{ borderRadius: '50%', width: '120px', height: '120px', margin: '40px auto 0', display: 'block' }} />
                    <div className="info">
                      <div className="title" style={{ textAlign: 'center' }}>{ch.name}</div>
                      <div className="meta" style={{ textAlign: 'center' }}>{ch.subscriberCount >= 0 ? `${ch.subscriberCount} subscribers` : ''}</div>
                    </div>
                  </Focusable>
                ))}
              </div>
            </div>
          )}

          {results.playlists.length > 0 && (
            <div className="library-section">
              <div className="library-section-title">Playlists</div>
              <div className="shelf-row">
                {results.playlists.map((pl: PlaylistItemDto) => (
                  <Focusable
                    key={pl.url}
                    className="video-card"
                    onClick={() => navigate(`/playlist/${encodeURIComponent(pl.url)}`)}
                  >
                    <img className="thumbnail" src={pl.thumbnailUrl} alt={pl.title} loading="lazy" />
                    <div className="info">
                      <div className="title">{pl.title}</div>
                      <div className="channel">{pl.uploaderName}</div>
                      <div className="meta">{pl.streamCount} videos</div>
                    </div>
                  </Focusable>
                ))}
              </div>
            </div>
          )}

          {results.items.length > 0 && (
            <div className="library-section">
              <div className="library-section-title">Videos</div>
              <div className="video-grid">
                {results.items.map((v: VideoItemDto) => (
                  <VideoCard key={v.id || v.url} video={v} />
                ))}
              </div>
            </div>
          )}

          {nextPage && (
            <div style={{ textAlign: 'center', marginTop: 24 }}>
              <Focusable className="btn" onClick={() => doSearch(query, nextPage)}>
                Load more
              </Focusable>
            </div>
          )}
        </>
      )}
    </div>
  )
}
