import Card from '../ui/Card'
import Chip from '../ui/Chip'

const GOALS = [
  { id: 'mass', name: 'Набор массы' },
  { id: 'cut', name: 'Снижение веса' },
  { id: 'strength', name: 'Развитие силы' },
  { id: 'general', name: 'Общая подготовка' },
]
const LEVELS = [
  { id: 'beginner', name: 'Новичок' },
  { id: 'intermediate', name: 'Средний' },
  { id: 'advanced', name: 'Продвинутый' },
]
const SPLITS = [
  { id: 'full_body', name: 'Full Body' },
  { id: 'upper_lower', name: 'Upper / Lower' },
  { id: 'ppl', name: 'Push / Pull / Legs' },
  { id: 'bro_split', name: 'Bro Split' },
  { id: 'custom', name: 'Custom' },
]

export default function BuilderSettings({ form, onChange, clients, isTrainer }) {
  const set = (patch) => onChange({ ...form, ...patch })

  return (
    <Card className="builder-settings">
      <h3 className="builder-settings__title">Настройки программы</h3>
      <label className="field field--full">
        <span className="field__label">Название</span>
        <input className="input" value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Моя программа" />
      </label>

      {isTrainer && (
        <label className="field field--full">
          <span className="field__label">Подопечный</span>
          <select className="input input--select" value={form.client_id || ''} onChange={(e) => set({ client_id: Number(e.target.value) })}>
            <option value="">Выберите подопечного</option>
            {clients.map((client) => <option key={client.user.id} value={client.user.id}>{client.user.full_name}</option>)}
          </select>
        </label>
      )}

      <div className="field field--full">
        <span className="field__label">Цель</span>
        <div className="chip-row">
          {GOALS.map((goal) => <Chip key={goal.id} active={form.goal === goal.id} onClick={() => set({ goal: goal.id })}>{goal.name}</Chip>)}
        </div>
      </div>

      <div className="field field--full">
        <span className="field__label">Уровень подготовки</span>
        <div className="chip-row">
          {LEVELS.map((level) => <Chip key={level.id} active={form.level === level.id} onClick={() => set({ level: level.id })}>{level.name}</Chip>)}
        </div>
      </div>

      <div className="field field--full">
        <span className="field__label">Дней в неделю: {form.days_per_week}</span>
        <input className="range-input" type="range" min="1" max="7" value={form.days_per_week} onChange={(e) => set({ days_per_week: Number(e.target.value) })} />
      </div>

      <div className="field field--full">
        <span className="field__label">Тип программы</span>
        <div className="chip-row">
          {SPLITS.map((split) => <Chip key={split.id} active={form.split_type === split.id} onClick={() => set({ split_type: split.id })}>{split.name}</Chip>)}
        </div>
      </div>

      <p className="builder-hint">Группы мышц распределяются по дням ниже. Нажмите на день, чтобы настроить список.</p>
    </Card>
  )
}
