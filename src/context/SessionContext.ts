import { createContext, useContext } from 'react'
import { ApiClient } from '../api/client'

export type SessionState =
  | { type: 'starting' }
  | { type: 'unconfigured' }
  | { type: 'signedOut' }
  | { type: 'signedIn'; profile: { name?: string; avatarUrl?: string | null } }

export interface SessionContextValue {
  client: ApiClient
  state: SessionState
  instanceUrl: string | null
  setInstance: (url: string) => void
  signIn: (token: string) => void
  signOut: () => void
  login: (email: string, password: string) => Promise<void>
  guestLogin: () => Promise<void>
}

export const SessionContext = createContext<SessionContextValue | null>(null)

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used within SessionProvider')
  return ctx
}
