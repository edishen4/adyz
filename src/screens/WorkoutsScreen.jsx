import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import SegmentedTabs from '../components/ui/SegmentedTabs'
import ClientWorkouts from '../components/workouts/ClientWorkouts'
import WorkoutBuilderScreen from './WorkoutBuilderScreen'
import WorkoutLogScreen from './WorkoutLogScreen'

const TRAINER_MODES = [
  { id: 'builder', name: 'Конструктор' },
  { id: 'log', name: 'Журнал' },
]

const CLIENT_MODES = [
  { id: 'my', name: 'Мои тренировки' },
  { id: 'builder', name: 'Свой план' },
]

export default function WorkoutsScreen({ onNavigate }) {
  const { user, permissions } = useAuth()
  const [trainerMode, setTrainerMode] = useState('builder')
  const [clientMode, setClientMode] = useState('my')
  const isTrainer = user?.role === 'trainer'
  const canBuild = isTrainer || Boolean(permissions?.builder)

  if (!isTrainer && !canBuild) return <ClientWorkouts onNavigate={onNavigate} />

  if (!isTrainer) {
    return (
      <div className="stack">
        <SegmentedTabs options={CLIENT_MODES} value={clientMode} onChange={setClientMode} />
        {clientMode === 'my'
          ? <ClientWorkouts onNavigate={onNavigate} />
          : <WorkoutBuilderScreen />}
      </div>
    )
  }

  return (
    <div className="stack">
      <div className="workout-intro animate-in">
        <span className="workout-intro__photo" />
        <div>
          <span className="workout-intro__label">ТРЕНИРОВКИ</span>
          <h2>Управление программами</h2>
          <p>Создавайте программы, назначайте их подопечным и ведите журнал.</p>
        </div>
      </div>
      <SegmentedTabs options={TRAINER_MODES} value={trainerMode} onChange={setTrainerMode} />
      {trainerMode === 'builder' ? <WorkoutBuilderScreen /> : <WorkoutLogScreen />}
    </div>
  )
}
