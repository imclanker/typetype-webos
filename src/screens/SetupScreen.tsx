import { useState, useCallback } from 'react'
import { useSession } from '../context/SessionContext'
import { Focusable } from '../hooks/useTVRemote'

export default function SetupScreen() {
  const { setInstance } = useSession()
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)

  const connect = useCallback(async () => {
    const normalized = url.trim().replace(/\/+$/, '')
    if (!normalized) {
      setError('Please enter a server URL')
      return
    }
    if (!normalized.startsWith('http://') && !normalized.startsWith('https://')) {
      setError('URL must start with http:// or https://')
      return
    }
    setTesting(true)
    setError(null)
    try {
      const res = await fetch(`${normalized}/api/services`, { method: 'GET' })
      if (!res.ok) throw new Error(`Server returned ${res.status}`)
      setInstance(normalized)
      window.location.reload()
    } catch (e) {
      setError(`Cannot connect: ${e instanceof Error ? e.message : 'Unknown error'}`)
    } finally {
      setTesting(false)
    }
  }, [url, setInstance])

  return (
    <div className="setup-screen">
      <h1>Welcome to TypeType TV</h1>
      <p>
        TypeType TV is a client for TypeType, a self-hosted video platform.
        Enter your TypeType server URL to get started.
      </p>
      <input
        type="text"
        placeholder="https://your-typetype-server.example.com"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') connect() }}
        autoFocus
      />
      <Focusable className="btn primary" onClick={connect}>
        {testing ? 'Connecting...' : 'Connect'}
      </Focusable>
      {error && <p style={{ color: 'var(--accent)', fontSize: 18 }}>{error}</p>}
      <p className="text-secondary" style={{ fontSize: 16, marginTop: 16 }}>
        You need access to a compatible TypeType instance.
      </p>
    </div>
  )
}
