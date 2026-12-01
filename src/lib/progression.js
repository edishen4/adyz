// Рекомендации рабочего веса на основе сохранённой истории тренировок.

export function recommendWeight(logs, exerciseId, fallbackWeight = 0) {
  const history = logs
    .filter((log) => log.exercise_id === exerciseId)
    .sort((a, b) => new Date(b.date || b.updated_at || 0) - new Date(a.date || a.updated_at || 0))

  if (!history.length) return { weight: fallbackWeight, action: 'start', message: 'Первая запись — используйте комфортный вес' }

  const last = history[0]
  const weight = Number(last.weight_kg || fallbackWeight || 0)
  const rir = last.rir == null ? 2 : Number(last.rir)

  if (rir >= 3 && weight > 0) {
    return { weight: Math.round((weight + 2.5) * 10) / 10, action: 'increase', message: `RIR ${rir} — можно добавить 2,5 кг` }
  }
  if (rir <= 0 && weight > 0) {
    return { weight: Math.round(weight * 0.95 * 10) / 10, action: 'deload', message: 'RIR 0 — уменьшите вес на 5% для восстановления' }
  }
  return { weight, action: 'keep', message: 'Сохраните текущий вес и повторите подход' }
}
