import { useNavigate, useLocation } from 'react-router-dom'
import { useSession } from '../context/SessionContext'
import { Focusable, KeyCodes } from '../hooks/useTVRemote'

const TABS = [
  { id: 'home', label: 'Home', path: '/' },
  { id: 'search', label: 'Search', path: '/search' },
  { id: 'subscriptions', label: 'Subscriptions', path: '/subscriptions' },
  { id: 'library', label: 'Library', path: '/library' },
  { id: 'settings', label: 'Settings', path: '/settings' },
]

export default function TopNav() {
  const navigate = useNavigate()
  const location = useLocation()
  const { state } = useSession()

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/'
    return location.pathname.startsWith(path)
  }

  const profile = state.type === 'signedIn' ? state.profile : null
  const initials = profile?.name?.[0]?.toUpperCase() || '?'

  return (
    <div className="top-nav">
      <div className="logo">TypeType TV</div>
      <div className="tabs">
        {TABS.map((tab) => (
          <Focusable
            key={tab.id}
            className={`tab ${isActive(tab.path) ? 'active' : ''}`}
            onClick={() => navigate(tab.path)}
            onKeyDown={(key) => {
              if (key === KeyCodes.LEFT || key === KeyCodes.RIGHT) return false
              return false
            }}
          >
            {tab.label}
          </Focusable>
        ))}
      </div>
      <div className="account">
        <Focusable className="avatar" onClick={() => navigate('/settings')}>
          {profile?.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            initials
          )}
        </Focusable>
      </div>
    </div>
  )
}
