import { createContext, useContext, useMemo } from 'react'

const AppContext = createContext(null)

const EMPTY_PREFERENCES = { muscles: [], equipment: [], included: [], excluded: [] }

function toRemotePatch(patch) {
  const out = {}
  if (patch.name !== undefined) out.full_name = patch.name
  if (patch.gender !== undefined) out.gender = patch.gender
  if (patch.height !== undefined) out.height_cm = Number(patch.height)
  if (patch.weight !== undefined) out.weight_kg = Number(patch.weight)
  if (patch.activity !== undefined) out.activity = patch.activity
  if (patch.goal !== undefined) out.goal = patch.goal
  if (patch.workouts_per_week !== undefined) out.workouts_per_week = Number(patch.workouts_per_week)
  if (patch.avg_steps !== undefined) out.avg_steps = Number(patch.avg_steps)
  if (patch.workout_minutes !== undefined) out.workout_minutes = Number(patch.workout_minutes)
  if (patch.workout_type !== undefined) out.workout_type = patch.workout_type
  if (patch.intensity !== undefined) out.intensity = patch.intensity
  if (patch.age !== undefined) {
    out.birth_date = new Date(Date.now() - Number(patch.age) * 365.25 * 86400000).toISOString().slice(0, 10)
  }
  return out
}

export function AppProvider({
  children,
  remoteProfile,
  remoteSubscription,
  remotePreferences,
  remoteHistory,
  remoteAvatar,
  onRemoteProfileUpdate,
  onRemotePreferencesUpdate,
  onRemoteAvatarUpdate,
}) {
  const value = useMemo(() => ({
    profile: remoteProfile,
    subscription: remoteSubscription,
    preferences: remotePreferences ?? EMPTY_PREFERENCES,
    history: remoteHistory ?? [],
    avatar: remoteAvatar ?? null,
    updateProfile: (patch) => onRemoteProfileUpdate?.(toRemotePatch(patch)),
    updatePreferences: (patch) => onRemotePreferencesUpdate?.({ ...(remotePreferences ?? EMPTY_PREFERENCES), ...patch }),
    setAvatar: (dataUrl) => onRemoteAvatarUpdate?.(dataUrl),
  }), [
    remoteProfile, remoteSubscription, remotePreferences, remoteHistory, remoteAvatar,
    onRemoteProfileUpdate, onRemotePreferencesUpdate, onRemoteAvatarUpdate,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useApp должен использоваться внутри AppProvider')
  return context
}
