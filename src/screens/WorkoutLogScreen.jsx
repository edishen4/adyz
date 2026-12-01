import { useCallback, useEffect, useState } from 'react'
import { Plus, TrendingUp } from 'lucide-react'
import { EXERCISES } from '../data/builderCatalog'
import { localDb } from '../services/localDatabase'
import { saveWorkoutLogOffline } from '../services/syncEngine'
import { recommendWeight } from '../lib/progression'
import { formatDate } from '../lib/format'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import SectionHeader from '../components/ui/SectionHeader'

const today = () => new Date().toISOString().slice(0, 10)

export default function WorkoutLogScreen() {
  const [logs, setLogs] = useState([])
  const [programs, setPrograms] = useState([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [form, setForm] = useState({
    program_id: '',
    exercise_id: EXERCISES[0]?.id || '',
    sets: 3,
    reps: '10',
    weight_kg: 60,
    rir: 2,
    date: today(),
    note: '',
  })

  const load = useCallback(async () => {
    setLogs(await localDb.getWorkoutLogs())
    setPrograms(await localDb.getPrograms())
  }, [])

  useEffect(() => { load() }, [load])

  const save = async () => {
    if (!form.exercise_id) { setError('Выберите упражнение'); return }
    const exercise = EXERCISES.find((item) => item.id === form.exercise_id)
    const log = {
      id: `log-${Date.now()}`,
      program_id: form.program_id || null,
      exercise_id: form.exercise_id,
      exercise_name: exercise?.name || form.exercise_id,
      sets: Number(form.sets),
      reps: form.reps,
      weight_kg: Number(form.weight_kg),
      rir: Number(form.rir),
      date: form.date,
      note: form.note,
    }
    await saveWorkoutLogOffline(log)
    setNotice('Подход записан')
    setError('')
    await load()
  }

  const grouped = logs.reduce((acc, log) => {
    const key = log.exercise_id
    if (!acc[key]) acc[key] = []
    acc[key].push(log)
    return acc
  }, {})

  return (
    <div className="stack log-screen">
      <div className="page-intro"><h2>Журнал тренировок</h2><p>Записывайте подходы и получайте рекомендации по весу.</p></div>
      {error && <div className="auth-error">{error}</div>}
      {notice && <div className="builder-notice">{notice}</div>}

      <Card className="log-form">
        <h3><Plus size={16} /> Новый подход</h3>
        <label className="field field--full">
          <span className="field__label">Упражнение</span>
          <select className="input input--select" value={form.exercise_id} onChange={(e) => setForm({ ...form, exercise_id: e.target.value })}>
            {EXERCISES.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
          </select>
        </label>
        <label className="field field--full">
          <span className="field__label">Программа</span>
          <select className="input input--select" value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })}>
            <option value="">Без программы</option>
            {programs.map((program) => <option key={program.id} value={program.id}>{program.title}</option>)}
          </select>
        </label>
        <div className="exercise-editor__grid">
          <label className="field"><span className="field__label">Подходы</span><input className="input" type="number" min="1" value={form.sets} onChange={(e) => setForm({ ...form, sets: e.target.value })} /></label>
          <label className="field"><span className="field__label">Повторения</span><input className="input" value={form.reps} onChange={(e) => setForm({ ...form, reps: e.target.value })} /></label>
          <label className="field"><span className="field__label">Вес, кг</span><input className="input" type="number" step="0.5" value={form.weight_kg} onChange={(e) => setForm({ ...form, weight_kg: e.target.value })} /></label>
          <label className="field"><span className="field__label">RIR</span><input className="input" type="number" min="0" max="10" value={form.rir} onChange={(e) => setForm({ ...form, rir: e.target.value })} /></label>
          <label className="field field--full"><span className="field__label">Дата</span><input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
        </div>
        <Button className="full-width" onClick={save}><Plus size={17} /> Сохранить подход</Button>
      </Card>

      <section>
        <SectionHeader title="Рекомендации" subtitle="На основе сохранённой истории" />
        <div className="recommendation-list">
          {Object.entries(grouped).map(([exerciseId, items]) => {
            const suggestion = recommendWeight(items, exerciseId, Number(items[0]?.weight_kg) || 0)
            return (
              <Card key={exerciseId} className="recommendation-card">
                <span className="recommendation-card__icon"><TrendingUp size={17} /></span>
                <div><b>{items[0]?.exercise_name || exerciseId}</b><small>{suggestion.message}</small></div>
                <strong>{suggestion.weight ? `${suggestion.weight} кг` : '—'}</strong>
              </Card>
            )
          })}
          {!Object.keys(grouped).length && <Card className="muted-card">Запишите первый подход, чтобы увидеть рекомендации.</Card>}
        </div>
      </section>

      <section>
        <SectionHeader title="История" subtitle={`${logs.length} записей`} />
        <div className="log-list">
          {logs.map((log) => (
            <Card key={log.id} className="log-row">
              <div><b>{log.exercise_name}</b><small>{formatDate(log.date ? `${log.date}T12:00:00` : new Date().toISOString())}</small></div>
              <span>{log.sets} × {log.reps}</span>
              <strong>{log.weight_kg} кг</strong>
              <small>RIR {log.rir}</small>
            </Card>
          ))}
          {!logs.length && <Card className="muted-card">История пуста.</Card>}
        </div>
      </section>
    </div>
  )
}
