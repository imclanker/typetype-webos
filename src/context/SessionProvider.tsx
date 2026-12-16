import { useState, useEffect, useCallback, useMemo, ReactNode } from 'react'
import { ApiClient } from '../api/client'
import { SessionContext, SessionContextValue, SessionState } from './SessionContext'
import type { UserProfileDto } from '../types/dto'

const STORAGE_KEY = 'typetype_webos_session'
const INSTANCE_KEY = 'typetype_webos_instance'

interface StoredSession {
  instanceUrl: string
  token: string | null
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ type: 'starting' })
  const [instanceUrl, setInstanceUrlState] = useState<string | null>(null)

  const client = useMemo(() => new ApiClient(instanceUrl || 'http://localhost:3000'), [instanceUrl])

  const setInstance = useCallback((url: string) => {
    const normalized = url.replace(/\/+$/, '')
    setInstanceUrlState(normalized)
    localStorage.setItem(INSTANCE_KEY, normalized)
  }, [])

  const signIn = useCallback((token: string) => {
    client.setToken(token)
    const storedInstance = instanceUrl || localStorage.getItem(INSTANCE_KEY)
    if (storedInstance) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ instanceUrl: storedInstance, token }))
    }
    client.me().then((profile: UserProfileDto) => {
      setState({ type: 'signedIn', profile: { name: profile.publicUsername, avatarUrl: profile.avatarUrl } })
    }).catch(() => {
      setState({ type: 'signedOut' })
    })
  }, [client, instanceUrl])

  const signOut = useCallback(() => {
    client.setToken(null)
    localStorage.removeItem(STORAGE_KEY)
    setState({ type: 'signedOut' })
  }, [client])

  const login = useCallback(async (email: string, password: string) => {
    const token = await client.login(email, password)
    signIn(token)
  }, [client, signIn])

  const guestLogin = useCallback(async () => {
    const token = await client.guest()
    signIn(token)
  }, [client, signIn])

  useEffect(() => {
    const storedInstance = localStorage.getItem(INSTANCE_KEY)
    const storedSessionStr = localStorage.getItem(STORAGE_KEY)
    if (storedInstance) {
      setInstanceUrlState(storedInstance)
      const apiClient = new ApiClient(storedInstance)
      let token: string | null = null
      if (storedSessionStr) {
        try {
          const stored = JSON.parse(storedSessionStr) as StoredSession
          token = stored.token
        } catch { /* ignore */ }
      }
      if (token) {
        apiClient.setToken(token)
        apiClient.me().then((profile: UserProfileDto) => {
          setState({ type: 'signedIn', profile: { name: profile.publicUsername, avatarUrl: profile.avatarUrl } })
        }).catch(() => {
          setState({ type: 'signedOut' })
        })
      } else {
        setState({ type: 'signedOut' })
      }
    } else {
      setState({ type: 'unconfigured' })
    }
  }, [])

  const value: SessionContextValue = {
    client,
    state,
    instanceUrl,
    setInstance,
    signIn,
    signOut,
    login,
    guestLogin,
  }

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
