import { useState, useCallback, useEffect, useRef } from 'react'
import { useSession } from '../context/SessionContext'
import { Focusable, KeyCodes } from '../hooks/useTVRemote'

type AuthMode = 'menu' | 'password' | 'device'

export default function AuthScreen() {
  const { login, guestLogin, instanceUrl } = useSession()
  const [mode, setMode] = useState<AuthMode>('menu')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [deviceCode, setDeviceCode] = useState<string | null>(null)
  const [userCode, setUserCode] = useState<string | null>(null)
  const [verificationUrl, setVerificationUrl] = useState<string | null>(null)
  const [polling, setPolling] = useState(false)
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const { client } = useSession()

  const handlePasswordLogin = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      await login(email, password)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }, [login, email, password])

  const startDeviceFlow = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await client.deviceStart('TypeType TV (webOS)')
      setDeviceCode(res.deviceCode)
      setUserCode(res.userCode)
      setVerificationUrl(res.verificationUrl)
      setMode('device')
      setPolling(true)

      pollRef.current = setInterval(async () => {
        try {
          const result = await client.deviceToken(res.deviceCode)
          if (result.status === 200 && result.accessToken) {
            if (pollRef.current) clearInterval(pollRef.current)
            client.setToken(result.accessToken)
            window.location.reload()
          }
        } catch { /* keep polling */ }
      }, (res.interval || 5) * 1000)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start device login')
    } finally {
      setLoading(false)
    }
  }, [client])

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current)
    }
  }, [])

  const handleGuest = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      await guestLogin()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Guest login failed')
    } finally {
      setLoading(false)
    }
  }, [guestLogin])

  return (
    <div className="setup-screen">
      <h1>TypeType TV</h1>
      <p>Connected to: <strong>{instanceUrl}</strong></p>

      {mode === 'menu' && (
        <>
          <p>Sign in to access your subscriptions, history, and playlists.</p>
          <Focusable className="btn primary" onClick={() => setMode('password')} autoFocus>
            Sign In with Email
          </Focusable>
          <Focusable className="btn" onClick={startDeviceFlow}>
            {loading ? 'Starting...' : 'Device Code Login'}
          </Focusable>
          <Focusable className="btn" onClick={handleGuest}>
            {loading ? 'Please wait...' : 'Continue as Guest'}
          </Focusable>
        </>
      )}

      {mode === 'password' && (
        <>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handlePasswordLogin() }}
          />
          <Focusable className="btn primary" onClick={handlePasswordLogin}>
            {loading ? 'Signing in...' : 'Sign In'}
          </Focusable>
          <Focusable className="btn" onClick={() => setMode('menu')}>Back</Focusable>
        </>
      )}

      {mode === 'device' && userCode && (
        <>
          <p>Enter this code on your computer or phone:</p>
          <div className="device-code">{userCode}</div>
          {verificationUrl && (
            <p>Go to: <strong>{verificationUrl}</strong></p>
          )}
          <p className="text-secondary">Waiting for authorization...</p>
          <Focusable className="btn" onClick={() => { if (pollRef.current) clearInterval(pollRef.current); setMode('menu') }}>
            Cancel
          </Focusable>
        </>
      )}

      {error && <p style={{ color: 'var(--accent)' }}>{error}</p>}
    </div>
  )
}
