import { Check, Dumbbell, Flame, TrendingUp } from 'lucide-react'
import { goals } from '../../config/constants'
import Button from '../ui/Button'
import Modal from '../ui/Modal'

const GOAL_INFO = {
  cut: { icon: Flame, description: 'Сбросить вес и стать стройнее' },
  gain: { icon: TrendingUp, description: 'Набрать мышечную массу' },
  strength: { icon: Dumbbell, description: 'Стать сильнее и выносливее' },
  maintain: { icon: Check, description: 'Сохранить текущую форму' },
}

export default function GoalSheet({ open, goal, onSelect, onClose }) {
  return (
    <Modal open={open} title="Твоя цель?" onClose={onClose} size="modal--goal">
      <p className="goal-sheet__subtitle">Выбери, к чему стремишься</p>
      <div className="goal-list">
        {goals.filter((item) => GOAL_INFO[item.id]).map((item) => {
          const Icon = GOAL_INFO[item.id].icon
          const active = goal === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`goal-card ${active ? 'goal-card--active' : ''}`.trim()}
              onClick={() => onSelect(item.id)}
            >
              <span className="goal-card__icon"><Icon size={22} /></span>
              <span className="goal-card__body">
                <b>{item.name}</b>
                <small>{GOAL_INFO[item.id].description}</small>
              </span>
              <span className="goal-card__check">{active && <Check size={16} />}</span>
            </button>
          )
        })}
      </div>
      <Button className="full-width goal-sheet__next" onClick={onClose}>Далее <span>→</span></Button>
    </Modal>
  )
}
