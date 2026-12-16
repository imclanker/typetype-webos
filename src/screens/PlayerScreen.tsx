import { useEffect, useRef, useState, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import Hls from 'hls.js'
import { useSession } from '../context/SessionContext'
import { Focusable, KeyCodes } from '../hooks/useTVRemote'
import { formatDuration } from '../types/models'
import type { StreamDto } from '../types/dto'

export default function PlayerScreen() {
  const { videoId } = useParams<{ videoId: string }>()
  const { client } = useSession()
  const navigate = useNavigate()
  const videoUrl = decodeURIComponent(videoId || '')

  const videoRef = useRef<HTMLVideoElement>(null)
  const hlsRef = useRef<Hls | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  const [stream, setStream] = useState<StreamDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [showOverlay, setShowOverlay] = useState(true)
  const [isLive, setIsLive] = useState(false)
  const overlayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const resetOverlayTimer = useCallback(() => {
    setShowOverlay(true)
    if (overlayTimeoutRef.current) clearTimeout(overlayTimeoutRef.current)
    overlayTimeoutRef.current = setTimeout(() => setShowOverlay(false), 4000)
  }, [])

  const loadStream = useCallback(async () => {
    if (!videoUrl) return
    setLoading(true)
    setError(null)
    try {
      const s = await client.streamFor(videoUrl)
      // For YouTube, also try the SABR bootstrap which may include an
      // instance-served HLS manifest in the response (liveSabr=true)
      if (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be')) {
        try {
          const boot = await client.streamBootstrap(videoUrl)
          if (boot.hlsUrl && !s.hlsUrl) s.hlsUrl = boot.hlsUrl
          // Merge any non-SABR streams from bootstrap
          for (const v of (boot.videoStreams || [])) {
            if (!s.videoStreams.find((x) => x.url === v.url)) s.videoStreams.push(v)
          }
          for (const v of (boot.videoOnlyStreams || [])) {
            if (!s.videoOnlyStreams.find((x) => x.url === v.url)) s.videoOnlyStreams.push(v)
          }
        } catch { /* bootstrap optional */ }
      }
      setStream(s)
      setIsLive(s.isLive)
      setDuration(s.duration || 0)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load stream')
    } finally {
      setLoading(false)
    }
  }, [client, videoUrl])

  useEffect(() => {
    loadStream()
    resetOverlayTimer()
    return () => {
      if (overlayTimeoutRef.current) clearTimeout(overlayTimeoutRef.current)
    }
  }, [loadStream, resetOverlayTimer])

  useEffect(() => {
    const video = videoRef.current
    if (!video || !stream) return

    const baseUrl = client.baseUrl

    const resolveMediaUrl = (ref: string): string => {
      const s = (ref || '').trim()
      if (!s) return ''
      if (/^https?:\/\//i.test(s)) {
        if (s.startsWith(baseUrl)) return s
        return `${baseUrl}/api/proxy?url=${encodeURIComponent(s)}`
      }
      const mediaMatch = s.match(/^\/media\/(m1_[A-Za-z0-9_-]{24})$/)
      if (mediaMatch && !s.includes('?') && !s.includes('#')) {
        return `${baseUrl}/media/${mediaMatch[1]}`
      }
      if (s.startsWith('/')) return `${baseUrl}${s}`
      return `${baseUrl}/${s}`
    }

    const isSabr = (s: { deliveryMethod?: string; url?: string }) =>
      s.deliveryMethod === 'sabr' || !s.url

    const isProgressiveMp4 = (s: { url?: string; mimeType?: string; codec?: string; deliveryMethod?: string }) => {
      if (!s.url || isSabr(s)) return false
      const mime = (s.mimeType || '').toLowerCase()
      const codec = `${s.codec || ''} ${mime}`.toLowerCase()
      return mime.includes('video/mp4') && codec.includes('avc1')
    }

    // Build an ordered fallback chain of playable URLs
    const chain: { url: string; isHls: boolean; label: string }[] = []

    // 1. hlsUrl from the stream response (live, plugin HLS)
    if (stream.hlsUrl) {
      chain.push({ url: resolveMediaUrl(stream.hlsUrl), isHls: true, label: 'hls' })
    }

    // 2. Progressive muxed MP4s in videoStreams (video/mp4 + avc1, non-SABR)
    const progressive = (stream.videoStreams || [])
      .filter(isProgressiveMp4)
      .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))
    for (const s of progressive) {
      const url = resolveMediaUrl(s.url)
      if (!chain.find((c) => c.url === url)) {
        chain.push({ url, isHls: false, label: `progressive-${s.height || s.resolution || '?'}` })
      }
    }

    // 3. Any non-SABR videoStreams with a URL (broader catch)
    for (const s of (stream.videoStreams || [])) {
      if (!s.url || isSabr(s) || isProgressiveMp4(s)) continue
      const url = resolveMediaUrl(s.url)
      const hls = (s.deliveryMethod === 'hls') || s.url.includes('.m3u8') || (s.mimeType || '').includes('mpegurl')
      if (!chain.find((c) => c.url === url)) {
        chain.push({ url, isHls: hls, label: `stream-${s.deliveryMethod || 'direct'}-${s.height || '?'}` })
      }
    }

    // 4. Non-SABR videoOnlyStreams
    for (const s of (stream.videoOnlyStreams || [])) {
      if (!s.url || isSabr(s)) continue
      const url = resolveMediaUrl(s.url)
      const hls = (s.deliveryMethod === 'hls') || s.url.includes('.m3u8')
      if (!chain.find((c) => c.url === url)) {
        chain.push({ url, isHls: hls, label: `video-only-${s.deliveryMethod || 'direct'}-${s.height || '?'}` })
      }
    }

    // 5. Server-side HLS manifest endpoint (recombines video+audio pairs)
    if (videoUrl) {
      const manifestUrl = `${baseUrl}/api/streams/hls-manifest?url=${encodeURIComponent(videoUrl)}`
      if (!chain.find((c) => c.url === manifestUrl)) {
        chain.push({ url: manifestUrl, isHls: true, label: 'hls-manifest' })
      }
    }

    console.log('[Player] fallback chain:', chain.map((c) => c.label), {
      hlsUrl: stream.hlsUrl,
      videoStreams: (stream.videoStreams || []).map((s) => ({ url: s.url?.substring(0, 60), delivery: s.deliveryMethod, mime: s.mimeType, height: s.height })),
      videoOnlyStreams: (stream.videoOnlyStreams || []).map((s) => ({ url: s.url?.substring(0, 60), delivery: s.deliveryMethod, height: s.height })),
      audioStreams: (stream.audioStreams || []).length,
    })

    if (chain.length === 0) {
      const sabrOnly = (stream.videoOnlyStreams || []).some((s) => s.deliveryMethod === 'sabr')
      setError(sabrOnly
        ? 'This video requires SABR playback (YouTube VOD). Try a live stream or a plugin/BiliBili video.'
        : 'No playable stream URL found in the server response.')
      return
    }

    // Try sources in order with frame-stall detection (black screen guard)
    let attemptIdx = 0
    let watchdog: ReturnType<typeof setInterval> | null = null
    let cancelled = false

    const trySource = (idx: number) => {
      if (cancelled || idx >= chain.length) {
        setError('No playable stream could be decoded on this device.')
        return
      }
      attemptIdx = idx
      const attempt = chain[idx]
      const playUrl = attempt.url
      console.log(`[Player] trying source ${idx + 1}/${chain.length}: ${attempt.label} -> ${playUrl.substring(0, 100)}`)

      hlsRef.current?.destroy()
      hlsRef.current = null
      video.removeAttribute('src')
      video.load()

      if (attempt.isHls && Hls.isSupported() && !video.canPlayType('application/vnd.apple.mpegurl')) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: stream.isLive,
          xhrSetup: (xhr) => {
            const token = client.getToken()
            if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`)
          },
        })
        hlsRef.current = hls
        hls.loadSource(playUrl)
        hls.attachMedia(video)
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal && !cancelled) {
            console.log(`[Player] HLS fatal on ${attempt.label}:`, data.type, data.details)
            trySource(idx + 1)
          }
        })
      } else {
        video.src = playUrl
      }

      video.play().catch(() => {})

      // Black screen watchdog: if playing but no video frames after 8s, advance
      if (watchdog) clearInterval(watchdog)
      let noFrameSince = 0
      watchdog = setInterval(() => {
        if (cancelled) return
        if (video.paused || video.ended || video.readyState < 2) { noFrameSince = 0; return }
        if (video.videoWidth > 0) { noFrameSince = 0; return }
        noFrameSince += 1000
        if (noFrameSince >= 8000) {
          console.log(`[Player] black screen on ${attempt.label}, advancing to next source`)
          trySource(idx + 1)
        }
      }, 1000)

      // Also catch native video errors
      const onVidError = () => {
        if (cancelled) return
        const code = video.error?.code
        console.log(`[Player] video error on ${attempt.label}, code=${code}, advancing`)
        trySource(idx + 1)
      }
      video.addEventListener('error', onVidError, { once: true })
    }

    trySource(0)

    return () => {
      cancelled = true
      if (watchdog) clearInterval(watchdog)
      hlsRef.current?.destroy()
      hlsRef.current = null
    }
  }, [stream, client.baseUrl, videoUrl])

  const togglePlay = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      video.play()
      setPlaying(true)
    } else {
      video.pause()
      setPlaying(false)
    }
    resetOverlayTimer()
  }, [resetOverlayTimer])

  const seek = useCallback((delta: number) => {
    const video = videoRef.current
    if (!video) return
    video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + delta))
    resetOverlayTimer()
  }, [resetOverlayTimer])

  const seekTo = useCallback((fraction: number) => {
    const video = videoRef.current
    if (!video || !video.duration) return
    video.currentTime = video.duration * fraction
    resetOverlayTimer()
  }, [resetOverlayTimer])

  const handleKey = useCallback((key: number): boolean => {
    resetOverlayTimer()
    switch (key) {
      case KeyCodes.PLAY:
      case KeyCodes.PAUSE:
      case KeyCodes.OK:
      case KeyCodes.ENTER:
        togglePlay()
        return true
      case KeyCodes.LEFT:
        seek(-10)
        return true
      case KeyCodes.RIGHT:
        seek(10)
        return true
      case KeyCodes.REWIND:
        seek(-30)
        return true
      case KeyCodes.FAST_FORWARD:
        seek(30)
        return true
      case KeyCodes.BACK:
      case KeyCodes.EXIT:
        navigate(-1)
        return true
      case KeyCodes.UP:
        seek(60)
        return true
      case KeyCodes.DOWN:
        seek(-60)
        return true
      default:
        return false
    }
  }, [togglePlay, seek, navigate, resetOverlayTimer])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.keyCode || e.which
      if (handleKey(key)) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [handleKey])

  if (loading) {
    return (
      <div className="player-container">
        <div className="loading" style={{ color: 'white' }}>Loading stream...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="player-container">
        <div className="error-screen">
          <div className="error-icon">⚠️</div>
          <div className="error-text" style={{ color: 'white' }}>{error}</div>
          <Focusable className="btn primary" onClick={() => navigate(-1)}>Go back</Focusable>
        </div>
      </div>
    )
  }

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0
  const bufferedPct = duration > 0 ? (buffered / duration) * 100 : 0

  return (
    <div className="player-container" ref={containerRef} onMouseMove={resetOverlayTimer}>
      <video
        ref={videoRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onProgress={(e) => {
          const v = e.currentTarget
          if (v.buffered.length > 0) setBuffered(v.buffered.end(v.buffered.length - 1))
        }}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onClick={togglePlay}
      />

      {stream && <div className="player-title">{stream.title}</div>}

      <div className={`player-overlay ${showOverlay ? 'visible' : ''}`}>
        <div className="player-controls">
          {!isLive && (
            <div
              className="progress-bar"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                seekTo((e.clientX - rect.left) / rect.width)
              }}
            >
              <div className="buffered" style={{ width: `${bufferedPct}%` }} />
              <div className="filled" style={{ width: `${progress}%` }} />
            </div>
          )}
          <div className="player-buttons">
            <Focusable className="player-btn" onClick={() => seek(-10)} onKeyDown={(k) => k === KeyCodes.LEFT ? (seek(-10), true) : false}>
              ⏪
            </Focusable>
            <Focusable className="player-btn" onClick={togglePlay}>
              {playing ? '⏸' : '▶'}
            </Focusable>
            <Focusable className="player-btn" onClick={() => seek(10)} onKeyDown={(k) => k === KeyCodes.RIGHT ? (seek(10), true) : false}>
              ⏩
            </Focusable>
            {!isLive && (
              <span className="player-time">
                {formatDuration(currentTime)} / {formatDuration(duration)}
              </span>
            )}
            {isLive && <span className="player-time" style={{ color: 'var(--accent)' }}>● LIVE</span>}
            <div style={{ flex: 1 }} />
            <Focusable className="player-btn" onClick={() => navigate(-1)} onKeyDown={(k) => k === KeyCodes.BACK ? (navigate(-1), true) : false}>
              ✕ Exit
            </Focusable>
          </div>
        </div>
      </div>
    </div>
  )
}
