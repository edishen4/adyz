import { useState } from 'react'
import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import { MUSCLES, MUSCLE_NAMES } from '../../data/builderCatalog'
import Button from '../ui/Button'
import Card from '../ui/Card'
import Chip from '../ui/Chip'
import ExerciseEditor from './ExerciseEditor'
import { exerciseLoad } from '../../lib/volume'

export default function DayEditor({ day, index, catalog, onChange, onAdd, onRemoveDay, onRemoveExercise, disabled }) {
  const [selected, setSelected] = useState('')
  const [open, setOpen] = useState(true)

  const toggleMuscle = (id) => {
    const muscles = day.muscles.includes(id) ? day.muscles.filter((item) => item !== id) : [...day.muscles, id]
    onChange({ ...day, muscles })
  }

  const addExercise = () => {
    const item = catalog.find((entry) => entry.id === selected)
    if (!item) return
    onAdd(index, {
      catalog_id: item.id,
      name: item.name,
      primary_muscle: item.primary_muscle,
      secondary: { ...item.secondary },
      sets: item.default_sets,
      reps: item.default_reps,
      weight_kg: null,
      rir: 2,
      rest_seconds: item.default_rest,
      order_index: day.exercises.length,
    })
    setSelected('')
  }

  const dayVolume = day.exercises.reduce((acc, exercise) => {
    Object.entries(exerciseLoad(exercise)).forEach(([muscle, value]) => {
      acc[muscle] = (acc[muscle] || 0) + value
    })
    return acc
  }, {})

  return (
    <Card className="day-editor">
      <div className="day-editor__head">
        <button type="button" className="day-editor__toggle" onClick={() => setOpen(!open)}>
          <span className="day-editor__index">ДЕНЬ {index + 1}</span>
          <input className="input day-editor__name" value={day.name} onChange={(e) => onChange({ ...day, name: e.target.value })} onClick={(e) => e.stopPropagation()} disabled={disabled} />
          <ChevronDown size={17} className={open ? 'rotated' : ''} />
        </button>
        <button type="button" className="icon-btn icon-btn--plain" onClick={() => onRemoveDay(index)} disabled={disabled} aria-label="Удалить день"><Trash2 size={16} /></button>
      </div>

      {open && (
        <>
          <div className="day-editor__muscles">
            {MUSCLES.map((muscle) => (
              <Chip key={muscle.id} active={day.muscles.includes(muscle.id)} onClick={() => toggleMuscle(muscle.id)} disabled={disabled}>{muscle.name}</Chip>
            ))}
          </div>

          {Object.keys(dayVolume).length > 0 && (
            <div className="day-editor__load">
              {Object.entries(dayVolume).map(([muscle, value]) => (
                <span key={muscle}>{MUSCLE_NAMES[muscle]} <b>{value.toFixed(1).replace('.', ',')}</b></span>
              ))}
            </div>
          )}

          <div className="day-editor__exercises">
            {day.exercises.map((exercise, order) => (
              <ExerciseEditor
                key={`${index}-${order}`}
                exercise={exercise}
                order={order}
                catalog={catalog}
                disabled={disabled}
                onChange={(updated) => {
                  const exercises = [...day.exercises]
                  exercises[order] = updated
                  onChange({ ...day, exercises })
                }}
                onRemove={() => onRemoveExercise(index, order)}
              />
            ))}
          </div>

          <div className="day-editor__add">
            <select className="input input--select" value={selected} onChange={(e) => setSelected(e.target.value)} disabled={disabled}>
              <option value="">Выберите упражнение из каталога</option>
              {catalog.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <Button onClick={addExercise} disabled={disabled || !selected}><Plus size={16} /> Добавить</Button>
          </div>
        </>
      )}
    </Card>
  )
}
