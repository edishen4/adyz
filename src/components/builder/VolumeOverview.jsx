import { Activity } from 'lucide-react'
import { MUSCLES } from '../../data/builderCatalog'
import { LIMITS, fmt, programScore, volumeStatus } from '../../lib/volume'
import Card from '../ui/Card'
import SectionHeader from '../ui/SectionHeader'

const STATUS_LABELS = {
  none: 'Нет нагрузки',
  under: 'Недостаточный',
  low: 'Ниже нормы',
  optimal: 'Оптимальный',
  high: 'Высокий',
  exceeded: 'Превышен',
}

export default function VolumeOverview({ volume, issues }) {
  const score = programScore(volume, issues)

  return (
    <section>
      <SectionHeader title="Muscle Volume Overview" subtitle="Эффективные подходы в неделю" />
      <Card className="volume-card">
        <div className="volume-score">
          <span><Activity size={18} /></span>
          <div><small>Оценка программы</small><b>{score} / 100</b></div>
        </div>
        <div className="volume-list">
          {MUSCLES.map((muscle) => {
            const value = volume[muscle.id] || 0
            const status = volumeStatus(value)
            const percent = Math.min(100, (value / LIMITS.hard) * 100)
            return (
              <div key={muscle.id} className="volume-row">
                <div className="volume-row__top">
                  <b>{muscle.name}</b>
                  <span className={`volume-row__value volume-row__value--${status}`}>{fmt(value)} <small>/ {LIMITS.recommendedMin}–{LIMITS.recommendedMax}</small></span>
                </div>
                <div className="volume-row__track">
                  <span className={`volume-row__fill volume-row__fill--${status}`} style={{ width: `${percent}%` }} />
                  <i className="volume-row__marker" style={{ left: `${(LIMITS.recommendedMax / LIMITS.hard) * 100}%` }} />
                </div>
                <span className={`volume-row__status volume-row__status--${status}`}>{STATUS_LABELS[status]}</span>
              </div>
            )
          })}
        </div>
      </Card>
    </section>
  )
}
