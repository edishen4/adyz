import { useCallback, useState } from 'react'
import { AppProvider } from './context/AppContext'
import { AuthProvider, mapUserToProfile, useAuth } from './context/AuthContext'
import AppShell from './components/layout/AppShell'
import Splash from './components/layout/Splash'
import AuthScreen from './components/auth/AuthScreen'
import HomeScreen from './screens/HomeScreen'
import NutritionScreen from './screens/NutritionScreen'
import WorkoutsScreen from './screens/WorkoutsScreen'
import AboutScreen from './screens/AboutScreen'
import ProfileScreen from './screens/ProfileScreen'
import PlansScreen from './screens/PlansScreen'
import { clearLocalUserData } from './services/syncEngine'

const SPLASH_KEY = 'adyz-splash-seen'

function AppContent() {
  const auth = useAuth()
  const [screen, setScreen] = useState('home')
  const [openedProgramId, setOpenedProgramId] = useState(null)
  const [splash, setSplash] = useState(() => {
    try {
      return !sessionStorage.getItem(SPLASH_KEY)
    } catch {
      return false
    }
  })

  const navigate = useCallback((next) => {
    setScreen(next)
    if (next !== 'workouts') setOpenedProgramId(null)
    window.scrollTo({ top: 0 })
  }, [])

  const openProgram = useCallback((program) => {
    setOpenedProgramId(program.id)
    setScreen('workouts')
    window.scrollTo({ top: 0 })
  }, [])

  const finishSplash = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_KEY, '1')
    } catch {
      // без sessionStorage заставка просто не появится снова в этой сессии
    }
    setSplash(false)
  }, [])

  if (auth.isApiEnabled && auth.loading) {
    return <div className="app-loading"><LogoSmall /> Загрузка ADYZ...</div>
  }

  if (auth.isApiEnabled && !auth.user) {
    return <AuthScreen onLogin={auth.login} onRegister={auth.register} />
  }

  const screens = {
    home: <HomeScreen onNavigate={navigate} onOpenProgram={openProgram} />,
    nutrition: <NutritionScreen />,
    workouts: (
      <WorkoutsScreen
        openedProgramId={openedProgramId}
        onCloseProgram={() => setOpenedProgramId(null)}
        onOpenProgram={openProgram}
        onNavigate={navigate}
      />
    ),
    about: <AboutScreen />,
    plans: <PlansScreen />,
    profile: (
      <ProfileScreen
        onOpenProgram={openProgram}
        onNavigate={navigate}
        onLogout={async () => { await clearLocalUserData(); auth.logout() }}
      />
    ),
  }

  return (
    <AppProvider
      remoteProfile={mapUserToProfile(auth.user)}
      remoteSubscription={auth.subscription}
      remotePreferences={auth.preferences}
      remoteHistory={auth.history}
      remoteAvatar={auth.user?.avatar_data}
      onRemoteProfileUpdate={auth.updateProfile}
      onRemotePreferencesUpdate={auth.updatePreferences}
      onRemoteAvatarUpdate={auth.setAvatar}
    >
      {splash && <Splash onDone={finishSplash} />}
      <AppShell screen={screen} onNavigate={navigate}>
        {screens[screen]}
      </AppShell>
    </AppProvider>
  )
}

function LogoSmall() {
  return <span className="app-loading__logo">ADYZ</span>
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  )
}
