import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useSession } from './context/SessionContext'
import { useTVRemote, KeyCodes } from './hooks/useTVRemote'
import TopNav from './components/TopNav'
import HomeScreen from './screens/HomeScreen'
import SearchScreen from './screens/SearchScreen'
import DetailScreen from './screens/DetailScreen'
import PlayerScreen from './screens/PlayerScreen'
import LibraryScreen from './screens/LibraryScreen'
import SubscriptionsScreen from './screens/SubscriptionsScreen'
import SettingsScreen from './screens/SettingsScreen'
import AuthScreen from './screens/AuthScreen'
import ChannelScreen from './screens/ChannelScreen'
import PlaylistScreen from './screens/PlaylistScreen'
import SetupScreen from './screens/SetupScreen'

export default function App() {
  const { state } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  useTVRemote()

  if (state.type === 'starting') {
    return <div className="loading">Loading...</div>
  }

  if (state.type === 'unconfigured') {
    return <SetupScreen />
  }

  if (state.type === 'signedOut') {
    return <AuthScreen />
  }

  const isPlayer = location.pathname.startsWith('/player')

  return (
    <div className="app-container">
      {!isPlayer && <TopNav />}
      <Routes>
        <Route path="/" element={<HomeScreen />} />
        <Route path="/search" element={<SearchScreen />} />
        <Route path="/detail/:videoId" element={<DetailScreen />} />
        <Route path="/player/:videoId" element={<PlayerScreen />} />
        <Route path="/library" element={<LibraryScreen />} />
        <Route path="/subscriptions" element={<SubscriptionsScreen />} />
        <Route path="/settings" element={<SettingsScreen />} />
        <Route path="/channel/*" element={<ChannelScreen />} />
        <Route path="/playlist/*" element={<PlaylistScreen />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
