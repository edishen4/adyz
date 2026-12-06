const isNative = Boolean(window.Capacitor?.isNativePlatform?.())
const webUrl = import.meta.env.VITE_API_URL || ''
const nativeUrl = import.meta.env.VITE_NATIVE_API_URL || ''

// В браузере при открытии по IP подставляем текущий хост вместо localhost.
// В нативном iOS-приложении localhost — это сам телефон, поэтому используем
// отдельный адрес VITE_NATIVE_API_URL (IP компьютера с backend).
const isAbsolute = /^https?:\/\//i.test(webUrl)
const BASE = isNative
  ? nativeUrl
  : webUrl
    ? isAbsolute
      ? webUrl
      : webUrl.replace('localhost', window.location.hostname === '127.0.0.1' ? '127.0.0.1' : window.location.hostname)
    : ''

import { getTokenSync, setSessionToken } from './session'

export const isApiEnabled = Boolean(BASE)

export const getToken = () => getTokenSync()

export const setToken = (token) => setSessionToken(token)

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (auth && token) headers.Authorization = `Bearer ${token}`

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  const data = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    const detail = data?.detail
    let message = `Ошибка ${response.status}`
    if (typeof detail === 'string') message = detail
    else if (Array.isArray(detail)) {
      message = detail.map((item) => {
        const field = item.loc?.slice(-1)[0]
        return field ? `${field}: ${item.msg}` : item.msg
      }).join('; ')
    } else if (detail?.message) message = detail.message
    else if (detail) message = JSON.stringify(detail)

    const error = new Error(message)
    error.code = detail?.code || 'REQUEST_FAILED'
    error.status = response.status
    error.details = Array.isArray(detail) ? detail : null
    throw error
  }
  return data
}

export const api = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password }, auth: false }),
  register: (payload) => request('/auth/register', { method: 'POST', body: payload, auth: false }),
  me: () => request('/me'),
  updateMe: (patch) => request('/me', { method: 'PATCH', body: patch }),
  access: () => request('/me/access'),
  subscription: () => request('/me/subscription'),
  clients: () => request('/trainer/clients'),
  createClient: (payload) => request('/trainer/clients', { method: 'POST', body: payload }),
  grantSubscription: (clientId, months, note) =>
    request(`/trainer/clients/${clientId}/subscription`, { method: 'POST', body: { months, note } }),
  revokeSubscription: (clientId) => request(`/trainer/clients/${clientId}/subscription`, { method: 'DELETE' }),
  generateProgram: (preferences) => request('/content/programs/generate', { method: 'POST', body: preferences }),
  calculate: (payload) => request('/content/nutrition/calculate', { method: 'POST', body: payload }),
  catalog: () => request('/builder/exercises'),
  muscles: () => request('/builder/muscles'),
  programs: () => request('/programs'),
  program: (id) => request(`/programs/${id}`),
  saveProgram: (payload) =>
    request(payload.id ? `/programs/${payload.id}` : '/programs', {
      method: payload.id ? 'PUT' : 'POST',
      body: payload,
    }),
  deleteProgram: (id) => request(`/programs/${id}`, { method: 'DELETE' }),
  setEditAccess: (clientId, enabled) =>
    request(`/trainer/clients/${clientId}/edit-access`, { method: 'POST', body: { enabled } }),
  workoutLogs: () => request('/workout-logs'),
  saveWorkoutLog: (payload) => request('/workout-logs', { method: 'POST', body: payload }),
  preferences: () => request('/me/preferences'),
  myPermissions: () => request('/me/permissions'),
  savePreferences: (payload) => request('/me/preferences', { method: 'PUT', body: payload }),
  saveAvatar: (image) => request('/me/avatar', { method: 'PATCH', body: { image } }),
  history: () => request('/me/history'),
  weightLogs: () => request('/weight-logs'),
  saveWeightLog: (payload) => request('/weight-logs', { method: 'POST', body: payload }),
  availablePlans: () => request('/plans/available'),
  plan: (id) => request(`/plans/${id}`),
  saveMaxes: (id, maxes) => request(`/plans/${id}/maxes`, { method: 'PUT', body: maxes }),
  completeDay: (id, dayIndex) => request(`/plans/${id}/complete-day`, { method: 'POST', body: { day_index: dayIndex } }),
  importedPlans: () => request('/trainer/imported-plans'),
  importPlan: (payload) => request('/trainer/imported-plans', { method: 'POST', body: payload }),
  clientPermissions: (clientId) => request(`/trainer/clients/${clientId}/permissions`),
  setPermission: (clientId, section, enabled) =>
    request(`/trainer/clients/${clientId}/permissions/${section}`, { method: 'PUT', body: { section, enabled } }),
  assignPlan: (clientId, planId, enabled) =>
    request(`/trainer/clients/${clientId}/assign-plan`, { method: 'POST', body: { plan_id: planId, enabled } }),
  clientAssignments: (clientId) => request(`/trainer/clients/${clientId}/assignments`),
  deleteClient: (clientId) => request(`/trainer/clients/${clientId}`, { method: 'DELETE' }),
}
