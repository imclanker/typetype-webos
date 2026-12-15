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

    const resolveUrl = (ref: string): string => {
      if (!ref) return ''
      if (ref.startsWith('http://') || ref.startsWith('https://')) return ref
      if (ref.startsWith('/')) return `${baseUrl}${ref}`
      return `${baseUrl}/${ref}`
    }

    // 1. HLS playlist (live streams, plugin videos with HLS)
    let playUrl = stream.hlsUrl ? resolveUrl(stream.hlsUrl) : ''
    let isHls = !!playUrl

    // 2. Progressive muxed video from videoStreams (plugin MP4s, some BiliBili/NicoNico)
    if (!playUrl) {
      const candidates = stream.videoStreams
        .filter((s) => s.url)
        .sort((a, b) => (b.height || 0) - (a.height || 0))
      const progressive = candidates.find((s) => s.deliveryMethod === 'progressive' || !s.deliveryMethod)
        || candidates[0]
      if (progressive) {
        playUrl = resolveUrl(progressive.url)
        isHls = progressive.deliveryMethod === 'hls'
          || (progressive.mimeType || '').includes('mpegurl')
          || progressive.url.includes('.m3u8')
      }
    }

    // 3. Video-only streams (progressive or HLS) — play video track only
    if (!playUrl) {
      const candidates = stream.videoOnlyStreams
        .filter((s) => s.url && s.deliveryMethod !== 'sabr')
        .sort((a, b) => (b.height || 0) - (a.height || 0))
      if (candidates.length > 0) {
        const best = candidates[0]
        playUrl = resolveUrl(best.url)
        isHls = best.deliveryMethod === 'hls' || best.url.includes('.m3u8')
      }
    }

    // Debug: log what we found
    console.log('[Player] stream:', {
      hlsUrl: stream.hlsUrl,
      isLive: stream.isLive,
      videoStreams: stream.videoStreams?.map((s) => ({ url: s.url?.substring(0, 80), delivery: s.deliveryMethod, height: s.height, mime: s.mimeType })),
      videoOnlyStreams: stream.videoOnlyStreams?.map((s) => ({ url: s.url?.substring(0, 80), delivery: s.deliveryMethod, height: s.height })),
      audioStreams: stream.audioStreams?.map((s) => ({ url: s.url?.substring(0, 80), delivery: s.deliveryMethod })),
      resolved: playUrl?.substring(0, 120),
    })

    if (!playUrl) {
      const sabrOnly = stream.videoOnlyStreams?.some((s) => s.deliveryMethod === 'sabr')
      setError(sabrOnly
        ? 'This YouTube video requires SABR playback, which is not supported in webOS web apps. Try live streams, BiliBili, or plugin videos.'
        : 'No playable stream URL found in the server response.')
      return
    }

    if (isHls) {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = playUrl
      } else if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true, lowLatencyMode: stream.isLive })
        hlsRef.current = hls
        hls.loadSource(playUrl)
        hls.attachMedia(video)
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal) setError('Playback error: ' + data.type)
        })
      } else {
        video.src = playUrl
      }
    } else {
      video.src = playUrl
    }

    video.play().catch(() => { /* autoplay may be blocked */ })

    return () => {
      hlsRef.current?.destroy()
      hlsRef.current = null
    }
  }, [stream, client.baseUrl])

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
