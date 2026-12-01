import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react'
import { api, getToken } from '../services/apiClient'
import { localDb } from '../services/localDatabase'
import { deleteProgramOffline, saveProgramOffline, syncNow } from '../services/syncEngine'
import { useAuth } from '../context/AuthContext'
import { analyzeProgram, computeVolume, validateVolume } from '../lib/volume'
import { EXERCISES } from '../data/builderCatalog'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import BuilderSettings from '../components/builder/BuilderSettings'
import DayEditor from '../components/builder/DayEditor'
import ProgramAnalysis from '../components/builder/ProgramAnalysis'
import VolumeOverview from '../components/builder/VolumeOverview'

const makeDay = (index) => ({ name: `День ${index + 1}`, muscles: [], exercises: [] })

const emptyForm = (clientId = null) => ({
  title: 'Новая программа',
  client_id: clientId,
  goal: 'mass',
  level: 'intermediate',
  days_per_week: 3,
  split_type: 'custom',
  days: [makeDay(0), makeDay(1), makeDay(2)],
})

const mapProgram = (program) => ({
  id: program.id,
  title: program.title,
  client_id: program.client_id,
  goal: program.goal,
  level: program.level,
  days_per_week: program.days_per_week,
  split_type: program.split_type,
  can_edit: program.can_edit,
  days: (program.days || []).map((day) => ({
    name: day.name,
    muscles: day.muscles || [],
    exercises: (day.exercises || []).map((exercise) => ({
      catalog_id: exercise.catalog_id,
      name: exercise.name,
      primary_muscle: exercise.primary_muscle,
      secondary: exercise.secondary || {},
      sets: exercise.sets,
      reps: exercise.reps,
      weight_kg: exercise.weight_kg,
      rir: exercise.rir,
      rest_seconds: exercise.rest_seconds,
      order_index: exercise.order_index,
    })),
  })),
})

export default function WorkoutBuilderScreen() {
  const { user } = useAuth()
  const isTrainer = user?.role === 'trainer'
  const [catalog, setCatalog] = useState([])
  const [programs, setPrograms] = useState([])
  const [clients, setClients] = useState([])
  const [form, setForm] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const loadPrograms = useCallback(async () => {
    const local = await localDb.getPrograms()
    setPrograms(local)
    if (navigator.onLine && getToken()) {
      await syncNow()
      setPrograms(await localDb.getPrograms())
    }
  }, [])

  useEffect(() => {
    // Каталог упражнений доступен локально — конструктор работает без интернета.
    setCatalog(EXERCISES)
    if (navigator.onLine && getToken()) {
      api.catalog().then((remote) => remote?.length && setCatalog(remote)).catch(() => {})
      if (isTrainer) api.clients().then(setClients).catch(() => {})
    }
    loadPrograms()
  }, [isTrainer, loadPrograms])

  const volume = useMemo(() => computeVolume(form?.days || []), [form])
  const issues = useMemo(() => analyzeProgram(form?.days || []), [form])
  const canEdit = isTrainer || form?.can_edit !== false

  const startNew = () => {
    setForm(emptyForm(isTrainer ? clients[0]?.user?.id ?? null : user?.id))
    setError('')
    setNotice('')
  }

  const openProgram = async (id) => {
    const all = await localDb.getPrograms()
    const program = all.find((item) => String(item.id) === String(id))
    if (!program) { setError('Программа не найдена в локальной базе'); return }
    setForm(program)
    setError('')
    setNotice('')
  }

  const addExercise = (dayIndex, exercise) => {
    const check = validateVolume(form.days, { dayIndex, exercise })
    if (!check.ok) { setError(check.blockers[0].message); return }
    const days = form.days.map((day, index) =>
      index === dayIndex ? { ...day, exercises: [...day.exercises, exercise] } : day,
    )
    setForm({ ...form, days })
    setError('')
  }

  const updateExercise = (dayIndex, order, updated) => {
    const days = form.days.map((day, index) =>
      index === dayIndex
        ? { ...day, exercises: day.exercises.map((exercise, i) => (i === order ? updated : exercise)) }
        : day,
    )
    const check = validateVolume(days)
    if (!check.ok) { setError(check.blockers[0].message); return }
    setForm({ ...form, days })
    setError('')
  }

  const save = async () => {
    if (isTrainer && !form.client_id) { setError('Выберите подопечного'); return }
    const check = validateVolume(form.days)
    if (!check.ok) { setError(check.blockers[0].message); return }
    setSaving(true)
    setError('')
    try {
      const payload = { ...form }
      delete payload.can_edit
      const saved = await saveProgramOffline(payload)
      setForm(saved)
      await loadPrograms()
      setNotice(navigator.onLine ? 'Сохранено · отправка на сервер' : 'Сохранено локально · отправим при подключении')
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id) => {
    try {
      await deleteProgramOffline(id)
      if (String(form?.id) === String(id)) setForm(null)
      await loadPrograms()
    } catch (err) { setError(err.message) }
  }

  if (!form) {
    return (
      <div className="stack builder-home">
        <div className="page-intro"><h2>Конструктор программ</h2><p>Создавайте планы с контролем недельного объёма.</p></div>
        <Button className="full-width" onClick={startNew}><Plus size={17} /> Новая программа</Button>
        {error && <div className="auth-error">{error}</div>}
        {programs.length ? (
          <div className="builder-program-list">
            {programs.map((program) => (
              <Card key={program.id} className="builder-program-card">
                <div>
                  <h3>{program.title}</h3>
                  <p>{program.goal} · {program.days_per_week} дн/нед · {program.days?.length ?? 0} дней</p>
                </div>
                <div className="builder-program-card__actions">
                  <Button size="sm" onClick={() => openProgram(program.id)}>Открыть</Button>
                  {program.can_edit && <Button size="sm" variant="danger" onClick={() => remove(program.id)}><Trash2 size={14} /></Button>}
                </div>
              </Card>
            ))}
          </div>
        ) : <Card className="muted-card">Сохранённых программ пока нет.</Card>}
      </div>
    )
  }

  return (
    <div className="stack builder-screen">
      <button type="button" className="back-link" onClick={() => setForm(null)}><ArrowLeft size={16} /> К списку программ</button>
      {!canEdit && <div className="builder-readonly">Тренер не разрешил редактировать эту программу. Доступ только для просмотра.</div>}
      {error && <div className="auth-error">{error}</div>}
      {notice && <div className="builder-notice">{notice}</div>}

      <BuilderSettings form={form} onChange={(next) => setForm(next)} clients={clients} isTrainer={isTrainer} />

      <section>
        <div className="section-header">
          <h2 className="section-title">Тренировочные дни</h2>
          {form.days.length < 7 && canEdit && (
            <Button size="sm" variant="secondary" onClick={() => setForm({ ...form, days: [...form.days, makeDay(form.days.length)] })}>
              <Plus size={15} /> Добавить день
            </Button>
          )}
        </div>
        <div className="builder-days">
          {form.days.map((day, index) => (
            <DayEditor
              key={index}
              day={day}
              index={index}
              catalog={catalog}
              disabled={!canEdit}
              onChange={(updated) => {
                const days = [...form.days]
                days[index] = updated
                setForm({ ...form, days })
              }}
              onAdd={addExercise}
              onRemoveDay={(i) => setForm({ ...form, days: form.days.filter((_, idx) => idx !== i) })}
              onRemoveExercise={(i, order) => setForm({
                ...form,
                days: form.days.map((dayItem, idx) => idx === i
                  ? { ...dayItem, exercises: dayItem.exercises.filter((_, exIdx) => exIdx !== order) }
                  : dayItem),
              })}
            />
          ))}
        </div>
      </section>

      <VolumeOverview volume={volume} issues={issues} />
      <ProgramAnalysis issues={issues} />

      {canEdit && <Button className="full-width" onClick={save} disabled={saving}><Save size={17} /> {saving ? 'Сохранение...' : 'Сохранить программу'}</Button>}
    </div>
  )
}
