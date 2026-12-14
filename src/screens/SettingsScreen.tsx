import { useState, useEffect, useCallback } from 'react'
import { useSession } from '../context/SessionContext'
import { Focusable } from '../hooks/useTVRemote'

export default function SettingsScreen() {
  const { client, instanceUrl, setInstance, signOut, state } = useSession()
  const [serverUrl, setServerUrl] = useState(instanceUrl || '')
  const [services, setServices] = useState<{ id: number; name: string; enabled: boolean }[]>([])
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const loadServices = useCallback(async () => {
    try {
      const s = await client.services()
      setServices(s)
    } catch { /* ignore */ }
  }, [client])

  useEffect(() => { loadServices() }, [loadServices])

  const saveServer = useCallback(async () => {
    if (!serverUrl.trim()) return
    setSaving(true)
    setMessage(null)
    try {
      const normalized = serverUrl.trim().replace(/\/+$/, '')
      setInstance(normalized)
      const testClient = new (client.constructor as new (url: string) => typeof client)(normalized)
      await testClient.services()
      setMessage('Server connected successfully!')
      setTimeout(() => window.location.reload(), 1000)
    } catch (e) {
      setMessage(`Connection failed: ${e instanceof Error ? e.message : 'Unknown error'}`)
    } finally {
      setSaving(false)
    }
  }, [serverUrl, setInstance, client])

  const profile = state.type === 'signedIn' ? state.profile : null

  return (
    <div className="main-content">
      <div className="settings-group">
        <div className="settings-group-title">Server</div>
        <div className="settings-row">
          <span className="label">TypeType Server URL</span>
          <input
            type="text"
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            placeholder="https://your-instance.example.com"
            style={{
              padding: '10px 16px',
              fontSize: 16,
              borderRadius: 8,
              border: '2px solid var(--border)',
              background: 'var(--bg-primary)',
              color: 'var(--text-primary)',
              width: 400,
            }}
          />
        </div>
        <div style={{ marginTop: 12 }}>
          <Focusable className="btn primary" onClick={saveServer}>
            {saving ? 'Connecting...' : 'Connect'}
          </Focusable>
        </div>
        {message && (
          <div style={{ marginTop: 12, fontSize: 16, color: message.includes('failed') ? 'var(--accent)' : '#4caf50' }}>
            {message}
          </div>
        )}
      </div>

      <div className="settings-group">
        <div className="settings-group-title">Account</div>
        <div className="settings-row">
          <span className="label">Signed in as</span>
          <span className="value">{profile?.name || 'Unknown'}</span>
        </div>
        <div style={{ marginTop: 12 }}>
          <Focusable className="btn" onClick={signOut}>Sign Out</Focusable>
        </div>
      </div>

      {services.length > 0 && (
        <div className="settings-group">
          <div className="settings-group-title">Available Services</div>
          {services.map((s) => (
            <div key={s.id} className="settings-row">
              <span className="label">{s.name}</span>
              <span className={`value ${s.enabled ? '' : 'text-hint'}`}>
                {s.enabled ? 'Enabled' : 'Disabled'}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="settings-group">
        <div className="settings-group-title">About</div>
        <div className="settings-row">
          <span className="label">TypeType TV for webOS</span>
          <span className="value">v0.10.0</span>
        </div>
        <div className="settings-row">
          <span className="label">Platform</span>
          <span className="value">webOS 6.0+</span>
        </div>
      </div>
    </div>
  )
}
