import { Capacitor } from '@capacitor/core'
import { CapacitorSQLite } from '@capacitor-community/sqlite'

const DB = 'adyz_offline'
const WEB_KEY = 'adyz-offline-db-v1'
const isNative = Capacitor.isNativePlatform()

let ready = null

const webStore = {
  programs: {},
  workout_logs: {},
  weight_logs: {},
  sync_queue: {},
  meta: {},
}

function loadWeb() {
  try {
    const raw = localStorage.getItem(WEB_KEY)
    if (raw) Object.assign(webStore, JSON.parse(raw))
  } catch {
    // ignore
  }
}

function saveWeb() {
  try { localStorage.setItem(WEB_KEY, JSON.stringify(webStore)) } catch { /* ignore */ }
}

const rowsFromResult = (result) => {
  const values = result?.values || []
  if (values.length && Array.isArray(values[0])) {
    const columns = values[0]
    return values.slice(1).map((row) => Object.fromEntries(columns.map((column, index) => [column, row[index]])))
  }
  return values
}

async function run(statement, values = []) {
  await ensure()
  if (isNative) return CapacitorSQLite.run({ database: DB, statement, values })
  // Web fallback: очень простой execute для тестов и браузера
  const table = statement.match(/(?:INTO|FROM|UPDATE)\s+(\w+)/i)?.[1]
  return { changes: table ? Object.keys(webStore[table] || {}).length : 0 }
}

async function query(statement, values = []) {
  await ensure()
  if (isNative) return rowsFromResult(await CapacitorSQLite.query({ database: DB, statement, values }))
  const table = statement.match(/FROM\s+(\w+)/i)?.[1]
  const all = Object.values(webStore[table] || {})
  return values.length ? all.filter((row) => String(row.id) === String(values[0])) : all
}

async function ensure() {
  if (ready) return ready
  ready = (async () => {
    if (isNative) {
      await CapacitorSQLite.createConnection({ database: DB, version: 1, encrypted: false })
      await CapacitorSQLite.open({ database: DB })
      await CapacitorSQLite.execute({
        database: DB,
        statements: `
          CREATE TABLE IF NOT EXISTS programs (
            id TEXT PRIMARY KEY, title TEXT NOT NULL, client_id TEXT,
            payload TEXT NOT NULL, updated_at INTEGER NOT NULL,
            deleted INTEGER DEFAULT 0
          );
          CREATE TABLE IF NOT EXISTS workout_logs (
            id TEXT PRIMARY KEY, program_id TEXT, exercise_id TEXT,
            payload TEXT NOT NULL, updated_at INTEGER NOT NULL,
            deleted INTEGER DEFAULT 0
          );
          CREATE TABLE IF NOT EXISTS weight_logs (
            id TEXT PRIMARY KEY, date TEXT NOT NULL, weight_kg REAL NOT NULL,
            note TEXT, created_at INTEGER NOT NULL
          );
          CREATE TABLE IF NOT EXISTS sync_queue (
            id TEXT PRIMARY KEY, entity TEXT NOT NULL, entity_id TEXT NOT NULL,
            operation TEXT NOT NULL, payload TEXT NOT NULL,
            created_at INTEGER NOT NULL, attempts INTEGER DEFAULT 0
          );
          CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
        `,
      })
    } else {
      loadWeb()
    }
  })()
  return ready
}

export const localDb = {
  isNative,

  async getPrograms() {
    const rows = await query('SELECT * FROM programs WHERE deleted = 0 ORDER BY updated_at DESC')
    return rows.map((row) => ({ ...JSON.parse(row.payload), id: row.id, updated_at: row.updated_at }))
  },

  async saveProgram(program) {
    const id = String(program.id || `local-${Date.now()}`)
    const record = { ...program, id }
    const now = Date.now()
    if (isNative) {
      await run(
        `INSERT INTO programs (id, title, client_id, payload, updated_at, deleted)
         VALUES (?, ?, ?, ?, ?, 0)
         ON CONFLICT(id) DO UPDATE SET title=excluded.title, client_id=excluded.client_id,
         payload=excluded.payload, updated_at=excluded.updated_at, deleted=0`,
        [id, record.title || '', String(record.client_id || ''), JSON.stringify(record), now],
      )
    } else {
      webStore.programs[id] = { id, title: record.title, client_id: record.client_id, payload: JSON.stringify(record), updated_at: now, deleted: 0 }
      saveWeb()
    }
    return record
  },

  async deleteProgram(id) {
    if (isNative) await run('UPDATE programs SET deleted = 1, updated_at = ? WHERE id = ?', [Date.now(), String(id)])
    else if (webStore.programs[id]) { webStore.programs[id].deleted = 1; saveWeb() }
  },

  async getWorkoutLogs() {
    const rows = await query('SELECT * FROM workout_logs WHERE deleted = 0 ORDER BY updated_at DESC')
    return rows.map((row) => ({ ...JSON.parse(row.payload), id: row.id, updated_at: row.updated_at }))
  },

  async saveWorkoutLog(log) {
    const id = String(log.id || `log-${Date.now()}`)
    const record = { ...log, id }
    const now = Date.now()
    if (isNative) {
      await run(
        `INSERT INTO workout_logs (id, program_id, exercise_id, payload, updated_at, deleted)
         VALUES (?, ?, ?, ?, ?, 0)
         ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at, deleted=0`,
        [id, String(record.program_id || ''), String(record.exercise_id || ''), JSON.stringify(record), now],
      )
    } else {
      webStore.workout_logs[id] = { id, payload: JSON.stringify(record), updated_at: now, deleted: 0 }
      saveWeb()
    }
    return record
  },

  async getWeightLogs() {
    const rows = await query('SELECT * FROM weight_logs ORDER BY date DESC')
    return rows.map((row) => ({
      id: row.id,
      date: row.date,
      weight_kg: row.weight_kg,
      note: row.note,
    }))
  },

  async saveWeightLog(log) {
    const id = String(log.id || `weight-${Date.now()}`)
    const record = { ...log, id }
    const now = Date.now()
    if (isNative) {
      await run(
        `INSERT INTO weight_logs (id, date, weight_kg, note, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET date=excluded.date, weight_kg=excluded.weight_kg, note=excluded.note`,
        [id, record.date, Number(record.weight_kg), record.note || null, now],
      )
    } else {
      webStore.weight_logs[id] = { id, date: record.date, weight_kg: Number(record.weight_kg), note: record.note, created_at: now }
      saveWeb()
    }
    return record
  },

  async getQueue() {
    const rows = await query('SELECT * FROM sync_queue ORDER BY created_at ASC')
    return rows
  },

  async enqueue(entity, entityId, operation, payload) {
    // Детерминированный ID защищает от дублирования одной и той же операции.
    const id = `${entity}:${entityId}:${operation}`
    const now = Date.now()
    if (isNative) {
      await run(
        `INSERT INTO sync_queue (id, entity, entity_id, operation, payload, created_at, attempts)
         VALUES (?, ?, ?, ?, ?, ?, 0)
         ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, created_at=excluded.created_at`,
        [id, entity, String(entityId), operation, JSON.stringify(payload), now],
      )
    } else {
      webStore.sync_queue[id] = { id, entity, entity_id: String(entityId), operation, payload: JSON.stringify(payload), created_at: now, attempts: 0 }
      saveWeb()
    }
    return id
  },

  async dequeue(id) {
    if (isNative) await run('DELETE FROM sync_queue WHERE id = ?', [String(id)])
    else { delete webStore.sync_queue[id]; saveWeb() }
  },

  async bumpAttempt(id) {
    if (isNative) await run('UPDATE sync_queue SET attempts = attempts + 1 WHERE id = ?', [String(id)])
    else if (webStore.sync_queue[id]) { webStore.sync_queue[id].attempts += 1; saveWeb() }
  },

  async setMeta(key, value) {
    if (isNative) {
      await run(`INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`, [key, value])
    } else { webStore.meta[key] = value; saveWeb() }
  },

  async getMeta(key) {
    await ensure()
    if (!isNative) return webStore.meta[key] ?? null
    const rows = rowsFromResult(await CapacitorSQLite.query({ database: DB, statement: 'SELECT value FROM meta WHERE key = ?', values: [key] }))
    return rows[0]?.value ?? null
  },

  async clearAll() {
    if (isNative) {
      await run('DELETE FROM programs')
      await run('DELETE FROM workout_logs')
      await run('DELETE FROM weight_logs')
      await run('DELETE FROM sync_queue')
      await run('DELETE FROM meta')
    } else {
      Object.keys(webStore).forEach((key) => { webStore[key] = {} })
      saveWeb()
    }
  },
}
