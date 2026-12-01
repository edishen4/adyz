import { Plus, Trash2 } from 'lucide-react'
import { MUSCLES, MUSCLE_NAMES } from '../../data/builderCatalog'
import Card from '../ui/Card'
import Chip from '../ui/Chip'

export default function ExerciseEditor({ exercise, order, catalog, onChange, onRemove, disabled }) {
  const set = (patch) => onChange({ ...exercise, ...patch })

  const chooseCatalog = (id) => {
    if (!id) {
      set({ catalog_id: '', name: '', primary_muscle: 'chest', secondary: {}, sets: 3, reps: '10', rest_seconds: 90, weight_kg: null, rir: 2 })
      return
    }
    const item = catalog.find((entry) => entry.id === id)
    if (!item) return
    set({
      catalog_id: item.id,
      name: item.name,
      primary_muscle: item.primary_muscle,
      secondary: { ...item.secondary },
      sets: item.default_sets,
      reps: item.default_reps,
      rest_seconds: item.default_rest,
      weight_kg: null,
      rir: 2,
    })
  }

  const addSecondary = (muscle) => {
    if (exercise.secondary[muscle] !== undefined) return
    set({ secondary: { ...exercise.secondary, [muscle]: 0.5 } })
  }

  const removeSecondary = (muscle) => {
    const next = { ...exercise.secondary }
    delete next[muscle]
    set({ secondary: next })
  }

  return (
    <Card className="exercise-editor">
      <div className="exercise-editor__head">
        <span className="exercise-editor__order">{order + 1}</span>
        <select className="input input--select" value={exercise.catalog_id || ''} onChange={(e) => chooseCatalog(e.target.value)} disabled={disabled}>
          <option value="">Своё упражнение</option>
          {catalog.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button type="button" className="icon-btn icon-btn--plain" onClick={onRemove} disabled={disabled} aria-label="Удалить упражнение"><Trash2 size={16} /></button>
      </div>

      <label className="field field--full">
        <span className="field__label">Название</span>
        <input className="input" value={exercise.name} onChange={(e) => set({ name: e.target.value })} disabled={disabled} placeholder="Название упражнения" />
      </label>

      <label className="field field--full">
        <span className="field__label">Основная мышца</span>
        <select className="input input--select" value={exercise.primary_muscle} onChange={(e) => set({ primary_muscle: e.target.value })} disabled={disabled}>
          {MUSCLES.map((muscle) => <option key={muscle.id} value={muscle.id}>{muscle.name}</option>)}
        </select>
      </label>

      <div className="field field--full">
        <span className="field__label">Дополнительные мышцы и коэффициент</span>
        <div className="chip-row">
          {Object.entries(exercise.secondary).map(([muscle, coefficient]) => (
            <span key={muscle} className="coefficient-chip">
              {MUSCLE_NAMES[muscle] || muscle}
              <input type="number" min="0" max="1" step="0.1" value={coefficient} disabled={disabled}
                onChange={(e) => set({ secondary: { ...exercise.secondary, [muscle]: Number(e.target.value) } })} />
              <button type="button" onClick={() => removeSecondary(muscle)} disabled={disabled} aria-label="Убрать мышцу">×</button>
            </span>
          ))}
        </div>
        <div className="chip-row exercise-editor__add">
          {MUSCLES.filter((muscle) => muscle.id !== exercise.primary_muscle && exercise.secondary[muscle.id] === undefined)
            .slice(0, 8)
            .map((muscle) => <Chip key={muscle.id} onClick={() => addSecondary(muscle.id)} disabled={disabled}><Plus size={12} /> {muscle.name}</Chip>)}
        </div>
      </div>

      <div className="exercise-editor__grid">
        <label className="field"><span className="field__label">Подходы</span><input className="input" type="number" min="1" max="20" value={exercise.sets} disabled={disabled} onChange={(e) => set({ sets: Number(e.target.value) })} /></label>
        <label className="field"><span className="field__label">Повторения</span><input className="input" value={exercise.reps} disabled={disabled} onChange={(e) => set({ reps: e.target.value })} /></label>
        <label className="field"><span className="field__label">Вес, кг</span><input className="input" type="number" min="0" step="0.5" value={exercise.weight_kg ?? ''} disabled={disabled} onChange={(e) => set({ weight_kg: e.target.value === '' ? null : Number(e.target.value) })} /></label>
        <label className="field"><span className="field__label">RIR</span><input className="input" type="number" min="0" max="10" value={exercise.rir ?? 2} disabled={disabled} onChange={(e) => set({ rir: Number(e.target.value) })} /></label>
        <label className="field"><span className="field__label">Отдых, сек</span><input className="input" type="number" min="15" max="600" step="15" value={exercise.rest_seconds} disabled={disabled} onChange={(e) => set({ rest_seconds: Number(e.target.value) })} /></label>
      </div>
    </Card>
  )
}
