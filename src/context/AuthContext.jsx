import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, isApiEnabled, setToken } from '../services/apiClient'
import { downloadUserData } from '../services/syncEngine'

const AuthContext = createContext(null)

export function mapUserToProfile(user) {
  if (!user) return null
  const age = user.birth_date
    ? Math.floor((Date.now() - new Date(user.birth_date).getTime()) / 31557600000)
    : 28
  return {
    name: user.full_name,
    userId: `ADYZ${String(user.id).padStart(4, '0')}`,
    progress: 72,
    gender: user.gender || 'male',
    age,
    height: user.height_cm || 182,
    weight: user.weight_kg || 78,
    activity: user.activity || 'moderate',
    goal: user.goal || 'cut',
    workouts_per_week: user.workouts_per_week ?? 3,
    avg_steps: user.avg_steps ?? 7000,
    workout_minutes: user.workout_minutes ?? 60,
    workout_type: user.workout_type ?? 'mixed',
    intensity: user.intensity ?? 'medium',
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [access, setAccess] = useState(null)
  const [preferences, setPreferences] = useState({ muscles: [], equipment: [], included: [], excluded: [] })
  const [permissions, setPermissions] = useState({})
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(isApiEnabled)
  const [error, setError] = useState('')

  const loadUserData = useCallback(async () => {
    try {
      const [prefs, items, perms] = await Promise.all([
        api.preferences(), api.history(), api.myPermissions(),
      ])
      setPreferences(prefs)
      setHistory(items)
      setPermissions(perms || {})
    } catch {
      setPreferences({ muscles: [], equipment: [], included: [], excluded: [] })
      setHistory([])
      setPermissions({})
    }
  }, [])

  const loadAccess = useCallback(async () => {
    try {
      const data = await api.access()
      setAccess(data)
    } catch {
      setAccess(null)
    }
  }, [])

  useEffect(() => {
    if (!isApiEnabled || !getToken()) {
      setLoading(false)
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const me = await api.me()
        if (!cancelled) setUser(me)
        await loadAccess()
        await loadUserData()
      } catch {
        setToken(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [loadAccess, loadUserData])

  const authenticate = useCallback(async (payload, type) => {
    setError('')
    try {
      const data = type === 'login'
        ? await api.login(payload.email, payload.password)
        : await api.register(payload)
      setToken(data.access_token)
      setUser(data.user)
      await loadAccess()
      await loadUserData()
      await downloadUserData()
      return data.user
    } catch (err) {
      setError(err.message || 'Не удалось войти')
      throw err
    }
  }, [loadAccess, loadUserData])

  const login = useCallback((payload) => authenticate(payload, 'login'), [authenticate])
  const register = useCallback((payload) => authenticate(payload, 'register'), [authenticate])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    setAccess(null)
    setPreferences({ muscles: [], equipment: [], included: [], excluded: [] })
    setHistory([])
    setPermissions({})
  }, [])

  const updateProfile = useCallback(async (patch) => {
    const updated = await api.updateMe(patch)
    setUser(updated)
    return updated
  }, [])

  const updatePreferences = useCallback(async (patch) => {
    const saved = await api.savePreferences(patch)
    setPreferences(saved)
    return saved
  }, [])

  const setAvatar = useCallback(async (image) => {
    const updated = await api.saveAvatar(image)
    setUser(updated)
    return updated
  }, [])

  const refreshHistory = useCallback(async () => {
    const items = await api.history()
    setHistory(items)
    return items
  }, [])

  const value = useMemo(() => ({
    isApiEnabled,
    user,
    access,
    subscription: access?.subscription ?? null,
    preferences,
    permissions,
    history,
    loading,
    error,
    setError,
    login,
    register,
    logout,
    updateProfile,
    updatePreferences,
    setAvatar,
    refreshHistory,
    refreshAccess: loadAccess,
  }), [user, access, preferences, permissions, history, loading, error, login, register, logout, updateProfile, updatePreferences, setAvatar, refreshHistory, loadAccess])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth должен использоваться внутри AuthProvider')
  return context
}
