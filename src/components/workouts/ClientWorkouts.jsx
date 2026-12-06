import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, Check, Clock, History } from 'lucide-react'
import { api } from '../../services/apiClient'
import { formatDate, plural } from '../../lib/format'
import Button from '../ui/Button'
import Card from '../ui/Card'
import SectionHeader from '../ui/SectionHeader'

export default function ClientWorkouts({ onNavigate }) {
  const [plans, setPlans] = useState([])
  const [current, setCurrent] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const list = await api.availablePlans()
      setPlans(list)
      if (list.length) {
        const detail = await api.plan(list[0].id)
        setCurrent({ ...detail, current_index: list[0].current_index, completed: list[0].completed || [] })
      }
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const day = current?.days?.[current.current_index || 0]
  const completed = (current?.completed || []).slice().reverse()

  return (
    <div className="stack">
      <div className="workout-intro animate-in">
        <span className="workout-intro__photo" />
        <div>
          <span className="workout-intro__label">ТРЕНИРОВКИ</span>
          <h2>Ваши тренировки</h2>
          <p>Базовые планы доступны сразу, программы тренера — после назначения.</p>
        </div>
      </div>

      {error && <div className="auth-error">{error}</div>}

      {day ? (
        <Card className="client-next animate-in">
          <span className="about-label">БЛИЖАЙШАЯ ТРЕНИРОВКА</span>
          <h3>{day.type === 'test' ? 'ПРОХОДКА' : day.type === 'deload' ? 'РАЗГРУЗКА' : day.name}</h3>
          <p>{current.title} · день {(current.current_index || 0) + 1} из {current.days?.length || 0}</p>
          <div className="client-next__exercises">
            {(day.exercises || []).slice(0, 4).map((exercise, index) => (
              <div key={index}><span>{exercise.name}</span><b>{plural(exercise.sets?.length ?? 0, 'подход', 'подхода', 'подходов')}</b></div>
            ))}
          </div>
          <Button className="full-width" onClick={() => onNavigate('plans')}>Открыть тренировку <ArrowRight size={17} /></Button>
        </Card>
      ) : (
        <Card className="muted-card">Тренировок пока нет — откройте раздел «Планы» и выберите базовую программу.</Card>
      )}

      <section className="animate-in animate-in--1">
        <SectionHeader title="История тренировок" subtitle={`${completed.length} выполнено`} />
        {completed.length ? (
          <div className="history-list">
            {completed.map((item, index) => (
              <Card key={index} className="client-history-row">
                <span className="client-history-row__icon"><Check size={16} /></span>
                <div><b>День {item.day_index + 1}</b><small>{current?.title}</small></div>
                <span>{formatDate(`${item.date}T12:00:00`)}</span>
              </Card>
            ))}
          </div>
        ) : <Card className="muted-card">Выполненных тренировок пока нет.</Card>}
      </section>
    </div>
  )
}
