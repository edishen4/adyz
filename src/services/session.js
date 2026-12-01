import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'

const KEY = 'adyz-access-token'
const native = Capacitor.isNativePlatform()
let token = null

export async function initSession() {
  if (native) {
    const { value } = await Preferences.get({ key: KEY })
    token = value || null
  } else {
    token = localStorage.getItem(KEY)
  }
  return token
}

export function getTokenSync() {
  return token
}

export async function setSessionToken(value) {
  token = value || null
  if (native) {
    if (token) await Preferences.set({ key: KEY, value: token })
    else await Preferences.remove({ key: KEY })
  } else if (token) localStorage.setItem(KEY, token)
  else localStorage.removeItem(KEY)
}

export async function clearSession() {
  await setSessionToken(null)
}
