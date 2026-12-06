import { useCallback, useEffect, useState } from 'react'
import * as XLSX from 'xlsx'
import { Check, FileUp, Hash, Percent, Play, Repeat2, ShieldCheck, Sparkles, Trophy, Upload } from 'lucide-react'
import { api } from '../services/apiClient'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import SectionHeader from '../components/ui/SectionHeader'

const maxKey = (name = '') => {
  const lower = name.toLowerCase()
  if (lower.includes('bench')) return 'bench'
  if (lower.includes('squat')) return 'squat'
  if (lower.includes('deadlift')) return 'deadlift'
  return null
}

const cell = (row, index) => {
  const value = row?.[index]
  return value == null ? '' : String(value).trim()
}

const toNumber = (value) => {
  const number = Number(String(value).replace(',', '.'))
  return Number.isFinite(number) ? number : null
}

const num = (value) => {
  const number = Number(String(value).replace(',', '.'))
  if (!Number.isFinite(number)) return String(value)
  return Number.isInteger(number) ? String(number) : String(Math.round(number * 100) / 100).replace('.', ',')
}

const plural = (count, one, few, many) => {
  const value = Number(count)
  const mod10 = value % 10
  const mod100 = value % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

const setsLabel = (value) => {
  const count = num(value)
  return `${count} ${plural(count, 'подход', 'подхода', 'подходов')}`
}

const repsLabel = (value) => {
  const text = String(value || '')
  if (/^\d+([.,]0)?$/.test(text)) {
    const count = num(text)
    return `${count} ${plural(count, 'повторение', 'повторения', 'повторений')}`
  }
  return text
}

// Парсер таблиц в стиле Sheiko: колонки A=порядок/день, B=упражнение, C=%, D=повторения, E=подходы.
function parseSheetRows(rows, title) {
  const plan = { title, days: [] }
  let week = null
  let day = null
  let exercise = null
  rows.forEach((row, index) => {
    const a = cell(row, 0)
    const b = cell(row, 1)
    if (a.toLowerCase().startsWith('week')) { week = a; return }
    if (a.toLowerCase().includes('day (')) {
      day = { week, name: a, exercises: [] }
      plan.days.push(day)
      exercise = null
      return
    }
    const percent = cell(row, 2)
    const reps = cell(row, 3)
    const sets = cell(row, 4)
    if (!percent && !reps && !sets) return
    if (a && b && toNumber(a) != null) {
      exercise = { name: b, max_key: maxKey(b), sets: [] }
      if (day) day.exercises.push(exercise)
    }
    if (index < 2 || percent === '%' || !exercise) return
    exercise.sets.push({ percent: toNumber(percent), reps, sets })
  })
  plan.days = plan.days.filter((item) => item.exercises.length)
  return plan
}

export default function PlansScreen() {
  const { user } = useAuth()
  const isTrainer = user?.role === 'trainer'
  const [plans, setPlans] = useState([])
  const [clients, setClients] = useState([])
  const [permissions, setPermissions] = useState({})
  const [selected, setSelected] = useState(null)
  const [maxes, setMaxes] = useState({ squat: 100, bench: 70, deadlift: 120 })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setError('')
    try {
      const list = await api.availablePlans()
      setPlans(list)
      if (!isTrainer && list.length) {
        const plan = await api.plan(list[0].id)
        setSelected(plan)
        if (plan.maxes) setMaxes(plan.maxes)
      }
      if (isTrainer) {
        const list = await api.clients()
        setClients(list)
        const map = {}
        await Promise.all(list.map(async ({ user: client }) => {
          try { map[client.id] = await api.clientPermissions(client.id) } catch { map[client.id] = {} }
        }))
        setPermissions(map)
      }
    } catch (err) {
      setError(err.message)
      setPlans([])
    }
  }, [isTrainer])

  useEffect(() => { load() }, [load])

  const openPlan = async (id) => {
    try {
      const plan = await api.plan(id)
      setSelected(plan)
      if (plan.maxes) setMaxes(plan.maxes)
      setError('')
    } catch (err) { setError(err.message) }
  }

  const saveMaxes = async () => {
    if (!selected) return
    const values = {
      squat: Number(maxes.squat), bench: Number(maxes.bench), deadlift: Number(maxes.deadlift),
    }
    const missing = Object.entries(values).filter(([, value]) => !Number.isFinite(value) || value < 20 || value > 400)
    if (missing.length) {
      setError('Укажите разовые максимумы для приседа, жима и тяги — от 20 до 400 кг.')
      return
    }
    try {
      await api.saveMaxes(selected.id, values)
      setError('')
      setNotice('Разовые максимумы сохранены')
      await openPlan(selected.id)
    } catch (err) { setError(err.message) }
  }

  const complete = async (dayIndex) => {
    try {
      const current = selected.days?.[dayIndex]
      const next = selected.days?.[dayIndex + 1]
      await api.completeDay(selected.id, dayIndex)
      await openPlan(selected.id)
      window.scrollTo({ top: 0, behavior: 'smooth' })

      if (!next) {
        setNotice('План завершён. Отличная работа!')
      } else if (current?.period !== next?.period) {
        setNotice(`Период ${current?.period} завершён. Начинается период ${next.period}`)
      } else if (next?.type === 'test') {
        setNotice('Внимание: следующая тренировка — ПРОХОДКА')
      } else if (next?.type === 'deload') {
        setNotice('Следующие дни — разгрузка. Восстанавливайтесь.')
      } else {
        setNotice(`Тренировка выполнена. Следующая: ${next.name}`)
      }
    } catch (err) { setError(err.message) }
  }

  const importFile = async (file) => {
    setBusy(true)
    setError('')
    try {
      const extension = file.name.split('.').pop().toLowerCase()
      let imported
      if (extension === 'json') {
        imported = JSON.parse(await file.text())
      } else {
        const buffer = await file.arrayBuffer()
        const workbook = XLSX.read(buffer, { type: 'array' })
        imported = {
          name: file.name.replace(/\.[^.]+$/, ''),
          programs: workbook.SheetNames
            .filter((name) => !['Max', 'Volume Calcs'].includes(name))
            .map((name) => parseSheetRows(XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1 }), name)),
        }
      }
      const programs = imported.programs || (imported.days ? [imported] : [])
      for (const program of programs) {
        await api.importPlan({
          id: `import-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: program.title || imported.name || 'Импортированная программа',
          source: imported.name || 'Импорт',
          payload: program,
        })
      }
      setNotice(`Импортировано программ: ${programs.length}`)
      await load()
    } catch (err) {
      setError(`Не удалось импортировать: ${err.message}`)
    } finally { setBusy(false) }
  }

  const loadTemplate = async () => {
    setBusy(true)
    try {
      const response = await fetch('/imports/sheiko.json')
      const data = await response.json()
      for (const program of data.programs || []) {
        await api.importPlan({
          id: `sheiko-${Date.now()}-${program.id}`,
          title: program.title,
          source: data.name,
          payload: program,
        })
      }
      setNotice('Программы Sheiko загружены')
      await load()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const togglePermission = async (clientId, enabled) => {
    await api.setPermission(clientId, 'plans', enabled)
    setNotice('Доступ обновлён')
    await load()
  }

  const toggleAssignment = async (clientId, planId, enabled) => {
    await api.assignPlan(clientId, planId, enabled)
    setNotice('Назначение обновлено')
    await load()
  }

  if (!selected && !isTrainer && plans.length === 0 && !error) {
    return <Card className="muted-card">У вас пока нет назначенных программ. Тренер должен открыть вам доступ в разделе «Планы».</Card>
  }

  const currentDay = selected?.days?.[selected.current_index || 0]

  return (
    <div className="stack plans-screen">
      <div className="page-intro"><h2>Планы тренировок</h2><p>Импортированные программы с расчётом весов от разового максимума.</p></div>
      {error && <div className="auth-error">{error}</div>}
      {notice && <div className="builder-notice">{notice}</div>}

      {!selected && isTrainer && (
        <>
          <Card className="plan-import">
            <h3><FileUp size={17} /> Импорт программы</h3>
            <p>Поддерживаются JSON, Excel (.xlsx) и CSV. Для .numbers сначала экспортируйте CSV.</p>
            <label className="import-file">
              <Upload size={16} /> Выбрать файл
              <input type="file" accept=".json,.xlsx,.xls,.csv" onChange={(event) => event.target.files?.[0] && importFile(event.target.files[0])} />
            </label>
            <Button variant="secondary" onClick={loadTemplate} disabled={busy}>Загрузить программу Sheiko из файла</Button>
          </Card>

          <section>
            <SectionHeader title="Доступ подопечных" subtitle="Разрешите раздел и назначьте программы" />
            {clients.map(({ user: client }) => (
              <Card key={client.id} className="access-card">
                <div className="access-card__head">
                  <div><b>{client.full_name}</b><small>{client.email}</small></div>
                  <Button size="sm" variant={permissions[client.id]?.plans ? 'primary' : 'secondary'} onClick={() => togglePermission(client.id, !permissions[client.id]?.plans)}>
                    <ShieldCheck size={14} /> {permissions[client.id]?.plans ? 'Доступ есть' : 'Дать доступ'}
                  </Button>
                </div>
                <div className="access-card__plans">
                  {plans.map((plan) => (
                    <div key={plan.id} className="access-card__row">
                      <span>{plan.title}</span>
                      <Button size="sm" variant="secondary" onClick={() => toggleAssignment(client.id, plan.id, true)}>Назначить</Button>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </section>
        </>
      )}

      {!selected && (
        <section>
          <SectionHeader title="Программы" />
          {plans.map((plan) => (
            <Card key={plan.id} className="plan-card" onClick={() => openPlan(plan.id)}>
              <div><b>{plan.title}</b><small>{plan.source}</small></div>
              <Play size={17} />
            </Card>
          ))}
          {!plans.length && <Card className="muted-card">Программ пока нет.</Card>}
        </section>
      )}

      {selected && (
        <>
          {isTrainer && <button type="button" className="back-link" onClick={() => setSelected(null)}>← К списку программ</button>}
          {selected.source !== 'Базовый план' && (
            <Card className="maxes-card">
              <h3>Разовые максимумы (1ПМ)</h3>
              <p className="maxes-card__hint">Вес за 1 повторение в каждом движении — от 20 до 400 кг. От этих цифр считаются рабочие веса в программе.</p>
              <div className="exercise-editor__grid">
                {['squat', 'bench', 'deadlift'].map((key) => (
                  <label key={key} className="field">
                    <span className="field__label">{key === 'squat' ? 'Присед' : key === 'bench' ? 'Жим лёжа' : 'Становая тяга'}</span>
                    <input className="input" type="number" min="20" max="400" placeholder="например 100" value={maxes[key] ?? ''} onChange={(e) => setMaxes({ ...maxes, [key]: e.target.value })} />
                  </label>
                ))}
              </div>
              <Button className="full-width" onClick={saveMaxes}><Check size={17} /> Сохранить максимумы</Button>
            </Card>
          )}

          <Card className={`current-day-card ${currentDay?.type === 'test' ? 'current-day-card--test' : ''} ${currentDay?.type === 'deload' ? 'current-day-card--deload' : ''}`}>
            {currentDay?.type === 'test' ? (
              <>
                <span className="test-ribbon"><Trophy size={14} /> ПРОХОДКА</span>
                <h2>ПРОХОДКА</h2>
                <p>Рекордный день · покажите, на что вы способны</p>
              </>
            ) : currentDay?.type === 'deload' ? (
              <>
                <span className="test-ribbon test-ribbon--calm"><Sparkles size={14} /> РАЗГРУЗКА</span>
                <h2>РАЗГРУЗКА</h2>
                <p>Восстановление после проходки · тренируйтесь легко</p>
              </>
            ) : (
              <>
                <span className="about-label">СЛЕДУЮЩАЯ ТРЕНИРОВКА</span>
                <h2>{currentDay?.name || 'Программа завершена'}</h2>
                <p>Период {currentDay?.period} · День {(selected.current_index || 0) + 1} из {selected.days?.length || 0}</p>
              </>
            )}
            <div className="plan-progress"><span style={{ width: `${(((selected.current_index || 0) + 1) / (selected.days?.length || 1)) * 100}%` }} /></div>
          </Card>

          {(currentDay?.exercises || []).map((exercise, index) => (
            <Card key={index} className="plan-exercise">
              <h3>{exercise.name}</h3>
              <div className="plan-sets">
                {exercise.sets.map((set, setIndex) => (
                  <div key={setIndex} className={`plan-set ${set.percent >= 0.95 ? 'plan-set--test' : ''}`.trim()}>
                    <span className="plan-set__percent">
                      {set.percent >= 0.95 ? <Sparkles size={13} /> : <Percent size={13} />} {set.percent ? `${Math.round(set.percent * 100)}%` : '—'}
                    </span>
                    <div className="plan-set__body">
                      <b>{set.weight != null ? `${num(set.weight)} кг` : '—'}</b>
                      <small>
                        <span><Hash size={12} /> {setsLabel(set.sets)}</span>
                        <span><Repeat2 size={12} /> {repsLabel(set.reps)}</span>
                      </small>
                    </div>
                    <span className="plan-set__index">{setIndex + 1}</span>
                  </div>
                ))}
              </div>
            </Card>
          ))}

          {currentDay && <Button className="full-width" onClick={() => complete(selected.current_index || 0)}><Check size={18} /> Тренировка выполнена</Button>}
        </>
      )}
    </div>
  )
}
