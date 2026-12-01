import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import SegmentedTabs from '../components/ui/SegmentedTabs'
import ClientWorkouts from '../components/workouts/ClientWorkouts'
import WorkoutBuilderScreen from './WorkoutBuilderScreen'
import WorkoutLogScreen from './WorkoutLogScreen'

const MODES = [
  { id: 'builder', name: 'Конструктор' },
  { id: 'log', name: 'Журнал' },
]

export default function WorkoutsScreen({ onNavigate }) {
  const { user } = useAuth()
  const [mode, setMode] = useState('builder')

  if (user?.role !== 'trainer') return <ClientWorkouts onNavigate={onNavigate} />

  return (
    <div className="stack">
      <div className="workout-intro animate-in">
        <span className="workout-intro__photo" />
        <div>
          <span className="workout-intro__label">ТРЕНИРОВКИ</span>
          <h2>Управление программами</h2>
          <p>Создавайте программы и ведите журнал тренировок подопечных.</p>
        </div>
      </div>
      <SegmentedTabs options={MODES} value={mode} onChange={setMode} />
      {mode === 'builder' ? <WorkoutBuilderScreen /> : <WorkoutLogScreen />}
    </div>
  )
}
