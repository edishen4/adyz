import { Capacitor } from '@capacitor/core'
import { Network } from '@capacitor/network'
import { api, getToken, isApiEnabled } from './apiClient'
import { localDb } from './localDatabase'
import { mapProgramFromApi, mapProgramToApi } from '../lib/programMapper'

let online = typeof navigator === 'undefined' ? true : navigator.onLine
let syncing = false
let lastSync = null
let pending = 0
const listeners = new Set()

function emit() {
  const status = { online, syncing, pending, lastSync }
  listeners.forEach((listener) => listener(status))
}

async function refreshPending() {
  try {
    const queue = await localDb.getQueue()
    pending = queue.length
  } catch {
    pending = 0
  }
  emit()
}

export function getSyncStatus() {
  return { online, syncing, pending, lastSync }
}

export function subscribeSync(listener) {
  listeners.add(listener)
  listener(getSyncStatus())
  refreshPending()
  return () => listeners.delete(listener)
}

async function resolveConflict(item) {
  const serverId = await localDb.getMeta(`server:${item.entity_id}`)
  if (!serverId) return
  try {
    const remote = await api.program(Number(serverId))
    await localDb.saveProgram(mapProgramFromApi(remote))
    await localDb.dequeue(item.id)
  } catch {
    // оставляем в очереди для следующей попытки
  }
}

export async function syncNow() {
  if (!isApiEnabled || !getToken() || !online || syncing) return
  syncing = true
  emit()
  try {
    const queue = await localDb.getQueue()
    for (const item of queue) {
      const payload = JSON.parse(item.payload)
      try {
        if (item.entity === 'program') {
          const serverId = await localDb.getMeta(`server:${item.entity_id}`)
          const saved = await api.saveProgram(mapProgramToApi(payload, serverId))
          await localDb.setMeta(`server:${item.entity_id}`, String(saved.id))
          await localDb.saveProgram({ ...payload, server_id: saved.id })
        } else if (item.entity === 'workout_log') {
          await api.saveWorkoutLog(payload)
        } else if (item.entity === 'weight_log') {
          await api.saveWeightLog(payload)
        }
        await localDb.dequeue(item.id)
      } catch (err) {
        await localDb.bumpAttempt(item.id)
        if (err.status === 409) await resolveConflict(item)
      }
    }

    if (getToken()) {
      // Программы доступны только при праве «конструктор» — ошибку не считаем сбоем синхронизации.
      const remote = await api.programs().catch(() => [])
      for (const program of remote) {
        await localDb.saveProgram(mapProgramFromApi(program))
      }
      const logs = await api.workoutLogs().catch(() => [])
      for (const log of logs || []) {
        await localDb.saveWorkoutLog({ ...log, id: String(log.id) })
      }
      const weights = await api.weightLogs().catch(() => [])
      for (const entry of weights || []) {
        await localDb.saveWeightLog(entry)
      }
    }
    lastSync = Date.now()
  } finally {
    syncing = false
    await refreshPending()
  }
}

export async function saveProgramOffline(program) {
  const record = await localDb.saveProgram(program)
  await localDb.enqueue('program', record.id, 'upsert', record)
  await refreshPending()
  syncNow()
  return record
}

export async function deleteProgramOffline(id) {
  await localDb.deleteProgram(id)
  await localDb.enqueue('program', id, 'delete', { id })
  await refreshPending()
  syncNow()
}

export async function saveWorkoutLogOffline(log) {
  const record = await localDb.saveWorkoutLog(log)
  await localDb.enqueue('workout_log', record.id, 'upsert', record)
  await refreshPending()
  syncNow()
  return record
}

export async function saveWeightLogOffline(log) {
  const record = await localDb.saveWeightLog(log)
  await localDb.enqueue('weight_log', record.id, 'upsert', record)
  await refreshPending()
  syncNow()
  return record
}

export async function downloadUserData() {
  if (!isApiEnabled || !getToken()) return
  const [programs, logs, weights] = await Promise.all([
    api.programs().catch(() => []),
    api.workoutLogs().catch(() => []),
    api.weightLogs().catch(() => []),
  ])
  for (const program of programs) await localDb.saveProgram(mapProgramFromApi(program))
  for (const log of logs || []) await localDb.saveWorkoutLog({ ...log, id: String(log.id) })
  for (const entry of weights || []) await localDb.saveWeightLog(entry)
  await refreshPending()
}

export async function clearLocalUserData() {
  await localDb.clearAll()
  pending = 0
  lastSync = null
  emit()
}

export async function initSync() {
  if (Capacitor.isNativePlatform()) {
    const status = await Network.getStatus()
    online = status.connected
    Network.addListener('networkStatusChange', (state) => {
      online = state.connected
      emit()
      if (online) syncNow()
    })
  } else {
    window.addEventListener('online', () => { online = true; emit(); syncNow() })
    window.addEventListener('offline', () => { online = false; emit() })
  }
  await refreshPending()
  await syncNow()
}
